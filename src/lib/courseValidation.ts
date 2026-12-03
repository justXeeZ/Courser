import {
  deriveChapterId,
  deriveCourseSlug,
  deriveLessonId,
  formatChapterPositionTag,
  formatChapterSupplementTag,
  formatLessonPositionTag,
  formatLessonSupplementTag,
  formatSpineChildSupplementTag,
  formatSpineSupplementTag,
} from '@/lib/courseIds';
import { isValidDmyDate } from '@/lib/dateValidation';
import { isSafeHttpUrl } from '@/lib/materialValidation';
import type { EditorBreadcrumbSegment } from '@/components/editor/EditorStickyBar';
import {
  isReservedPrototypeKey,
  type Chapter,
  type CourseTree,
  type LessonResource,
  type SubLesson,
  type Supplement,
} from '@/types/course';

export const YEAR_VALIDATION_ERROR = 'Year must be an integer from 1 to 10.';

export function validateYearInput(yearInput: string): string | null {
  const trimmed = yearInput.trim();
  if (!trimmed) return null;
  const parsed = Number(trimmed);
  if (!Number.isInteger(parsed) || parsed < 1 || parsed > 10) {
    return YEAR_VALIDATION_ERROR;
  }
  return null;
}

export function isChapterPopulated(chapter: Chapter): boolean {
  return (
    chapter.lessons.length > 0 ||
    (chapter.supplements?.length ?? 0) > 0 ||
    (chapter.resources?.length ?? 0) > 0 ||
    Boolean(chapter.notes?.trim())
  );
}

export function isLessonPopulated(lesson: SubLesson): boolean {
  return (
    (lesson.supplements?.length ?? 0) > 0 ||
    lesson.resources.length > 0 ||
    Boolean(lesson.notes?.trim())
  );
}

export function createBlankCourse(): CourseTree {
  const code = 'CS101';
  const title = 'New College Course';
  return {
    slug: deriveCourseSlug(code, title),
    code,
    title,
    department: 'Preparatory',
    year: undefined,
    semester: undefined,
    credits: undefined,
    description: 'Course overview and learning outcomes.',
    chapters: [
      {
        id: deriveChapterId(code, 1, '1. Foundations'),
        order: 1,
        title: '1. Foundations',
        weekRange: undefined,
        description: 'Core introductory concepts for this course.',
        lessons: [
          {
            id: deriveLessonId(code, 1, 1, 'Course Introduction'),
            title: 'Course Introduction',
            summary: 'Key terminology, setup, and roadmap for the semester.',
            resources: [],
          },
        ],
      },
    ],
  };
}

export function buildCollapsedChaptersMap(course: CourseTree): Record<string, boolean> {
  return Object.fromEntries(course.chapters.map((ch) => [ch.id, true]));
}

