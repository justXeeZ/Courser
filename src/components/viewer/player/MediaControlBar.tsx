import { useEffect, useRef, useState } from 'react';
import {
  Keyboard,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { formatMediaTime } from '@/components/viewer/player/formatMediaTime';
import { MediaSeekBar } from '@/components/viewer/player/MediaSeekBar';
import { PlaybackSpeedMenu } from '@/components/viewer/player/PlaybackSpeedMenu';
import type { MediaPlaybackState } from '@/components/viewer/player/useMediaPlayback';

export interface MediaControlBarProps {
  kind: 'video' | 'audio';
  playback: MediaPlaybackState;
  playbackRate: number;
  onPlaybackRateChange: (rate: number) => void;
  isFullscreen?: boolean;
  onToggleFullscreen?: () => void;
}

export function MediaControlBar({
  kind,
  playback,
  playbackRate,
  onPlaybackRateChange,
  isFullscreen = false,
  onToggleFullscreen,
}: MediaControlBarProps) {
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const shortcutsRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!shortcutsOpen) return;
    const handlePointerDown = (e: MouseEvent) => {
      if (shortcutsRef.current && !shortcutsRef.current.contains(e.target as Node)) {
        setShortcutsOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setShortcutsOpen(false);
      }
    };
    document.addEventListener('mousedown', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [shortcutsOpen]);

  const isMuted = playback.muted || playback.volume === 0;

  return (
    <div className="flex w-full flex-wrap items-center gap-x-2 gap-y-1.5 self-stretch rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-2)] px-3 py-2 text-xs sm:flex-nowrap">
      <Button
        variant="secondary"
        size="xs"
        touchTarget44
        aria-label={playback.playing ? 'Pause' : 'Play'}
        onClick={playback.togglePlay}
        className="shrink-0 !p-1.5"
      >
        {playback.playing ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
      </Button>

      <span className="shrink-0 font-mono text-[11px] tabular-nums text-[var(--text-secondary)]">
        {formatMediaTime(playback.currentTime)} / {formatMediaTime(playback.duration)}
      </span>

      <MediaSeekBar
        currentTime={playback.currentTime}
        duration={playback.duration}
        buffered={playback.buffered}
        onSeek={playback.seek}
        className="order-first basis-full sm:order-none sm:min-w-0 sm:flex-1 sm:basis-auto"
      />

      <div className="ml-auto flex shrink-0 items-center gap-1.5 sm:ml-0">
        <Button
          variant="secondary"
          size="xs"
          touchTarget44
          aria-label={isMuted ? 'Unmute' : 'Mute'}
          onClick={playback.toggleMute}
          className="!p-1.5"
        >
          {isMuted ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
        </Button>

        <input
          type="range"
          min={0}
          max={1}
          step={0.05}
          value={playback.muted ? 0 : playback.volume}
          aria-label="Volume"
          onChange={(e) => playback.setVolume(Number(e.target.value))}
          className="h-1.5 w-16 cursor-pointer accent-[var(--accent-purple)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--border-focus)] focus-visible:ring-offset-2 max-sm:hidden"
        />

        <PlaybackSpeedMenu
          playbackRate={playbackRate}
          onPlaybackRateChange={onPlaybackRateChange}
        />

        {kind === 'video' && onToggleFullscreen && (
          <Button
            variant="secondary"
            size="xs"
            touchTarget44
            aria-label={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
            onClick={onToggleFullscreen}
            className="!p-1.5"
          >
            {isFullscreen ? (
              <Minimize2 className="h-3.5 w-3.5" />
            ) : (
              <Maximize2 className="h-3.5 w-3.5" />
            )}
          </Button>
        )}

        <div ref={shortcutsRef} className="relative">
          <Button
            variant="secondary"
            size="xs"
            touchTarget44
            aria-label="Keyboard shortcuts"
            aria-expanded={shortcutsOpen}
            onClick={() => setShortcutsOpen((prev) => !prev)}
            className="!p-1.5"
          >
            <Keyboard className="h-3.5 w-3.5" />
          </Button>

          {shortcutsOpen && (
            <div
              role="dialog"
              aria-label="Media keyboard shortcuts"
              className="absolute bottom-full right-0 z-20 mb-1.5 w-48 rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-1)] p-2.5 text-xs text-[var(--text-primary)] shadow-lg"
            >
              <p className="mb-1.5 font-semibold text-[var(--text-primary)]">Shortcuts</p>
              <ul className="space-y-1 text-[11px] text-[var(--text-secondary)]">
                <li className="flex items-center justify-between gap-2">
                  <span>Play / pause</span>
                  <kbd className="rounded border border-[var(--border-subtle)] bg-[var(--surface-2)] px-1.5 py-0.5 font-mono text-[10px]">
                    Space
                  </kbd>
                </li>
                <li className="flex items-center justify-between gap-2">
                  <span>Seek 5s</span>
                  <kbd className="rounded border border-[var(--border-subtle)] bg-[var(--surface-2)] px-1.5 py-0.5 font-mono text-[10px]">
                    ← / →
                  </kbd>
                </li>
                <li className="flex items-center justify-between gap-2">
                  <span>Mute</span>
                  <kbd className="rounded border border-[var(--border-subtle)] bg-[var(--surface-2)] px-1.5 py-0.5 font-mono text-[10px]">
                    M
                  </kbd>
                </li>
                {kind === 'video' && (
                  <li className="flex items-center justify-between gap-2">
                    <span>Fullscreen</span>
                    <kbd className="rounded border border-[var(--border-subtle)] bg-[var(--surface-2)] px-1.5 py-0.5 font-mono text-[10px]">
                      F
                    </kbd>
                  </li>
                )}
              </ul>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
