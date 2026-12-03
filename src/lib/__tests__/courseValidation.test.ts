import { describe, expect, it } from 'vitest';
import {
  YEAR_VALIDATION_ERROR,
  buildCollapsedChaptersMap,
  createBlankCourse,
  validateCourseDraft,
  validateYearInput,
} from '@/lib/courseValidation';
import type { CourseTree } from '@/types/course';

function makeValidDraft(): CourseTree {
  return createBlankCourse();
}

describe('courseValidation', () => {
  it('createBlankCourse returns a valid starter course and buildCollapsedChaptersMap marks all chapters collapsed', () => {
    const blank = createBlankCourse();
    expect(blank.code).toBe('CS101');
    expect(blank.slug).toBe('cs101-new-college-course');
    expect(blank.chapters).toHaveLength(1);
    expect(blank.chapters[0].lessons).toHaveLength(1);

    const validation = validateCourseDraft(blank, null, []);
    expect(validation.firstErrorMsg).toBeNull();
    expect(validation.fieldErrors).toEqual({});
    expect(validation.chaptersToExpand).toEqual([]);
    expect(validation.lessonsToExpand).toEqual([]);
    expect(validation.supplementsToExpand).toEqual([]);

    expect(buildCollapsedChaptersMap(blank)).toEqual({
      [blank.chapters[0].id]: true,
    });
  });

  it('validateYearInput accepts empty or 1..10 integers and rejects non-integers or out-of-range numbers', () => {
    expect(validateYearInput('')).toBeNull();
    expect(validateYearInput('  ')).toBeNull();
    expect(validateYearInput('1')).toBeNull();
    expect(validateYearInput('10')).toBeNull();
    expect(validateYearInput('0')).toBe(YEAR_VALIDATION_ERROR);
    expect(validateYearInput('11')).toBe(YEAR_VALIDATION_ERROR);
    expect(validateYearInput('2.5')).toBe(YEAR_VALIDATION_ERROR);
    expect(validateYearInput('abc')).toBe(YEAR_VALIDATION_ERROR);
  });

  it('validates metadata fields including min lengths, yearError, slug format, reserved keys, and duplicate slugs', () => {
    const emptyDraft = makeValidDraft();
    emptyDraft.code = '';
    emptyDraft.title = 'A';
    emptyDraft.department = ' ';
    emptyDraft.slug = '';
    emptyDraft.description = '   ';

    const res1 = validateCourseDraft(emptyDraft, YEAR_VALIDATION_ERROR, []);
    expect(res1.fieldErrors.code).toMatch(/Please enter a Course Code/i);
    expect(res1.fieldErrors.title).toMatch(/at least 2 characters/i);
    expect(res1.fieldErrors.department).toMatch(/Please enter a Department/i);
    expect(res1.fieldErrors.year).toBe(`Course Metadata: ${YEAR_VALIDATION_ERROR}`);
    expect(res1.fieldErrors.slug).toMatch(/Please enter a URL Slug/i);
    expect(res1.fieldErrors.description).toMatch(/Please enter a Course Description/i);
    expect(res1.firstErrorMsg).toBe(res1.fieldErrors.code);

    const badSlugDraft = makeValidDraft();
    badSlugDraft.code = 'A';
    badSlugDraft.department = 'X';
    badSlugDraft.slug = 'Bad_Slug!';
    const res2 = validateCourseDraft(badSlugDraft, null, []);
    expect(res2.fieldErrors.code).toMatch(/at least 2 characters/i);
    expect(res2.fieldErrors.department).toMatch(/at least 2 characters/i);
    expect(res2.fieldErrors.slug).toMatch(/lowercase letters, numbers, and hyphens/i);

    const reservedSlugDraft = makeValidDraft();
    reservedSlugDraft.slug = 'constructor';
    const res3 = validateCourseDraft(reservedSlugDraft, null, []);
    expect(res3.fieldErrors.slug).toMatch(/reserved prototype key/i);

    const dupSlugDraft = makeValidDraft();
    const res4 = validateCourseDraft(dupSlugDraft, null, [dupSlugDraft.slug]);
    expect(res4.fieldErrors.slug).toMatch(/already exists/i);
  });

  it('validates chapter fields, inverted weekRange, and chapter/lesson resource rules', () => {
    const draft = makeValidDraft();
    const ch = draft.chapters[0];
    const lesson = ch.lessons[0];

    ch.title = '';
    ch.description = '';
    ch.weekRange = 'Week 5-2';
    ch.resources = [{ title: 'Syllabus', kind: 'document' }];
    lesson.title = '';
    lesson.summary = '';
    lesson.resources = [
      { title: '', kind: 'document', url: 'https://example.com' },
      { title: 'Quiz', kind: 'exam' },
      { title: 'Bad Link', kind: 'video', url: 'javascript:alert(1)' },
      {
        title: 'Empty Assessment',
        kind: 'assignment',
        assessment: { mode: 'assignment', questions: [] },
      },
    ];

    const res = validateCourseDraft(draft, null, []);
    expect(res.fieldErrors['chapters.0.title']).toMatch(/Chapter Title/i);
    expect(res.fieldErrors['chapters.0.description']).toMatch(/Chapter Description/i);
    expect(res.fieldErrors['chapters.0.weekRange']).toMatch(/To week must be greater than or equal to From week/i);
    expect(res.fieldErrors['chapters.0.resources.0']).toMatch(/enter a valid URL.*or upload a file/i);
    expect(res.fieldErrors['chapters.0.lessons.0.title']).toMatch(/Sub-Lesson Title/i);
    expect(res.fieldErrors['chapters.0.lessons.0.summary']).toMatch(/Sub-Lesson Summary/i);
    expect(res.fieldErrors['chapters.0.lessons.0.resources.0']).toMatch(/enter a title for this material/i);
    expect(res.fieldErrors['chapters.0.lessons.0.resources.1']).toMatch(/configure an interactive assessment/i);
    expect(res.fieldErrors['chapters.0.lessons.0.resources.2']).toMatch(/starting with http:\/\/ or https:\/\//i);
    expect(res.fieldErrors['chapters.0.lessons.0.resources.3']).toMatch(/at least one question/i);
    expect(res.chaptersToExpand).toEqual([ch.id]);
    expect(res.lessonsToExpand).toEqual([lesson.id]);
  });

  it('validates supplement fields (link, date, empty label/value) and populates expansion arrays across all 4 placements', () => {
    const draft = makeValidDraft();
    const ch = draft.chapters[0];
    const lesson = ch.lessons[0];

    lesson.supplements = [
      {
        id: 'cs101-ch1-l1-s1-lesson-sup',
        title: '',
        summary: 'Valid summary',
        customFields: [
          { label: '', type: 'text', value: '' },
          { label: 'Reference', type: 'link', value: 'ftp://bad.example.com' },
          { label: 'Due', type: 'date', value: '31/02/2026' },
        ],
        resources: [],
      },
    ];
    ch.supplements = [
      {
        id: 'cs101-ch1-s1-chapter-sup',
        title: 'Chapter Sup',
        summary: '',
        resources: [{ title: 'Note', kind: 'document', url: 'not-a-url' }],
      },
    ];
    draft.supplements = [
      {
        id: 'cs101-s1-spine-sup',
        title: 'Spine Sup',
        summary: 'Summary',
        afterChapterOrder: 1,
        resources: [],
        children: [
          {
            id: 'cs101-s1-s1-child-sup',
            title: 'Child Sup',
            summary: 'Child summary',
            resources: [{ title: 'Child File', kind: 'document' }],
          },
        ],
      },
    ];

    const res = validateCourseDraft(draft, null, []);
    expect(res.fieldErrors['chapters.0.lessons.0.supplements.0.title']).toMatch(/Supplement Title/i);
    expect(res.fieldErrors['chapters.0.lessons.0.supplements.0.customFields.0.label']).toMatch(/field label/i);
    expect(res.fieldErrors['chapters.0.lessons.0.supplements.0.customFields.0.value']).toMatch(/enter a value/i);
    expect(res.fieldErrors['chapters.0.lessons.0.supplements.0.customFields.1.value']).toMatch(/http:\/\/ or https:\/\//i);
    expect(res.fieldErrors['chapters.0.lessons.0.supplements.0.customFields.2.value']).toMatch(/DD\/MM\/YYYY/i);
    expect(res.fieldErrors['chapters.0.supplements.0.summary']).toMatch(/Supplement Summary/i);
    expect(res.fieldErrors['chapters.0.supplements.0.resources.0']).toMatch(/http:\/\/ or https:\/\//i);
    expect(res.fieldErrors['supplements.0.children.0.resources.0']).toMatch(/enter a valid URL/i);

    expect(res.chaptersToExpand).toEqual([ch.id]);
    expect(res.lessonsToExpand).toEqual([lesson.id]);
    expect(res.supplementsToExpand).toEqual([
      'cs101-ch1-l1-s1-lesson-sup',
      'cs101-ch1-s1-chapter-sup',
      'cs101-s1-spine-sup',
      'cs101-s1-s1-child-sup',
    ]);
  });
});
