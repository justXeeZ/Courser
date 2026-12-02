import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  rekeyCourseContentIds,
  rekeyCourseContentIdsWithMap,
  validateRawCourseReferences,
} from '@/lib/courseIds';
import { localUserRoadmapRepository } from '@/lib/storage/localRepositories';
import type {
  PremadeRoadmapRepository,
  UserRoadmapRepository,
} from '@/lib/storage/types';
import { CourseTreeSchema, type CourseTree } from '@/types/course';
import {
  COURSES_STORAGE_KEY,
  CourseContext,
  defaultPremadeRoadmapRepository,
  loadCoursesCatalogDetailed,
  saveCoursesCatalog,
  toRecovery,
  type CatalogRecovery,
  type CourseContextValue,
  type CourseMutationResult,
  type CourseUpdateResult,
} from '@/store/useCourseStore';

export interface CourseProviderProps {
  children: ReactNode;
  premadeRepository?: PremadeRoadmapRepository;
  userRepository?: UserRoadmapRepository;
}

export function CourseProvider({
  children,
  premadeRepository = defaultPremadeRoadmapRepository,
  userRepository,
}: CourseProviderProps) {
  const [initial] = useState(() => {
    if (userRepository) {
      const result = userRepository.loadCatalog
        ? userRepository.loadCatalog()
        : {
            courses: userRepository.loadCourses(),
            status: 'ok' as const,
            droppedCount: 0,
            backedUp: false,
          };
      return {
        courses: result.courses ?? premadeRepository.getAll(),
        recovery: toRecovery(result),
      };
    }
    return loadCoursesCatalogDetailed(undefined, premadeRepository);
  });
  const [courses, setCourses] = useState<CourseTree[]>(initial.courses);
  const [catalogRecovery, setCatalogRecovery] = useState<CatalogRecovery | null>(
    initial.recovery
  );
  const [persistError, setPersistError] = useState<string | null>(null);
  const mutationVersionRef = useRef(0);
  const savedVersionRef = useRef(0);

  useEffect(() => {
    if (savedVersionRef.current === mutationVersionRef.current) {
      return;
    }
    savedVersionRef.current = mutationVersionRef.current;
    const result = userRepository
      ? userRepository.saveCourses(courses)
      : saveCoursesCatalog(courses);
    setPersistError(result && !result.ok ? result.error : null);
  }, [courses, userRepository]);

  // Keep multiple tabs in sync: adopt catalog changes written by another tab.
  useEffect(() => {
    if (userRepository || typeof window === 'undefined') return;
    const handleStorage = (event: StorageEvent) => {
      if (event.storageArea && event.storageArea !== window.localStorage) return;
      if (event.key !== null && event.key !== COURSES_STORAGE_KEY) return;
      const result = localUserRoadmapRepository.loadCatalog();
      if (!result.courses) return;
      setCourses(result.courses);
    };
    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }, [userRepository]);

  const dismissCatalogRecovery = useCallback(() => setCatalogRecovery(null), []);
  const dismissPersistError = useCallback(() => setPersistError(null), []);
  const getCourseBySlug = useCallback(
    (slug: string) => courses.find((c) => c.slug === slug),
    [courses]
  );

  const addCourse = useCallback(
    (rawCourse: CourseTree): CourseMutationResult => {
      const refError = validateRawCourseReferences(rawCourse);
      if (refError) {
        return { ok: false, error: refError };
      }

      const normalized = rekeyCourseContentIds(rawCourse);
      const parsed = CourseTreeSchema.safeParse(normalized);
      if (!parsed.success) {
        const first = parsed.error.issues[0];
        return {
          ok: false,
          error: `${first.path.join('.') || 'Course'}: ${first.message}`,
        };
      }

      if (courses.some((c) => c.slug === parsed.data.slug)) {
        return {
          ok: false,
          error: `A course with slug "${parsed.data.slug}" already exists.`,
        };
      }

      mutationVersionRef.current += 1;
      setCourses((prev) => [...prev, parsed.data]);
      return { ok: true, course: parsed.data };
    },
    [courses]
  );

  const updateCourse = useCallback(
    (existingSlug: string, rawUpdated: CourseTree): CourseUpdateResult => {
      if (!courses.some((c) => c.slug === existingSlug)) {
        return {
          ok: false,
          error: `Course "${existingSlug}" was not found.`,
        };
      }

      const refError = validateRawCourseReferences(rawUpdated);
      if (refError) {
        return { ok: false, error: refError };
      }

      const { course: normalized, idMap } = rekeyCourseContentIdsWithMap(rawUpdated);
      const parsed = CourseTreeSchema.safeParse(normalized);
      if (!parsed.success) {
        const first = parsed.error.issues[0];
        return {
          ok: false,
          error: `${first.path.join('.') || 'Course'}: ${first.message}`,
        };
      }

      const conflicting = courses.some(
        (c) => c.slug === parsed.data.slug && c.slug !== existingSlug
      );
      if (conflicting) {
        return {
          ok: false,
          error: `Another course already uses slug "${parsed.data.slug}".`,
        };
      }

      mutationVersionRef.current += 1;
      setCourses((prev) =>
        prev.map((c) => (c.slug === existingSlug ? parsed.data : c))
      );
      return {
        ok: true,
        course: parsed.data,
        idMap,
        previousSlug: existingSlug,
      };
    },
    [courses]
  );

  const deleteCourse = useCallback((slug: string) => {
    mutationVersionRef.current += 1;
    setCourses((prev) => prev.filter((c) => c.slug !== slug));
  }, []);

  const resetCatalogToDefaults = useCallback(() => {
    mutationVersionRef.current += 1;
    setCourses(premadeRepository.getAll());
  }, [premadeRepository]);

  const isPremadeCourse = useCallback(
    (slug: string) => premadeRepository.isPremadeSlug(slug),
    [premadeRepository]
  );

  const value = useMemo<CourseContextValue>(
    () => ({
      courses,
      getCourseBySlug,
      addCourse,
      updateCourse,
      deleteCourse,
      resetCatalogToDefaults,
      isPremadeCourse,
      catalogRecovery,
      dismissCatalogRecovery,
      persistError,
      dismissPersistError,
    }),
    [
      courses,
      getCourseBySlug,
      addCourse,
      updateCourse,
      deleteCourse,
      resetCatalogToDefaults,
      isPremadeCourse,
      catalogRecovery,
      dismissCatalogRecovery,
      persistError,
      dismissPersistError,
    ]
  );

  return <CourseContext.Provider value={value}>{children}</CourseContext.Provider>;
}
