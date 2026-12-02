import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { buildCourseExport, parseCourseImport, uint8ArrayToBase64 } from '@/lib/courseExchange';
import { validateRawCourseReferences } from '@/lib/courseIds';
import * as fileStore from '@/lib/fileStore';
import { deleteFile, getFile, listFileIds, putFile } from '@/lib/fileStore';
import { MAX_IMPORT_FILE_BYTES } from '@/lib/materialValidation';
import type { CourseTree } from '@/types/course';

async function clearAllStoredFiles(): Promise<void> {
  const ids = await listFileIds();
  for (const id of ids) {
    await deleteFile(id);
  }
}

async function readBlobBytes(blob: Blob): Promise<Uint8Array> {
  if (typeof blob.arrayBuffer === 'function') {
    return new Uint8Array(await blob.arrayBuffer());
  }
  return new Promise<Uint8Array>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(new Uint8Array(reader.result as ArrayBuffer));
    reader.onerror = () => reject(reader.error ?? new Error('Failed to read Blob.'));
    reader.readAsArrayBuffer(blob);
  });
}

function makeCourseWithFiles(): CourseTree {
  return {
    slug: 'cs101-systems',
    code: 'CS101',
    title: 'Systems Foundations',
    department: 'Computer Science',
    year: 1,
    semester: 1,
    description: 'Introductory systems course',
    chapters: [
      {
        id: 'cs101-ch1-overview',
        order: 1,
        title: 'Overview',
        description: 'Course overview',
        resources: [
          {
            title: 'Syllabus PDF',
            kind: 'official',
            file: {
              id: 'cs101-file-aa11bb22',
              name: 'syllabus.pdf',
              mimeType: 'application/pdf',
              sizeBytes: 100,
            },
          },
          {
            title: 'Course Site',
            kind: 'course',
            url: 'https://example.com/cs101',
          },
        ],
        lessons: [
          {
            id: 'cs101-binary-data',
            title: 'Binary Data',
            summary: 'Bytes and encoding',
            resources: [
              {
                title: 'Lab Starter',
                kind: 'lab',
                file: {
                  id: 'cs101-file-cc33dd44',
                  name: 'starter.bin',
                  mimeType: 'application/octet-stream',
                  sizeBytes: 70_000,
                },
              },
            ],
          },
        ],
      },
    ],
  };
}