export function buildEditorBreadcrumbs(
  draft: CourseTree,
  focusedChapterId: string | null,
  focusedLessonId: string | null,
  focusedSupplementId: string | null
): EditorBreadcrumbSegment[] {
  const segments: EditorBreadcrumbSegment[] = [];
  if (focusedChapterId) {
    const cIdx = draft.chapters.findIndex((c) => c.id === focusedChapterId);
    if (cIdx === -1) return segments;
    const ch = draft.chapters[cIdx];
    segments.push({ accent: 'amber', tag: formatChapterPositionTag(cIdx + 1), title: ch.title || 'Untitled Chapter' });
    if (focusedLessonId) {
      const lIdx = ch.lessons.findIndex((l) => l.id === focusedLessonId);
      if (lIdx !== -1) {
        const lesson = ch.lessons[lIdx];
        segments.push({ accent: 'peach', tag: formatLessonPositionTag(cIdx + 1, lIdx + 1), title: lesson.title || 'Untitled Lesson' });
        if (focusedSupplementId) {
          const lessonSups = lesson.supplements ?? [];
          const supIdx = lessonSups.findIndex((s) => s.id === focusedSupplementId);
          const sup = supIdx !== -1 ? lessonSups[supIdx] : undefined;
          if (sup) segments.push({ accent: 'teal', tag: formatLessonSupplementTag(cIdx + 1, lIdx + 1, supIdx + 1), title: sup.title || 'Untitled Supplement' });
        }
      }
    } else if (focusedSupplementId) {
      const chapterSups = ch.supplements ?? [];
      const supIdx = chapterSups.findIndex((s) => s.id === focusedSupplementId);
      const sup = supIdx !== -1 ? chapterSups[supIdx] : undefined;
      if (sup) segments.push({ accent: 'teal', tag: formatChapterSupplementTag(cIdx + 1, supIdx + 1), title: sup.title || 'Untitled Supplement' });
    }
    return segments;
  }
  if (focusedSupplementId) {
    const spineList = draft.supplements ?? [];
    for (let supIdx = 0; supIdx < spineList.length; supIdx++) {
      const spineSup = spineList[supIdx];
      if (spineSup.id === focusedSupplementId) {
        segments.push({ accent: 'teal', tag: formatSpineSupplementTag(supIdx + 1), title: spineSup.title || 'Untitled Supplement' });
        return segments;
      }
      const children = spineSup.children ?? [];
      const cIdx = children.findIndex((c) => c.id === focusedSupplementId);
      const child = cIdx !== -1 ? children[cIdx] : undefined;
      if (child) {
        segments.push({ accent: 'teal', tag: formatSpineSupplementTag(supIdx + 1), title: spineSup.title || 'Untitled Supplement' });
        segments.push({ accent: 'teal', tag: formatSpineChildSupplementTag(supIdx + 1, cIdx + 1), title: child.title || 'Untitled Supplement' });
        return segments;
      }
    }
  }
  return segments;
}

export interface ValidationResult {
  fieldErrors: Record<string, string>;
  firstErrorMsg: string | null;
  chaptersToExpand: string[];
  lessonsToExpand: string[];
  supplementsToExpand: string[];
}

type RecordErrorFn = (
  key: string,
  msg: string,
  expandLessonId?: string,
  expandChapterId?: string,
  expandSupplementIds?: string[]
) => void;

function validateResource(
  res: LessonResource,
  rIdx: number,
  locationLabel: string,
  keyPrefix: string,
  recordError: RecordErrorFn,
  expandLessonId?: string,
  expandChapterId?: string,
  expandSupplementIds: string[] = []
) {
  const matNum = rIdx + 1;
  const matTitle = res.title.trim();
  const matLabel = matTitle ? `Material #${matNum} ("${matTitle}")` : `Material #${matNum}`;
  const errKey = `${keyPrefix}.${rIdx}`;

  if (!matTitle) {
    recordError(errKey, `${locationLabel}, Material #${matNum}: Please enter a title for this material.`, expandLessonId, expandChapterId, expandSupplementIds);
    return;
  }

  const hasUrl = Boolean(res.url && res.url.trim().length > 0);
  const hasFile = Boolean(res.file);
  const hasAssessment = Boolean(res.assessment);
  if (Number(hasUrl) + Number(hasFile) + Number(hasAssessment) === 0) {
    const hint =
      res.kind === 'exam' || res.kind === 'assignment'
        ? 'Please enter a valid URL (https://...), upload a file, or configure an interactive assessment.'
        : 'Please enter a valid URL (https://...) or upload a file.';
    recordError(errKey, `${locationLabel}, ${matLabel}: ${hint}`, expandLessonId, expandChapterId, expandSupplementIds);
    return;
  }

  if (hasUrl && !isSafeHttpUrl(res.url)) {
    recordError(errKey, `${locationLabel}, ${matLabel}: Please enter a valid URL starting with http:// or https://.`, expandLessonId, expandChapterId, expandSupplementIds);
    return;
  }

  if (res.assessment && res.assessment.questions.length === 0) {
    recordError(errKey, `${locationLabel}, ${matLabel}: Interactive assessment must contain at least one question.`, expandLessonId, expandChapterId, expandSupplementIds);
  }
}

