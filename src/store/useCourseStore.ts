import { createContext, useContext } from 'react';
import { COURSES as DEFAULT_COURSES } from '@/data/courses';
import {
  USER_ROADMAPS_STORAGE_KEY,
  createLocalPremadeRoadmapRepository,
  createLocalUserRoadmapRepository,
  localUserRoadmapRepository,
} from '@/lib/storage/localRepositories';
import type {
  CatalogLoadResult,
  PersistResult,
  PremadeRoadmapRepository,
  StorageLike,
  UserRoadmapRepository,
} from '@/lib/storage/types';
import type { CourseTree } from '@/types/course';

export const COURSES_STORAGE_KEY = USER_ROADMAPS_STORAGE_KEY;

export const defaultPremadeRoadmapRepository: PremadeRoadmapRepository =
  createLocalPremadeRoadmapRepository(DEFAULT_COURSES);

export interface CatalogRecovery {
  status: 'recovered' | 'corrupt';
  droppedCount: number;
  backedUp: boolean;
}

export function toRecovery(result: CatalogLoadResult): CatalogRecovery | null {
  if (result.status === 'recovered' || result.status === 'corrupt') {
    return {
      status: result.status,
      droppedCount: result.droppedCount,
      backedUp: result.backedUp,
    };
  }
  return null;
}

export function loadCoursesCatalog(
  storage?: StorageLike | null,
  premadeRepo: PremadeRoadmapRepository = defaultPremadeRoadmapRepository
): CourseTree[] {
  return loadCoursesCatalogDetailed(storage, premadeRepo).courses;
}

export function loadCoursesCatalogDetailed(
  storage?: StorageLike | null,
  premadeRepo: PremadeRoadmapRepository = defaultPremadeRoadmapRepository
): { courses: CourseTree[]; recovery: CatalogRecovery | null } {
  const effectiveStorage: StorageLike | null =
    storage !== undefined
      ? storage
      : typeof window !== 'undefined'
        ? window.localStorage
        : null;

  if (!effectiveStorage) {
    return { courses: premadeRepo.getAll(), recovery: null };
  }

  const userRepo: UserRoadmapRepository =
    storage === undefined
      ? localUserRoadmapRepository
      : createLocalUserRoadmapRepository(COURSES_STORAGE_KEY, effectiveStorage);

  try {
    const result = userRepo.loadCatalog();
    return {
      courses: result.courses ?? premadeRepo.getAll(),
      recovery: toRecovery(result),
    };
  } catch {
    return { courses: premadeRepo.getAll(), recovery: null };
  }
}

export function saveCoursesCatalog(
  courses: CourseTree[],
  storage?: StorageLike | null
): PersistResult {
  if (storage === null) return { ok: true };
  const effectiveStorage: StorageLike | null =
    storage !== undefined
      ? storage
      : typeof window !== 'undefined'
        ? window.localStorage
        : null;

  if (!effectiveStorage) return { ok: true };

  const userRepo: UserRoadmapRepository =
    storage === undefined
      ? localUserRoadmapRepository
      : createLocalUserRoadmapRepository(COURSES_STORAGE_KEY, effectiveStorage);

  return userRepo.saveCourses(courses);
}

export type CourseMutationResult =
  | { ok: true; course: CourseTree }
  | { ok: false; error: string };

export type CourseUpdateResult =
  | { ok: true; course: CourseTree; idMap: Map<string, string>; previousSlug: string }
  | { ok: false; error: string };

export interface CourseContextValue {
  courses: CourseTree[];
  getCourseBySlug: (slug: string) => CourseTree | undefined;
  addCourse: (course: CourseTree) => CourseMutationResult;
  updateCourse: (existingSlug: string, updated: CourseTree) => CourseUpdateResult;
  deleteCourse: (slug: string) => void;
  resetCatalogToDefaults: () => void;
  isPremadeCourse: (slug: string) => boolean;
  /** Set when the stored catalog was corrupt/partially invalid at startup. */
  catalogRecovery: CatalogRecovery | null;
  dismissCatalogRecovery: () => void;
  /** Set when the last attempt to persist the catalog failed (e.g. quota). */
  persistError: string | null;
  dismissPersistError: () => void;
}

export const CourseContext = createContext<CourseContextValue | null>(null);

export function useCourses(): CourseContextValue {
  const ctx = useContext(CourseContext);
  if (!ctx) {
    throw new Error('useCourses must be used within a CourseProvider');
  }
  return ctx;
}
