import { z } from 'zod';
import {
  LessonStatusSchema,
  isReservedPrototypeKey,
  type CourseTree,
} from '@/types/course';

export const PROGRESS_STORAGE_KEY = 'college_course_trees_progress_v1';

export type StorageLike = Pick<Storage, 'getItem' | 'setItem'> &
  Partial<Pick<Storage, 'removeItem'>>;

function hasNoPrototypeKeys(value: unknown): boolean {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return true;
  }
  return !Object.keys(value).some((key) => isReservedPrototypeKey(key));
}

function safeRecord<V extends z.ZodTypeAny>(valueSchema: V) {
  return z
    .unknown()
    .refine(hasNoPrototypeKeys, {
      message: 'Reserved prototype key is not allowed.',
    })
    .pipe(z.record(z.string(), valueSchema));
}

export const AssessmentScoreRecordSchema = z.object({
  bestScorePercent: z.number().min(0).max(100),
  latestScorePercent: z.number().min(0).max(100),
  attempts: z.number().int().positive(),
  passed: z.boolean(),
  updatedAt: z.string().min(1),
});
export type AssessmentScoreRecord = z.infer<typeof AssessmentScoreRecordSchema>;

export const ProgressStateSchema = z.object({
  version: z.literal(1),
  statuses: safeRecord(safeRecord(LessonStatusSchema)),
  bookmarks: z.array(
    z.string().refine((s) => !isReservedPrototypeKey(s), {
      message: 'Reserved prototype key is not allowed.',
    })
  ),
  assessmentScores: safeRecord(safeRecord(AssessmentScoreRecordSchema)).optional(),
});

export type ProgressState = z.infer<typeof ProgressStateSchema>;

export function createEmptyProgressState(): ProgressState {
  return {
    version: 1,
    statuses: {},
    bookmarks: [],
  };
}

export type PersistResult = { ok: true } | { ok: false; error: string };

export type CatalogLoadStatus = 'ok' | 'missing' | 'recovered' | 'corrupt';

export interface CatalogLoadResult {
  courses: CourseTree[] | null;
  status: CatalogLoadStatus;
  /** Number of stored courses that failed validation and were dropped. */
  droppedCount: number;
  /** True when the raw stored string was copied to the corrupt-backup key. */
  backedUp: boolean;
}

export type ProgressLoadStatus = 'ok' | 'missing' | 'corrupt';

export interface ProgressLoadResult {
  state: ProgressState;
  status: ProgressLoadStatus;
  /** True when the raw stored string was copied to the corrupt-backup key. */
  backedUp: boolean;
}

export interface ProgressRecovery {
  status: 'corrupt';
  backedUp: boolean;
}

export interface StoredFileRecord {
  id: string;
  name: string;
  mimeType: string;
  sizeBytes: number;
  blob: Blob;
  createdAt: number;
}

/**
 * Read-only boundary for bundled premade course roadmaps.
 * Swappable for a future multi-user backend without changing UI/store contracts.
 */
export interface PremadeRoadmapRepository {
  getAll(): CourseTree[];
  getBySlug(slug: string): CourseTree | undefined;
  isPremadeSlug(slug: string): boolean;
}

/**
 * Persistence boundary for user-managed course roadmaps.
 * Swappable for a future multi-user backend without changing UI/store contracts.
 */
export interface UserRoadmapRepository {
  loadCourses(): CourseTree[] | null;
  /** Like loadCourses but reports corruption/recovery status. */
  loadCatalog(): CatalogLoadResult;
  saveCourses(courses: CourseTree[]): PersistResult;
  clear(): void;
}

/**
 * Persistence boundary for per-user course progress and bookmarks.
 * Swappable for a future multi-user backend without changing UI/store contracts.
 */
export interface ProgressRepository {
  loadProgress(): ProgressState;
  /** Like loadProgress but reports missing vs. corrupt backup status. */
  loadProgressDetailed(): ProgressLoadResult;
  saveProgress(state: ProgressState): PersistResult;
  clearProgress(): void;
}

/**
 * Persistence boundary for binary uploaded material files (IndexedDB locally).
 */
export interface MaterialFileRepository {
  putFile(id: string, file: Blob, name: string, mimeType: string): Promise<void>;
  getFile(id: string): Promise<StoredFileRecord | undefined>;
  deleteFile(id: string): Promise<void>;
  listFileIds(): Promise<string[]>;
  garbageCollectFiles(referenced: Set<string>): Promise<number>;
}
