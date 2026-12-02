import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type DependencyList,
  type RefObject,
} from 'react';

export interface UseMeasuredHeightOptions {
  enabled?: boolean;
  preferBoundingRect?: boolean;
  onHeightChange?: (heightPx: number) => void;
}

export function useMeasuredHeight(
  ref: RefObject<HTMLElement | null>,
  deps: DependencyList,
  fallbackHeight: number,
  options?: UseMeasuredHeightOptions
): number {
  const enabled = options?.enabled ?? true;
  const preferBoundingRect = options?.preferBoundingRect ?? false;
  const onHeightChange = options?.onHeightChange;

  const [height, setHeight] = useState<number>(fallbackHeight);
  const onHeightChangeRef = useRef(onHeightChange);
  const prevDepsRef = useRef<DependencyList | undefined>(undefined);

  useEffect(() => {
    onHeightChangeRef.current = onHeightChange;
  }, [onHeightChange]);

  const measure = useCallback(() => {
    const el = ref.current;
    if (!el) return;

    let measured = 0;
    if (preferBoundingRect) {
      const rectHeight = el.getBoundingClientRect().height;
      measured = rectHeight > 0 ? rectHeight : el.offsetHeight;
    } else {
      measured = el.offsetHeight;
    }

    const nextHeight = measured > 0 ? measured : fallbackHeight;
    setHeight((prev) => (prev === nextHeight ? prev : nextHeight));
    onHeightChangeRef.current?.(nextHeight);
  }, [ref, preferBoundingRect, fallbackHeight]);

  useEffect(() => {
    if (!enabled) return;
    const el = ref.current;
    if (!el) return;

    measure();

    if (typeof ResizeObserver === 'function') {
      const observer = new ResizeObserver(measure);
      observer.observe(el);
      return () => observer.disconnect();
    }
  }, [enabled, ref, measure]);

  useEffect(() => {
    if (!enabled) {
      prevDepsRef.current = undefined;
      return;
    }
    const prev = prevDepsRef.current;
    if (prev === undefined) {
      prevDepsRef.current = deps;
      return;
    }
    const changed =
      prev.length !== deps.length ||
      deps.some((item, index) => !Object.is(item, prev[index]));

    if (!changed) return;
    prevDepsRef.current = deps;
    measure();
  }, [enabled, deps, measure]);

  return height;
}
