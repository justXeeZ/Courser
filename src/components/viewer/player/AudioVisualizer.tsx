import { useContext, useEffect, useRef } from 'react';
import { ThemeContext } from '@/store/useThemeStore';

const BAR_COUNT = 32;

export interface AudioVisualizerProps {
  analyser: AnalyserNode | null;
  playing: boolean;
}

function drawRoundedBar(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number
) {
  if (typeof ctx.roundRect === 'function') {
    ctx.beginPath();
    ctx.roundRect(x, y, width, height, radius);
    ctx.fill();
  } else {
    ctx.fillRect(x, y, width, height);
  }
}

export function AudioVisualizer({ analyser, playing }: AudioVisualizerProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const themeCtx = useContext(ThemeContext);
  const resolvedTheme = themeCtx?.resolvedTheme ?? 'light';

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const dpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
    const rect = canvas.getBoundingClientRect();
    const width = rect.width || canvas.clientWidth || 300;
    const height = rect.height || canvas.clientHeight || 96;
    const targetW = Math.max(1, Math.round(width * dpr));
    const targetH = Math.max(1, Math.round(height * dpr));
    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const barColor =
      getComputedStyle(canvas).getPropertyValue('--accent-purple').trim() ||
      getComputedStyle(canvas).color ||
      'currentColor';

    const gap = 3;
    const barWidth = Math.max(2, (width - gap * (BAR_COUNT - 1)) / BAR_COUNT);
    const radius = Math.min(3, barWidth / 2);
    const minBarHeight = Math.max(4, height * 0.12);

    const drawIdle = () => {
      ctx.clearRect(0, 0, width, height);
      ctx.fillStyle = barColor;
      for (let i = 0; i < BAR_COUNT; i++) {
        const x = i * (barWidth + gap);
        const h = minBarHeight;
        const y = height - h;
        drawRoundedBar(ctx, x, y, barWidth, h, radius);
      }
    };

    if (!playing || !analyser || prefersReducedMotion) {
      drawIdle();
      return;
    }

    const bins = new Uint8Array(analyser.frequencyBinCount);
    let rafId = 0;

    const drawFrame = () => {
      analyser.getByteFrequencyData(bins);
      ctx.clearRect(0, 0, width, height);
      ctx.fillStyle = barColor;

      for (let i = 0; i < BAR_COUNT; i++) {
        const binIndex = bins.length > 0 ? Math.floor((i * bins.length) / BAR_COUNT) : 0;
        const value = bins.length > 0 ? bins[binIndex] / 255 : 0;
        const barHeight = Math.max(minBarHeight, value * (height - 4));
        const x = i * (barWidth + gap);
        const y = height - barHeight;
        drawRoundedBar(ctx, x, y, barWidth, barHeight, radius);
      }

      rafId = requestAnimationFrame(drawFrame);
    };

    rafId = requestAnimationFrame(drawFrame);
    return () => {
      cancelAnimationFrame(rafId);
    };
  }, [analyser, playing, resolvedTheme]);

  return <canvas ref={canvasRef} aria-hidden="true" className="h-24 w-full sm:h-32" />;
}
