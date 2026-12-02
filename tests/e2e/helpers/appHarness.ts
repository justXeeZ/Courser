import React from 'react';
import { cleanup, render, type RenderResult } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { vi } from 'vitest';
import App from '@/App';

export const STORAGE_KEYS = {
  catalog: 'college_course_trees_catalog_v2',
  catalogCorruptBackup: 'college_course_trees_catalog_v2_corrupt_backup',
  progress: 'college_course_trees_progress_v1',
  progressCorruptBackup: 'college_course_trees_progress_v1_corrupt_backup',
  editorLease: 'college_course_trees_editor_lease',
  theme: 'college_course_trees_theme',
} as const;

export const IDB_CONFIG = {
  dbName: 'college_course_trees',
  version: 1,
  storeName: 'files',
} as const;

export interface IdbFileRecordSummary {
  id: string;
  name: string;
  mimeType: string;
  sizeBytes: number;
}

export interface CreatedBlobRecord {
  url: string;
  blob: Blob | MediaSource;
  type: string;
  size: number;
  readText: () => Promise<string>;
}

export interface CapturedAnchorClick {
  download: string;
  href: string;
}

export interface BrowserMocksHandle {
  openSpy: ReturnType<typeof vi.spyOn>;
  createdBlobs: CreatedBlobRecord[];
  anchorClicks: CapturedAnchorClick[];
  clipboardWriteSpy: ReturnType<typeof vi.fn>;
  setViewportWidth: (width: number) => void;
  restore: () => void;
}

export type RenderAppOptions =
  | string
  | {
      route?: string;
      initialEntries?: string[];
      initialIndex?: number;
    };

function evaluateMediaQuery(query: string, prefersDark: boolean): boolean {
  const parts = query
    .split(/\s+and\s+/i)
    .map((part) => part.trim())
    .filter(Boolean);

  if (parts.length === 0) return false;

  return parts.every((part) => {
    const colorSchemeMatch = /^\(\s*prefers-color-scheme\s*:\s*(dark|light)\s*\)$/i.exec(part);
    if (colorSchemeMatch) {
      const scheme = colorSchemeMatch[1].toLowerCase();
      return scheme === 'dark' ? prefersDark : !prefersDark;
    }

    const minWidthMatch = /^\(\s*min-width\s*:\s*(\d+(?:\.\d+)?)px\s*\)$/i.exec(part);
    if (minWidthMatch) {
      return window.innerWidth >= Number(minWidthMatch[1]);
    }

    const maxWidthMatch = /^\(\s*max-width\s*:\s*(\d+(?:\.\d+)?)px\s*\)$/i.exec(part);
    if (maxWidthMatch) {
      return window.innerWidth <= Number(maxWidthMatch[1]);
    }

    return false;
  });
}

async function readBlobText(obj: Blob | MediaSource): Promise<string> {
  if (!(obj instanceof Blob)) {
    return '';
  }
  if (typeof obj.text === 'function') {
    return obj.text();
  }
  if (typeof FileReader !== 'undefined') {
    return new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : '');
      reader.onerror = () => reject(reader.error ?? new Error('Failed to read Blob as text.'));
      reader.readAsText(obj);
    });
  }
  return new Response(obj).text();
}

export async function resetBrowserState(): Promise<void> {
  cleanup();
  window.localStorage.clear();
  window.sessionStorage.clear();
  document.documentElement.classList.remove('dark');

  if (typeof indexedDB === 'undefined') {
    return;
  }

  let dbNames: string[] = [IDB_CONFIG.dbName];
  if (typeof indexedDB.databases === 'function') {
    try {
      const databases = await indexedDB.databases();
      dbNames = databases
        .map((db) => db.name)
        .filter((name): name is string => typeof name === 'string' && name.length > 0);
    } catch {
      dbNames = [IDB_CONFIG.dbName];
    }
  }

  await Promise.all(
    dbNames.map(
      (name) =>
        new Promise<void>((resolve, reject) => {
          const req = indexedDB.deleteDatabase(name);
          req.onsuccess = () => resolve();
          req.onblocked = () => resolve();
          req.onerror = () => reject(req.error ?? new Error(`Failed to delete IndexedDB "${name}".`));
        })
    )
  );
}

