import type { CourseExportEnvelope } from '@/lib/courseExchange';
import { buildZipAttachmentPath, createCourseZipBlob } from '@/lib/courseZip';
import type { AssessmentExportEnvelope } from '@/lib/assessmentExchange';
import type { ProgressState } from '@/lib/storage/types';
import type { Chapter, CourseTree, SpineSupplement } from '@/types/course';

function prefixFromCode(code: string): string {
  const cleaned = code.toLowerCase().replace(/[^a-z0-9]+/g, '');
  return cleaned || 'course';
}

export interface CourseExportOverrides {
  slug?: string;
  code?: string;
  title?: string;
  department?: string;
  year?: number;
  semester?: 1 | 2;
  credits?: number;
  description?: string;
  chapters?: Chapter[];
  supplements?: SpineSupplement[];
  attachments?: CourseExportEnvelope['attachments'];
  exportedAt?: string;
}

export function buildValidCourseExportPayload(
  overrides?: CourseExportOverrides
): CourseExportEnvelope {
  const code = overrides?.code ?? 'E2E101';
  const prefix = prefixFromCode(code);
  const slug = overrides?.slug ?? `${prefix}-portable-course`;

  const defaultChapters: Chapter[] = [
    {
      id: `${prefix}-ch1-foundations`,
      order: 1,
      title: '1. Foundations',
      weekRange: 'Week 1-2',
      description: 'Core introductory topics and setup.',
      notes: 'Review the syllabus notes before starting Chapter 2.',
      resources: [
        {
          title: 'Course Syllabus Guide',
          kind: 'document',
          recommended: true,
          url: 'https://example.org/e2e101/syllabus',
        },
      ],
      lessons: [
        {
          id: `${prefix}-ch1-l1-getting-started`,
          title: 'Getting Started',
          summary: 'Understand core workflows and key terms.',
          side: 'left',
          resources: [
            {
              title: 'Intro Reading',
              kind: 'document',
              url: 'https://example.org/e2e101/intro',
            },
          ],
        },
        {
          id: `${prefix}-ch1-l2-core-concepts`,
          title: 'Core Concepts',
          summary: 'Practice foundational definitions.',
          side: 'right',
          prerequisites: [`${prefix}-ch1-l1-getting-started`],
          resources: [
            {
              title: 'Lecture Video',
              kind: 'video',
              url: 'https://www.youtube.com/watch?v=ZA-tUyM_y7s',
            },
          ],
        },
      ],
      supplements: [
        {
          id: `${prefix}-ch1-s1-reference-sheet`,
          title: 'Reference Sheet',
          summary: 'Quick chapter reference card.',
          side: 'right',
          trackable: false,
          resources: [],
          customFields: [
            {
              label: 'Guide Link',
              value: 'https://example.org/e2e101/reference',
              type: 'link',
            },
          ],
        },
      ],
    },
    {
      id: `${prefix}-ch2-capstone`,
      order: 2,
      title: '2. Capstone',
      weekRange: 'Week 3',
      description: 'Final synthesis milestone.',
      prerequisites: [`${prefix}-ch1-foundations`],
      lessons: [],
    },
  ];

  const defaultSupplements: SpineSupplement[] = [
    {
      id: `${prefix}-s1-midterm-notes`,
      title: 'Midterm Notes',
      summary: 'Key checkpoints across chapters.',
      afterChapterOrder: 1,
      prerequisites: [`${prefix}-ch1-foundations`],
      resources: [],
      customFields: [
        {
          label: 'Exam Date',
          value: '15/12/2026',
          type: 'date',
        },
      ],
    },
  ];

  const course: CourseTree = {
    slug,
    code,
    title: overrides?.title ?? 'Portable E2E Test Course',
    department: overrides?.department ?? 'Computer Science',
    year: overrides?.year ?? 1,
    semester: overrides?.semester ?? 1,
    credits: overrides?.credits ?? 3,
    description:
      overrides?.description ??
      'Reusable fixture course for validating import, export, tree navigation, and storage persistence.',
    chapters: overrides?.chapters ?? defaultChapters,
    supplements: overrides?.supplements ?? defaultSupplements,
  };

  return {
    format: 'college-course-tree',
    version: 2,
    exportedAt: overrides?.exportedAt ?? '2026-11-29T00:00:00.000Z',
    course,
    ...(overrides?.attachments ? { attachments: overrides.attachments } : {}),
  };
}