function validateSupplementFields(
  sup: Supplement,
  supLabel: string,
  supPrefix: string,
  recordError: RecordErrorFn,
  expandLessonId?: string,
  expandChapterId?: string,
  expandSupIds: string[] = [sup.id]
) {
  (sup.customFields ?? []).forEach((field, fIdx) => {
    const fieldNum = fIdx + 1;
    const fLabel = field.label.trim();
    const fieldDesc = fLabel ? `Custom Field #${fieldNum} ("${fLabel}")` : `Custom Field #${fieldNum}`;
    if (!fLabel) {
      recordError(`${supPrefix}.customFields.${fIdx}.label`, `${supLabel}, Custom Field #${fieldNum}: Please enter a field label.`, expandLessonId, expandChapterId, expandSupIds);
    }
    const fVal = field.value.trim();
    if (!fVal) {
      recordError(`${supPrefix}.customFields.${fIdx}.value`, `${supLabel}, ${fieldDesc}: Please enter a value.`, expandLessonId, expandChapterId, expandSupIds);
    } else if (field.type === 'link' && !isSafeHttpUrl(fVal)) {
      recordError(`${supPrefix}.customFields.${fIdx}.value`, `${supLabel}, ${fieldDesc}: Please enter a valid URL starting with http:// or https://.`, expandLessonId, expandChapterId, expandSupIds);
    } else if (field.type === 'date' && !isValidDmyDate(fVal)) {
      recordError(`${supPrefix}.customFields.${fIdx}.value`, `${supLabel}, ${fieldDesc}: Please enter a valid date in DD/MM/YYYY format.`, expandLessonId, expandChapterId, expandSupIds);
    }
  });
}

function validateSupplement(
  sup: Supplement,
  supTag: string,
  supPrefix: string,
  recordError: RecordErrorFn,
  expandLessonId?: string,
  expandChapterId?: string,
  expandSupIds: string[] = [sup.id]
) {
  const supTitle = sup.title.trim();
  const supLabel = supTitle ? `${supTag} ("${supTitle}")` : supTag;
  if (!supTitle) {
    recordError(`${supPrefix}.title`, `${supTag}: Please enter a Supplement Title.`, expandLessonId, expandChapterId, expandSupIds);
  }
  if (!sup.summary.trim()) {
    recordError(`${supPrefix}.summary`, `${supLabel}: Please enter a Supplement Summary.`, expandLessonId, expandChapterId, expandSupIds);
  }
  validateSupplementFields(sup, supLabel, supPrefix, recordError, expandLessonId, expandChapterId, expandSupIds);
  (sup.resources ?? []).forEach((res, rIdx) => {
    validateResource(res, rIdx, supLabel, `${supPrefix}.resources`, recordError, expandLessonId, expandChapterId, expandSupIds);
  });
}

