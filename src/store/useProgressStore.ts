import { createContext, useContext } from 'react';
import {
  PROGRESS_STORAGE_KEY,
  ProgressStateSchema,
  type AssessmentScoreRecord,
  type ProgressRecovery,
  type ProgressState,
  type StorageLike,
} from '@/lib/storage/types';
import {
  createLocalProgressRepository,
  localProgressRepository,
} from '@/lib/storage/localRepositories';
import { MAX_IMPORT_FILE_BYTES } from '@/lib/materialValidation';
import {
  isReservedPrototypeKey,
  type Chapter,
  type CourseTree,
  type LessonStatus,
  type SpineSupplement,
  type Supplement,
} from '@/types/course';
import { isLeafChapter, isSupplementTrackable } from '@/lib/courseItems';

export { PROGRESS_STORAGE_KEY };

export function getOwn<T>(record: Record<string, T> | undefined, key: string): T | undefined {
  if (!record || !Object.hasOwn(record, key)) return undefined;
  return record[key];
}

export function setOwn<T>(
  record: Record<string, T> | undefined,
  key: string,
  value: T
): Record<string, T> {
  const next: Record<string, T> = {};
  if (record) {
    for (const [k, v] of Object.entries(record)) {
      if (!isReservedPrototypeKey(k)) {
        next[k] = v;
      }
    }
  }
  if (!isReservedPrototypeKey(key)) {
    next[key] = value;
  }
  return next;
}

export function omitOwn<T>(record: Record<string, T> | undefined, key: string): Record<string, T> {
  const next: Record<string, T> = {};
  if (!record) return next;
  for (const [k, v] of Object.entries(record)) {
    if (k !== key && !isReservedPrototypeKey(k)) {
      next[k] = v;
    }
  }
  return next;
}

export function cloneSafeRecord<T>(record: Record<string, T> | undefined): Record<string, T> {
  const next: Record<string, T> = {};
  if (!record) return next;
  for (const [k, v] of Object.entries(record)) {
    if (!isReservedPrototypeKey(k)) {
      next[k] = v;
    }
  }
  return next;
}

export const SCORE_KEY_SEPARATOR = '::';

export function getAssessmentScoreKey(itemId: string, resourceTitle: string): string {
  return `${itemId}${SCORE_KEY_SEPARATOR}${resourceTitle}`;
}

export interface ProgressStats {
  total: number;
  required: number;
  done: number;
  learning: number;
  skipped: number;
  todo: number;
  percentDone: number;
}

export function loadProgressState(storage?: StorageLike | null): ProgressState {
  if (storage !== undefined) {
    return createLocalProgressRepository(storage).loadProgress();
  }
  return localProgressRepository.loadProgress();
}

export function saveProgressState(
  state: ProgressState,
  storage?: StorageLike | null
): void {
  if (storage !== undefined) {
    createLocalProgressRepository(storage).saveProgress(state);
    return;
  }
  localProgressRepository.saveProgress(state);
}

export function parseImportedProgressJson(
  raw: string
): { ok: true; state: ProgressState } | { ok: false; error: string } {
  if (raw.length > MAX_IMPORT_FILE_BYTES) {
    return { ok: false, error: 'Progress backup JSON exceeds the 50 MB import size limit.' };
  }
  try {
    const parsedJson = JSON.parse(raw);
    const parsed = ProgressStateSchema.safeParse(parsedJson);
    if (!parsed.success) {
      return { ok: false, error: 'Invalid progress backup format.' };
    }
    return { ok: true, state: parsed.data };
  } catch {
    return { ok: false, error: 'Could not parse JSON file.' };
  }
}

function computeTrackableIdStats(
  ids: string[],
  courseStatuses: Record<string, LessonStatus>
): ProgressStats {
  const total = ids.length;
  let done = 0;
  let learning = 0;
  let skipped = 0;

  for (const id of ids) {
    const status = getOwn(courseStatuses, id) ?? 'todo';
    if (status === 'done') done += 1;
    else if (status === 'learning') learning += 1;
    else if (status === 'skipped') skipped += 1;
  }

  const todo = total - done - learning - skipped;
  const required = Math.max(0, total - skipped);
  const percentDone =
    required === 0 ? (total > 0 ? 100 : 0) : Math.round((done / required) * 100);

  return { total, required, done, learning, skipped, todo, percentDone };
}