export async function buildCourseZipWithTwoAttachmentsFile(): Promise<File> {
  const code = 'ATT201';
  const prefix = prefixFromCode(code);
  const firstText = 'First attachment plain text content for E2E import test.';
  const secondText = 'Second attachment plain text content for E2E rollback test.';

  const firstId = `${prefix}-file-00000001`;
  const secondId = `${prefix}-file-00000002`;
  const firstPath = buildZipAttachmentPath(firstId, 'notes-one.txt');
  const secondPath = buildZipAttachmentPath(secondId, 'notes-two.txt');

  const envelope: CourseExportEnvelope = {
    format: 'college-course-tree',
    version: 2,
    exportedAt: '2026-11-29T00:00:00.000Z',
    course: {
      slug: `${prefix}-two-attachments`,
      code,
      title: 'Course With Two Attachments',
      department: 'Computer Science',
      year: 2,
      semester: 1,
      credits: 3,
      description: 'Fixture with two uploaded attachments for testing atomic rollback on import.',
      chapters: [
        {
          id: `${prefix}-ch1-materials`,
          order: 1,
          title: '1. Attached Materials',
          description: 'Contains two embedded file attachments.',
          lessons: [
            {
              id: `${prefix}-ch1-l1-files`,
              title: 'Dual Attachment Lesson',
              summary: 'Exercises multi-attachment IndexedDB writes.',
              side: 'left',
              resources: [
                {
                  title: 'Attachment One',
                  kind: 'document',
                  file: {
                    id: firstId,
                    name: 'notes-one.txt',
                    mimeType: 'text/plain',
                    sizeBytes: firstText.length,
                  },
                },
                {
                  title: 'Attachment Two',
                  kind: 'document',
                  file: {
                    id: secondId,
                    name: 'notes-two.txt',
                    mimeType: 'text/plain',
                    sizeBytes: secondText.length,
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
        id: firstId,
        name: 'notes-one.txt',
        mimeType: 'text/plain',
        sizeBytes: firstText.length,
        path: firstPath,
      },
      {
        id: secondId,
        name: 'notes-two.txt',
        mimeType: 'text/plain',
        sizeBytes: secondText.length,
        path: secondPath,
      },
    ],
  };

  const zipBlob = await createCourseZipBlob(JSON.stringify(envelope), [
    { path: firstPath, blob: new Blob([firstText], { type: 'text/plain' }) },
    { path: secondPath, blob: new Blob([secondText], { type: 'text/plain' }) },
  ]);

  return new File([zipBlob], `${prefix}-two-attachments.course.zip`, {
    type: 'application/zip',
  });
}

export function buildValidAssessmentExportPayload(
  overrides?: Partial<AssessmentExportEnvelope>
): AssessmentExportEnvelope {
  return {
    format: 'college-assessment',
    version: 1,
    exportedAt: overrides?.exportedAt ?? '2026-11-29T00:00:00.000Z',
    title: overrides?.title ?? 'E2E Practice Assessment',
    kind: overrides?.kind ?? 'exam',
    assessment: overrides?.assessment ?? {
      mode: 'exam',
      instructions:
        'Evaluate each expression carefully. Inline math $O(n \\log n)$ and display $$T(n) = 2T(n/2) + n$$.',
      timeLimitMinutes: 15,
      passingScorePercent: 70,
      shuffleQuestions: false,
      questions: [
        {
          id: 'e2e-q1-complexity',
          type: 'mcq',
          header: {
            text: 'What is the tight bound for $$T(n) = 2T(n/2) + n$$?',
          },
          options: ['$\\Theta(n)$', '$\\Theta(n \\log n)$', '$\\Theta(n^2)$'],
          correctIndices: [1],
          points: 2,
          hint: 'Apply Master Theorem Case 2.',
          explanation: 'Case 2 gives $\\Theta(n \\log n)$.',
        },
        {
          id: 'e2e-q2-exponent',
          type: 'short-answer',
          header: {
            text: 'For $T(n) = 4T(n/2) + n$, what exponent $c$ gives $\\Theta(n^c)$?',
          },
          acceptedAnswers: ['2'],
          caseSensitive: false,
          points: 1,
          explanation: 'Since $\\log_2 4 = 2$, $c = 2$.',
        },
      ],
    },
    ...(overrides?.attachments ? { attachments: overrides.attachments } : {}),
  };
}

export function buildValidProgressBackupPayload(
  overrides?: Partial<ProgressState>
): ProgressState {
  return {
    version: 1,
    statuses: overrides?.statuses ?? {
      'e2e101-portable-course': {
        'e2e101-ch1-l1-getting-started': 'done',
        'e2e101-ch1-l2-core-concepts': 'learning',
      },
    },
    bookmarks: overrides?.bookmarks ?? ['e2e101-portable-course'],
    ...(overrides?.assessmentScores ? { assessmentScores: overrides.assessmentScores } : {}),
  };
}

export function buildPrototypeAttackCourseJson(slug: 'constructor' | 'prototype'): string {
  const payload = buildValidCourseExportPayload({
    slug,
    code: 'SEC501',
    title: `Prototype Attack Course (${slug})`,
  });
  return JSON.stringify(payload);
}

export function buildPrototypeAttackProgressJson(
  key: '__proto__' | 'constructor' | 'prototype'
): string {
  const escapedKey = JSON.stringify(key);
  return `{"version":1,"statuses":{${escapedKey}:{"sec501-ch1-l1-intro":"done"}},"bookmarks":[]}`;
}
