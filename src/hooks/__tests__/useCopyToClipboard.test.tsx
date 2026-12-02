import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useCopyToClipboard } from '@/hooks/useCopyToClipboard';

describe('useCopyToClipboard', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('writes via navigator.clipboard.writeText and resets copied after resetMs', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText },
      configurable: true,
    });

    const { result } = renderHook(() => useCopyToClipboard(2000));
    expect(result.current.copied).toBe(false);

    let ok = false;
    await act(async () => {
      ok = await result.current.copy('hello');
    });

    expect(ok).toBe(true);
    expect(writeText).toHaveBeenCalledWith('hello');
    expect(result.current.copied).toBe(true);

    act(() => {
      vi.advanceTimersByTime(1999);
    });
    expect(result.current.copied).toBe(true);

    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(result.current.copied).toBe(false);
  });

  it('falls back to textarea execCommand("copy") when navigator.clipboard fails or is unavailable', async () => {
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: vi.fn().mockRejectedValue(new Error('denied')) },
      configurable: true,
    });
    const execMock = vi.fn().mockReturnValue(true);
    document.execCommand = execMock;

    const { result } = renderHook(() => useCopyToClipboard(1000));
    let ok = false;
    await act(async () => {
      ok = await result.current.copy('fallback-text');
    });

    expect(ok).toBe(true);
    expect(execMock).toHaveBeenCalledWith('copy');
    expect(result.current.copied).toBe(true);
    expect(document.querySelector('textarea')).toBeNull();
  });

  it('returns false and keeps copied=false when both clipboard and execCommand fail', async () => {
    Object.defineProperty(navigator, 'clipboard', {
      value: undefined,
      configurable: true,
    });
    document.execCommand = vi.fn().mockReturnValue(false);

    const { result } = renderHook(() => useCopyToClipboard());
    let ok = true;
    await act(async () => {
      ok = await result.current.copy('fail-text');
    });

    expect(ok).toBe(false);
    expect(result.current.copied).toBe(false);
  });

  it('supports manual reset and prevents post-unmount timer/async state updates', async () => {
    let resolveWrite: (() => void) | undefined;
    const writeText = vi.fn().mockImplementation(
      () =>
        new Promise<void>((resolve) => {
          resolveWrite = resolve;
        })
    );
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText },
      configurable: true,
    });

    const { result, unmount } = renderHook(() => useCopyToClipboard(500));

    // Manual reset test
    const writeImmediate = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: writeImmediate },
      configurable: true,
    });
    await act(async () => {
      await result.current.copy('a');
    });
    expect(result.current.copied).toBe(true);
    act(() => {
      result.current.reset();
    });
    expect(result.current.copied).toBe(false);

    // Async resolve after unmount should not throw or leak timers
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText },
      configurable: true,
    });
    const pendingCopy = result.current.copy('late');
    unmount();
    if (resolveWrite) {
      (resolveWrite as () => void)();
    }
    await pendingCopy;
  });
});