export function computeChapterStats(
  chapter: Chapter,
  courseStatuses: Record<string, LessonStatus> = {}
): ProgressStats {
  if (isLeafChapter(chapter)) {
    return computeTrackableIdStats([chapter.id], courseStatuses);
  }

  const ids: string[] = [];
  for (const lesson of chapter.lessons) {
    ids.push(lesson.id);
    for (const node of lesson.supplements ?? []) {
      if (isSupplementTrackable(node)) ids.push(node.id);
    }
  }
  for (const node of chapter.supplements ?? []) {
    if (isSupplementTrackable(node)) ids.push(node.id);
  }

  return computeTrackableIdStats(ids, courseStatuses);
}

export function computeSpineSupplementStats(
  node: SpineSupplement,
  courseStatuses: Record<string, LessonStatus> = {}
): ProgressStats {
  const children = node.children ?? [];
  if (children.length === 0) {
    return isSupplementTrackable(node)
      ? computeTrackableIdStats([node.id], courseStatuses)
      : { total: 0, required: 0, done: 0, learning: 0, skipped: 0, todo: 0, percentDone: 0 };
  }
  const ids = children.filter((c: Supplement) => isSupplementTrackable(c)).map((c) => c.id);
  return computeTrackableIdStats(ids, courseStatuses);
}

export function computeCourseStats(
  course: CourseTree,
  courseStatuses: Record<string, LessonStatus> = {}
): ProgressStats {
  let total = 0;
  let required = 0;
  let done = 0;
  let learning = 0;
  let skipped = 0;
  let todo = 0;

  for (const chapter of course.chapters) {
    const stats = computeChapterStats(chapter, courseStatuses);
    total += stats.total;
    required += stats.required;
    done += stats.done;
    learning += stats.learning;
    skipped += stats.skipped;
    todo += stats.todo;
  }

  for (const spineNode of course.supplements ?? []) {
    const stats = computeSpineSupplementStats(spineNode, courseStatuses);
    total += stats.total;
    required += stats.required;
    done += stats.done;
    learning += stats.learning;
    skipped += stats.skipped;
    todo += stats.todo;
  }

  const percentDone =
    required === 0 ? (total > 0 ? 100 : 0) : Math.round((done / required) * 100);

  return { total, required, done, learning, skipped, todo, percentDone };
}

export interface ProgressContextValue {
  state: ProgressState;
  getCourseStatuses: (courseSlug: string) => Record<string, LessonStatus>;
  getLessonStatus: (courseSlug: string, lessonId: string) => LessonStatus;
  setLessonStatus: (courseSlug: string, lessonId: string, status: LessonStatus) => void;
  toggleDone: (courseSlug: string, lessonId: string) => void;
  isBookmarked: (courseSlug: string) => boolean;
  toggleBookmark: (courseSlug: string) => void;
  getAssessmentScore: (
    courseSlug: string,
    itemId: string,
    resourceTitle: string
  ) => AssessmentScoreRecord | undefined;
  recordAssessmentScore: (
    courseSlug: string,
    itemId: string,
    resourceTitle: string,
    scorePercent: number,
    passed: boolean
  ) => void;
  resetCourseProgress: (courseSlug: string) => void;
  remapCourseProgress: (oldSlug: string, newSlug: string, idMap: Map<string, string>) => void;
  forgetCourse: (slug: string) => void;
  exportProgressJson: () => string;
  importProgressJson: (raw: string) => { ok: true } | { ok: false; error: string };
  exportCourseProgressJson: (courseSlug: string) => string;
  importCourseProgressJson: (
    courseSlug: string,
    raw: string
  ) => { ok: true } | { ok: false; error: string };
  getCourseStats: (course: CourseTree) => ProgressStats;
  getChapterStats: (courseSlug: string, chapter: Chapter) => ProgressStats;
  progressRecovery: ProgressRecovery | null;
  dismissProgressRecovery: () => void;
  persistError: string | null;
  dismissPersistError: () => void;
}

export const EMPTY_COURSE_STATUSES: Record<string, LessonStatus> = Object.freeze({});

export const ProgressContext = createContext<ProgressContextValue | null>(null);

export function useProgress(): ProgressContextValue {
  const ctx = useContext(ProgressContext);
  if (!ctx) {
    throw new Error('useProgress must be used within a ProgressProvider');
  }
  return ctx;
}
