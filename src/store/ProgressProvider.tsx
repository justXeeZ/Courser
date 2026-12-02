import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { localProgressRepository } from '@/lib/storage/localRepositories';
import type {
  AssessmentScoreRecord,
  ProgressRecovery,
  ProgressState,
} from '@/lib/storage/types';
import {
  isReservedPrototypeKey,
  type Chapter,
  type CourseTree,
  type LessonStatus,
} from '@/types/course';
import {
  EMPTY_COURSE_STATUSES,
  PROGRESS_STORAGE_KEY,
  ProgressContext,
  SCORE_KEY_SEPARATOR,
  cloneSafeRecord,
  computeChapterStats,
  computeCourseStats,
  getAssessmentScoreKey,
  getOwn,
  omitOwn,
  parseImportedProgressJson,
  setOwn,
  type ProgressContextValue,
} from '@/store/useProgressStore';

export function ProgressProvider({ children }: { children: ReactNode }) {
  const [initial] = useState(() => localProgressRepository.loadProgressDetailed());
  const [state, setState] = useState<ProgressState>(initial.state);
  const [progressRecovery, setProgressRecovery] = useState<ProgressRecovery | null>(() =>
    initial.status === 'corrupt'
      ? { status: 'corrupt', backedUp: initial.backedUp }
      : null
  );
  const [persistError, setPersistError] = useState<string | null>(null);
  const mutationVersionRef = useRef(0);
  const savedVersionRef = useRef(0);

  useEffect(() => {
    if (savedVersionRef.current === mutationVersionRef.current) {
      return;
    }
    savedVersionRef.current = mutationVersionRef.current;
    const result = localProgressRepository.saveProgress(state);
    setPersistError(result && !result.ok ? result.error : null);
  }, [state]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const handleStorage = (event: StorageEvent) => {
      if (event.storageArea && event.storageArea !== window.localStorage) return;
      if (event.key !== null && event.key !== PROGRESS_STORAGE_KEY) return;
      const result = localProgressRepository.loadProgressDetailed();
      if (result.status === 'corrupt') {
        setProgressRecovery({ status: 'corrupt', backedUp: result.backedUp });
        return;
      }
      setState(result.state);
    };
    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }, []);

  const dismissProgressRecovery = useCallback(() => setProgressRecovery(null), []);
  const dismissPersistError = useCallback(() => setPersistError(null), []);

  const getCourseStatuses = useCallback(
    (courseSlug: string) => getOwn(state.statuses, courseSlug) ?? EMPTY_COURSE_STATUSES,
    [state.statuses]
  );

  const getLessonStatus = useCallback(
    (courseSlug: string, lessonId: string): LessonStatus =>
      getOwn(getOwn(state.statuses, courseSlug), lessonId) ?? 'todo',
    [state.statuses]
  );

  const setLessonStatus = useCallback(
    (courseSlug: string, lessonId: string, status: LessonStatus) => {
      if (isReservedPrototypeKey(courseSlug) || isReservedPrototypeKey(lessonId)) {
        return;
      }
      mutationVersionRef.current += 1;
      setState((prev) => {
        const prevCourseMap = getOwn(prev.statuses, courseSlug);
        const courseMap =
          status === 'todo'
            ? omitOwn(prevCourseMap, lessonId)
            : setOwn(prevCourseMap, lessonId, status);
        return {
          ...prev,
          statuses: setOwn(prev.statuses, courseSlug, courseMap),
        };
      });
    },
    []
  );

  const toggleDone = useCallback((courseSlug: string, lessonId: string) => {
    if (isReservedPrototypeKey(courseSlug) || isReservedPrototypeKey(lessonId)) {
      return;
    }
    mutationVersionRef.current += 1;
    setState((prev) => {
      const prevCourseMap = getOwn(prev.statuses, courseSlug);
      const isDone = getOwn(prevCourseMap, lessonId) === 'done';
      const courseMap = isDone
        ? omitOwn(prevCourseMap, lessonId)
        : setOwn(prevCourseMap, lessonId, 'done');
      return {
        ...prev,
        statuses: setOwn(prev.statuses, courseSlug, courseMap),
      };
    });
  }, []);

  const isBookmarked = useCallback(
    (courseSlug: string) => state.bookmarks.includes(courseSlug),
    [state.bookmarks]
  );

  const toggleBookmark = useCallback((courseSlug: string) => {
    if (isReservedPrototypeKey(courseSlug)) return;
    mutationVersionRef.current += 1;
    setState((prev) => {
      const exists = prev.bookmarks.includes(courseSlug);
      return {
        ...prev,
        bookmarks: exists
          ? prev.bookmarks.filter((slug) => slug !== courseSlug)
          : [...prev.bookmarks, courseSlug],
      };
    });
  }, []);

  const getAssessmentScore = useCallback(
    (
      courseSlug: string,
      itemId: string,
      resourceTitle: string
    ): AssessmentScoreRecord | undefined =>
      getOwn(
        getOwn(state.assessmentScores, courseSlug),
        getAssessmentScoreKey(itemId, resourceTitle)
      ),
    [state.assessmentScores]
  );

  const recordAssessmentScore = useCallback(
    (
      courseSlug: string,
      itemId: string,
      resourceTitle: string,
      scorePercent: number,
      passed: boolean
    ) => {
      if (isReservedPrototypeKey(courseSlug) || isReservedPrototypeKey(itemId)) {
        return;
      }
      const scoreKey = getAssessmentScoreKey(itemId, resourceTitle);
      if (isReservedPrototypeKey(scoreKey)) {
        return;
      }
      const normalizedScore = Number.isFinite(scorePercent)
        ? Math.max(0, Math.min(100, Math.round(scorePercent)))
        : 0;
      const updatedAt = new Date().toISOString();

      mutationVersionRef.current += 1;
      setState((prev) => {
        const prevCourseScores = getOwn(prev.assessmentScores, courseSlug);
        const existing = getOwn(prevCourseScores, scoreKey);
        const courseScores = setOwn(prevCourseScores, scoreKey, {
          bestScorePercent: existing
            ? Math.max(existing.bestScorePercent, normalizedScore)
            : normalizedScore,
          latestScorePercent: normalizedScore,
          attempts: (existing?.attempts ?? 0) + 1,
          passed: Boolean(existing?.passed || passed),
          updatedAt,
        });

        return {
          ...prev,
          assessmentScores: setOwn(prev.assessmentScores, courseSlug, courseScores),
        };
      });
    },
    []
  );

  const resetCourseProgress = useCallback((courseSlug: string) => {
    if (isReservedPrototypeKey(courseSlug)) return;
    mutationVersionRef.current += 1;
    setState((prev) => {
      const nextStatuses = omitOwn(prev.statuses, courseSlug);

      let nextAssessmentScores = prev.assessmentScores;
      if (prev.assessmentScores && Object.hasOwn(prev.assessmentScores, courseSlug)) {
        const updatedScores = omitOwn(prev.assessmentScores, courseSlug);
        nextAssessmentScores =
          Object.keys(updatedScores).length > 0 ? updatedScores : undefined;
      }

      const { assessmentScores: _omitScores, ...rest } = prev;
      return {
        ...rest,
        statuses: nextStatuses,
        ...(nextAssessmentScores ? { assessmentScores: nextAssessmentScores } : {}),
      };
    });
  }, []);

  const remapCourseProgress = useCallback(
    (oldSlug: string, newSlug: string, idMap: Map<string, string>) => {
      if (isReservedPrototypeKey(oldSlug) || isReservedPrototypeKey(newSlug)) {
        return;
      }
      mutationVersionRef.current += 1;
      setState((prev) => {
        let nextStatuses =
          oldSlug !== newSlug
            ? omitOwn(prev.statuses, oldSlug)
            : cloneSafeRecord(prev.statuses);
        const oldCourseMap = getOwn(prev.statuses, oldSlug);

        if (oldCourseMap) {
          const remappedCourseMap: Record<string, LessonStatus> = {};
          for (const [oldItemId, status] of Object.entries(oldCourseMap)) {
            const newItemId = idMap.get(oldItemId);
            if (newItemId && !isReservedPrototypeKey(newItemId)) {
              remappedCourseMap[newItemId] = status;
            }
          }
          if (Object.keys(remappedCourseMap).length > 0) {
            nextStatuses = setOwn(nextStatuses, newSlug, remappedCourseMap);
          } else {
            nextStatuses = omitOwn(nextStatuses, newSlug);
          }
        }

        const nextBookmarks =
          oldSlug === newSlug
            ? prev.bookmarks
            : Array.from(
                new Set(prev.bookmarks.map((slug) => (slug === oldSlug ? newSlug : slug)))
              );

        let nextAssessmentScores = prev.assessmentScores;
        if (prev.assessmentScores) {
          let updatedScores =
            oldSlug !== newSlug
              ? omitOwn(prev.assessmentScores, oldSlug)
              : cloneSafeRecord(prev.assessmentScores);
          const oldCourseScores = getOwn(prev.assessmentScores, oldSlug);
          if (oldCourseScores) {
            const remappedScores: Record<string, AssessmentScoreRecord> = {};
            for (const [oldKey, record] of Object.entries(oldCourseScores)) {
              const sepIdx = oldKey.indexOf(SCORE_KEY_SEPARATOR);
              if (sepIdx <= 0) continue;
              const oldItemId = oldKey.slice(0, sepIdx);
              const resourceTitle = oldKey.slice(sepIdx + SCORE_KEY_SEPARATOR.length);
              const newItemId = idMap.get(oldItemId);
              if (newItemId && !isReservedPrototypeKey(newItemId)) {
                const nextKey = getAssessmentScoreKey(newItemId, resourceTitle);
                if (!isReservedPrototypeKey(nextKey)) {
                  remappedScores[nextKey] = record;
                }
              }
            }
            if (Object.keys(remappedScores).length > 0) {
              updatedScores = setOwn(updatedScores, newSlug, remappedScores);
            } else {
              updatedScores = omitOwn(updatedScores, newSlug);
            }
          }
          nextAssessmentScores =
            Object.keys(updatedScores).length > 0 ? updatedScores : undefined;
        }

        const { assessmentScores: _omitScores, ...rest } = prev;
        return {
          ...rest,
          statuses: nextStatuses,
          bookmarks: nextBookmarks,
          ...(nextAssessmentScores ? { assessmentScores: nextAssessmentScores } : {}),
        };
      });
    },
    []
  );

  const forgetCourse = useCallback((slug: string) => {
    if (isReservedPrototypeKey(slug)) return;
    mutationVersionRef.current += 1;
    setState((prev) => {
      const nextStatuses = omitOwn(prev.statuses, slug);

      let nextAssessmentScores = prev.assessmentScores;
      if (prev.assessmentScores && Object.hasOwn(prev.assessmentScores, slug)) {
        const updatedScores = omitOwn(prev.assessmentScores, slug);
        nextAssessmentScores =
          Object.keys(updatedScores).length > 0 ? updatedScores : undefined;
      }

      const { assessmentScores: _omitScores, ...rest } = prev;
      return {
        ...rest,
        statuses: nextStatuses,
        bookmarks: prev.bookmarks.filter((item) => item !== slug),
        ...(nextAssessmentScores ? { assessmentScores: nextAssessmentScores } : {}),
      };
    });
  }, []);

  const exportProgressJson = useCallback(() => JSON.stringify(state, null, 2), [state]);

  const importProgressJson = useCallback((raw: string) => {
    const result = parseImportedProgressJson(raw);
    if (!result.ok) {
      return result;
    }
    mutationVersionRef.current += 1;
    setState(result.state);
    return { ok: true as const };
  }, []);

  const exportCourseProgressJson = useCallback(
    (courseSlug: string) => {
      const safeSlug = !isReservedPrototypeKey(courseSlug);
      const courseStatuses = safeSlug ? getOwn(state.statuses, courseSlug) : undefined;
      const courseScores = safeSlug ? getOwn(state.assessmentScores, courseSlug) : undefined;
      const singleCourseState: ProgressState = {
        version: 1,
        statuses: courseStatuses ? { [courseSlug]: courseStatuses } : {},
        bookmarks: safeSlug && state.bookmarks.includes(courseSlug) ? [courseSlug] : [],
        ...(courseScores ? { assessmentScores: { [courseSlug]: courseScores } } : {}),
      };
      return JSON.stringify(singleCourseState, null, 2);
    },
    [state]
  );

  const importCourseProgressJson = useCallback((courseSlug: string, raw: string) => {
    if (isReservedPrototypeKey(courseSlug)) {
      return { ok: false as const, error: 'Reserved prototype key is not allowed.' };
    }
    const result = parseImportedProgressJson(raw);
    if (!result.ok) {
      return result;
    }
    const importedStatuses = getOwn(result.state.statuses, courseSlug);
    const importedBookmarked = result.state.bookmarks.includes(courseSlug);
    const importedScores = getOwn(result.state.assessmentScores, courseSlug);

    mutationVersionRef.current += 1;
    setState((prev) => {
      const nextStatuses =
        importedStatuses && Object.keys(importedStatuses).length > 0
          ? setOwn(prev.statuses, courseSlug, importedStatuses)
          : omitOwn(prev.statuses, courseSlug);

      const nextBookmarks = importedBookmarked
        ? prev.bookmarks.includes(courseSlug)
          ? prev.bookmarks
          : [...prev.bookmarks, courseSlug]
        : prev.bookmarks.filter((slug) => slug !== courseSlug);

      const nextAssessmentScores =
        importedScores && Object.keys(importedScores).length > 0
          ? setOwn(prev.assessmentScores, courseSlug, importedScores)
          : omitOwn(prev.assessmentScores, courseSlug);

      const { assessmentScores: _omitScores, ...rest } = prev;
      return {
        ...rest,
        statuses: nextStatuses,
        bookmarks: nextBookmarks,
        ...(Object.keys(nextAssessmentScores).length > 0
          ? { assessmentScores: nextAssessmentScores }
          : {}),
      };
    });

    return { ok: true as const };
  }, []);

  const getCourseStats = useCallback(
    (course: CourseTree) => computeCourseStats(course, getOwn(state.statuses, course.slug)),
    [state.statuses]
  );

  const getChapterStats = useCallback(
    (courseSlug: string, chapter: Chapter) =>
      computeChapterStats(chapter, getOwn(state.statuses, courseSlug)),
    [state.statuses]
  );

  const value = useMemo<ProgressContextValue>(
    () => ({
      state,
      getCourseStatuses,
      getLessonStatus,
      setLessonStatus,
      toggleDone,
      isBookmarked,
      toggleBookmark,
      getAssessmentScore,
      recordAssessmentScore,
      resetCourseProgress,
      remapCourseProgress,
      forgetCourse,
      exportProgressJson,
      importProgressJson,
      exportCourseProgressJson,
      importCourseProgressJson,
      getCourseStats,
      getChapterStats,
      progressRecovery,
      dismissProgressRecovery,
      persistError,
      dismissPersistError,
    }),
    [
      state,
      getCourseStatuses,
      getLessonStatus,
      setLessonStatus,
      toggleDone,
      isBookmarked,
      toggleBookmark,
      getAssessmentScore,
      recordAssessmentScore,
      resetCourseProgress,
      remapCourseProgress,
      forgetCourse,
      exportProgressJson,
      importProgressJson,
      exportCourseProgressJson,
      importCourseProgressJson,
      getCourseStats,
      getChapterStats,
      progressRecovery,
      dismissProgressRecovery,
      persistError,
      dismissPersistError,
    ]
  );

  return <ProgressContext.Provider value={value}>{children}</ProgressContext.Provider>;
}
