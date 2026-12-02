import { describe, expect, it, vi } from 'vitest';
import { blobToUint8Array, readBlobAsText } from '@/lib/fileRead';

describe('fileRead', () => {
  it('readBlobAsText uses blob.text() when available', async () => {
    const blob = new Blob(['Hello Courser UTF-8 ✓'], { type: 'text/plain' });
    const textSpy = vi.fn().mockResolvedValue('Hello Courser UTF-8 ✓');
    Object.defineProperty(blob, 'text', { value: textSpy, configurable: true });

    await expect(readBlobAsText(blob)).resolves.toBe('Hello Courser UTF-8 ✓');
    expect(textSpy).toHaveBeenCalledTimes(1);
  });

  it('readBlobAsText falls back to FileReader.readAsText(blob, "utf-8") when blob.text is absent', async () => {
    const blob = new Blob(['Fallback αβγ'], { type: 'text/plain' });
    Object.defineProperty(blob, 'text', { value: undefined, configurable: true });

    await expect(readBlobAsText(blob)).resolves.toBe('Fallback αβγ');
  });

  it('readBlobAsText rejects when FileReader emits error', async () => {
    const blob = new Blob(['err'], { type: 'text/plain' });
    Object.defineProperty(blob, 'text', { value: undefined, configurable: true });

    const originalFileReader = globalThis.FileReader;
    class FailingFileReader {
      result: string | ArrayBuffer | null = null;
      error = new DOMException('Read error', 'NotReadableError');
      onload: (() => void) | null = null;
      onerror: (() => void) | null = null;
      readAsText() {
        queueMicrotask(() => this.onerror?.());
      }
    }
    vi.stubGlobal('FileReader', FailingFileReader);
    try {
      await expect(readBlobAsText(blob)).rejects.toThrow('Read error');
    } finally {
      vi.stubGlobal('FileReader', originalFileReader);
    }
  });

  it('readBlobAsText falls back to Response when blob.text and FileReader are unavailable', async () => {
    const blob = new Blob(['Response fallback'], { type: 'text/plain' });
    Object.defineProperty(blob, 'text', { value: undefined, configurable: true });
    const originalFileReader = globalThis.FileReader;
    const originalResponse = globalThis.Response;

    const mockResponse = vi.fn().mockImplementation(function (receivedBlob: Blob) {
      expect(receivedBlob).toBe(blob);
      return { text: () => Promise.resolve('Response fallback') };
    });

    vi.stubGlobal('FileReader', undefined);
    vi.stubGlobal('Response', mockResponse);
    try {
      await expect(readBlobAsText(blob)).resolves.toBe('Response fallback');
      expect(mockResponse).toHaveBeenCalledTimes(1);
    } finally {
      vi.stubGlobal('FileReader', originalFileReader);
      vi.stubGlobal('Response', originalResponse);
    }
  });

  it('blobToUint8Array uses blob.arrayBuffer() when available', async () => {
    const bytes = new Uint8Array([1, 2, 3, 255]);
    const blob = new Blob([bytes], { type: 'application/octet-stream' });
    const abSpy = vi.fn().mockResolvedValue(bytes.buffer.slice(0));
    Object.defineProperty(blob, 'arrayBuffer', { value: abSpy, configurable: true });

    const result = await blobToUint8Array(blob);
    expect(abSpy).toHaveBeenCalledTimes(1);
    expect(result).toBeInstanceOf(Uint8Array);
    expect(Array.from(result)).toEqual([1, 2, 3, 255]);
  });

  it('blobToUint8Array falls back to FileReader.readAsArrayBuffer when blob.arrayBuffer is absent', async () => {
    const bytes = new Uint8Array([10, 20, 30]);
    const blob = new Blob([bytes], { type: 'application/octet-stream' });
    Object.defineProperty(blob, 'arrayBuffer', { value: undefined, configurable: true });

    const result = await blobToUint8Array(blob);
    expect(Array.from(result)).toEqual([10, 20, 30]);
  });

  it('blobToUint8Array rejects when FileReader emits error or non-ArrayBuffer result', async () => {
    const blob = new Blob([new Uint8Array([1])], { type: 'application/octet-stream' });
    Object.defineProperty(blob, 'arrayBuffer', { value: undefined, configurable: true });

    const originalFileReader = globalThis.FileReader;
    class StringResultFileReader {
      result: string | ArrayBuffer | null = 'unexpected-string';
      error: DOMException | null = null;
      onload: (() => void) | null = null;
      onerror: (() => void) | null = null;
      readAsArrayBuffer() {
        queueMicrotask(() => this.onload?.());
      }
    }
    vi.stubGlobal('FileReader', StringResultFileReader);
    try {
      await expect(blobToUint8Array(blob)).rejects.toThrow('Failed to read Blob as ArrayBuffer.');
    } finally {
      vi.stubGlobal('FileReader', originalFileReader);
    }
  });

  it('blobToUint8Array falls back to Response when blob.arrayBuffer and FileReader are unavailable', async () => {
    const bytes = new Uint8Array([7, 8, 9]);
    const blob = new Blob([bytes], { type: 'application/octet-stream' });
    Object.defineProperty(blob, 'arrayBuffer', { value: undefined, configurable: true });
    const originalFileReader = globalThis.FileReader;
    const originalResponse = globalThis.Response;

    const mockResponse = vi.fn().mockImplementation(function (receivedBlob: Blob) {
      expect(receivedBlob).toBe(blob);
      return { arrayBuffer: () => Promise.resolve(bytes.buffer.slice(0)) };
    });

    vi.stubGlobal('FileReader', undefined);
    vi.stubGlobal('Response', mockResponse);
    try {
      const result = await blobToUint8Array(blob);
      expect(mockResponse).toHaveBeenCalledTimes(1);
      expect(Array.from(result)).toEqual([7, 8, 9]);
    } finally {
      vi.stubGlobal('FileReader', originalFileReader);
      vi.stubGlobal('Response', originalResponse);
    }
  });
});
