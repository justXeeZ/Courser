import type { Dispatch, RefObject, SetStateAction } from 'react';
import { AlertCircle, ExternalLink, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { buttonClass } from '@/components/ui/buttonStyles';
import { UnsupportedFileCard } from '@/components/viewer/UnsupportedFileCard';
import {
  ImageViewerView,
  TextFileView,
  type ImageZoomState,
} from '@/components/viewer/ViewerMediaContent';
import { AudioPlayerView } from '@/components/viewer/player/AudioPlayerView';
import { VideoPlayerView } from '@/components/viewer/player/VideoPlayerView';
import type { ResolvedEmbed } from '@/lib/embedResolver';
import type { FileLoadState } from '@/lib/viewerFileClassifier';

function ExternalFallbackCard({
  title,
  resolvedUrl,
}: {
  title: string;
  resolvedUrl: ResolvedEmbed;
}) {
  return (
    <div className="flex min-h-[360px] flex-1 flex-col items-center justify-center p-6">
      <div className="max-w-lg rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-2)] p-6 text-center">
        <p className="text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)]">
          {resolvedUrl.providerLabel}
        </p>
        <h3 className="mt-1 text-base font-bold text-[var(--text-primary)]">{title}</h3>
        <p className="mt-2 text-xs text-[var(--text-secondary)]">
          {resolvedUrl.providerLabel === 'External Link'
            ? 'This External Link cannot be embedded directly inside the app.'
            : `This ${resolvedUrl.providerLabel} link cannot be embedded directly inside the app.`}
        </p>
        <p className="mt-2 break-all rounded border border-[var(--border-subtle)] bg-[var(--surface-inset)] px-2.5 py-1.5 font-mono text-[11px] text-[var(--text-muted)]">
          {resolvedUrl.originalUrl}
        </p>
        <a
          href={resolvedUrl.originalUrl}
          target="_blank"
          rel="noopener noreferrer"
          className={buttonClass({
            variant: 'primary',
            size: 'sm',
            className: 'mt-4 px-4 py-2 font-semibold',
          })}
        >
          Open in new tab
          <ExternalLink className="h-3.5 w-3.5" />
        </a>
      </div>
    </div>
  );
}

interface StoredFileViewProps {
  title: string;
  fileState: FileLoadState;
  mediaRef: RefObject<HTMLMediaElement | null>;
  playbackRate: number;
  onPlaybackRateChange: (rate: number) => void;
  isFullscreen: boolean;
  onToggleFullscreen: () => void;
  imageZoom: ImageZoomState;
  onImageZoomChange: Dispatch<SetStateAction<ImageZoomState>>;
  wordWrap: boolean;
  onToggleWordWrap: () => void;
  copied: boolean;
  onCopyText: () => void;
  onDownload: () => void;
  onClose: () => void;
}

export function StoredFileView({
  title,
  fileState,
  mediaRef,
  playbackRate,
  onPlaybackRateChange,
  isFullscreen,
  onToggleFullscreen,
  imageZoom,
  onImageZoomChange,
  wordWrap,
  onToggleWordWrap,
  copied,
  onCopyText,
  onDownload,
  onClose,
}: StoredFileViewProps) {
  if (fileState.status === 'loading' || fileState.status === 'idle') {
    return (
      <div
        role="status"
        className="flex min-h-[360px] flex-1 flex-col items-center justify-center gap-2 p-6 text-sm text-[var(--text-secondary)]"
      >
        <Loader2 className="h-6 w-6 animate-spin" />
        Loading file...
      </div>
    );
  }

  if (fileState.status === 'error') {
    return (
      <div className="flex min-h-[360px] flex-1 flex-col items-center justify-center p-6">
        <div
          role="alert"
          className="max-w-md rounded-xl border border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] p-5 text-center text-sm text-[var(--status-danger-text)]"
        >
          <AlertCircle className="mx-auto mb-2 h-6 w-6" />
          <p className="font-medium">{fileState.message}</p>
          <Button variant="solid" size="sm" onClick={onClose} className="mt-3 font-semibold">
            Close
          </Button>
        </div>
      </div>
    );
  }

  if (fileState.category === 'pdf') {
    return (
      <iframe
        src={fileState.blobUrl}
        title={title}
        sandbox="allow-downloads"
        className="h-full min-h-[65vh] w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-inset)]"
      />
    );
  }

  if (fileState.category === 'video') {
    return (
      <VideoPlayerView
        key={fileState.blobUrl}
        srcUrl={fileState.blobUrl}
        label={fileState.fileName}
        mediaRef={mediaRef}
        playbackRate={playbackRate}
        onPlaybackRateChange={onPlaybackRateChange}
        isFullscreen={isFullscreen}
        onToggleFullscreen={onToggleFullscreen}
        fileName={fileState.fileName}
        mimeType={fileState.mimeType}
        sizeBytes={fileState.sizeBytes}
        onDownload={onDownload}
      />
    );
  }

  if (fileState.category === 'audio') {
    return (
      <AudioPlayerView
        key={fileState.blobUrl}
        srcUrl={fileState.blobUrl}
        label={fileState.fileName}
        mediaRef={mediaRef}
        playbackRate={playbackRate}
        onPlaybackRateChange={onPlaybackRateChange}
        fileName={fileState.fileName}
        mimeType={fileState.mimeType}
        sizeBytes={fileState.sizeBytes}
        onDownload={onDownload}
      />
    );
  }

  if (fileState.category === 'image') {
    return (
      <ImageViewerView
        srcUrl={fileState.blobUrl}
        altText={title}
        imageZoom={imageZoom}
        onImageZoomChange={onImageZoomChange}
      />
    );
  }

  if (fileState.category === 'text') {
    return (
      <TextFileView
        text={fileState.textContent ?? ''}
        name={fileState.fileName}
        textTooLarge={fileState.textTooLarge}
        wordWrap={wordWrap}
        onToggleWordWrap={onToggleWordWrap}
        copied={copied}
        onCopyText={onCopyText}
        onDownload={onDownload}
      />
    );
  }

  return (
    <UnsupportedFileCard
      fileName={fileState.fileName}
      mimeType={fileState.mimeType}
      sizeBytes={fileState.sizeBytes}
      onDownload={onDownload}
    />
  );
}

interface ExternalEmbedViewProps {
  title: string;
  resolvedUrl: ResolvedEmbed | null;
  iframeLoaded: boolean;
  onIframeLoad: () => void;
  mediaRef: RefObject<HTMLMediaElement | null>;
  playbackRate: number;
  onPlaybackRateChange: (rate: number) => void;
  isFullscreen: boolean;
  onToggleFullscreen: () => void;
  imageZoom: ImageZoomState;
  onImageZoomChange: Dispatch<SetStateAction<ImageZoomState>>;
}

export function ExternalEmbedView({
  title,
  resolvedUrl,
  iframeLoaded,
  onIframeLoad,
  mediaRef,
  playbackRate,
  onPlaybackRateChange,
  isFullscreen,
  onToggleFullscreen,
  imageZoom,
  onImageZoomChange,
}: ExternalEmbedViewProps) {
  if (!resolvedUrl) {
    return (
      <div className="flex min-h-[360px] flex-1 flex-col items-center justify-center p-6">
        <div
          role="alert"
          className="max-w-md rounded-xl border border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] p-5 text-center text-sm text-[var(--status-danger-text)]"
        >
          <AlertCircle className="mx-auto mb-2 h-6 w-6" />
          <p className="font-semibold">Unsafe or unsupported URL</p>
          <p className="mt-1 text-xs">
            Only http:// and https:// URLs can be opened from the viewer.
          </p>
        </div>
      </div>
    );
  }

  if (resolvedUrl.embeddable && resolvedUrl.embedUrl) {
    if (resolvedUrl.kind === 'direct-pdf') {
      return (
        <iframe
          src={resolvedUrl.embedUrl}
          title={title}
          sandbox="allow-downloads"
          referrerPolicy="no-referrer"
          className="h-full min-h-[65vh] w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-inset)]"
        />
      );
    }
    if (resolvedUrl.kind === 'direct-video') {
      return (
        <VideoPlayerView
          key={resolvedUrl.embedUrl}
          srcUrl={resolvedUrl.embedUrl}
          label={title}
          mediaRef={mediaRef}
          playbackRate={playbackRate}
          onPlaybackRateChange={onPlaybackRateChange}
          isFullscreen={isFullscreen}
          onToggleFullscreen={onToggleFullscreen}
          errorFallback={<ExternalFallbackCard title={title} resolvedUrl={resolvedUrl} />}
        />
      );
    }
    if (resolvedUrl.kind === 'direct-audio') {
      return (
        <AudioPlayerView
          key={resolvedUrl.embedUrl}
          srcUrl={resolvedUrl.embedUrl}
          label={title}
          mediaRef={mediaRef}
          playbackRate={playbackRate}
          onPlaybackRateChange={onPlaybackRateChange}
          errorFallback={<ExternalFallbackCard title={title} resolvedUrl={resolvedUrl} />}
        />
      );
    }
    if (resolvedUrl.kind === 'direct-image') {
      return (
        <ImageViewerView
          srcUrl={resolvedUrl.embedUrl}
          altText={title}
          imageZoom={imageZoom}
          onImageZoomChange={onImageZoomChange}
        />
      );
    }

    const isVideoEmbed = resolvedUrl.kind === 'youtube' || resolvedUrl.kind === 'vimeo';

    return (
      <div className="relative flex h-full flex-col items-center justify-center">
        {!iframeLoaded && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-[var(--surface-inset)]/80 text-xs font-medium text-[var(--text-secondary)]">
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            Loading preview...
          </div>
        )}
        <iframe
          src={resolvedUrl.embedUrl}
          title={title}
          referrerPolicy="no-referrer"
          onLoad={onIframeLoad}
          allow={
            isVideoEmbed
              ? 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen'
              : undefined
          }
          allowFullScreen={isVideoEmbed}
          className={
            isVideoEmbed
              ? 'aspect-video max-h-[70vh] w-full rounded-lg border border-[var(--border-subtle)] bg-black'
              : 'h-full min-h-[65vh] w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-inset)]'
          }
        />
      </div>
    );
  }

  // Fallback card for non-embeddable links (OneDrive/SharePoint share links, Google Drive folders)
  return <ExternalFallbackCard title={title} resolvedUrl={resolvedUrl} />;
}
