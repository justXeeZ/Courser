import { afterEach, describe, expect, it, beforeEach, vi } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { StrictMode, type ReactNode } from 'react';
import { COURSES } from '@/data/courses';
import { MAX_IMPORT_FILE_BYTES } from '@/lib/materialValidation';
import { ProgressProvider } from '@/store/ProgressProvider';
import {
  PROGRESS_STORAGE_KEY,
  computeChapterStats,
  computeCourseStats,
  computeSpineSupplementStats,
  getAssessmentScoreKey,
  loadProgressState,
  parseImportedProgressJson,
  useProgress,
} from '@/store/useProgressStore';
import type { Chapter, CourseTree, SpineSupplement } from '@/types/course';

const wrapper = ({ children }: { children: ReactNode }) => (
  <ProgressProvider>{children}</ProgressProvider>
);

describe('useProgressStore', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('tracks lesson statuses, toggleDone, and persists to localStorage', () => {
    const course = COURSES[0];
    const firstLesson = course.chapters[0].lessons[0].id;
    const secondLesson = course.chapters[0].lessons[1].id;

    const { result } = renderHook(() => useProgress(), { wrapper });

    expect(result.current.getLessonStatus(course.slug, firstLesson)).toBe('todo');

    act(() => {
      result.current.setLessonStatus(course.slug, firstLesson, 'learning');
      result.current.toggleDone(course.slug, secondLesson);
    });

    expect(result.current.getLessonStatus(course.slug, firstLesson)).toBe('learning');
    expect(result.current.getLessonStatus(course.slug, secondLesson)).toBe('done');

    const stats = result.current.getCourseStats(course);
    expect(stats.learning).toBe(1);
    expect(stats.done).toBe(1);
    expect(stats.percentDone).toBeGreaterThan(0);

    // Reload from localStorage
    const reloaded = loadProgressState(window.localStorage);
    expect(reloaded.statuses[course.slug][firstLesson]).toBe('learning');
    expect(reloaded.statuses[course.slug][secondLesson]).toBe('done');

    // Toggle done back off
    act(() => {
      result.current.toggleDone(course.slug, secondLesson);
    });
    expect(result.current.getLessonStatus(course.slug, secondLesson)).toBe('todo');
  });

  it('toggles bookmarks and round-trips export/import JSON', () => {
    const { result } = renderHook(() => useProgress(), { wrapper });

    act(() => {
      result.current.toggleBookmark('guide101-quick-start');
      result.current.setLessonStatus('guide101-quick-start', 'guide101-ch1-l1-browsing-bookmarks', 'done');
    });

    expect(result.current.isBookmarked('guide101-quick-start')).toBe(true);
    const exported = result.current.exportProgressJson();

    act(() => {
      result.current.resetCourseProgress('guide101-quick-start');
      result.current.toggleBookmark('guide101-quick-start');
    });
    expect(result.current.isBookmarked('guide101-quick-start')).toBe(false);
    expect(result.current.getLessonStatus('guide101-quick-start', 'guide101-ch1-l1-browsing-bookmarks')).toBe('todo');

    act(() => {
      const res = result.current.importProgressJson(exported);
      expect(res.ok).toBe(true);
    });
    expect(result.current.isBookmarked('guide101-quick-start')).toBe(true);
    expect(result.current.getLessonStatus('guide101-quick-start', 'guide101-ch1-l1-browsing-bookmarks')).toBe('done');
  });

  it('recovers safely from corrupted localStorage and invalid import payloads', () => {
    window.localStorage.setItem(PROGRESS_STORAGE_KEY, '{not valid json');
    const recovered = loadProgressState(window.localStorage);
    expect(recovered).toEqual({ version: 1, statuses: {}, bookmarks: [] });

    expect(parseImportedProgressJson('not json').ok).toBe(false);
    expect(parseImportedProgressJson(JSON.stringify({ version: 99 })).ok).toBe(false);
  });

  it('reduces required denominator when items are skipped (e.g. skipping 1 of 4 yields 0/3)', () => {
    const chapter: Chapter = {
      id: 'cs101-ch1-basics',
      order: 1,
      title: '1. Basics',
      description: 'Four lessons',
      lessons: [
        { id: 'cs101-a', title: 'A', summary: 'A', resources: [] },
        { id: 'cs101-b', title: 'B', summary: 'B', resources: [] },
        { id: 'cs101-c', title: 'C', summary: 'C', resources: [] },
        { id: 'cs101-d', title: 'D', summary: 'D', resources: [] },
      ],
    };

    const oneSkipped = computeChapterStats(chapter, { 'cs101-a': 'skipped' });
    expect(oneSkipped).toEqual({
      total: 4,
      required: 3,
      done: 0,
      learning: 0,
      skipped: 1,
      todo: 3,
      percentDone: 0,
    });

    const threeDoneOneSkipped = computeChapterStats(chapter, {
      'cs101-a': 'skipped',
      'cs101-b': 'done',
      'cs101-c': 'done',
      'cs101-d': 'done',
    });
    expect(threeDoneOneSkipped.required).toBe(3);
    expect(threeDoneOneSkipped.done).toBe(3);
    expect(threeDoneOneSkipped.percentDone).toBe(100);

    const allSkipped = computeChapterStats(chapter, {
      'cs101-a': 'skipped',
      'cs101-b': 'skipped',
      'cs101-c': 'skipped',
      'cs101-d': 'skipped',
    });
    expect(allSkipped.required).toBe(0);
    expect(allSkipped.percentDone).toBe(100);
  });

  it('counts leaf milestone chapters as 1 item in chapter and course stats', () => {
    const course: CourseTree = {
      slug: 'cs101-milestones',
      code: 'CS101',
      title: 'Milestone Demo',
      department: 'Preparatory',
      description: 'Tests leaf chapter counting.',
      chapters: [
        {
          id: 'cs101-ch1-project',
          order: 1,
          title: '1. Project',
          description: 'First milestone',
          lessons: [],
        },
        {
          id: 'cs101-ch2-review',
          order: 2,
          title: '2. Review',
          description: 'Second milestone',
          lessons: [],
        },
      ],
    };

    expect(computeChapterStats(course.chapters[0], {})).toEqual({
      total: 1,
      required: 1,
      done: 0,
      learning: 0,
      skipped: 0,
      todo: 1,
      percentDone: 0,
    });

    expect(
      computeCourseStats(course, {
        'cs101-ch1-project': 'done',
        'cs101-ch2-review': 'skipped',
      })
    ).toEqual({
      total: 2,
      required: 1,
      done: 1,
      learning: 0,
      skipped: 1,
      todo: 0,
      percentDone: 100,
    });
  });

  it('remaps course progress and bookmarks across slug and ID changes', () => {
    const { result } = renderHook(() => useProgress(), { wrapper });

    act(() => {
      result.current.toggleBookmark('old-course-slug');
      result.current.setLessonStatus('old-course-slug', 'old-ch1', 'done');
      result.current.setLessonStatus('old-course-slug', 'old-l1', 'learning');
      result.current.setLessonStatus('old-course-slug', 'deleted-l2', 'done');
    });

    const idMap = new Map<string, string>([
      ['old-ch1', 'new-ch1'],
      ['old-l1', 'new-l1'],
    ]);

    act(() => {
      result.current.remapCourseProgress('old-course-slug', 'new-course-slug', idMap);
    });

    expect(result.current.isBookmarked('old-course-slug')).toBe(false);
    expect(result.current.isBookmarked('new-course-slug')).toBe(true);
    expect(result.current.getCourseStatuses('old-course-slug')).toEqual({});
    expect(result.current.getCourseStatuses('new-course-slug')).toEqual({
      'new-ch1': 'done',
      'new-l1': 'learning',
    });

    const persisted = loadProgressState(window.localStorage);
    expect(persisted.statuses['old-course-slug']).toBeUndefined();
    expect(persisted.statuses['new-course-slug']).toEqual({
      'new-ch1': 'done',
      'new-l1': 'learning',
    });
    expect(persisted.bookmarks).toEqual(['new-course-slug']);
  });

  it('forgets all statuses and bookmark when a course is deleted', () => {
    const { result } = renderHook(() => useProgress(), { wrapper });

    act(() => {
      result.current.toggleBookmark('course-a');
      result.current.setLessonStatus('course-a', 'coursea-l1', 'done');
      result.current.setLessonStatus('course-b', 'courseb-l1', 'learning');
    });

    act(() => {
      result.current.forgetCourse('course-a');
    });

    expect(result.current.isBookmarked('course-a')).toBe(false);
    expect(result.current.getCourseStatuses('course-a')).toEqual({});
    expect(result.current.getLessonStatus('course-b', 'courseb-l1')).toBe('learning');
  });

  it('records, clamps, remaps, resets, forgets, and exports/imports assessmentScores', () => {
    expect(getAssessmentScoreKey('cs101-l1', 'Quiz 1')).toBe('cs101-l1::Quiz 1');

    const { result } = renderHook(() => useProgress(), { wrapper });

    act(() => {
      result.current.recordAssessmentScore('course-a', 'old-l1', 'Midterm :: Part 1', 82.4, true);
    });

    const first = result.current.getAssessmentScore('course-a', 'old-l1', 'Midterm :: Part 1');
    expect(first).toBeDefined();
    expect(first?.bestScorePercent).toBe(82);
    expect(first?.latestScorePercent).toBe(82);
    expect(first?.attempts).toBe(1);
    expect(first?.passed).toBe(true);

    // Lower retake updates latestScorePercent and attempts while preserving max bestScorePercent & sticky passed
    act(() => {
      result.current.recordAssessmentScore('course-a', 'old-l1', 'Midterm :: Part 1', 64, false);
      result.current.recordAssessmentScore('course-a', 'deleted-l2', 'Quiz 2', 120, true);
    });

    const second = result.current.getAssessmentScore('course-a', 'old-l1', 'Midterm :: Part 1');
    expect(second?.bestScorePercent).toBe(82);
    expect(second?.latestScorePercent).toBe(64);
    expect(second?.attempts).toBe(2);
    expect(second?.passed).toBe(true);
    expect(result.current.getAssessmentScore('course-a', 'deleted-l2', 'Quiz 2')?.bestScorePercent).toBe(100);

    // Remap across slug and item ID changes (pruning deleted item IDs)
    act(() => {
      result.current.remapCourseProgress(
        'course-a',
        'course-a-v2',
        new Map([['old-l1', 'new-l1']])
      );
    });
    expect(result.current.getAssessmentScore('course-a', 'old-l1', 'Midterm :: Part 1')).toBeUndefined();
    expect(
      result.current.getAssessmentScore('course-a-v2', 'new-l1', 'Midterm :: Part 1')?.bestScorePercent
    ).toBe(82);
    expect(result.current.getAssessmentScore('course-a-v2', 'deleted-l2', 'Quiz 2')).toBeUndefined();

    // Export/import round-trip
    const exported = result.current.exportProgressJson();
    const parsedExport = parseImportedProgressJson(exported);
    expect(parsedExport.ok).toBe(true);

    // Legacy v1 progress backup without assessmentScores still parses
    const legacyBackup = parseImportedProgressJson(
      JSON.stringify({ version: 1, statuses: {}, bookmarks: [] })
    );
    expect(legacyBackup.ok).toBe(true);

    // Invalid score record rejected
    const invalidScoreBackup = parseImportedProgressJson(
      JSON.stringify({
        version: 1,
        statuses: {},
        bookmarks: [],
        assessmentScores: {
          c: {
            'l::q': {
              bestScorePercent: 105,
              latestScorePercent: 50,
              attempts: 0,
              passed: false,
              updatedAt: '2026-11-22T00:00:00Z',
            },
          },
        },
      })
    );
    expect(invalidScoreBackup.ok).toBe(false);

    // resetCourseProgress & forgetCourse clear assessmentScores for that course
    act(() => {
      result.current.recordAssessmentScore('course-b', 'cb-l1', 'Quiz', 90, true);
      result.current.resetCourseProgress('course-a-v2');
      result.current.forgetCourse('course-b');
    });
    expect(
      result.current.getAssessmentScore('course-a-v2', 'new-l1', 'Midterm :: Part 1')
    ).toBeUndefined();
    expect(result.current.getAssessmentScore('course-b', 'cb-l1', 'Quiz')).toBeUndefined();
  });

  it('skips initial-mount localStorage writes under StrictMode, preserves corrupt storage until mutation, exposes progressRecovery, and handles cross-tab StorageEvent', () => {
    window.localStorage.setItem(PROGRESS_STORAGE_KEY, '{corrupt-progress');
    const setItemSpy = vi.spyOn(Storage.prototype, 'setItem');

    const strictWrapper = ({ children }: { children: ReactNode }) => (
      <StrictMode>
        <ProgressProvider>{children}</ProgressProvider>
      </StrictMode>
    );

    const { result } = renderHook(() => useProgress(), { wrapper: strictWrapper });

    // Only the _corrupt_backup write from loadProgressDetailed() occurred; PROGRESS_STORAGE_KEY was NOT overwritten
    expect(window.localStorage.getItem(PROGRESS_STORAGE_KEY)).toBe('{corrupt-progress');
    expect(window.localStorage.getItem(`${PROGRESS_STORAGE_KEY}_corrupt_backup`)).toBe(
      '{corrupt-progress'
    );
    const mainKeyWritesOnMount = setItemSpy.mock.calls.filter(
      ([key]) => key === PROGRESS_STORAGE_KEY
    );
    expect(mainKeyWritesOnMount).toHaveLength(0);

    expect(result.current.progressRecovery).toEqual({ status: 'corrupt', backedUp: true });
    act(() => {
      result.current.dismissProgressRecovery();
    });
    expect(result.current.progressRecovery).toBeNull();

    // Explicit mutation persists to PROGRESS_STORAGE_KEY
    setItemSpy.mockClear();
    act(() => {
      result.current.toggleBookmark('guide101-quick-start');
    });
    expect(setItemSpy).toHaveBeenCalledWith(PROGRESS_STORAGE_KEY, expect.any(String));

    // Cross-tab valid StorageEvent adopts remote progress without echoing setItem
    setItemSpy.mockClear();
    const remotePayload = JSON.stringify({
      version: 1,
      statuses: { 'demo201-feature-showcase': { 'demo201-ch1-l1-welcome': 'done' } },
      bookmarks: ['demo201-feature-showcase'],
    });
    window.localStorage.setItem(PROGRESS_STORAGE_KEY, remotePayload);
    setItemSpy.mockClear();

    act(() => {
      window.dispatchEvent(
        new StorageEvent('storage', { key: PROGRESS_STORAGE_KEY, newValue: remotePayload })
      );
    });
    expect(result.current.isBookmarked('demo201-feature-showcase')).toBe(true);
    expect(result.current.getLessonStatus('demo201-feature-showcase', 'demo201-ch1-l1-welcome')).toBe(
      'done'
    );
    expect(setItemSpy).not.toHaveBeenCalled();

    // Cross-tab corrupt StorageEvent sets progressRecovery without clobbering state or writing
    window.localStorage.setItem(PROGRESS_STORAGE_KEY, '{bad-remote');
    setItemSpy.mockClear();
    act(() => {
      window.dispatchEvent(
        new StorageEvent('storage', { key: PROGRESS_STORAGE_KEY, newValue: '{bad-remote' })
      );
    });
    expect(result.current.progressRecovery).toEqual({ status: 'corrupt', backedUp: true });
    expect(result.current.isBookmarked('demo201-feature-showcase')).toBe(true);
    expect(setItemSpy.mock.calls.filter(([k]) => k === PROGRESS_STORAGE_KEY)).toHaveLength(0);
  });

  it('hardens selectors, mutators, and parseImportedProgressJson against prototype keys and oversized JSON', () => {
    const parseSpy = vi.spyOn(JSON, 'parse');
    const oversized = ' '.repeat(MAX_IMPORT_FILE_BYTES + 1);
    const oversizedRes = parseImportedProgressJson(oversized);
    expect(oversizedRes.ok).toBe(false);
    if (!oversizedRes.ok) {
      expect(oversizedRes.error).toMatch(/50 MB/i);
    }
    expect(parseSpy).not.toHaveBeenCalled();
    parseSpy.mockRestore();

    for (const badPayload of [
      '{"version":1,"statuses":{"__proto__":{"l1":"done"}},"bookmarks":[]}',
      '{"version":1,"statuses":{"cs101":{"constructor":"done"}},"bookmarks":[]}',
      '{"version":1,"statuses":{},"bookmarks":["prototype"]}',
      '{"version":1,"statuses":{},"bookmarks":[],"assessmentScores":{"constructor":{"l1::q":{"bestScorePercent":90,"latestScorePercent":90,"attempts":1,"passed":true,"updatedAt":"2026-11-29T00:00:00Z"}}}}',
      '{"version":1,"statuses":{},"bookmarks":[],"assessmentScores":{"cs101":{"__proto__":{"bestScorePercent":90,"latestScorePercent":90,"attempts":1,"passed":true,"updatedAt":"2026-11-29T00:00:00Z"}}}}',
    ]) {
      expect(parseImportedProgressJson(badPayload).ok).toBe(false);
    }

    const { result } = renderHook(() => useProgress(), { wrapper });

    // Object.prototype lookup keys return safe empty defaults
    expect(result.current.getCourseStatuses('toString')).toEqual({});
    expect(result.current.getCourseStatuses('constructor')).toEqual({});
    expect(result.current.getLessonStatus('cs101', 'toString')).toBe('todo');
    expect(result.current.getAssessmentScore('constructor', 'toString', 'q')).toBeUndefined();

    // Mutators safely ignore/reject reserved prototype keys
    act(() => {
      result.current.setLessonStatus('__proto__', 'l1', 'done');
      result.current.setLessonStatus('cs101', 'constructor', 'done');
      result.current.toggleDone('prototype', 'l1');
      result.current.toggleBookmark('__proto__');
      result.current.recordAssessmentScore('constructor', 'l1', 'Quiz', 100, true);
      result.current.resetCourseProgress('prototype');
      result.current.forgetCourse('constructor');
      result.current.remapCourseProgress('cs101', '__proto__', new Map());
    });

    expect(({} as Record<string, unknown>).l1).toBeUndefined();
    expect(result.current.state.bookmarks).toEqual([]);
    expect(Object.keys(result.current.state.statuses)).toEqual([]);
    expect(result.current.importCourseProgressJson('__proto__', '{"version":1,"statuses":{},"bookmarks":[]}').ok).toBe(false);
  });

  it('returns a frozen, referentially stable empty statuses object from getCourseStatuses across unrelated mutations', () => {
    const { result } = renderHook(() => useProgress(), { wrapper });

    const first = result.current.getCourseStatuses('fresh-slug');
    const second = result.current.getCourseStatuses('fresh-slug');
    expect(first).toBe(second);
    expect(first).toEqual({});
    expect(Object.isFrozen(first)).toBe(true);

    act(() => {
      result.current.setLessonStatus('other-course', 'other-l1', 'done');
    });

    const third = result.current.getCourseStatuses('fresh-slug');
    expect(third).toBe(first);

    act(() => {
      result.current.resetCourseProgress('other-course');
    });

    expect(result.current.getCourseStatuses('other-course')).toBe(first);
  });

  it('computes computeSpineSupplementStats across trackable, untrackable, skipped, and mixed children', () => {
    const untrackableStandalone: SpineSupplement = {
      id: 'cs101-sup-info',
      title: 'Syllabus Info',
      summary: 'Non-trackable',
      afterChapterOrder: 0,
      trackable: false,
      resources: [],
    };
    expect(
      computeSpineSupplementStats(untrackableStandalone, { 'cs101-sup-info': 'done' })
    ).toEqual({
      total: 0,
      required: 0,
      done: 0,
      learning: 0,
      skipped: 0,
      todo: 0,
      percentDone: 0,
    });

    const trackableStandalone: SpineSupplement = {
      id: 'cs101-sup-lab',
      title: 'Standalone Lab',
      summary: 'Trackable',
      afterChapterOrder: 1,
      trackable: true,
      resources: [],
    };
    expect(computeSpineSupplementStats(trackableStandalone, {})).toEqual({
      total: 1,
      required: 1,
      done: 0,
      learning: 0,
      skipped: 0,
      todo: 1,
      percentDone: 0,
    });
    expect(
      computeSpineSupplementStats(trackableStandalone, { 'cs101-sup-lab': 'learning' })
    ).toEqual({
      total: 1,
      required: 1,
      done: 0,
      learning: 1,
      skipped: 0,
      todo: 0,
      percentDone: 0,
    });
    expect(
      computeSpineSupplementStats(trackableStandalone, { 'cs101-sup-lab': 'done' })
    ).toEqual({
      total: 1,
      required: 1,
      done: 1,
      learning: 0,
      skipped: 0,
      todo: 0,
      percentDone: 100,
    });
    expect(
      computeSpineSupplementStats(trackableStandalone, { 'cs101-sup-lab': 'skipped' })
    ).toEqual({
      total: 1,
      required: 0,
      done: 0,
      learning: 0,
      skipped: 1,
      todo: 0,
      percentDone: 100,
    });

    const parentWithMixedChildren: SpineSupplement = {
      id: 'cs101-sup-group',
      title: 'Exam Prep Group',
      summary: 'Group',
      afterChapterOrder: 2,
      resources: [],
      children: [
        { id: 'cs101-sup-c1', title: 'Done Child', summary: 'D', trackable: true, resources: [] },
        { id: 'cs101-sup-c2', title: 'Skipped Child', summary: 'S', trackable: true, resources: [] },
        { id: 'cs101-sup-c3', title: 'Todo Child', summary: 'T', trackable: true, resources: [] },
        { id: 'cs101-sup-c4', title: 'Info Child', summary: 'I', trackable: false, resources: [] },
      ],
    };
    expect(
      computeSpineSupplementStats(parentWithMixedChildren, {
        'cs101-sup-c1': 'done',
        'cs101-sup-c2': 'skipped',
        'cs101-sup-c4': 'done',
      })
    ).toEqual({
      total: 3,
      required: 2,
      done: 1,
      learning: 0,
      skipped: 1,
      todo: 1,
      percentDone: 50,
    });
  });

  it('computes computeCourseStats across multi-lesson chapters, leaf chapters, and all supplement placements', () => {
    const course: CourseTree = {
      slug: 'cs101-full',
      code: 'CS101',
      title: 'Full Course',
      department: 'CS',
      description: 'Combined progress math',
      chapters: [
        {
          id: 'cs101-ch1',
          order: 1,
          title: '1. Core',
          description: 'Multi-lesson + supplements',
          lessons: [
            {
              id: 'cs101-l1',
              title: 'L1',
              summary: 'L1',
              resources: [],
              supplements: [
                { id: 'cs101-ls1', title: 'LS1', summary: 'LS1', trackable: true, resources: [] },
                { id: 'cs101-ls2', title: 'LS2', summary: 'LS2', trackable: false, resources: [] },
              ],
            },
            {
              id: 'cs101-l2',
              title: 'L2',
              summary: 'L2',
              resources: [],
            },
          ],
          supplements: [
            { id: 'cs101-cs1', title: 'CS1', summary: 'CS1', trackable: true, resources: [] },
            { id: 'cs101-cs2', title: 'CS2', summary: 'CS2', trackable: false, resources: [] },
          ],
        },
        {
          id: 'cs101-ch2-leaf',
          order: 2,
          title: '2. Project',
          description: 'Leaf milestone',
          lessons: [],
        },
      ],
      supplements: [
        {
          id: 'cs101-sp1',
          title: 'Spine Parent',
          summary: 'Parent',
          afterChapterOrder: 1,
          resources: [],
          children: [
            { id: 'cs101-sc1', title: 'SC1', summary: 'SC1', trackable: true, resources: [] },
            { id: 'cs101-sc2', title: 'SC2', summary: 'SC2', trackable: false, resources: [] },
          ],
        },
        {
          id: 'cs101-sp2',
          title: 'Spine Trackable',
          summary: 'Standalone',
          afterChapterOrder: 2,
          trackable: true,
          resources: [],
        },
        {
          id: 'cs101-sp3',
          title: 'Spine Info',
          summary: 'Untrackable',
          afterChapterOrder: 2,
          trackable: false,
          resources: [],
        },
      ],
    };

    expect(
      computeCourseStats(course, {
        'cs101-l1': 'done',
        'cs101-ls1': 'learning',
        'cs101-ls2': 'done', // excluded (trackable: false)
        'cs101-l2': 'skipped',
        'cs101-cs1': 'done',
        'cs101-cs2': 'done', // excluded (trackable: false)
        'cs101-ch2-leaf': 'done',
        'cs101-sc1': 'done',
        'cs101-sc2': 'done', // excluded (trackable: false)
        // cs101-sp2 stays todo
        'cs101-sp3': 'done', // excluded (trackable: false)
      })
    ).toEqual({
      total: 7,
      required: 6,
      done: 4,
      learning: 1,
      skipped: 1,
      todo: 1,
      percentDone: 67,
    });
  });

  it('exports and imports per-course progress without clobbering other courses and rejects invalid payloads', () => {
    const { result } = renderHook(() => useProgress(), { wrapper });

    act(() => {
      result.current.toggleBookmark('course-a');
      result.current.setLessonStatus('course-a', 'ca-l1', 'done');
      result.current.recordAssessmentScore('course-a', 'ca-l1', 'Quiz 1', 80, true);

      result.current.toggleBookmark('course-b');
      result.current.setLessonStatus('course-b', 'cb-l1', 'learning');
      result.current.recordAssessmentScore('course-b', 'cb-l1', 'Midterm', 95, true);
    });

    const exportedCourseA = result.current.exportCourseProgressJson('course-a');
    const parsedA = JSON.parse(exportedCourseA);
    expect(parsedA.statuses).toEqual({ 'course-a': { 'ca-l1': 'done' } });
    expect(parsedA.bookmarks).toEqual(['course-a']);
    expect(Object.keys(parsedA.assessmentScores)).toEqual(['course-a']);

    // Mutate course-a to a different state, then restore from exportedCourseA
    act(() => {
      result.current.resetCourseProgress('course-a');
      result.current.toggleBookmark('course-a'); // unbookmark course-a
      result.current.setLessonStatus('course-a', 'ca-l2', 'learning');
    });
    expect(result.current.isBookmarked('course-a')).toBe(false);
    expect(result.current.getLessonStatus('course-a', 'ca-l1')).toBe('todo');
    expect(result.current.getLessonStatus('course-a', 'ca-l2')).toBe('learning');

    act(() => {
      const res = result.current.importCourseProgressJson('course-a', exportedCourseA);
      expect(res.ok).toBe(true);
    });

    // Target course-a replaced cleanly
    expect(result.current.isBookmarked('course-a')).toBe(true);
    expect(result.current.getCourseStatuses('course-a')).toEqual({ 'ca-l1': 'done' });
    expect(result.current.getAssessmentScore('course-a', 'ca-l1', 'Quiz 1')?.bestScorePercent).toBe(
      80
    );

    // Other course-b untouched
    expect(result.current.isBookmarked('course-b')).toBe(true);
    expect(result.current.getLessonStatus('course-b', 'cb-l1')).toBe('learning');
    expect(result.current.getAssessmentScore('course-b', 'cb-l1', 'Midterm')?.bestScorePercent).toBe(
      95
    );

    // Reject invalid JSON, invalid schema, and >50 MB in importCourseProgressJson
    expect(result.current.importCourseProgressJson('course-a', '{not json').ok).toBe(false);
    expect(
      result.current.importCourseProgressJson('course-a', JSON.stringify({ version: 2 })).ok
    ).toBe(false);
    const oversizedRes = result.current.importCourseProgressJson(
      'course-a',
      ' '.repeat(MAX_IMPORT_FILE_BYTES + 1)
    );
    expect(oversizedRes.ok).toBe(false);
    if (!oversizedRes.ok) {
      expect(oversizedRes.error).toMatch(/50 MB/i);
    }
  });
});
