import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { downloadBlob } from '@/lib/browserDownload';

describe('browserDownload', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('creates an object URL, triggers hidden anchor download with rel=noopener noreferrer, removes anchor, and revokes after delay', () => {
    const blob = new Blob(['test-data'], { type: 'application/json' });
    const createSpy = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:mock-1');
    const revokeSpy = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});

    let capturedAnchor: HTMLAnchorElement | null = null;
    const origCreateElement = document.createElement.bind(document);
    vi.spyOn(document, 'createElement').mockImplementation((tagName: string) => {
      const el = origCreateElement(tagName);
      if (tagName.toLowerCase() === 'a') {
        capturedAnchor = el as HTMLAnchorElement;
        vi.spyOn(capturedAnchor, 'click').mockImplementation(() => {});
      }
      return el;
    });

    downloadBlob(blob, 'course.json');

    expect(createSpy).toHaveBeenCalledWith(blob);
    expect(capturedAnchor).not.toBeNull();
    expect(capturedAnchor!.download).toBe('course.json');
    expect(capturedAnchor!.rel).toBe('noopener noreferrer');
    expect(capturedAnchor!.style.display).toBe('none');
    expect(capturedAnchor!.click).toHaveBeenCalledTimes(1);
    expect(document.body.contains(capturedAnchor)).toBe(false);

    expect(revokeSpy).not.toHaveBeenCalled();
    vi.advanceTimersByTime(999);
    expect(revokeSpy).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(revokeSpy).toHaveBeenCalledWith('blob:mock-1');
  });

  it('supports custom revokeDelayMs and idempotent early cleanup', () => {
    const blob = new Blob(['x'], { type: 'text/plain' });
    vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:mock-2');
    const revokeSpy = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});

    const cleanup = downloadBlob(blob, 'notes.txt', 5000);
    expect(revokeSpy).not.toHaveBeenCalled();

    cleanup();
    expect(revokeSpy).toHaveBeenCalledTimes(1);
    expect(revokeSpy).toHaveBeenCalledWith('blob:mock-2');

    // Calling cleanup again or advancing timers should not double-revoke
    cleanup();
    vi.advanceTimersByTime(10000);
    expect(revokeSpy).toHaveBeenCalledTimes(1);
  });

  it('handles null document.body gracefully without throwing', () => {
    const blob = new Blob(['x'], { type: 'text/plain' });
    vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:mock-3');
    const revokeSpy = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});

    const bodyDescriptor = Object.getOwnPropertyDescriptor(Document.prototype, 'body');
    Object.defineProperty(document, 'body', { value: null, configurable: true });
    try {
      expect(() => downloadBlob(blob, 'fallback.txt', 250)).not.toThrow();
      vi.advanceTimersByTime(250);
      expect(revokeSpy).toHaveBeenCalledWith('blob:mock-3');
    } finally {
      if (bodyDescriptor) {
        Object.defineProperty(document, 'body', bodyDescriptor);
      }
    }
  });
});
