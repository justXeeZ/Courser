import type { Entry, FileEntry } from '@zip.js/zip.js';

export const ZIP_COURSE_ENTRY_PATH = 'course.json';
export const ZIP_FILES_DIR = 'files/';

type ZipJsModule = typeof import('@zip.js/zip.js');

let configuredZipModulePromise: Promise<ZipJsModule> | null = null;

async function loadZipJs(): Promise<ZipJsModule> {
  if (!configuredZipModulePromise) {
    configuredZipModulePromise = import('@zip.js/zip.js').then((zip) => {
      zip.configure({ useWebWorkers: false });
      return zip;
    });
  }
  return configuredZipModulePromise;
}

function hasControlChars(value: string): boolean {
  for (let i = 0; i < value.length; i += 1) {
    const code = value.charCodeAt(i);
    if (code < 0x20 || code === 0x7f) {
      return true;
    }
  }
  return false;
}

function stripControlChars(value: string): string {
  let result = '';
  for (let i = 0; i < value.length; i += 1) {
    const code = value.charCodeAt(i);
    if (code >= 0x20 && code !== 0x7f) {
      result += value[i];
    }
  }
  return result;
}

/**
 * Formats a deterministic, collision-free archive entry path:
 * `files/<fileId>-<sanitizedFilename>`
 */
export function buildZipAttachmentPath(fileId: string, originalName: string): string {
  const sanitized = stripControlChars(originalName.replace(/[/\\]/g, '_'))
    .trim()
    .replace(/[^a-zA-Z0-9._-]/g, '_')
    .slice(0, 120);
  const safeName =
    sanitized && sanitized !== '.' && sanitized !== '..' && !sanitized.includes('..')
      ? sanitized
      : 'file';
  return `${ZIP_FILES_DIR}${fileId}-${safeName}`;
}

/**
 * Strict zip-slip & path-hygiene guard for course attachment entries:
 * - Must start with `files/`
 * - Must be a single flat file directly inside `files/` (no nested `/` or `\`)
 * - Must not contain `..`, leading `/`, or ASCII control chars
 */
export function isSafeZipAttachmentPath(entryPath: string): boolean {
  if (!entryPath.startsWith(ZIP_FILES_DIR)) return false;
  if (entryPath.includes('\\') || hasControlChars(entryPath)) return false;
  const remainder = entryPath.slice(ZIP_FILES_DIR.length);
  if (!remainder || remainder.includes('/')) return false;
  if (remainder === '.' || remainder === '..' || remainder.includes('..')) return false;
  return true;
}

/**
 * Guard for any entry inside an untrusted ZIP archive (rejects zip-slip globally).
 */
export function isSafeArchiveEntryPath(filename: string): boolean {
  if (!filename || filename.startsWith('/') || filename.includes('\\')) return false;
  if (/^[a-zA-Z]:/.test(filename)) return false;
  if (hasControlChars(filename)) return false;
  const segments = filename.split('/');
  return !segments.some((seg) => seg === '..');
}

const ALREADY_COMPRESSED_EXTENSIONS = new Set([
  '.mp4',
  '.webm',
  '.mov',
  '.mkv',
  '.avi',
  '.m4v',
  '.mp3',
  '.m4a',
  '.aac',
  '.ogg',
  '.opus',
  '.flac',
  '.jpg',
  '.jpeg',
  '.png',
  '.gif',
  '.webp',
  '.avif',
  '.pdf',
  '.zip',
  '.gz',
  '.br',
  '.7z',
  '.rar',
  '.docx',
  '.xlsx',
  '.pptx',
  '.epub',
]);

/**
 * Uses STORE (`0`) for already-compressed media/archives and DEFLATE (`6`) for text/JSON.
 */
export function getZipCompressionLevel(filename: string): 0 | 6 {
  const lower = filename.toLowerCase();
  const dot = lower.lastIndexOf('.');
  const ext = dot >= 0 ? lower.slice(dot) : '';
  return ALREADY_COMPRESSED_EXTENSIONS.has(ext) ? 0 : 6;
}

export interface ZipAttachmentInput {
  path: string;
  blob: Blob;
}

