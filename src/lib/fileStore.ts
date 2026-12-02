import { blobToUint8Array } from '@/lib/fileRead';
import type { MaterialFileRepository, StoredFileRecord } from '@/lib/storage/types';
import {
  isReservedPrototypeKey,
  type CourseTree,
  type LessonResource,
} from '@/types/course';

export const FILE_DB_NAME = 'college_course_trees';
export const FILE_DB_VERSION = 1;
export const FILE_STORE_NAME = 'files';
export const EDITOR_LEASE_STORAGE_KEY = 'college_course_trees_editor_lease';
export const EDITOR_TAB_ID_SESSION_KEY = 'college_course_trees_editor_tab_id';
export const EDITOR_LEASE_TTL_MS = 60_000;

let fallbackEditorTabId: string | null = null;

function generateTabId(): string {
  if (typeof globalThis.crypto?.randomUUID === 'function') {
    return globalThis.crypto.randomUUID();
  }
  if (typeof globalThis.crypto?.getRandomValues === 'function') {
    const bytes = new Uint8Array(16);
    globalThis.crypto.getRandomValues(bytes);
    return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  }
  return `tab-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

export function getEditorTabId(): string {
  try {
    const storage = typeof window !== 'undefined' ? window.sessionStorage : null;
    if (storage) {
      const existing = storage.getItem(EDITOR_TAB_ID_SESSION_KEY);
      if (existing && !isReservedPrototypeKey(existing)) {
        return existing;
      }
      const created = generateTabId();
      storage.setItem(EDITOR_TAB_ID_SESSION_KEY, created);
      return created;
    }
  } catch {
    // Fall back to module-level ID when sessionStorage is unavailable
  }
  if (!fallbackEditorTabId) {
    fallbackEditorTabId = generateTabId();
  }
  return fallbackEditorTabId;
}

function readEditorLeaseMap(now: number = Date.now()): Record<string, number> {
  const map: Record<string, number> = {};
  try {
    const raw = window.localStorage.getItem(EDITOR_LEASE_STORAGE_KEY);
    if (!raw) return map;
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed === 'number') {
      if (Number.isFinite(parsed) && now - parsed < EDITOR_LEASE_TTL_MS) {
        map.__legacy__ = parsed;
      }
      return map;
    }
    if (typeof parsed === 'object' && parsed !== null && !Array.isArray(parsed)) {
      for (const [key, value] of Object.entries(parsed)) {
        if (
          !key ||
          isReservedPrototypeKey(key) ||
          typeof value !== 'number' ||
          !Number.isFinite(value)
        ) {
          continue;
        }
        if (now - value < EDITOR_LEASE_TTL_MS) {
          map[key] = value;
        }
      }
    }
  } catch {
    // Ignore storage or JSON parse errors
  }
  return map;
}

export function touchEditorLease(tabId: string = getEditorTabId()): void {
  if (!tabId || isReservedPrototypeKey(tabId)) return;
  try {
    const now = Date.now();
    const map = readEditorLeaseMap(now);
    map[tabId] = now;
    window.localStorage.setItem(EDITOR_LEASE_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // Ignore storage errors
  }
}

export function clearEditorLease(tabId: string = getEditorTabId()): void {
  try {
    const map = readEditorLeaseMap();
    if (Object.hasOwn(map, tabId)) {
      delete map[tabId];
    }
    if (Object.keys(map).length === 0) {
      window.localStorage.removeItem(EDITOR_LEASE_STORAGE_KEY);
    } else {
      window.localStorage.setItem(EDITOR_LEASE_STORAGE_KEY, JSON.stringify(map));
    }
  } catch {
    // Ignore storage errors
  }
}

export function hasActiveEditorLease(options?: { excludeTabId?: string }): boolean {
  const map = readEditorLeaseMap();
  const excludeTabId = options?.excludeTabId;
  for (const tabId of Object.keys(map)) {
    if (excludeTabId !== undefined && tabId === excludeTabId) {
      continue;
    }
    return true;
  }
  return false;
}

export const TEXT_CODE_EXTENSIONS = new Set([
  '.txt',
  '.md',
  '.csv',
  '.py',
  '.js',
  '.ts',
  '.tsx',
  '.jsx',
  '.java',
  '.c',
  '.cpp',
  '.h',
  '.hpp',
  '.cs',
  '.go',
  '.rs',
  '.sql',
  '.ipynb',
  '.json',
]);

let persistRequested = false;

function requestPersistentStorageOnce(): void {
  if (persistRequested) return;
  persistRequested = true;
  try {
    const storageManager = typeof navigator !== 'undefined' ? navigator.storage : undefined;
    const persist = storageManager?.persist;
    if (typeof persist === 'function') {
      Promise.resolve(persist.call(storageManager)).catch(() => {
        // Ignore storage persistence rejections
      });
    }
  } catch {
    // Ignore missing or restricted StorageManager API
  }
}

function openDatabase(): Promise<IDBDatabase> {
  if (typeof indexedDB === 'undefined') {
    return Promise.reject(new Error('IndexedDB is not available in this environment.'));
  }

  requestPersistentStorageOnce();

  return new Promise((resolve, reject) => {
    const request = indexedDB.open(FILE_DB_NAME, FILE_DB_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(FILE_STORE_NAME)) {
        db.createObjectStore(FILE_STORE_NAME, { keyPath: 'id' });
      }
    };

    request.onsuccess = () => {
      const db = request.result;
      db.onversionchange = () => {
        db.close();
      };
      resolve(db);
    };

    request.onerror = () => {
      reject(request.error ?? new Error('Failed to open IndexedDB database.'));
    };

    request.onblocked = () => {
      reject(new Error('IndexedDB open request was blocked.'));
    };
  });
}

function runRequest<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('IndexedDB request failed.'));
  });
}

function waitForTransaction(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error('IndexedDB transaction failed.'));
    tx.onabort = () => reject(tx.error ?? new Error('IndexedDB transaction aborted.'));
  });
}

interface InternalStoredFileRecord extends StoredFileRecord {
  data?: Uint8Array<ArrayBuffer>;
}

function shouldStoreFallbackBytes(file: Blob): boolean {
  if (typeof indexedDB !== 'undefined' && indexedDB.constructor?.name === 'FDBFactory') {
    return true;
  }
  try {
    const cloned = structuredClone(file);
    return !(cloned instanceof Blob);
  } catch {
    return true;
  }
}

export async function putFile(
  id: string,
  file: Blob,
  name: string,
  mimeType: string
): Promise<void> {
  const resolvedMimeType = mimeType || file.type || 'application/octet-stream';
  const fallbackBytes = shouldStoreFallbackBytes(file)
    ? await blobToUint8Array(file)
    : undefined;

  const db = await openDatabase();
  try {
    const tx = db.transaction(FILE_STORE_NAME, 'readwrite');
    const store = tx.objectStore(FILE_STORE_NAME);
    const record: InternalStoredFileRecord = {
      id,
      name,
      mimeType: resolvedMimeType,
      sizeBytes: file.size,
      blob: file,
      ...(fallbackBytes ? { data: fallbackBytes } : {}),
      createdAt: Date.now(),
    };
    await runRequest(store.put(record));
    await waitForTransaction(tx);
  } finally {
    db.close();
  }
}

export async function getFile(id: string): Promise<StoredFileRecord | undefined> {
  const db = await openDatabase();
  try {
    const tx = db.transaction(FILE_STORE_NAME, 'readonly');
    const store = tx.objectStore(FILE_STORE_NAME);
    const result = await runRequest<InternalStoredFileRecord | undefined>(store.get(id));
    await waitForTransaction(tx);
    if (!result) return undefined;

    let blob = result.blob;
    if (!(blob instanceof Blob) && result.data) {
      blob = new Blob([result.data], { type: result.mimeType });
    }

    return {
      id: result.id,
      name: result.name,
      mimeType: result.mimeType,
      sizeBytes: result.sizeBytes,
      blob,
      createdAt: result.createdAt,
    };
  } finally {
    db.close();
  }
}

export async function deleteFile(id: string): Promise<void> {
  const db = await openDatabase();
  try {
    const tx = db.transaction(FILE_STORE_NAME, 'readwrite');
    const store = tx.objectStore(FILE_STORE_NAME);
    await runRequest(store.delete(id));
    await waitForTransaction(tx);
  } finally {
    db.close();
  }
}

export async function listFileIds(): Promise<string[]> {
  const db = await openDatabase();
  try {
    const tx = db.transaction(FILE_STORE_NAME, 'readonly');
    const store = tx.objectStore(FILE_STORE_NAME);
    const keys = await runRequest<IDBValidKey[]>(store.getAllKeys());
    await waitForTransaction(tx);
    return keys.map((key) => String(key));
  } finally {
    db.close();
  }
}

export async function garbageCollectFiles(referenced: Set<string>): Promise<number> {
  const db = await openDatabase();
  try {
    const tx = db.transaction(FILE_STORE_NAME, 'readwrite');
    const store = tx.objectStore(FILE_STORE_NAME);
    const keys = await runRequest<IDBValidKey[]>(store.getAllKeys());
    let deletedCount = 0;

    for (const key of keys) {
      const id = String(key);
      if (!referenced.has(id)) {
        await runRequest(store.delete(key));
        deletedCount += 1;
      }
    }

    await waitForTransaction(tx);
    return deletedCount;
  } finally {
    db.close();
  }
}

function collectResourceFileIds(
  resources: readonly LessonResource[] | undefined,
  referenced: Set<string>
): void {
  if (!resources) return;
  for (const resource of resources) {
    if (resource.file?.id) {
      referenced.add(resource.file.id);
    }
    if (resource.assessment) {
      for (const question of resource.assessment.questions) {
        if (question.header.imageFile?.id) {
          referenced.add(question.header.imageFile.id);
        }
      }
    }
  }
}

export function collectReferencedFileIds(courses: Iterable<CourseTree>): Set<string> {
  const referenced = new Set<string>();

  for (const course of courses) {
    for (const chapter of course.chapters) {
      collectResourceFileIds(chapter.resources, referenced);
      for (const node of chapter.supplements ?? []) {
        collectResourceFileIds(node.resources, referenced);
      }
      for (const lesson of chapter.lessons) {
        collectResourceFileIds(lesson.resources, referenced);
        for (const node of lesson.supplements ?? []) {
          collectResourceFileIds(node.resources, referenced);
        }
      }
    }
    for (const spineNode of course.supplements ?? []) {
      collectResourceFileIds(spineNode.resources, referenced);
      for (const child of spineNode.children ?? []) {
        collectResourceFileIds(child.resources, referenced);
      }
    }
  }

  return referenced;
}

export const localMaterialFileRepository: MaterialFileRepository = {
  putFile,
  getFile,
  deleteFile,
  listFileIds,
  garbageCollectFiles,
};
