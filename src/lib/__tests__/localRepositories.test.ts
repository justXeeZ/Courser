import { beforeEach, describe, expect, it, vi } from 'vitest';
import { COURSES } from '@/data/courses';
import {
  CORRUPT_BACKUP_SUFFIX,
  USER_ROADMAPS_STORAGE_KEY,
  createLocalPremadeRoadmapRepository,
  createLocalProgressRepository,
  createLocalUserRoadmapRepository,
  localProgressRepository,
  localUserRoadmapRepository,
} from '@/lib/storage/localRepositories';
import { PROGRESS_STORAGE_KEY, type StorageLike } from '@/lib/storage/types';

describe('local storage repositories', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('provides read-only boundary for premade roadmaps', () => {
    const repo = createLocalPremadeRoadmapRepository(COURSES);
    expect(repo.getAll()).toHaveLength(COURSES.length);
    expect(repo.getBySlug(COURSES[0].slug)?.code).toBe(COURSES[0].code);
    expect(repo.isPremadeSlug(COURSES[0].slug)).toBe(true);
    expect(repo.isPremadeSlug('user-custom-course')).toBe(false);
  });

  it('persists and clears user roadmaps cleanly', () => {
    expect(localUserRoadmapRepository.loadCourses()).toBeNull();

    localUserRoadmapRepository.saveCourses(COURSES);
    expect(window.localStorage.getItem(USER_ROADMAPS_STORAGE_KEY)).toContain(COURSES[0].slug);
    expect(localUserRoadmapRepository.loadCourses()).toHaveLength(COURSES.length);

    localUserRoadmapRepository.clear();
    expect(localUserRoadmapRepository.loadCourses()).toBeNull();
  });

  it('persists and clears per-user progress cleanly', () => {
    expect(localProgressRepository.loadProgress()).toEqual({
      version: 1,
      statuses: {},
      bookmarks: [],
    });

    localProgressRepository.saveProgress({
      version: 1,
      statuses: { 'cs201-data-structures': { 'cs201-big-o-analysis': 'done' } },
      bookmarks: ['cs201-data-structures'],
    });
    expect(localProgressRepository.loadProgress().bookmarks).toEqual(['cs201-data-structures']);

    localProgressRepository.clearProgress();
    expect(localProgressRepository.loadProgress()).toEqual({
      version: 1,
      statuses: {},
      bookmarks: [],
    });
  });

  it('returns quota failure result when Storage.setItem throws QuotaExceededError', () => {
    const spy = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('Quota exceeded', 'QuotaExceededError');
    });

    const courseRes = localUserRoadmapRepository.saveCourses([]);
    expect(courseRes.ok).toBe(false);
    if (!courseRes.ok) {
      expect(courseRes.error).toMatch(/storage|quota/i);
    }

    const progressRes = localProgressRepository.saveProgress({
      version: 1,
      statuses: {},
      bookmarks: [],
    });
    expect(progressRes.ok).toBe(false);
    if (!progressRes.ok) {
      expect(progressRes.error).toMatch(/storage|quota/i);
    }

    spy.mockRestore();
  });

  it('loadProgressDetailed returns missing, ok, and corrupt with raw backup without overwriting original key', () => {
    expect(localProgressRepository.loadProgressDetailed()).toEqual({
      state: { version: 1, statuses: {}, bookmarks: [] },
      status: 'missing',
      backedUp: false,
    });

    const validState = {
      version: 1 as const,
      statuses: { cs101: { l1: 'done' as const } },
      bookmarks: ['cs101'],
    };
    window.localStorage.setItem(PROGRESS_STORAGE_KEY, JSON.stringify(validState));
    expect(localProgressRepository.loadProgressDetailed()).toEqual({
      state: validState,
      status: 'ok',
      backedUp: false,
    });

    const backupKey = `${PROGRESS_STORAGE_KEY}${CORRUPT_BACKUP_SUFFIX}`;

    for (const rawCorrupt of [
      '{not-json',
      JSON.stringify({ version: 99, statuses: {}, bookmarks: [] }),
      '{"version":1,"statuses":{"__proto__":{"l1":"done"}},"bookmarks":[]}',
      '{"version":1,"statuses":{"cs101":{"constructor":"done"}},"bookmarks":[]}',
      '{"version":1,"statuses":{},"bookmarks":["prototype"]}',
      '{"version":1,"statuses":{},"bookmarks":[],"assessmentScores":{"__proto__":{"l1::q":{"bestScorePercent":100,"latestScorePercent":100,"attempts":1,"passed":true,"updatedAt":"2026-11-29T00:00:00Z"}}}}',
      '{"version":1,"statuses":{},"bookmarks":[],"assessmentScores":{"cs101":{"prototype":{"bestScorePercent":100,"latestScorePercent":100,"attempts":1,"passed":true,"updatedAt":"2026-11-29T00:00:00Z"}}}}',
    ]) {
      window.localStorage.removeItem(backupKey);
      window.localStorage.setItem(PROGRESS_STORAGE_KEY, rawCorrupt);

      const res = localProgressRepository.loadProgressDetailed();
      expect(res).toEqual({
        state: { version: 1, statuses: {}, bookmarks: [] },
        status: 'corrupt',
        backedUp: true,
      });
      expect(window.localStorage.getItem(backupKey)).toBe(rawCorrupt);
      expect(window.localStorage.getItem(PROGRESS_STORAGE_KEY)).toBe(rawCorrupt);
    }
  });

  it('loadProgressDetailed sets backedUp: false when writing corrupt backup throws QuotaExceededError', () => {
    window.localStorage.setItem(PROGRESS_STORAGE_KEY, '{corrupt');
    const spy = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('Quota exceeded', 'QuotaExceededError');
    });

    const res = localProgressRepository.loadProgressDetailed();
    expect(res).toEqual({
      state: { version: 1, statuses: {}, bookmarks: [] },
      status: 'corrupt',
      backedUp: false,
    });
    spy.mockRestore();
  });

  it('supports minimal StorageLike without removeItem and null storageOverride gracefully', () => {
    const store = new Map<string, string>();
    const minimalStorage: StorageLike = {
      getItem: (key) => store.get(key) ?? null,
      setItem: (key, value) => {
        store.set(key, value);
      },
    };

    const userRepo = createLocalUserRoadmapRepository(USER_ROADMAPS_STORAGE_KEY, minimalStorage);
    expect(userRepo.saveCourses([COURSES[0]])).toEqual({ ok: true });
    expect(userRepo.loadCourses()).toHaveLength(1);
    expect(() => userRepo.clear()).not.toThrow();

    const progressRepo = createLocalProgressRepository(minimalStorage, PROGRESS_STORAGE_KEY);
    expect(
      progressRepo.saveProgress({ version: 1, statuses: { cs101: { l1: 'done' } }, bookmarks: [] })
    ).toEqual({ ok: true });
    expect(progressRepo.loadProgressDetailed().status).toBe('ok');
    expect(() => progressRepo.clearProgress()).not.toThrow();

    const nullUserRepo = createLocalUserRoadmapRepository(USER_ROADMAPS_STORAGE_KEY, null);
    expect(nullUserRepo.loadCourses()).toBeNull();
    expect(nullUserRepo.saveCourses([])).toEqual({ ok: true });
    expect(() => nullUserRepo.clear()).not.toThrow();

    const nullProgressRepo = createLocalProgressRepository(null, PROGRESS_STORAGE_KEY);
    expect(nullProgressRepo.loadProgressDetailed()).toEqual({
      state: { version: 1, statuses: {}, bookmarks: [] },
      status: 'missing',
      backedUp: false,
    });
    expect(nullProgressRepo.saveProgress({ version: 1, statuses: {}, bookmarks: [] })).toEqual({
      ok: true,
    });
    expect(() => nullProgressRepo.clearProgress()).not.toThrow();
  });
});
