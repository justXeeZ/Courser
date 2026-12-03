import { describe, expect, it } from 'vitest';
import { BlobWriter, TextReader, ZipWriter } from '@zip.js/zip.js';
import {
  buildZipAttachmentPath,
  createCourseZipBlob,
  getZipCompressionLevel,
  isSafeArchiveEntryPath,
  isSafeZipAttachmentPath,
  openCourseZipArchive,
} from '@/lib/courseZip';

async function readBlobBytes(blob: Blob): Promise<Uint8Array> {
  if (typeof blob.arrayBuffer === 'function') {
    return new Uint8Array(await blob.arrayBuffer());
  }
  return new Promise<Uint8Array>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(new Uint8Array(reader.result as ArrayBuffer));
    reader.onerror = () => reject(reader.error ?? new Error('Failed to read Blob.'));
    reader.readAsArrayBuffer(blob);
  });
}

describe('courseZip', () => {
  it('sanitizes attachment paths deterministically via buildZipAttachmentPath', () => {
    expect(buildZipAttachmentPath('cs101-file-1234abcd', 'lecture slides (v1).pdf')).toBe(
      'files/cs101-file-1234abcd-lecture_slides__v1_.pdf'
    );
    expect(buildZipAttachmentPath('cs101-file-1234abcd', '../../evil\\file\n.txt')).toBe(
      'files/cs101-file-1234abcd-file'
    );
    expect(buildZipAttachmentPath('cs101-file-1234abcd', '...')).toBe(
      'files/cs101-file-1234abcd-file'
    );
    const longName = `${'a'.repeat(160)}.pdf`;
    const built = buildZipAttachmentPath('cs101-file-1234abcd', longName);
    expect(built.startsWith('files/cs101-file-1234abcd-')).toBe(true);
    expect(built.length).toBeLessThanOrEqual('files/cs101-file-1234abcd-'.length + 120);
  });

  it('validates attachment paths strictly with isSafeZipAttachmentPath', () => {
    expect(isSafeZipAttachmentPath('files/cs101-file-1234abcd-slides.pdf')).toBe(true);

    expect(isSafeZipAttachmentPath('../evil')).toBe(false);
    expect(isSafeZipAttachmentPath('/etc/passwd')).toBe(false);
    expect(isSafeZipAttachmentPath('files/../evil')).toBe(false);
    expect(isSafeZipAttachmentPath('files/sub/dir.pdf')).toBe(false);
    expect(isSafeZipAttachmentPath('files\\evil.pdf')).toBe(false);
    expect(isSafeZipAttachmentPath('files/evil\x00.pdf')).toBe(false);
    expect(isSafeZipAttachmentPath('files/')).toBe(false);
    expect(isSafeZipAttachmentPath('files/.')).toBe(false);
    expect(isSafeZipAttachmentPath('files/..')).toBe(false);
    expect(isSafeZipAttachmentPath('course.json')).toBe(false);
    expect(isSafeZipAttachmentPath('')).toBe(false);
  });

  it('validates archive entry paths with isSafeArchiveEntryPath', () => {
    expect(isSafeArchiveEntryPath('course.json')).toBe(true);
    expect(isSafeArchiveEntryPath('files/cs101-file-1234abcd-slides.pdf')).toBe(true);

    expect(isSafeArchiveEntryPath('../evil.txt')).toBe(false);
    expect(isSafeArchiveEntryPath('files/../../evil.txt')).toBe(false);
    expect(isSafeArchiveEntryPath('/etc/passwd')).toBe(false);
    expect(isSafeArchiveEntryPath('files\\evil.txt')).toBe(false);
    expect(isSafeArchiveEntryPath('C:evil.txt')).toBe(false);
    expect(isSafeArchiveEntryPath('bad\x07.txt')).toBe(false);
    expect(isSafeArchiveEntryPath('')).toBe(false);
  });

  it('chooses STORE (0) for compressed media/archives and DEFLATE (6) for text/JSON', () => {
    for (const ext of ['.mp4', '.pdf', '.png', '.mp3', '.zip', '.MP4']) {
      expect(getZipCompressionLevel(`files/sample${ext}`)).toBe(0);
    }
    for (const ext of ['.json', '.txt', '.md', '.csv']) {
      expect(getZipCompressionLevel(`files/sample${ext}`)).toBe(6);
    }
  });

  it('round-trips course.json and binary attachment Blobs through createCourseZipBlob and openCourseZipArchive', async () => {
    const courseJson = JSON.stringify({ hello: 'courser', version: 2 });
    const pdfBytes = new Uint8Array([37, 80, 68, 70, 45, 49, 46, 55, 10, 0, 255]);
    const path = 'files/cs101-file-aa11bb22-syllabus.pdf';

    const zipBlob = await createCourseZipBlob(courseJson, [
      { path, blob: new Blob([pdfBytes], { type: 'application/pdf' }) },
    ]);

    const opened = await openCourseZipArchive(zipBlob, 1024 * 1024);
    expect(opened.ok).toBe(true);
    if (!opened.ok) return;

    try {
      expect(opened.archive.courseJsonText).toBe(courseJson);
      const restoredBlob = await opened.archive.readAttachmentBlob(path, 'application/pdf');
      expect(restoredBlob).not.toBeNull();
      expect(await readBlobBytes(restoredBlob!)).toEqual(pdfBytes);

      const missingBlob = await opened.archive.readAttachmentBlob(
        'files/missing.pdf',
        'application/pdf'
      );
      expect(missingBlob).toBeNull();
    } finally {
      await opened.archive.close();
    }
  });

  it('rejects corrupt non-ZIP blobs cleanly', async () => {
    const corrupt = new Blob(['this is not a zip file'], { type: 'application/zip' });
    const opened = await openCourseZipArchive(corrupt, 1024 * 1024);
    expect(opened.ok).toBe(false);
  });

  it('rejects ZIP archives missing course.json at the root', async () => {
    const writer = new BlobWriter('application/zip');
    const zipWriter = new ZipWriter(writer);
    await zipWriter.add('files/readme.txt', new TextReader('hello'));
    await zipWriter.close();
    const zipBlob = await writer.getData();

    const opened = await openCourseZipArchive(zipBlob, 1024 * 1024);
    expect(opened.ok).toBe(false);
    if (!opened.ok) {
      expect(opened.error).toContain('course.json');
    }
  });

  it('rejects ZIP archives containing zip-slip traversal entries', async () => {
    const writer = new BlobWriter('application/zip');
    const zipWriter = new ZipWriter(writer);
    await zipWriter.add('course.json', new TextReader('{}'));
    await zipWriter.add('../evil.txt', new TextReader('pwned'));
    await zipWriter.close();
    const zipBlob = await writer.getData();

    const opened = await openCourseZipArchive(zipBlob, 1024 * 1024);
    expect(opened.ok).toBe(false);
    if (!opened.ok) {
      expect(opened.error).toMatch(/unsafe file path/i);
    }
  });

  it('rejects ZIP archives whose course.json exceeds maxCourseJsonBytes', async () => {
    const oversizedJson = JSON.stringify({ payload: 'x'.repeat(2048) });
    const zipBlob = await createCourseZipBlob(oversizedJson, []);

    const opened = await openCourseZipArchive(zipBlob, 512);
    expect(opened.ok).toBe(false);
    if (!opened.ok) {
      expect(opened.error).toMatch(/50 MB|size limit/i);
    }
  });
});
