import { describe, expect, it } from 'vitest';
import {
  collectAllCourseItemIds,
  deriveChapterId,
  deriveCoursePrefix,
  deriveCourseSlug,
  deriveFileId,
  deriveLessonId,
  formatChapterPositionTag,
  formatLessonPositionTag,
  pruneCoursePrerequisites,
  rekeyCourseContentIds,
  rekeyCourseContentIdsWithMap,
  validateRawCourseReferences,
} from '@/lib/courseIds';
import { parseCourseTree } from '@/data/validateCourse';
import type { CourseTree } from '@/types/course';

describe('courseIds derivation helpers', () => {
  it('derives normalized prefixes, course slugs, and position tags', () => {
    expect(deriveCoursePrefix('CS 201')).toBe('cs201');
    expect(deriveCoursePrefix('MATH-101')).toBe('math101');
    expect(deriveCourseSlug('CS201', 'Data Structures & Algorithms')).toBe(
      'cs201-data-structures-algorithms'
    );
    expect(formatChapterPositionTag(1)).toBe('Ch1');
    expect(formatLessonPositionTag(2, 1)).toBe('Ch2 / L1');
  });

  it('derives unique chapter and lesson IDs prefixed by course code and chapter/lesson order', () => {
    const chIds = new Set<string>();
    expect(deriveChapterId('CS201', 1, '1. Complexity & Linear Data', chIds)).toBe(
      'cs201-ch1-complexity-linear-data'
    );
    expect(deriveChapterId('CS201', 1, '1. Complexity & Linear Data', chIds)).toBe(
      'cs201-ch1-complexity-linear-data-2'
    );

    const lIds = new Set<string>();
    expect(deriveLessonId('CS201', 1, 2, 'Dynamic Arrays', lIds)).toBe(
      'cs201-ch1-l2-dynamic-arrays'
    );
    expect(deriveLessonId('CS201', 1, 2, 'Dynamic Arrays', lIds)).toBe(
      'cs201-ch1-l2-dynamic-arrays-2'
    );
  });

  it('derives random 8-hex file IDs prefixed by course code', () => {
    const id1 = deriveFileId('CS 201');
    const id2 = deriveFileId('CS 201');
    expect(id1).toMatch(/^cs201-file-[0-9a-f]{8}$/);
    expect(id2).toMatch(/^cs201-file-[0-9a-f]{8}$/);
    expect(id1).not.toBe(id2);
  });

  it('rekeys all chapter/lesson IDs, returns idMap, remaps chapter & lesson prereqs, and preserves file IDs', () => {
    const draft: CourseTree = {
      slug: 'math201-linear-algebra',
      code: 'MATH201',
      title: 'Linear Algebra',
      department: 'Mathematics',
      description: 'Vectors and matrices.',
      chapters: [
        {
          id: 'old-ch-1',
          order: 1,
          title: '1. Vectors',
          description: 'Intro to vectors',
          prerequisites: ['old-ch-1', 'deleted-chapter'],
          resources: [
            {
              title: 'Chapter Notes',
              kind: 'document',
              file: {
                id: 'legacy-file-1234abcd',
                name: 'notes.pdf',
                mimeType: 'application/pdf',
                sizeBytes: 512,
              },
            },
          ],
          lessons: [
            {
              id: 'old-l1',
              title: 'Dot Products',
              summary: 'Inner products',
              resources: [
                {
                  title: 'Slides',
                  kind: 'slides',
                  file: {
                    id: 'legacy-file-99887766',
                    name: 'slides.pdf',
                    mimeType: 'application/pdf',
                    sizeBytes: 1024,
                  },
                },
              ],
            },
            {
              id: 'old-l2',
              title: 'Orthogonality',
              summary: 'Right angles',
              prerequisites: ['old-l1', 'old-l2', 'deleted-lesson'],
              resources: [],
            },
          ],
        },
        {
          id: 'old-ch-2',
          order: 2,
          title: '2. Capstone Project',
          description: 'Direct milestone chapter depending on ch1 and lesson 1',
          prerequisites: ['old-ch-1', 'old-l1', 'missing-ref'],
          lessons: [],
        },
      ],
    };

    const { course: rekeyed, idMap } = rekeyCourseContentIdsWithMap(draft);
    expect(rekeyed.chapters[0].id).toBe('math201-ch1-vectors');
    expect(rekeyed.chapters[0].lessons[0].id).toBe('math201-ch1-l1-dot-products');
    expect(rekeyed.chapters[0].lessons[1].id).toBe('math201-ch1-l2-orthogonality');
    expect(rekeyed.chapters[1].id).toBe('math201-ch2-capstone-project');

    expect(idMap.get('old-ch-1')).toBe('math201-ch1-vectors');
    expect(idMap.get('old-ch-2')).toBe('math201-ch2-capstone-project');
    expect(idMap.get('old-l1')).toBe('math201-ch1-l1-dot-products');
    expect(idMap.get('old-l2')).toBe('math201-ch1-l2-orthogonality');

    // Self-refs and dangling refs dropped; valid chapter & lesson prereqs remapped
    expect(rekeyed.chapters[0].prerequisites).toBeUndefined();
    expect(rekeyed.chapters[0].lessons[1].prerequisites).toEqual(['math201-ch1-l1-dot-products']);
    expect(rekeyed.chapters[1].prerequisites).toEqual([
      'math201-ch1-vectors',
      'math201-ch1-l1-dot-products',
    ]);

    // File IDs are never modified
    expect(rekeyed.chapters[0].resources?.[0].file?.id).toBe('legacy-file-1234abcd');
    expect(rekeyed.chapters[0].lessons[0].resources[0].file?.id).toBe('legacy-file-99887766');

    // Wrapper returns the same course and passes strict schema
    expect(rekeyCourseContentIds(draft)).toEqual(rekeyed);
    expect(() => parseCourseTree(rekeyed)).not.toThrow();
  });

  it('rekeys spine, spine-child, chapter, and lesson supplements and remaps prerequisites', () => {
    const draft: CourseTree = {
      slug: 'cs301-systems',
      code: 'CS301',
      title: 'Systems',
      department: 'Computer Science',
      description: 'Systems course.',
      chapters: [
        {
          id: 'c1',
          order: 1,
          title: '1. Memory',
          description: 'Memory chapter',
          lessons: [
            {
              id: 'l1',
              title: 'Paging',
              summary: 'Paging summary',
              resources: [],
              supplements: [
                {
                  id: 'old-ln1',
                  title: 'Page Table Ref',
                  summary: 'Ref summary',
                  prerequisites: ['old-chn1'],
                  resources: [],
                },
              ],
            },
          ],
          supplements: [
            {
              id: 'old-chn1',
              title: 'Lab Guidelines',
              summary: 'Guidelines',
              resources: [],
            },
          ],
        },
      ],
      supplements: [
        {
          id: 'old-sn1',
          title: 'Midterm Review',
          summary: 'Spine summary',
          afterChapterOrder: 1,
          prerequisites: ['c1'],
          resources: [],
          children: [
            {
              id: 'old-scn1',
              title: 'Practice Set',
              summary: 'Child summary',
              prerequisites: ['old-sn1'],
              resources: [],
            },
          ],
        },
      ],
    };

    const { course: rekeyed, idMap } = rekeyCourseContentIdsWithMap(draft);
    expect(rekeyed.chapters[0].supplements?.[0].id).toBe('cs301-ch1-s1-lab-guidelines');
    expect(rekeyed.chapters[0].lessons[0].supplements?.[0].id).toBe(
      'cs301-ch1-l1-s1-page-table-ref'
    );
    expect(rekeyed.chapters[0].lessons[0].supplements?.[0].prerequisites).toEqual([
      'cs301-ch1-s1-lab-guidelines',
    ]);
    expect(rekeyed.supplements?.[0].id).toBe('cs301-s1-midterm-review');
    expect(rekeyed.supplements?.[0].children?.[0].id).toBe('cs301-s1-s1-practice-set');
    expect(rekeyed.supplements?.[0].children?.[0].prerequisites).toEqual([
      'cs301-s1-midterm-review',
    ]);
    expect(idMap.get('old-sn1')).toBe('cs301-s1-midterm-review');
    expect(() => parseCourseTree(rekeyed)).not.toThrow();
  });

  it('collectAllCourseItemIds and pruneCoursePrerequisites handle all 6 item levels cleanly', () => {
    const course: CourseTree = {
      slug: 'cs401-prune',
      code: 'CS401',
      title: 'Prune Test',
      department: 'CS',
      description: 'Test',
      chapters: [
        {
          id: 'ch1',
          order: 1,
          title: 'Ch1',
          description: 'D1',
          prerequisites: ['rm-1', 'keep-id'],
          supplements: [
            {
              id: 'ch1-s1',
              title: 'Ch1 Sup',
              summary: 'S',
              prerequisites: ['rm-1'],
              resources: [],
            },
          ],
          lessons: [
            {
              id: 'l1',
              title: 'L1',
              summary: 'S',
              prerequisites: ['rm-1', 'rm-2'],
              resources: [],
              supplements: [
                {
                  id: 'l1-s1',
                  title: 'L1 Sup',
                  summary: 'S',
                  prerequisites: ['keep-id', 'rm-2'],
                  resources: [],
                },
              ],
            },
          ],
        },
      ],
      supplements: [
        {
          id: 's1',
          title: 'Spine1',
          summary: 'S',
          afterChapterOrder: 1,
          prerequisites: ['rm-1'],
          resources: [],
          children: [
            {
              id: 's1-c1',
              title: 'Spine1 Child',
              summary: 'S',
              prerequisites: ['rm-2', 'keep-id'],
              resources: [],
            },
          ],
        },
      ],
    };

    const allIds = collectAllCourseItemIds(course);
    expect(Array.from(allIds).sort()).toEqual([
      'ch1',
      'ch1-s1',
      'l1',
      'l1-s1',
      's1',
      's1-c1',
    ]);

    const pruned = pruneCoursePrerequisites(course, new Set(['rm-1', 'rm-2']));
    expect(pruned.chapters[0].prerequisites).toEqual(['keep-id']);
    expect(pruned.chapters[0].supplements?.[0].prerequisites).toBeUndefined();
    expect(pruned.chapters[0].lessons[0].prerequisites).toBeUndefined();
    expect(pruned.chapters[0].lessons[0].supplements?.[0].prerequisites).toEqual(['keep-id']);
    expect(pruned.supplements?.[0].prerequisites).toBeUndefined();
    expect(pruned.supplements?.[0].children?.[0].prerequisites).toEqual(['keep-id']);
  });

  it('handles title-stripping collisions in deriveChapterId/deriveLessonId and punctuation-only course codes', () => {
    expect(deriveCoursePrefix('!!!')).toBe('course');
    expect(deriveCourseSlug('!!!', '')).toBe('course');
    expect(deriveCourseSlug('!!!', 'Study Guide')).toBe('course-study-guide');

    const chIds = new Set<string>();
    expect(deriveChapterId('CS201', 1, '1. Intro', chIds)).toBe('cs201-ch1-intro');
    expect(deriveChapterId('CS201', 1, 'Ch 1: Intro', chIds)).toBe('cs201-ch1-intro-2');
    expect(deriveChapterId('CS201', 1, 'Chapter 1 - Intro', chIds)).toBe('cs201-ch1-intro-3');

    const lIds = new Set<string>();
    expect(deriveLessonId('CS201', 1, 1, '1.1 Intro', lIds)).toBe('cs201-ch1-l1-intro');
    expect(deriveLessonId('CS201', 1, 1, 'Lesson 1: Intro', lIds)).toBe('cs201-ch1-l1-intro-2');
    expect(deriveLessonId('CS201', 1, 1, 'Ch 1 L 1: Intro', lIds)).toBe('cs201-ch1-l1-intro-3');
  });

  it('validateRawCourseReferences returns null on non-objects, missing chapters, and valid courses with supplements', () => {
    expect(validateRawCourseReferences(null)).toBeNull();
    expect(validateRawCourseReferences('not-an-object')).toBeNull();
    expect(validateRawCourseReferences([])).toBeNull();
    expect(validateRawCourseReferences({ code: 'CS101' })).toBeNull();

    const validRaw = {
      code: 'CS101',
      chapters: [
        {
          id: 'ch-1',
          lessons: [
            {
              id: 'l-1',
              prerequisites: ['ch-1'],
              supplements: [
                {
                  id: 'lsup-1',
                  prerequisites: ['l-1', 'csup-1'],
                },
              ],
            },
          ],
          supplements: [
            {
              id: 'csup-1',
              prerequisites: ['ch-1'],
            },
          ],
        },
      ],
      supplements: [
        {
          id: 'spine-1',
          prerequisites: ['ch-1'],
          children: [
            {
              id: 'spine-child-1',
              prerequisites: ['spine-1', 'lsup-1'],
            },
          ],
        },
      ],
    };

    expect(validateRawCourseReferences(validRaw)).toBeNull();
  });

  it('validateRawCourseReferences rejects duplicate raw IDs across chapters, lessons, and all 4 supplement placements', () => {
    expect(
      validateRawCourseReferences({
        chapters: [
          { id: 'dup-ch', lessons: [] },
          { id: 'dup-ch', lessons: [] },
        ],
      })
    ).toMatch(/chapters\.1\.id: Duplicate item id "dup-ch"/);

    expect(
      validateRawCourseReferences({
        chapters: [
          {
            id: 'ch-1',
            lessons: [{ id: 'dup-l' }, { id: 'dup-l' }],
          },
        ],
      })
    ).toMatch(/chapters\.0\.lessons\.1\.id: Duplicate item id "dup-l"/);

    expect(
      validateRawCourseReferences({
        chapters: [
          {
            id: 'ch-1',
            lessons: [],
            supplements: [{ id: 'ch-1' }],
          },
        ],
      })
    ).toMatch(/chapters\.0\.supplements\.0\.id: Duplicate item id "ch-1"/);

    expect(
      validateRawCourseReferences({
        chapters: [
          {
            id: 'ch-1',
            lessons: [
              {
                id: 'l-1',
                supplements: [{ id: 'l-1' }],
              },
            ],
          },
        ],
      })
    ).toMatch(/chapters\.0\.lessons\.0\.supplements\.0\.id: Duplicate item id "l-1"/);

    expect(
      validateRawCourseReferences({
        chapters: [{ id: 'ch-1', lessons: [] }],
        supplements: [{ id: 'ch-1' }],
      })
    ).toMatch(/supplements\.0\.id: Duplicate item id "ch-1"/);

    expect(
      validateRawCourseReferences({
        chapters: [{ id: 'ch-1', lessons: [] }],
        supplements: [
          {
            id: 'spine-1',
            children: [{ id: 'spine-1' }],
          },
        ],
      })
    ).toMatch(/supplements\.0\.children\.0\.id: Duplicate item id "spine-1"/);
  });

  it('validateRawCourseReferences rejects self-prerequisites and unknown/dangling prerequisites across chapters, lessons, and supplements', () => {
    // Self-prerequisites
    expect(
      validateRawCourseReferences({
        chapters: [{ id: 'ch-1', prerequisites: ['ch-1'], lessons: [] }],
      })
    ).toMatch(/chapters\.0\.prerequisites\.0: Chapter "ch-1" cannot depend on itself/);

    expect(
      validateRawCourseReferences({
        chapters: [
          {
            id: 'ch-1',
            lessons: [{ id: 'l-1', prerequisites: ['l-1'] }],
          },
        ],
      })
    ).toMatch(/chapters\.0\.lessons\.0\.prerequisites\.0: Lesson "l-1" cannot depend on itself/);

    expect(
      validateRawCourseReferences({
        chapters: [
          {
            id: 'ch-1',
            lessons: [],
            supplements: [{ id: 'csup-1', prerequisites: ['csup-1'] }],
          },
        ],
      })
    ).toMatch(/chapters\.0\.supplements\.0\.prerequisites\.0: Supplement "csup-1" cannot depend on itself/);

    expect(
      validateRawCourseReferences({
        chapters: [
          {
            id: 'ch-1',
            lessons: [
              {
                id: 'l-1',
                supplements: [{ id: 'lsup-1', prerequisites: ['lsup-1'] }],
              },
            ],
          },
        ],
      })
    ).toMatch(
      /chapters\.0\.lessons\.0\.supplements\.0\.prerequisites\.0: Supplement "lsup-1" cannot depend on itself/
    );

    expect(
      validateRawCourseReferences({
        chapters: [{ id: 'ch-1', lessons: [] }],
        supplements: [{ id: 'spine-1', prerequisites: ['spine-1'] }],
      })
    ).toMatch(/supplements\.0\.prerequisites\.0: Supplement "spine-1" cannot depend on itself/);

    expect(
      validateRawCourseReferences({
        chapters: [{ id: 'ch-1', lessons: [] }],
        supplements: [
          {
            id: 'spine-1',
            children: [{ id: 'child-1', prerequisites: ['child-1'] }],
          },
        ],
      })
    ).toMatch(
      /supplements\.0\.children\.0\.prerequisites\.0: Supplement "child-1" cannot depend on itself/
    );

    // Unknown / dangling prerequisites
    expect(
      validateRawCourseReferences({
        chapters: [{ id: 'ch-1', prerequisites: ['missing-ch'], lessons: [] }],
      })
    ).toMatch(/chapters\.0\.prerequisites\.0: Unknown prerequisite id "missing-ch"/);

    expect(
      validateRawCourseReferences({
        chapters: [
          {
            id: 'ch-1',
            lessons: [{ id: 'l-1', prerequisites: ['missing-l'] }],
          },
        ],
      })
    ).toMatch(/chapters\.0\.lessons\.0\.prerequisites\.0: Unknown prerequisite id "missing-l"/);

    expect(
      validateRawCourseReferences({
        chapters: [
          {
            id: 'ch-1',
            lessons: [],
            supplements: [{ id: 'csup-1', prerequisites: ['missing-csup'] }],
          },
        ],
      })
    ).toMatch(/chapters\.0\.supplements\.0\.prerequisites\.0: Unknown prerequisite id "missing-csup"/);

    expect(
      validateRawCourseReferences({
        chapters: [
          {
            id: 'ch-1',
            lessons: [
              {
                id: 'l-1',
                supplements: [{ id: 'lsup-1', prerequisites: ['missing-lsup'] }],
              },
            ],
          },
        ],
      })
    ).toMatch(
      /chapters\.0\.lessons\.0\.supplements\.0\.prerequisites\.0: Unknown prerequisite id "missing-lsup"/
    );

    expect(
      validateRawCourseReferences({
        chapters: [{ id: 'ch-1', lessons: [] }],
        supplements: [{ id: 'spine-1', prerequisites: ['missing-spine'] }],
      })
    ).toMatch(/supplements\.0\.prerequisites\.0: Unknown prerequisite id "missing-spine"/);

    expect(
      validateRawCourseReferences({
        chapters: [{ id: 'ch-1', lessons: [] }],
        supplements: [
          {
            id: 'spine-1',
            children: [{ id: 'child-1', prerequisites: ['missing-child'] }],
          },
        ],
      })
    ).toMatch(
      /supplements\.0\.children\.0\.prerequisites\.0: Unknown prerequisite id "missing-child"/
    );
  });
});
