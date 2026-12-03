import { TEXT_CODE_EXTENSIONS, getFile } from '@/lib/fileStore';
import {
  BLOCKED_INLINE_EXTENSIONS,
  BLOCKED_INLINE_MIME_TYPES,
  isAllowedRasterImage,
} from '@/lib/materialValidation';

const INLINE_TAB_MIME_TYPES = new Set([
  'application/pdf',
  'video/mp4',
  'video/webm',
  'video/quicktime',
  'video/x-m4v',
  'video/ogg',
  'audio/mpeg',
  'audio/mp3',
  'audio/wav',
  'audio/x-wav',
  'audio/wave',
  'audio/mp4',
  'audio/x-m4a',
  'audio/webm',
  'audio/ogg',
]);

const INLINE_EXTENSION_MIME_FALLBACKS: Record<string, string> = {
  '.pdf': 'application/pdf',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.mov': 'video/quicktime',
  '.m4v': 'video/x-m4v',
  '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav',
  '.m4a': 'audio/mp4',
  '.ogg': 'audio/ogg',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
};

const TEXT_CODE_MIME_TYPES = new Set(['application/json']);

const URL_REVOKE_DELAY_MS = 60_000;

function getLowerExtension(fileName: string): string {
  const trimmed = fileName.trim();
  const lastDot = trimmed.lastIndexOf('.');
  return lastDot >= 0 ? trimmed.slice(lastDot).toLowerCase() : '';
}

function isTextOrCodeFile(mimeType: string, extension: string): boolean {
  if (BLOCKED_INLINE_MIME_TYPES.has(mimeType) || BLOCKED_INLINE_EXTENSIONS.has(extension)) {
    return false;
  }
  return (
    mimeType.startsWith('text/') ||
    TEXT_CODE_MIME_TYPES.has(mimeType) ||
    TEXT_CODE_EXTENSIONS.has(extension)
  );
}

function isInlineTabMedia(mimeType: string, extension: string, fileName: string): boolean {
  if (BLOCKED_INLINE_MIME_TYPES.has(mimeType) || BLOCKED_INLINE_EXTENSIONS.has(extension)) {
    return false;
  }
  if (isAllowedRasterImage(fileName, mimeType) || INLINE_TAB_MIME_TYPES.has(mimeType)) {
    return true;
  }
  if (!mimeType || mimeType === 'application/octet-stream') {
    return extension in INLINE_EXTENSION_MIME_FALLBACKS;
  }
  return false;
}

export async function openStoredFile(id: string): Promise<boolean> {
  const record = await getFile(id);
  if (!record) return false;

  const mimeType = (record.mimeType || record.blob.type || '').split(';')[0].trim().toLowerCase();
  const extension = getLowerExtension(record.name);

  let blobToOpen = record.blob;
  let openMode: 'tab' | 'download' = 'download';

  if (isTextOrCodeFile(mimeType, extension)) {
    blobToOpen = new Blob([record.blob], { type: 'text/plain' });
    openMode = 'tab';
  } else if (isInlineTabMedia(mimeType, extension, record.name)) {
    const isPdf = extension === '.pdf' || mimeType === 'application/pdf';
    if (isPdf) {
      blobToOpen =
        record.blob.type === 'application/pdf'
          ? record.blob
          : new Blob([record.blob], { type: 'application/pdf' });
    } else {
      const fallbackMime = INLINE_EXTENSION_MIME_FALLBACKS[extension];
      if ((!record.blob.type || record.blob.type === 'application/octet-stream') && fallbackMime) {
        blobToOpen = new Blob([record.blob], { type: fallbackMime });
      }
    }
    openMode = 'tab';
  }

  const url = URL.createObjectURL(blobToOpen);
  setTimeout(() => {
    URL.revokeObjectURL(url);
  }, URL_REVOKE_DELAY_MS);

  if (openMode === 'tab') {
    window.open(url, '_blank', 'noopener,noreferrer');
  } else {
    const link = document.createElement('a');
    link.href = url;
    link.download = record.name;
    link.rel = 'noopener noreferrer';
    link.style.display = 'none';
    document.body?.appendChild(link);
    link.click();
    link.remove();
  }

  return true;
}
