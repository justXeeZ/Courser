import { TEXT_CODE_EXTENSIONS } from '@/lib/fileStore';
import {
  BLOCKED_INLINE_EXTENSIONS,
  BLOCKED_INLINE_MIME_TYPES,
  RASTER_IMAGE_MIME_TYPES,
  extractExtension,
  isAllowedRasterImage,
} from '@/lib/materialValidation';

export type FileCategory = 'pdf' | 'video' | 'audio' | 'image' | 'text' | 'unsupported';

export type FileLoadState =
  | { status: 'idle' }
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | {
      status: 'ready';
      category: FileCategory;
      blobUrl: string;
      fileName: string;
      mimeType: string;
      sizeBytes: number;
      textContent?: string;
      textTooLarge?: boolean;
    };

export const MAX_TEXT_PREVIEW_BYTES = 1_048_576; // 1 MB
export const MAX_TEXT_PREVIEW_LINES = 10_000;

const VIDEO_EXT_MIME: Record<string, string> = {
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.mov': 'video/quicktime',
  '.m4v': 'video/x-m4v',
  '.ogv': 'video/ogg',
};

const AUDIO_EXT_MIME: Record<string, string> = {
  '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav',
  '.m4a': 'audio/mp4',
  '.ogg': 'audio/ogg',
  '.oga': 'audio/ogg',
  '.opus': 'audio/ogg',
  '.aac': 'audio/aac',
  '.flac': 'audio/flac',
  '.weba': 'audio/webm',
};

const IMAGE_EXT_MIME: Record<string, string> = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.bmp': 'image/bmp',
  '.avif': 'image/avif',
};

export const CATEGORY_LABELS: Record<FileCategory, string> = {
  pdf: 'PDF',
  video: 'Video',
  audio: 'Audio',
  image: 'Image',
  text: 'Text / Code',
  unsupported: 'File',
};

export const SPEED_OPTIONS = [0.75, 1, 1.25, 1.5, 2] as const;

export function classifyStoredFile(
  name: string,
  mimeType: string
): { category: FileCategory; effectiveMime: string } {
  const ext = extractExtension(name);
  const normalizedMime = (mimeType || '').split(';')[0].trim().toLowerCase();

  if (
    BLOCKED_INLINE_EXTENSIONS.has(ext) ||
    BLOCKED_INLINE_MIME_TYPES.has(normalizedMime)
  ) {
    return {
      category: 'unsupported',
      effectiveMime: normalizedMime || 'application/octet-stream',
    };
  }

  if (normalizedMime === 'application/pdf' || ext === '.pdf') {
    return { category: 'pdf', effectiveMime: 'application/pdf' };
  }

  if (normalizedMime.startsWith('video/') || ext in VIDEO_EXT_MIME) {
    return {
      category: 'video',
      effectiveMime:
        VIDEO_EXT_MIME[ext] ??
        (normalizedMime && normalizedMime !== 'application/octet-stream'
          ? normalizedMime
          : 'video/mp4'),
    };
  }

  if (normalizedMime.startsWith('audio/') || ext in AUDIO_EXT_MIME) {
    return {
      category: 'audio',
      effectiveMime:
        AUDIO_EXT_MIME[ext] ??
        (normalizedMime && normalizedMime !== 'application/octet-stream'
          ? normalizedMime
          : 'audio/mpeg'),
    };
  }

  if (isAllowedRasterImage(name, normalizedMime)) {
    return {
      category: 'image',
      effectiveMime:
        normalizedMime && RASTER_IMAGE_MIME_TYPES.has(normalizedMime)
          ? normalizedMime
          : (IMAGE_EXT_MIME[ext] ?? 'image/png'),
    };
  }

  if (
    normalizedMime.startsWith('text/') ||
    normalizedMime === 'application/json' ||
    normalizedMime === 'application/csv' ||
    normalizedMime === 'application/x-ipynb+json' ||
    TEXT_CODE_EXTENSIONS.has(ext)
  ) {
    return {
      category: 'text',
      effectiveMime: 'text/plain;charset=utf-8',
    };
  }

  return {
    category: 'unsupported',
    effectiveMime: normalizedMime || 'application/octet-stream',
  };
}