describe('courseExchange', () => {
  beforeEach(async () => {
    await clearAllStoredFiles();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('round-trips exported course with attachments using chunked base64 and new file IDs', async () => {
    const syllabusBytes = new Uint8Array([37, 80, 68, 70, 45, 49, 46, 55, 10, 0, 255]);
    // >64 KiB payload to exercise chunked base64 encoding/decoding
    const largeBinary = new Uint8Array(70_000);
    for (let i = 0; i < largeBinary.length; i += 1) {
      largeBinary[i] = i % 256;
    }

    await putFile(
      'cs101-file-aa11bb22',
      new Blob([syllabusBytes], { type: 'application/pdf' }),
      'syllabus.pdf',
      'application/pdf'
    );
    await putFile(
      'cs101-file-cc33dd44',
      new Blob([largeBinary], { type: 'application/octet-stream' }),
      'starter.bin',
      'application/octet-stream'
    );

    const course = makeCourseWithFiles();
    const exportedJson = await buildCourseExport(course, { includeFiles: true });
    const parsedEnvelope = JSON.parse(exportedJson);

    expect(parsedEnvelope.format).toBe('college-course-tree');
    expect(parsedEnvelope.version).toBe(1);
    expect(parsedEnvelope.attachments).toHaveLength(2);

    // Clear IndexedDB to verify import genuinely restores blobs into new IDs
    await clearAllStoredFiles();

    const imported = await parseCourseImport(exportedJson, []);
    expect(imported.ok).toBe(true);
    if (!imported.ok) return;

    expect(imported.warnings).toEqual([]);
    const importedChapterFile = imported.course.chapters[0].resources?.[0].file;
    const importedLessonFile = imported.course.chapters[0].lessons[0].resources[0].file;

    expect(importedChapterFile).toBeDefined();
    expect(importedLessonFile).toBeDefined();
    expect(importedChapterFile!.id).toMatch(/^cs101-file-[0-9a-f]{8}$/);
    expect(importedLessonFile!.id).toMatch(/^cs101-file-[0-9a-f]{8}$/);
    expect(importedChapterFile!.id).not.toBe('cs101-file-aa11bb22');
    expect(importedLessonFile!.id).not.toBe('cs101-file-cc33dd44');
    expect(importedChapterFile!.sizeBytes).toBe(syllabusBytes.byteLength);
    expect(importedLessonFile!.sizeBytes).toBe(largeBinary.byteLength);

    const storedChapterBlob = await getFile(importedChapterFile!.id);
    const storedLessonBlob = await getFile(importedLessonFile!.id);
    expect(storedChapterBlob).toBeDefined();
    expect(storedLessonBlob).toBeDefined();
    expect(await readBlobBytes(storedChapterBlob!.blob)).toEqual(syllabusBytes);
    expect(await readBlobBytes(storedLessonBlob!.blob)).toEqual(largeBinary);
  });

  it('exports without attachments when includeFiles is false and drops missing file resources with warnings on import', async () => {
    await putFile(
      'cs101-file-aa11bb22',
      new Blob(['syllabus']),
      'syllabus.pdf',
      'application/pdf'
    );

    const course = makeCourseWithFiles();
    const lightweightJson = await buildCourseExport(course, { includeFiles: false });
    const envelope = JSON.parse(lightweightJson);

    expect(envelope.format).toBe('college-course-tree');
    expect(envelope.attachments).toBeUndefined();
    expect(envelope.course.chapters[0].resources[0].file.id).toBe('cs101-file-aa11bb22');

    const imported = await parseCourseImport(lightweightJson, []);
    expect(imported.ok).toBe(true);
    if (!imported.ok) return;

    // Missing file resources dropped with warnings, URL resource preserved
    expect(imported.warnings).toHaveLength(2);
    expect(imported.course.chapters[0].resources).toHaveLength(1);
    expect(imported.course.chapters[0].resources?.[0].title).toBe('Course Site');
    expect(imported.course.chapters[0].lessons[0].resources).toHaveLength(0);
  });

  it('imports bare course JSON with lenient pre-pass (default department Preparatory, missing IDs/orders/resources) and re-keys prerequisites', async () => {
    const bareCourse = {
      slug: 'math105-calculus',
      code: 'MATH105',
      title: 'Calculus I',
      description: 'Limits and derivatives',
      chapters: [
        {
          id: 'raw-ch-1',
          title: 'Limits',
          description: 'Introduction to limits',
          lessons: [
            {
              id: 'raw-lesson-a',
              title: 'Epsilon Delta',
              summary: 'Formal limit definition',
            },
            {
              title: 'Continuity',
              summary: 'Continuous functions',
              prerequisites: ['raw-lesson-a'],
            },
          ],
        },
        {
          title: 'Capstone Review',
          description: 'Direct milestone review chapter',
          prerequisites: ['raw-ch-1', 'raw-lesson-a'],
          lessons: [],
        },
      ],
    };

    const result = await parseCourseImport(JSON.stringify(bareCourse), []);
    expect(result.ok).toBe(true);
    if (!result.ok) return;

    expect(result.course.department).toBe('Preparatory');
    expect(result.course.chapters[0].order).toBe(1);
    expect(result.course.chapters[0].id).toBe('math105-ch1-limits');
    expect(result.course.chapters[0].resources).toEqual([]);
    expect(result.course.chapters[0].lessons[0].id).toBe('math105-ch1-l1-epsilon-delta');
    expect(result.course.chapters[0].lessons[0].resources).toEqual([]);
    expect(result.course.chapters[0].lessons[1].id).toBe('math105-ch1-l2-continuity');
    expect(result.course.chapters[0].lessons[1].prerequisites).toEqual([
      'math105-ch1-l1-epsilon-delta',
    ]);
    expect(result.course.chapters[1].order).toBe(2);
    expect(result.course.chapters[1].id).toBe('math105-ch2-capstone-review');
    expect(result.course.chapters[1].prerequisites).toEqual([
      'math105-ch1-limits',
      'math105-ch1-l1-epsilon-delta',
    ]);
  });

  it('resolves slug conflicts by appending -2, -3 suffixes with a warning', async () => {
    const bareCourse = {
      slug: 'phys101-mechanics',
      code: 'PHYS101',
      title: 'Mechanics',
      department: '   ',
      description: 'Classical mechanics',
      chapters: [
        {
          id: 'c1',
          order: 1,
          title: 'Kinematics',
          description: 'Motion in 1D and 2D',
          lessons: [],
        },
      ],
    };

    const result = await parseCourseImport(JSON.stringify(bareCourse), [
      'phys101-mechanics',
      'phys101-mechanics-2',
    ]);
    expect(result.ok).toBe(true);
    if (!result.ok) return;

    expect(result.course.department).toBe('Preparatory');
    expect(result.course.slug).toBe('phys101-mechanics-3');
    expect(result.warnings.length).toBeGreaterThanOrEqual(1);
    expect(result.warnings[0]).toContain('phys101-mechanics-3');
  });

  it('returns descriptive errors for invalid JSON, unsupported envelopes, and schema failures', async () => {
    const badJson = await parseCourseImport('{ not valid json', []);
    expect(badJson.ok).toBe(false);
    if (!badJson.ok) {
      expect(badJson.error).toContain('Invalid JSON');
    }

    const badFormat = await parseCourseImport(
      JSON.stringify({ format: 'unknown-format', version: 1, course: {} }),
      []
    );
    expect(badFormat.ok).toBe(false);

    const badSchema = await parseCourseImport(
      JSON.stringify({
        slug: 'INVALID SLUG!',
        code: 'CS101',
        title: 'Test',
        description: 'Desc',
        chapters: [],
      }),
      []
    );
    expect(badSchema.ok).toBe(false);
    if (!badSchema.ok) {
      expect(badSchema.error).toContain('slug:');
    }
  });

  it('rejects dangling, cross-course, self-referencing, and duplicate raw item IDs before re-keying', async () => {
    // (a) Dangling prerequisite on chapter
    const danglingPayload = {
      slug: 'math101-calc',
      code: 'MATH101',
      title: 'Calculus',
      department: 'Mathematics',
      description: 'Calculus',
      chapters: [
        {
          id: 'math101-ch1-limits',
          order: 1,
          title: 'Limits',
          description: 'Limits',
          prerequisites: ['does-not-exist'],
          lessons: [],
        },
      ],
    };
    const danglingResult = await parseCourseImport(JSON.stringify(danglingPayload), []);
    expect(danglingResult.ok).toBe(false);
    if (!danglingResult.ok) {
      expect(danglingResult.error).toContain('does-not-exist');
    }

    // (b) Cross-course prerequisite on lesson
    const crossCoursePayload = {
      slug: 'math101-calc',
      code: 'MATH101',
      title: 'Calculus',
      department: 'Mathematics',
      description: 'Calculus',
      chapters: [
        {
          id: 'math101-ch1-limits',
          order: 1,
          title: 'Limits',
          description: 'Limits',
          lessons: [
            {
              id: 'math101-derivatives',
              title: 'Derivatives',
              summary: 'Rates of change',
              prerequisites: ['guide101-ch1-navigating-the-catalog'],
              resources: [],
            },
          ],
        },
      ],
    };
    const crossCourseResult = await parseCourseImport(JSON.stringify(crossCoursePayload), []);
    expect(crossCourseResult.ok).toBe(false);
    if (!crossCourseResult.ok) {
      expect(crossCourseResult.error).toContain('guide101-ch1-navigating-the-catalog');
    }

    // (c) Self-prerequisite on chapter and lesson
    const selfChapterPayload = {
      slug: 'math101-calc',
      code: 'MATH101',
      title: 'Calculus',
      department: 'Mathematics',
      description: 'Calculus',
      chapters: [
        {
          id: 'raw-ch1',
          order: 1,
          title: 'Limits',
          description: 'Limits',
          prerequisites: ['raw-ch1'],
          lessons: [],
        },
      ],
    };
    const selfChapterResult = await parseCourseImport(JSON.stringify(selfChapterPayload), []);
    expect(selfChapterResult.ok).toBe(false);
    if (!selfChapterResult.ok) {
      expect(selfChapterResult.error).toContain('raw-ch1');
    }

    const selfLessonPayload = {
      slug: 'math101-calc',
      code: 'MATH101',
      title: 'Calculus',
      department: 'Mathematics',
      description: 'Calculus',
      chapters: [
        {
          id: 'raw-ch1',
          order: 1,
          title: 'Limits',
          description: 'Limits',
          lessons: [
            {
              id: 'raw-l1',
              title: 'Derivatives',
              summary: 'Rates of change',
              prerequisites: ['raw-l1'],
              resources: [],
            },
          ],
        },
      ],
    };
    const selfLessonResult = await parseCourseImport(JSON.stringify(selfLessonPayload), []);
    expect(selfLessonResult.ok).toBe(false);
    if (!selfLessonResult.ok) {
      expect(selfLessonResult.error).toContain('raw-l1');
    }

    // (d) Duplicate raw item IDs
    const duplicateIdPayload = {
      slug: 'math101-calc',
      code: 'MATH101',
      title: 'Calculus',
      department: 'Mathematics',
      description: 'Calculus',
      chapters: [
        {
          id: 'dup-id',
          order: 1,
          title: 'Limits',
          description: 'Limits',
          lessons: [
            {
              id: 'dup-id',
              title: 'Derivatives',
              summary: 'Rates of change',
              resources: [],
            },
          ],
        },
      ],
    };
    const duplicateResult = await parseCourseImport(JSON.stringify(duplicateIdPayload), []);
    expect(duplicateResult.ok).toBe(false);
    if (!duplicateResult.ok) {
      expect(duplicateResult.error).toContain('dup-id');
    }
  });

  it('drops dangerous or empty (.exe, .html, 0-byte) embedded attachments with warnings and does not store them in IndexedDB', async () => {
    const craftedEnvelope = {
      format: 'college-course-tree',
      version: 1,
      exportedAt: new Date().toISOString(),
      course: {
        slug: 'sec101-appsec',
        code: 'SEC101',
        title: 'Application Security',
        department: 'Computer Science',
        description: 'Security fundamentals',
        chapters: [
          {
            id: 'sec101-ch1-intro',
            order: 1,
            title: '1. Threat Modeling',
            description: 'Basics',
            resources: [
              {
                title: 'Malware Binary',
                kind: 'lab',
                file: {
                  id: 'sec101-file-11111111',
                  name: 'malware.exe',
                  mimeType: 'application/x-msdownload',
                  sizeBytes: 4,
                },
              },
              {
                title: 'Safe Reference Link',
                kind: 'document',
                url: 'https://example.com/sec101',
              },
            ],
            lessons: [
              {
                id: 'sec101-xss',
                title: 'XSS Defense',
                summary: 'Sanitization',
                resources: [
                  {
                    title: 'HTML Payload',
                    kind: 'document',
                    file: {
                      id: 'sec101-file-22222222',
                      name: 'xss.html',
                      mimeType: 'text/html',
                      sizeBytes: 29,
                    },
                  },
                  {
                    title: 'Empty PDF',
                    kind: 'slides',
                    file: {
                      id: 'sec101-file-33333333',
                      name: 'empty.pdf',
                      mimeType: 'application/pdf',
                      sizeBytes: 0,
                    },
                  },
                ],
              },
            ],
          },
        ],
      },
      attachments: [
        {
          id: 'sec101-file-11111111',
          name: 'malware.exe',
          mimeType: 'application/x-msdownload',
          sizeBytes: 4,
          dataBase64: btoa('MZ\x90\x00'),
        },
        {
          id: 'sec101-file-22222222',
          name: 'xss.html',
          mimeType: 'text/html',
          sizeBytes: 29,
          dataBase64: btoa('<script>alert(1)</script>'),
        },
        {
          id: 'sec101-file-33333333',
          name: 'empty.pdf',
          mimeType: 'application/pdf',
          sizeBytes: 0,
          dataBase64: '',
        },
      ],
    };

    const result = await parseCourseImport(JSON.stringify(craftedEnvelope), []);
    expect(result.ok).toBe(true);
    if (!result.ok) return;

    // All 3 invalid attachments dropped with warnings; safe URL resource preserved
    expect(result.warnings).toHaveLength(3);
    expect(result.warnings[0]).toContain('malware.exe');
    expect(result.warnings[1]).toContain('xss.html');
    expect(result.warnings[2]).toContain('empty.pdf');
    expect(result.course.chapters[0].resources).toHaveLength(1);
    expect(result.course.chapters[0].resources?.[0].title).toBe('Safe Reference Link');
    expect(result.course.chapters[0].lessons[0].resources).toHaveLength(0);

    // Confirm NONE of the invalid attachments were stored in IndexedDB
    expect(await listFileIds()).toEqual([]);
  });

  it('round-trips assessment question header imageFile attachments and handles missing/invalid images gracefully', async () => {
    const imgBytes = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]);
    await putFile(
      'math101-file-aa112233',
      new Blob([imgBytes], { type: 'image/png' }),
      'graph.png',
      'image/png'
    );

    const courseWithAssessment: CourseTree = {
      slug: 'math101-calc',
      code: 'MATH101',
      title: 'Calculus I',
      department: 'Mathematics',
      year: 1,
      semester: 1,
      description: 'Differential calculus',
      chapters: [
        {
          id: 'math101-ch1-limits',
          order: 1,
          title: 'Limits',
          description: 'Limits',
          lessons: [
            {
              id: 'math101-graph-limits',
              title: 'Graphical Limits',
              summary: 'Reading graphs',
              resources: [
                {
                  title: 'Chapter 1 Quiz',
                  kind: 'exam',
                  assessment: {
                    mode: 'exam',
                    questions: [
                      {
                        id: 'q1',
                        type: 'mcq',
                        header: {
                          text: 'Estimate $\\lim_{x \\to 2} f(x)$',
                          imageFile: {
                            id: 'math101-file-aa112233',
                            name: 'graph.png',
                            mimeType: 'image/png',
                            sizeBytes: imgBytes.byteLength,
                          },
                        },
                        options: ['1', '2'],
                        correctIndices: [1],
                      },
                    ],
                  },
                },
              ],
            },
          ],
        },
      ],
    };

    const exportedJson = await buildCourseExport(courseWithAssessment, { includeFiles: true });
    await clearAllStoredFiles();

    const imported = await parseCourseImport(exportedJson, []);
    expect(imported.ok).toBe(true);
    if (!imported.ok) return;

    const importedImgRef =
      imported.course.chapters[0].lessons[0].resources[0].assessment?.questions[0].header
        .imageFile;
    expect(importedImgRef).toBeDefined();
    expect(importedImgRef!.id).toMatch(/^math101-file-[0-9a-f]{8}$/);
    expect(importedImgRef!.id).not.toBe('math101-file-aa112233');
    const restored = await getFile(importedImgRef!.id);
    expect(restored).toBeDefined();
    expect(await readBlobBytes(restored!.blob)).toEqual(imgBytes);

    // Missing attachment on text+image strips imageFile with warning; missing on image-only drops question & empty assessment
    const withoutAttachments = await buildCourseExport(courseWithAssessment, {
      includeFiles: false,
    });
    const stripped = await parseCourseImport(withoutAttachments, []);
    expect(stripped.ok).toBe(true);
    if (!stripped.ok) return;
    expect(stripped.warnings).toHaveLength(1);
    const q1 = stripped.course.chapters[0].lessons[0].resources[0].assessment?.questions[0];
    expect(q1?.header.text).toContain('Estimate');
    expect(q1?.header.imageFile).toBeUndefined();

    // Image-only question with dangerous SVG attachment drops question and empty assessment
    const imageOnlyEnvelope = {
      format: 'college-course-tree',
      version: 1,
      exportedAt: new Date().toISOString(),
      course: {
        ...courseWithAssessment,
        chapters: [
          {
            ...courseWithAssessment.chapters[0],
            lessons: [
              {
                ...courseWithAssessment.chapters[0].lessons[0],
                resources: [
                  {
                    title: 'Image Only Quiz',
                    kind: 'exam',
                    assessment: {
                      mode: 'exam',
                      questions: [
                        {
                          id: 'q-img',
                          type: 'true-false',
                          header: {
                            imageFile: {
                              id: 'math101-file-bad00001',
                              name: 'bad.svg',
                              mimeType: 'image/svg+xml',
                              sizeBytes: 10,
                            },
                          },
                          correctIndices: [0],
                        },
                      ],
                    },
                  },
                ],
              },
            ],
          },
        ],
      },
      attachments: [
        {
          id: 'math101-file-bad00001',
          name: 'bad.svg',
          mimeType: 'image/svg+xml',
          sizeBytes: 10,
          dataBase64: uint8ArrayToBase64(new TextEncoder().encode('<svg/>')),
        },
      ],
    };

    const droppedResult = await parseCourseImport(JSON.stringify(imageOnlyEnvelope), []);
    expect(droppedResult.ok).toBe(true);
    if (!droppedResult.ok) return;
    expect(droppedResult.warnings.length).toBeGreaterThanOrEqual(2);
    expect(droppedResult.course.chapters[0].lessons[0].resources).toHaveLength(0);
  });

  it('strictly rejects legacy kind: "reading" and legacy string semester values (R3)', async () => {
    const legacySemesterCourse = {
      ...makeCourseWithFiles(),
      semester: 'Year 1 - First Semester',
    };
    const semResult = await parseCourseImport(JSON.stringify(legacySemesterCourse), []);
    expect(semResult.ok).toBe(false);
    if (!semResult.ok) {
      expect(semResult.error).toContain('semester');
    }

    const legacyReadingCourse = {
      ...makeCourseWithFiles(),
      chapters: [
        {
          ...makeCourseWithFiles().chapters[0],
          resources: [
            {
              title: 'Legacy Reading',
              kind: 'reading',
              url: 'https://example.com/read',
            },
          ],
          lessons: [],
        },
      ],
    };
    const readingResult = await parseCourseImport(JSON.stringify(legacyReadingCourse), []);
    expect(readingResult.ok).toBe(false);
    if (!readingResult.ok) {
      expect(readingResult.error).toContain('kind');
    }
  });

  it('round-trips supplements, typed custom fields, trackable: false, and supplement file attachments under v1 envelope', async () => {
    const base = makeCourseWithFiles();
    const courseWithSupplements: CourseTree = {
      ...base,
      supplements: [
        {
          id: 'cs101-s1-midterm',
          title: 'Midterm Checkpoint',
          summary: 'Spine supplement',
          afterChapterOrder: 1,
          trackable: false,
          customFields: [
            { label: 'Weight', value: '30%', type: 'badge' },
            { label: 'Date', value: '01/12/2026', type: 'date' },
          ],
          resources: [
            {
              title: 'Practice Sheet',
              kind: 'document',
              file: {
                id: 'cs101-file-deadbeef',
                name: 'practice.pdf',
                mimeType: 'application/pdf',
                sizeBytes: 12,
              },
            },
          ],
          children: [
            {
              id: 'cs101-s1-s1-prep',
              title: 'Prep Checklist',
              summary: 'Child supplement',
              resources: [],
            },
          ],
        },
      ],
    };

    const jsonText = await buildCourseExport(courseWithSupplements, { includeFiles: true });
    expect(JSON.parse(jsonText).version).toBe(1);
    const parsed = await parseCourseImport(jsonText, []);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.course.supplements).toHaveLength(1);
    expect(parsed.course.supplements?.[0].trackable).toBe(false);
    expect(parsed.course.supplements?.[0].customFields).toEqual([
      { label: 'Weight', value: '30%', type: 'badge' },
      { label: 'Date', value: '01/12/2026', type: 'date' },
    ]);
    expect(parsed.course.supplements?.[0].children?.[0].id).toBe('cs101-s1-s1-prep-checklist');
  });

  it('rejects oversized course JSON before JSON.parse and rejects reserved prototype-key slugs', async () => {
    const parseSpy = vi.spyOn(JSON, 'parse');
    const oversized = ' '.repeat(MAX_IMPORT_FILE_BYTES + 1);
    const sizeRes = await parseCourseImport(oversized, []);
    expect(sizeRes).toEqual({
      ok: false,
      error: 'Course JSON exceeds the 50 MB import size limit.',
    });
    expect(parseSpy).not.toHaveBeenCalled();

    for (const reservedSlug of ['constructor', 'prototype']) {
      const badCourse = {
        ...makeCourseWithFiles(),
        slug: reservedSlug,
      };
      const res = await parseCourseImport(JSON.stringify(badCourse), []);
      expect(res.ok).toBe(false);
      if (!res.ok) {
        expect(res.error).toMatch(/reserved prototype key/i);
      }
    }
  });

  it('rolls back previously stored IndexedDB attachments if a later putFile fails mid-import', async () => {
    const course = makeCourseWithFiles();
    await putFile('cs101-file-aa11bb22', new Blob(['file-1']), 'syllabus.pdf', 'application/pdf');
    await putFile(
      'cs101-file-cc33dd44',
      new Blob(['file-2']),
      'starter.bin',
      'application/octet-stream'
    );
    const exportedJson = await buildCourseExport(course, { includeFiles: true });
    await clearAllStoredFiles();

    let putCalls = 0;
    const origPut = IDBObjectStore.prototype.put;
    vi.spyOn(IDBObjectStore.prototype, 'put').mockImplementation(function (
      this: IDBObjectStore,
      ...args: Parameters<IDBObjectStore['put']>
    ) {
      putCalls += 1;
      if (putCalls === 2) {
        throw new DOMException('Quota exceeded', 'QuotaExceededError');
      }
      return origPut.apply(this, args);
    });

    const res = await parseCourseImport(exportedJson, []);
    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.error).toMatch(/Quota exceeded|Unable to store imported attachments/i);
    }
    expect(await fileStore.listFileIds()).toEqual([]);
  });

  it('rejects nested cross-level duplicate IDs loudly before rekeying [GAP-T5-001]', async () => {
    // 1. Lesson supplement ID colliding with chapter ID
    const lessonSupCollidesWithChapter = {
      slug: 'adv101-dup-chapter',
      code: 'ADV101',
      title: 'Adversarial Duplicates',
      department: 'Computer Science',
      description: 'Tests nested cross-level duplicate IDs',
      chapters: [
        {
          id: 'shared-nested-id',
          order: 1,
          title: 'Chapter One',
          description: 'Ch1',
          lessons: [
            {
              id: 'adv101-l1',
              title: 'Lesson One',
              summary: 'L1',
              resources: [],
              supplements: [
                {
                  id: 'shared-nested-id',
                  title: 'Colliding Lesson Supplement',
                  summary: 'Collides with chapter ID',
                  resources: [],
                },
              ],
            },
          ],
        },
      ],
    };

    const chCollisionErr = validateRawCourseReferences(lessonSupCollidesWithChapter);
    expect(chCollisionErr).toContain('shared-nested-id');
    expect(chCollisionErr).toMatch(/Duplicate item id/i);

    const chImportResult = await parseCourseImport(
      JSON.stringify(lessonSupCollidesWithChapter),
      []
    );
    expect(chImportResult.ok).toBe(false);
    if (!chImportResult.ok) {
      expect(chImportResult.error).toContain('shared-nested-id');
    }

    // 2. Spine child supplement ID colliding with lesson supplement ID
    const spineChildCollidesWithLessonSup = {
      slug: 'adv102-dup-spine-child',
      code: 'ADV102',
      title: 'Adversarial Spine Child Duplicate',
      department: 'Computer Science',
      description: 'Tests lesson supplement vs spine child duplicate ID',
      chapters: [
        {
          id: 'adv102-ch1',
          order: 1,
          title: 'Chapter One',
          description: 'Ch1',
          lessons: [
            {
              id: 'adv102-l1',
              title: 'Lesson One',
              summary: 'L1',
              resources: [],
              supplements: [
                {
                  id: 'shared-sup-id',
                  title: 'Lesson Sup',
                  summary: 'LS1',
                  resources: [],
                },
              ],
            },
          ],
        },
      ],
      supplements: [
        {
          id: 'adv102-s1',
          title: 'Spine Sup',
          summary: 'S1',
          afterChapterOrder: 1,
          resources: [],
          children: [
            {
              id: 'shared-sup-id',
              title: 'Colliding Spine Child',
              summary: 'Collides with lesson supplement',
              resources: [],
            },
          ],
        },
      ],
    };

    const spineCollisionErr = validateRawCourseReferences(spineChildCollidesWithLessonSup);
    expect(spineCollisionErr).toContain('shared-sup-id');
    expect(spineCollisionErr).toMatch(/Duplicate item id/i);

    const spineImportResult = await parseCourseImport(
      JSON.stringify(spineChildCollidesWithLessonSup),
      []
    );
    expect(spineImportResult.ok).toBe(false);
    if (!spineImportResult.ok) {
      expect(spineImportResult.error).toContain('shared-sup-id');
    }
  });

  it('drops 0-byte decoded base64 image attachments, image-only questions, and all-dropped assessments with warnings [GAP-T5-001]', async () => {
    const zeroByteImageEnvelope = {
      format: 'college-course-tree',
      version: 1,
      exportedAt: new Date().toISOString(),
      course: {
        slug: 'img101-zero-byte',
        code: 'IMG101',
        title: 'Zero Byte Image Test',
        department: 'Computer Science',
        description: 'Tests 0-byte base64 image handling',
        chapters: [
          {
            id: 'img101-ch1',
            order: 1,
            title: 'Chapter One',
            description: 'Ch1',
            lessons: [
              {
                id: 'img101-l1',
                title: 'Lesson One',
                summary: 'L1',
                resources: [
                  {
                    title: 'Image Only Exam',
                    kind: 'exam',
                    assessment: {
                      mode: 'exam',
                      questions: [
                        {
                          id: 'q-zero-img',
                          type: 'true-false',
                          header: {
                            imageFile: {
                              id: 'img101-file-00000000',
                              name: 'zero.png',
                              mimeType: 'image/png',
                              sizeBytes: 64,
                            },
                          },
                          correctIndices: [0],
                        },
                      ],
                    },
                  },
                ],
              },
            ],
          },
        ],
      },
      attachments: [
        {
          id: 'img101-file-00000000',
          name: 'zero.png',
          mimeType: 'image/png',
          sizeBytes: 64,
          dataBase64: '',
        },
      ],
    };

    const result = await parseCourseImport(JSON.stringify(zeroByteImageEnvelope), []);
    expect(result.ok).toBe(true);
    if (!result.ok) return;

    // 0-byte attachment dropped with warning, image-only question dropped, empty assessment dropped
    expect(result.warnings.some((w) => w.includes('zero.png'))).toBe(true);
    expect(result.warnings.some((w) => /Dropped image-only question 1/i.test(w))).toBe(true);
    expect(result.warnings.some((w) => /Dropped assessment "Image Only Exam"/i.test(w))).toBe(
      true
    );
    expect(result.course.chapters[0].lessons[0].resources).toHaveLength(0);
    expect(await listFileIds()).toEqual([]);
  });
});