/**
 * Builds a `.course.zip` archive streaming `course.json` and attachment `Blob`s.
 */
export async function createCourseZipBlob(
  courseJsonText: string,
  attachments: ZipAttachmentInput[]
): Promise<Blob> {
  for (const att of attachments) {
    if (!isSafeZipAttachmentPath(att.path)) {
      throw new Error(`Invalid attachment path "${att.path}": paths must stay inside "files/".`);
    }
  }

  const { BlobReader, BlobWriter, TextReader, ZipWriter } = await loadZipJs();
  const blobWriter = new BlobWriter('application/zip');
  const zipWriter = new ZipWriter(blobWriter);

  await zipWriter.add(ZIP_COURSE_ENTRY_PATH, new TextReader(courseJsonText), { level: 6 });

  for (const att of attachments) {
    await zipWriter.add(att.path, new BlobReader(att.blob), {
      level: getZipCompressionLevel(att.path),
    });
  }

  await zipWriter.close();
  return blobWriter.getData();
}

export interface OpenedCourseZip {
  courseJsonText: string;
  readAttachmentBlob: (path: string, mimeType: string) => Promise<Blob | null>;
  close: () => Promise<void>;
}

export type OpenCourseZipResult =
  | { ok: true; archive: OpenedCourseZip }
  | { ok: false; error: string };

function isFileEntry(entry: Entry): entry is FileEntry {
  return !entry.directory;
}

/**
 * Opens an untrusted `.course.zip` archive, enforces zip-slip and `course.json` size guards,
 * and exposes streaming per-attachment `Blob` extraction.
 */
export async function openCourseZipArchive(
  zipBlob: Blob,
  maxCourseJsonBytes: number
): Promise<OpenCourseZipResult> {
  const { BlobReader, BlobWriter, TextWriter, ZipReader } = await loadZipJs();
  const reader = new ZipReader(new BlobReader(zipBlob));
  let closed = false;

  const close = async () => {
    if (closed) return;
    closed = true;
    await reader.close();
  };

  try {
    const entries = await reader.getEntries();

    for (const entry of entries) {
      if (!isSafeArchiveEntryPath(entry.filename)) {
        await close();
        return {
          ok: false,
          error: 'ZIP archive contains an unsafe file path.',
        };
      }
    }

    const courseEntry = entries.find(
      (entry): entry is FileEntry =>
        isFileEntry(entry) && entry.filename === ZIP_COURSE_ENTRY_PATH
    );

    if (!courseEntry) {
      await close();
      return {
        ok: false,
        error: 'ZIP archive is missing required "course.json" at the archive root.',
      };
    }

    if (courseEntry.uncompressedSize > maxCourseJsonBytes) {
      await close();
      return {
        ok: false,
        error: 'Course JSON inside ZIP exceeds the 50 MB import size limit.',
      };
    }

    const courseJsonText = await courseEntry.getData(new TextWriter());
    if (courseJsonText.length > maxCourseJsonBytes) {
      await close();
      return {
        ok: false,
        error: 'Course JSON inside ZIP exceeds the 50 MB import size limit.',
      };
    }

    const attachmentEntries = new Map<string, FileEntry>();
    for (const entry of entries) {
      if (isFileEntry(entry) && isSafeZipAttachmentPath(entry.filename)) {
        attachmentEntries.set(entry.filename, entry);
      }
    }

    const readAttachmentBlob = async (path: string, mimeType: string): Promise<Blob | null> => {
      if (!isSafeZipAttachmentPath(path)) return null;
      const entry = attachmentEntries.get(path);
      if (!entry) return null;
      return entry.getData(new BlobWriter(mimeType));
    };

    return {
      ok: true,
      archive: {
        courseJsonText,
        readAttachmentBlob,
        close,
      },
    };
  } catch (err) {
    await close().catch(() => undefined);
    if (err instanceof Error && /unsafe filename/i.test(err.message)) {
      return {
        ok: false,
        error: 'ZIP archive contains an unsafe file path.',
      };
    }
    return {
      ok: false,
      error: 'Unable to read ZIP archive. Ensure the file is a valid .course.zip package.',
    };
  }
}