export function installBrowserMocks(options?: {
  innerWidth?: number;
  matchMediaDark?: boolean;
}): BrowserMocksHandle {
  const prefersDark = options?.matchMediaDark ?? false;

  const origInnerWidthDescriptor = Object.getOwnPropertyDescriptor(window, 'innerWidth');
  const origMatchMediaDescriptor = Object.getOwnPropertyDescriptor(window, 'matchMedia');
  const origCreateObjectURLDescriptor = Object.getOwnPropertyDescriptor(URL, 'createObjectURL');
  const origRevokeObjectURLDescriptor = Object.getOwnPropertyDescriptor(URL, 'revokeObjectURL');
  const origClipboardDescriptor = Object.getOwnPropertyDescriptor(navigator, 'clipboard');
  const origScrollIntoViewDescriptor = Object.getOwnPropertyDescriptor(
    Element.prototype,
    'scrollIntoView'
  );

  const setViewportWidth = (width: number) => {
    Object.defineProperty(window, 'innerWidth', {
      configurable: true,
      writable: true,
      value: width,
    });
    window.dispatchEvent(new Event('resize'));
  };

  if (options?.innerWidth !== undefined) {
    Object.defineProperty(window, 'innerWidth', {
      configurable: true,
      writable: true,
      value: options.innerWidth,
    });
  }

  const matchMediaMock = vi.fn().mockImplementation((query: string): MediaQueryList => ({
    matches: evaluateMediaQuery(query, prefersDark),
    media: query,
    onchange: null,
    addListener: vi.fn(),
    removeListener: vi.fn(),
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    dispatchEvent: vi.fn(() => false),
  }));

  Object.defineProperty(window, 'matchMedia', {
    configurable: true,
    writable: true,
    value: matchMediaMock,
  });

  const openSpy = vi.spyOn(window, 'open').mockImplementation(() => null);

  const createdBlobs: CreatedBlobRecord[] = [];
  let blobCounter = 0;
  const createObjectURLMock = vi.fn((obj: Blob | MediaSource) => {
    const url = `blob:e2e-${++blobCounter}`;
    const isBlob = obj instanceof Blob;
    createdBlobs.push({
      url,
      blob: obj,
      type: isBlob ? obj.type : '',
      size: isBlob ? obj.size : 0,
      readText: () => readBlobText(obj),
    });
    return url;
  });
  const revokeObjectURLMock = vi.fn();

  Object.defineProperty(URL, 'createObjectURL', {
    configurable: true,
    writable: true,
    value: createObjectURLMock,
  });
  Object.defineProperty(URL, 'revokeObjectURL', {
    configurable: true,
    writable: true,
    value: revokeObjectURLMock,
  });

  const anchorClicks: CapturedAnchorClick[] = [];
  const anchorClickSpy = vi
    .spyOn(HTMLAnchorElement.prototype, 'click')
    .mockImplementation(function (this: HTMLAnchorElement) {
      anchorClicks.push({
        download: this.download,
        href: this.getAttribute('href') ?? this.href,
      });
    });

  const clipboardWriteSpy = vi.fn().mockResolvedValue(undefined);
  Object.defineProperty(navigator, 'clipboard', {
    configurable: true,
    value: {
      writeText: clipboardWriteSpy,
    },
  });

  Object.defineProperty(Element.prototype, 'scrollIntoView', {
    configurable: true,
    writable: true,
    value: vi.fn(),
  });

  const restore = () => {
    openSpy.mockRestore();
    anchorClickSpy.mockRestore();

    if (origInnerWidthDescriptor) {
      Object.defineProperty(window, 'innerWidth', origInnerWidthDescriptor);
    }
    if (origMatchMediaDescriptor) {
      Object.defineProperty(window, 'matchMedia', origMatchMediaDescriptor);
    } else {
      delete (window as { matchMedia?: unknown }).matchMedia;
    }

    if (origCreateObjectURLDescriptor) {
      Object.defineProperty(URL, 'createObjectURL', origCreateObjectURLDescriptor);
    } else {
      delete (URL as { createObjectURL?: unknown }).createObjectURL;
    }

    if (origRevokeObjectURLDescriptor) {
      Object.defineProperty(URL, 'revokeObjectURL', origRevokeObjectURLDescriptor);
    } else {
      delete (URL as { revokeObjectURL?: unknown }).revokeObjectURL;
    }

    if (origClipboardDescriptor) {
      Object.defineProperty(navigator, 'clipboard', origClipboardDescriptor);
    } else {
      delete (navigator as { clipboard?: unknown }).clipboard;
    }

    if (origScrollIntoViewDescriptor) {
      Object.defineProperty(Element.prototype, 'scrollIntoView', origScrollIntoViewDescriptor);
    } else {
      delete (Element.prototype as { scrollIntoView?: unknown }).scrollIntoView;
    }
  };

  return {
    openSpy,
    createdBlobs,
    anchorClicks,
    clipboardWriteSpy,
    setViewportWidth,
    restore,
  };
}

