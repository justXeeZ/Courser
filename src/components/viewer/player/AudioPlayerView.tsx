import { useCallback, type ReactNode, type RefObject } from 'react';
import { Music } from 'lucide-react';
import { UnsupportedFileCard } from '@/components/viewer/UnsupportedFileCard';
import { AudioVisualizer } from '@/components/viewer/player/AudioVisualizer';
import { MediaControlBar } from '@/components/viewer/player/MediaControlBar';
import { useAudioAnalyser } from '@/components/viewer/player/useAudioAnalyser';
import { useMediaPlayback } from '@/components/viewer/player/useMediaPlayback';

export interface AudioPlayerViewProps {
  srcUrl: string;
  label: string;
  mediaRef: RefObject<HTMLMediaElement | null>;
  playbackRate: number;
  onPlaybackRateChange: (rate: number) => void;
  fileName?: string;
  mimeType?: string;
  sizeBytes?: number;
  onDownload?: () => void;
  errorFallback?: ReactNode;
}

export function AudioPlayerView({
  srcUrl,
  label,
  mediaRef,
  playbackRate,
  onPlaybackRateChange,
  fileName,
  mimeType,
  sizeBytes,
  onDownload,
  errorFallback,
}: AudioPlayerViewProps) {
  const playback = useMediaPlayback(mediaRef);
  const { analyser } = useAudioAnalyser(mediaRef);

  const setAudioRef = useCallback(
    (el: HTMLAudioElement | null) => {
      mediaRef.current = el;
    },
    [mediaRef]
  );

  if (playback.hasError) {
    if (onDownload && mimeType !== undefined && sizeBytes !== undefined) {
      return (
        <UnsupportedFileCard
          fileName={fileName ?? label}
          mimeType={mimeType}
          sizeBytes={sizeBytes}
          message="Your browser can't play this file format. Download it to play it in another app."
          onDownload={onDownload}
        />
      );
    }
    if (errorFallback) {
      return <>{errorFallback}</>;
    }
  }

  return (
    <div className="flex min-h-[360px] flex-1 flex-col items-center justify-center p-6">
      <div className="mx-auto flex w-full max-w-xl flex-col items-center gap-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-2)] p-6">
        <div className="flex h-14 w-14 items-center justify-center rounded-full bg-[var(--accent-purple-soft-bg)] text-[var(--accent-purple-text)]">
          <Music className="h-7 w-7" />
        </div>
        <div className="text-center">
          <p className="text-sm font-semibold text-[var(--text-primary)]">{label}</p>
          <p className="mt-0.5 text-xs text-[var(--text-muted)]">Audio Material</p>
        </div>

        <AudioVisualizer analyser={analyser} playing={playback.playing} />

        <audio
          ref={setAudioRef}
          src={srcUrl}
          preload="metadata"
          onLoadedMetadata={() => {
            if (mediaRef.current) {
              mediaRef.current.playbackRate = playbackRate;
            }
          }}
        />

        <MediaControlBar
          kind="audio"
          playback={playback}
          playbackRate={playbackRate}
          onPlaybackRateChange={onPlaybackRateChange}
        />
      </div>
    </div>
  );
}