export function validateCourseDraft(
  draft: CourseTree,
  yearError: string | null,
  otherSlugs: string[] = []
): ValidationResult {
  const fieldErrors: Record<string, string> = {};
  const chaptersToExpand: string[] = [];
  const lessonsToExpand: string[] = [];
  const supplementsToExpand: string[] = [];
  let firstErrorMsg: string | null = null;

  const recordError: RecordErrorFn = (key, msg, expandLessonId, expandChapterId, expandSupplementIds = []) => {
    if (!fieldErrors[key]) fieldErrors[key] = msg;
    if (!firstErrorMsg) firstErrorMsg = msg;
    if (expandChapterId && !chaptersToExpand.includes(expandChapterId)) chaptersToExpand.push(expandChapterId);
    if (expandLessonId && !lessonsToExpand.includes(expandLessonId)) lessonsToExpand.push(expandLessonId);
    for (const sid of expandSupplementIds) {
      if (sid && !supplementsToExpand.includes(sid)) supplementsToExpand.push(sid);
    }
  };

  const codeTrimmed = draft.code.trim();
  if (!codeTrimmed) recordError('code', 'Course Metadata: Please enter a Course Code.');
  else if (codeTrimmed.length < 2) recordError('code', 'Course Metadata: Course Code must be at least 2 characters.');

  const titleTrimmed = draft.title.trim();
  if (!titleTrimmed) recordError('title', 'Course Metadata: Please enter a Course Title.');
  else if (titleTrimmed.length < 2) recordError('title', 'Course Metadata: Course Title must be at least 2 characters.');

  const deptTrimmed = draft.department.trim();
  if (!deptTrimmed) recordError('department', 'Course Metadata: Please enter a Department.');
  else if (deptTrimmed.length < 2) recordError('department', 'Course Metadata: Department must be at least 2 characters.');

  if (yearError) recordError('year', `Course Metadata: ${yearError}`);

  const slugTrimmed = draft.slug.trim();
  if (!slugTrimmed) recordError('slug', 'Course Metadata: Please enter a URL Slug.');
  else if (!/^[a-z0-9-]+$/.test(slugTrimmed)) recordError('slug', 'Course Metadata: URL Slug must contain only lowercase letters, numbers, and hyphens.');
  else if (isReservedPrototypeKey(slugTrimmed)) recordError('slug', 'Course Metadata: URL Slug cannot use a reserved prototype key.');
  else if (otherSlugs.includes(slugTrimmed)) recordError('slug', `Course Metadata: A course with slug "${slugTrimmed}" already exists.`);

  if (!draft.description.trim()) recordError('description', 'Course Metadata: Please enter a Course Description.');

  draft.chapters.forEach((chapter, cIdx) => {
    const chOrder = cIdx + 1;
    const chTag = formatChapterPositionTag(chOrder);
    const chTitle = chapter.title.trim();
    const chLabel = chTitle ? `${chTag} ("${chTitle}")` : chTag;
    const chPrefix = `chapters.${cIdx}`;

    if (!chTitle) recordError(`${chPrefix}.title`, `${chTag}: Please enter a Chapter Title.`, undefined, chapter.id);
    if (!chapter.description.trim()) recordError(`${chPrefix}.description`, `${chLabel}: Please enter a Chapter Description.`, undefined, chapter.id);
    if (chapter.weekRange) {
      const rangeMatch = /^Week\s+(\d+)\s*-\s*(\d+)$/i.exec(chapter.weekRange.trim());
      if (rangeMatch && Number(rangeMatch[2]) < Number(rangeMatch[1])) {
        recordError(`${chPrefix}.weekRange`, `${chLabel}: To week must be greater than or equal to From week.`, undefined, chapter.id);
      }
    }

    (chapter.resources ?? []).forEach((res, rIdx) =>
      validateResource(res, rIdx, chLabel, `${chPrefix}.resources`, recordError, undefined, chapter.id)
    );

    chapter.lessons.forEach((lesson, lIdx) => {
      const lOrder = lIdx + 1;
      const lTag = formatLessonPositionTag(chOrder, lOrder);
      const lTitle = lesson.title.trim();
      const lLabel = lTitle ? `${lTag} ("${lTitle}")` : lTag;
      const lPrefix = `${chPrefix}.lessons.${lIdx}`;

      if (!lTitle) recordError(`${lPrefix}.title`, `${lTag}: Please enter a Sub-Lesson Title.`, lesson.id, chapter.id);
      if (!lesson.summary.trim()) recordError(`${lPrefix}.summary`, `${lLabel}: Please enter a Sub-Lesson Summary.`, lesson.id, chapter.id);

      lesson.resources.forEach((res, rIdx) =>
        validateResource(res, rIdx, lLabel, `${lPrefix}.resources`, recordError, lesson.id, chapter.id)
      );
      (lesson.supplements ?? []).forEach((sup, supIdx) =>
        validateSupplement(sup, formatLessonSupplementTag(chOrder, lOrder, supIdx + 1), `${lPrefix}.supplements.${supIdx}`, recordError, lesson.id, chapter.id, [sup.id])
      );
    });

    (chapter.supplements ?? []).forEach((sup, supIdx) =>
      validateSupplement(sup, formatChapterSupplementTag(chOrder, supIdx + 1), `${chPrefix}.supplements.${supIdx}`, recordError, undefined, chapter.id, [sup.id])
    );
  });

  (draft.supplements ?? []).forEach((spineSup, supIdx) => {
    const supPrefix = `supplements.${supIdx}`;
    validateSupplement(spineSup, formatSpineSupplementTag(supIdx + 1), supPrefix, recordError, undefined, undefined, [spineSup.id]);
    (spineSup.children ?? []).forEach((child, cIdx) =>
      validateSupplement(child, formatSpineChildSupplementTag(supIdx + 1, cIdx + 1), `${supPrefix}.children.${cIdx}`, recordError, undefined, undefined, [spineSup.id, child.id])
    );
  });

  return { fieldErrors, firstErrorMsg, chaptersToExpand, lessonsToExpand, supplementsToExpand };
}