export function renderApp(routeOrOptions: RenderAppOptions = '/'): RenderResult {
  const initialEntries =
    typeof routeOrOptions === 'string'
      ? [routeOrOptions]
      : routeOrOptions.initialEntries ?? [routeOrOptions.route ?? '/'];

  const initialIndex =
    typeof routeOrOptions === 'string' ? undefined : routeOrOptions.initialIndex;

  return render(
    React.createElement(
      MemoryRouter,
      { initialEntries, ...(initialIndex !== undefined ? { initialIndex } : {}) },
      React.createElement(App)
    )
  );
}

export interface SessionStorageSnapshot {
  entries: Array<[string, string]>;
}

export function captureSessionStorage(): SessionStorageSnapshot {
  const entries: Array<[string, string]> = [];
  for (let i = 0; i < window.sessionStorage.length; i += 1) {
    const key = window.sessionStorage.key(i);
    if (key !== null) {
      const value = window.sessionStorage.getItem(key);
      if (value !== null) {
        entries.push([key, value]);
      }
    }
  }
  return { entries };
}

export function restoreSessionStorage(snapshot: SessionStorageSnapshot): void {
  window.sessionStorage.clear();
  for (const [key, value] of snapshot.entries) {
    window.sessionStorage.setItem(key, value);
  }
}

export async function withIsolatedTabSession<T>(fn: () => Promise<T> | T): Promise<T> {
  const previous = captureSessionStorage();
  window.sessionStorage.clear();
  try {
    return await fn();
  } finally {
    restoreSessionStorage(previous);
  }
}

export async function readIdbFileRecords(): Promise<IdbFileRecordSummary[]> {
  if (typeof indexedDB === 'undefined') {
    return [];
  }

  if (typeof indexedDB.databases === 'function') {
    const databases = await indexedDB.databases();
    const exists = databases.some((db) => db.name === IDB_CONFIG.dbName);
    if (!exists) {
      return [];
    }
  }

  const db = await new Promise<IDBDatabase>((resolve, reject) => {
    const req = indexedDB.open(IDB_CONFIG.dbName);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('Failed to open IndexedDB.'));
    req.onblocked = () => reject(new Error('IndexedDB open request blocked.'));
  });

  try {
    if (!db.objectStoreNames.contains(IDB_CONFIG.storeName)) {
      return [];
    }

    const records = await new Promise<Array<Record<string, unknown>>>((resolve, reject) => {
      const tx = db.transaction(IDB_CONFIG.storeName, 'readonly');
      const store = tx.objectStore(IDB_CONFIG.storeName);
      const req = store.getAll();
      req.onsuccess = () => resolve(Array.isArray(req.result) ? req.result : []);
      req.onerror = () => reject(req.error ?? new Error('Failed to read IndexedDB store.'));
    });

    return records.map((rec) => ({
      id: typeof rec.id === 'string' ? rec.id : '',
      name: typeof rec.name === 'string' ? rec.name : '',
      mimeType: typeof rec.mimeType === 'string' ? rec.mimeType : '',
      sizeBytes: typeof rec.sizeBytes === 'number' ? rec.sizeBytes : 0,
    }));
  } finally {
    db.close();
  }
}

export function makeSyntheticFile(
  name: string,
  content: string | Uint8Array,
  mimeType: string,
  overrideSize?: number
): File {
  const part: BlobPart = typeof content === 'string' ? content : new Uint8Array(content);
  const file = new File([part], name, { type: mimeType });
  if (overrideSize !== undefined) {
    Object.defineProperty(file, 'size', {
      configurable: true,
      value: overrideSize,
    });
  }
  return file;
}

export function makeManyLinesText(lineCount: number): string {
  const lines: string[] = [];
  for (let i = 1; i <= lineCount; i += 1) {
    lines.push(`Line ${i}: Courser text viewer sample content`);
  }
  return lines.join('\n');
}
