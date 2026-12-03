import { act, render, screen } from '@testing-library/react';
import { useRef, type DependencyList } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useMeasuredHeight } from '@/hooks/useMeasuredHeight';

interface HarnessProps {
  deps?: DependencyList;
  fallbackHeight?: number;
  enabled?: boolean;
  preferBoundingRect?: boolean;
  onHeightChange?: (h: number) => void;
}

function Harness({
  deps = [],
  fallbackHeight = 48,
  enabled = true,
  preferBoundingRect = false,
  onHeightChange,
}: HarnessProps) {
  const ref = useRef<HTMLDivElement | null>(null);
  const height = useMeasuredHeight(ref, deps, fallbackHeight, {
    enabled,
    preferBoundingRect,
    onHeightChange,
  });
  return (
    <div ref={ref} data-testid="measured-box" data-height={String(height)}>
      {height}
    </div>
  );
}

describe('useMeasuredHeight', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('returns fallbackHeight when disabled or when element has 0 height', () => {
    const onHeightChange = vi.fn();
    render(<Harness enabled={false} fallbackHeight={56} onHeightChange={onHeightChange} />);
    expect(screen.getByTestId('measured-box')).toHaveAttribute('data-height', '56');
    expect(onHeightChange).not.toHaveBeenCalled();

    render(<Harness enabled fallbackHeight={64} onHeightChange={onHeightChange} />);
    expect(onHeightChange).toHaveBeenCalledWith(64);
  });

  it('measures offsetHeight or getBoundingClientRect().height depending on preferBoundingRect', () => {
    vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(72);
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({
      height: 84,
      width: 100,
      top: 0,
      left: 0,
      bottom: 84,
      right: 100,
      x: 0,
      y: 0,
      toJSON: () => ({}),
    });

    const { rerender } = render(<Harness preferBoundingRect={false} fallbackHeight={42} />);
    expect(screen.getByTestId('measured-box')).toHaveAttribute('data-height', '72');

    rerender(<Harness preferBoundingRect fallbackHeight={42} />);
    expect(screen.getByTestId('measured-box')).toHaveAttribute('data-height', '84');
  });

  it('re-measures when deps or fallbackHeight change and attaches/disconnects ResizeObserver', () => {
    let observerCallback: ResizeObserverCallback | null = null;
    const observe = vi.fn();
    const disconnect = vi.fn();

    class MockResizeObserver {
      constructor(cb: ResizeObserverCallback) {
        observerCallback = cb;
      }
      observe = observe;
      unobserve = vi.fn();
      disconnect = disconnect;
    }
    vi.stubGlobal('ResizeObserver', MockResizeObserver);

    let currentOffsetHeight = 50;
    vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockImplementation(
      () => currentOffsetHeight
    );
    const onHeightChange = vi.fn();

    const { rerender, unmount } = render(
      <Harness deps={['a']} fallbackHeight={48} onHeightChange={onHeightChange} />
    );
    expect(observe).toHaveBeenCalledTimes(1);
    expect(onHeightChange).toHaveBeenCalledTimes(1);
    expect(onHeightChange).toHaveBeenCalledWith(50);
    expect(screen.getByTestId('measured-box')).toHaveAttribute('data-height', '50');

    currentOffsetHeight = 96;
    rerender(<Harness deps={['b']} fallbackHeight={48} onHeightChange={onHeightChange} />);
    expect(screen.getByTestId('measured-box')).toHaveAttribute('data-height', '96');
    expect(onHeightChange).toHaveBeenCalledTimes(2);
    expect(onHeightChange).toHaveBeenLastCalledWith(96);

    currentOffsetHeight = 110;
    act(() => {
      observerCallback?.([], {} as ResizeObserver);
    });
    expect(screen.getByTestId('measured-box')).toHaveAttribute('data-height', '110');

    rerender(
      <Harness deps={['b']} fallbackHeight={48} enabled={false} onHeightChange={onHeightChange} />
    );
    expect(disconnect).toHaveBeenCalledTimes(1);

    rerender(
      <Harness deps={['b']} fallbackHeight={48} enabled onHeightChange={onHeightChange} />
    );
    expect(onHeightChange).toHaveBeenCalledTimes(4);

    unmount();
  });

  it('degrades cleanly when ResizeObserver is undefined', () => {
    vi.stubGlobal('ResizeObserver', undefined);
    vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(60);

    render(<Harness fallbackHeight={48} />);
    expect(screen.getByTestId('measured-box')).toHaveAttribute('data-height', '60');
  });
});
