import { describe, expect, it } from 'vitest';
import { classifyStoredFile } from '@/lib/viewerFileClassifier';

describe('classifyStoredFile', () => {
  it('maps common audio and video extensions to canonical MIME types', () => {
    expect(classifyStoredFile('a.m4a', 'audio/x-m4a')).toEqual({
      category: 'audio',
      effectiveMime: 'audio/mp4',
    });
    expect(classifyStoredFile('a.m4a', '')).toEqual({
      category: 'audio',
      effectiveMime: 'audio/mp4',
    });
    expect(classifyStoredFile('a.flac', 'audio/x-flac')).toEqual({
      category: 'audio',
      effectiveMime: 'audio/flac',
    });
    expect(classifyStoredFile('a.mp3', 'application/octet-stream')).toEqual({
      category: 'audio',
      effectiveMime: 'audio/mpeg',
    });
    expect(classifyStoredFile('a.mp4', 'video/mp4')).toEqual({
      category: 'video',
      effectiveMime: 'video/mp4',
    });
    expect(classifyStoredFile('a.exe', 'application/x-msdownload')).toEqual({
      category: 'unsupported',
      effectiveMime: 'application/x-msdownload',
    });
  });
});
