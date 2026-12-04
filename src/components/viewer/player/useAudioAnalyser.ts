import { useEffect, useRef, useState, type RefObject } from 'react';

export function useAudioAnalyser(
  mediaRef: RefObject<HTMLMediaElement | null>
): { analyser: AnalyserNode | null } {
  const ctxRef = useRef<AudioContext | null>(null);
  const sourceRef = useRef<MediaElementAudioSourceNode | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const [analyser, setAnalyser] = useState<AnalyserNode | null>(null);

  useEffect(() => {
    const el = mediaRef.current;
    if (!el) return;

    const onPlay = () => {
      if (typeof AudioContext === 'undefined') return;

      if (!sourceRef.current) {
        try {
          const ctx = new AudioContext();
          const source = ctx.createMediaElementSource(el);
          const node = ctx.createAnalyser();
          node.fftSize = 128;
          source.connect(node);
          node.connect(ctx.destination);
          ctxRef.current = ctx;
          sourceRef.current = source;
          analyserRef.current = node;
          setAnalyser(node);
        } catch {
          return;
        }
      }

      if (ctxRef.current) {
        Promise.resolve(ctxRef.current.resume()).catch(() => {});
      }
    };

    el.addEventListener('play', onPlay);

    return () => {
      el.removeEventListener('play', onPlay);
      try {
        sourceRef.current?.disconnect();
      } catch {
        // Ignore disconnect errors during teardown
      }
      try {
        analyserRef.current?.disconnect();
      } catch {
        // Ignore disconnect errors during teardown
      }
      if (ctxRef.current) {
        Promise.resolve(ctxRef.current.close()).catch(() => {});
      }
      sourceRef.current = null;
      analyserRef.current = null;
      ctxRef.current = null;
    };
  }, [mediaRef]);

  return { analyser };
}
