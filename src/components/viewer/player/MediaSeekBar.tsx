import { formatMediaTime } from '@/components/viewer/player/formatMediaTime';

export interface MediaSeekBarProps {
  currentTime: number;
  duration: number;
  buffered?: number;
  onSeek: (time: number) => void;
  className?: string;
}

export function MediaSeekBar({
  currentTime,
  duration,
  buffered = 0,
  onSeek,
  className = '',
}: MediaSeekBarProps) {
  const safeDuration = Number.isFinite(duration) && duration > 0 ? duration : 0;
  const clampedTime = Math.max(0, Math.min(safeDuration, currentTime));
  const clampedBuffered = Math.max(0, Math.min(safeDuration, buffered));
  const playedPct = safeDuration > 0 ? (clampedTime / safeDuration) * 100 : 0;
  const bufferedPct = safeDuration > 0 ? (clampedBuffered / safeDuration) * 100 : 0;

  return (
    <div className={`relative flex items-center ${className}`}>
      <input
        type="range"
        min={0}
        max={safeDuration}
        step={1}
        value={clampedTime}
        aria-label="Seek"
        aria-valuetext={`${formatMediaTime(clampedTime)} of ${formatMediaTime(safeDuration)}`}
        onChange={(e) => onSeek(Number(e.target.value))}
        style={{
          background: `linear-gradient(to right, var(--accent-purple) 0%, var(--accent-purple) ${playedPct}%, var(--border-strong) ${playedPct}%, var(--border-strong) ${Math.max(playedPct, bufferedPct)}%, var(--surface-inset) ${Math.max(playedPct, bufferedPct)}%, var(--surface-inset) 100%)`,
        }}
        className="h-1.5 w-full cursor-pointer appearance-none rounded-full border border-[var(--border-subtle)] accent-[var(--accent-purple)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--border-focus)] focus-visible:ring-offset-2"
      />
    </div>
  );
}
