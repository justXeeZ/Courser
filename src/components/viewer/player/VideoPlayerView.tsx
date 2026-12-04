import { useCallback, useState, type ReactNode, type RefObject } from 'react';
import { UnsupportedFileCard } from '@/components/viewer/UnsupportedFileCard';
import { AudioPlayerView } from '@/components/viewer/player/AudioPlayerView';
import { MediaControlBar } from '@/components/viewer/player/MediaControlBar';
import { useMediaPlayback } from '@/components/viewer/player/useMediaPlayback';

export interface VideoPlayerViewProps {
  srcUrl: string;
  label: string;
  mediaRef: RefObject<HTMLMediaElement | null>;
  playbackRate: number;
  onPlaybackRateChange: (rate: number) => void;
  isFullscreen: boolean;
  onToggleFullscreen: () => void;
  fileName?: string;
  mimeType?: string;
  sizeBytes?: number;
  onDownload?: () => void;
  errorFallback?: ReactNode;
}

export function VideoPlayerView({
  srcUrl,
  label,
  mediaRef,
  playbackRate,
  onPlaybackRateChange,
  isFullscreen,
  onToggleFullscreen,
  fileName,
  mimeType,
  sizeBytes,
  onDownload,
  errorFallback,
}: VideoPlayerViewProps) {
  const [audioOnly, setAudioOnly] = useState(false);
  const playback = useMediaPlayback(mediaRef);

  const setVideoRef = useCallback(
    (el: HTMLVideoElement | null) => {
      mediaRef.current = el;
    },
    [mediaRef]
  );

  if (audioOnly) {
    return (
      <AudioPlayerView
        srcUrl={srcUrl}
        label={fileName ?? label}
        mediaRef={mediaRef}
        playbackRate={playbackRate}
        onPlaybackRateChange={onPlaybackRateChange}
        fileName={fileName}
        mimeType={mimeType}
        sizeBytes={sizeBytes}
        onDownload={onDownload}
        errorFallback={errorFallback}
      />
    );
  }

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
    <div className="flex h-full flex-col items-center justify-center gap-3">
      <video
        ref={setVideoRef}
        src={srcUrl}
        playsInline
        onClick={playback.togglePlay}
        onLoadedMetadata={(e) => {
          if (mediaRef.current) {
            mediaRef.current.playbackRate = playbackRate;
          }
          if (e.currentTarget.videoWidth === 0) {
            setAudioOnly(true);
          }
        }}
        className="max-h-[68vh] w-full rounded-lg bg-black"
      />
      <MediaControlBar
        kind="video"
        playback={playback}
        playbackRate={playbackRate}
        onPlaybackRateChange={onPlaybackRateChange}
        isFullscreen={isFullscreen}
        onToggleFullscreen={onToggleFullscreen}
      />
    </div>
  );
}
