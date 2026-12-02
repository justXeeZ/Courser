import type { Dispatch, RefObject, SetStateAction } from 'react';
import { AlertCircle, Download, ExternalLink, File as FileIcon, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { buttonClass } from '@/components/ui/buttonStyles';
import {
  AudioPlayerView,
  ImageViewerView,
  TextFileView,
  VideoPlayerView,
  type ImageZoomState,
} from '@/components/viewer/ViewerMediaContent';
import type { ResolvedEmbed } from '@/lib/embedResolver';
import { formatBytes } from '@/lib/materialValidation';
import type { FileLoadState } from '@/lib/viewerFileClassifier';

interface StoredFileViewProps {
  title: string;
  fileState: FileLoadState;
  videoRef: RefObject<HTMLVideoElement | null>;
  playbackRate: number;
  onPlaybackRateChange: (rate: number) => void;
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
  videoRef,
  playbackRate,
  onPlaybackRateChange,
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
        srcUrl={fileState.blobUrl}
        videoRef={videoRef}
        playbackRate={playbackRate}
        onPlaybackRateChange={onPlaybackRateChange}
      />
    );
  }

  if (fileState.category === 'audio') {
    return <AudioPlayerView srcUrl={fileState.blobUrl} label={fileState.fileName} />;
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
    <div className="flex min-h-[360px] flex-1 flex-col items-center justify-center p-6">
      <div className="max-w-md rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-2)] p-6 text-center">
        <FileIcon className="mx-auto mb-3 h-10 w-10 text-[var(--text-muted)]" />
        <p className="text-sm font-semibold text-[var(--text-primary)]">{fileState.fileName}</p>
        <p className="mt-1 font-mono text-xs text-[var(--text-muted)]">
          {fileState.mimeType} · {formatBytes(fileState.sizeBytes)}
        </p>
        <p className="mt-3 text-xs text-[var(--text-secondary)]">
          In-app preview is not available for this file format.
        </p>
        <Button
          variant="primary"
          size="sm"
          onClick={onDownload}
          className="mt-4 px-4 py-2 font-semibold"
        >
          <Download className="h-3.5 w-3.5" />
          Download
        </Button>
      </div>
    </div>
  );
}

interface ExternalEmbedViewProps {
  title: string;
  resolvedUrl: ResolvedEmbed | null;
  iframeLoaded: boolean;
  onIframeLoad: () => void;
  videoRef: RefObject<HTMLVideoElement | null>;
  playbackRate: number;
  onPlaybackRateChange: (rate: number) => void;
  imageZoom: ImageZoomState;
  onImageZoomChange: Dispatch<SetStateAction<ImageZoomState>>;
}

export function ExternalEmbedView({
  title,
  resolvedUrl,
  iframeLoaded,
  onIframeLoad,
  videoRef,
  playbackRate,
  onPlaybackRateChange,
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
          srcUrl={resolvedUrl.embedUrl}
          videoRef={videoRef}
          playbackRate={playbackRate}
          onPlaybackRateChange={onPlaybackRateChange}
        />
      );
    }
    if (resolvedUrl.kind === 'direct-audio') {
      return <AudioPlayerView srcUrl={resolvedUrl.embedUrl} label={title} />;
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
