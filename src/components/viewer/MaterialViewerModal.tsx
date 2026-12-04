import { useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Download, ExternalLink, Maximize2, Minimize2, X } from 'lucide-react';
import { ModalShell } from '@/components/ModalShell';
import { ResourceBadge } from '@/components/ResourceBadge';
import { Button } from '@/components/ui/Button';
import { TOUCH_TARGET_44_CLASS, buttonClass } from '@/components/ui/buttonStyles';
import { ExternalEmbedView, StoredFileView } from '@/components/viewer/ViewerEmbedContent';
import type { ImageZoomState } from '@/components/viewer/ViewerMediaContent';
import { useCopyToClipboard } from '@/hooks/useCopyToClipboard';
import { isTypingTarget } from '@/lib/domEvents';
import { resolveEmbedUrl } from '@/lib/embedResolver';
import { readBlobAsText } from '@/lib/fileRead';
import { getFile } from '@/lib/fileStore';
import { formatBytes, normalizeSafeHttpUrl } from '@/lib/materialValidation';
import {
  CATEGORY_LABELS,
  MAX_TEXT_PREVIEW_BYTES,
  classifyStoredFile,
  type FileLoadState,
} from '@/lib/viewerFileClassifier';
import type { LessonResource } from '@/types/course';

export interface MaterialViewerModalProps {
  isOpen: boolean;
  resource: LessonResource | null;
  onClose: () => void;
}

export function MaterialViewerModal({
  isOpen,
  resource,
  onClose,
}: MaterialViewerModalProps) {
  const titleId = useId();
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const mediaRef = useRef<HTMLMediaElement | null>(null);
  const { copied, copy: copyText, reset: resetCopied } = useCopyToClipboard(2000);

  const [fileState, setFileState] = useState<FileLoadState>({ status: 'idle' });
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [playbackRate, setPlaybackRate] = useState<number>(1);
  const [imageZoom, setImageZoom] = useState<ImageZoomState>({ mode: 'fit', zoom: 1 });
  const [wordWrap, setWordWrap] = useState(true);
  const [iframeLoaded, setIframeLoaded] = useState(false);

  const fileId = resource?.file?.id;
  const fileName = resource?.file?.name;
  const fileMime = resource?.file?.mimeType;
  const resourceUrl = resource?.url;

  const resolvedUrl = useMemo(() => {
    const safeUrl = normalizeSafeHttpUrl(resourceUrl);
    return safeUrl ? resolveEmbedUrl(safeUrl) : null;
  }, [resourceUrl]);

  const prevViewResetRef = useRef({ isOpen, fileId, resourceUrl });

  // Reset per-resource view controls synchronously before paint/observers
  useLayoutEffect(() => {
    const prev = prevViewResetRef.current;
    prevViewResetRef.current = { isOpen, fileId, resourceUrl };
    if (
      prev.isOpen === isOpen &&
      prev.fileId === fileId &&
      prev.resourceUrl === resourceUrl
    ) {
      return;
    }
    setPlaybackRate(1);
    setImageZoom({ mode: 'fit', zoom: 1 });
    resetCopied();
    setIframeLoaded(false);
    if (!isOpen) {
      setIsFullscreen(false);
    }
  }, [isOpen, fileId, resourceUrl, resetCopied]);

  // Load IndexedDB file + manage Blob object URL lifecycle safely
  useEffect(() => {
    if (!isOpen || !fileId) {
      setFileState({ status: 'idle' });
      return;
    }

    let cancelled = false;
    let createdObjectUrl: string | null = null;
    setFileState({ status: 'loading' });

    getFile(fileId)
      .then(async (record) => {
        if (cancelled) return;
        if (!record) {
          setFileState({
            status: 'error',
            message: `"${fileName ?? fileId}" could not be found in local browser storage.`,
          });
          return;
        }

        const classified = classifyStoredFile(
          record.name || fileName || 'file',
          record.mimeType || fileMime || ''
        );

        let textContent: string | undefined;
        let textTooLarge = false;
        if (classified.category === 'text') {
          if (record.sizeBytes > MAX_TEXT_PREVIEW_BYTES) {
            textTooLarge = true;
          } else {
            textContent = await readBlobAsText(record.blob);
            if (cancelled) return;
          }
        }

        const blobForUrl =
          classified.category === 'pdf'
            ? new Blob([record.blob], { type: 'application/pdf' })
            : classified.category === 'text'
              ? new Blob([record.blob], { type: 'text/plain;charset=utf-8' })
              : classified.category === 'video' || classified.category === 'audio'
                ? new Blob([record.blob], { type: classified.effectiveMime })
                : !record.blob.type || record.blob.type === 'application/octet-stream'
                  ? new Blob([record.blob], { type: classified.effectiveMime })
                  : record.blob;

        createdObjectUrl = URL.createObjectURL(blobForUrl);
        if (cancelled) {
          URL.revokeObjectURL(createdObjectUrl);
          createdObjectUrl = null;
          return;
        }

        setFileState({
          status: 'ready',
          category: classified.category,
          blobUrl: createdObjectUrl,
          fileName: record.name,
          mimeType: record.mimeType || classified.effectiveMime,
          sizeBytes: record.sizeBytes,
          textContent,
          textTooLarge,
        });
      })
      .catch(() => {
        if (!cancelled) {
          setFileState({
            status: 'error',
            message: `"${fileName ?? fileId}" could not be loaded from local storage.`,
          });
        }
      });

    return () => {
      cancelled = true;
      if (createdObjectUrl) {
        URL.revokeObjectURL(createdObjectUrl);
        createdObjectUrl = null;
      }
    };
  }, [isOpen, fileId, fileName, fileMime]);

  // Sync fullscreen state with browser fullscreenchange event
  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const toggleFullscreen = useCallback(() => {
    const el = dialogRef.current;
    if (document.fullscreenElement) {
      Promise.resolve(document.exitFullscreen?.()).catch(() => {});
      setIsFullscreen(false);
      return;
    }

    if (el && typeof el.requestFullscreen === 'function') {
      Promise.resolve(el.requestFullscreen())
        .then(() => setIsFullscreen(true))
        .catch(() => setIsFullscreen((prev) => !prev));
      return;
    }

    setIsFullscreen((prev) => !prev);
  }, []);

  // Sync media playback rate
  useEffect(() => {
    if (mediaRef.current) {
      mediaRef.current.playbackRate = playbackRate;
    }
  }, [playbackRate]);

  const isVideoActive =
    (fileState.status === 'ready' && fileState.category === 'video') ||
    resolvedUrl?.kind === 'direct-video';

  const isMediaActive =
    isVideoActive ||
    (fileState.status === 'ready' && fileState.category === 'audio') ||
    resolvedUrl?.kind === 'direct-audio';

  const handleEscape = useCallback(() => {
    if (isFullscreen || document.fullscreenElement) {
      if (document.fullscreenElement) {
        Promise.resolve(document.exitFullscreen?.()).catch(() => {});
      }
      setIsFullscreen(false);
      return;
    }
    onClose();
  }, [isFullscreen, onClose]);

  // Keyboard shortcuts: media shortcuts
  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (!isMediaActive || e.ctrlKey || e.metaKey || e.altKey) return;
      if (isTypingTarget(e.target)) return;
      const target = e.target as Element | null;
      if (
        target &&
        e.key === ' ' &&
        typeof (target as Partial<Element>).closest === 'function' &&
        target.closest('button, a, [role="button"]')
      ) {
        return;
      }

      const media = mediaRef.current;
      if (e.key === ' ') {
        if (!media) return;
        e.preventDefault();
        if (media.paused) {
          Promise.resolve(media.play()).catch(() => {});
        } else {
          media.pause();
        }
      } else if (e.key === 'ArrowLeft') {
        if (!media) return;
        e.preventDefault();
        media.currentTime = Math.max(0, media.currentTime - 5);
      } else if (e.key === 'ArrowRight') {
        if (!media) return;
        e.preventDefault();
        const nextTime = media.currentTime + 5;
        media.currentTime = Number.isFinite(media.duration)
          ? Math.min(media.duration, nextTime)
          : nextTime;
      } else if (e.key === 'm' || e.key === 'M') {
        if (!media) return;
        e.preventDefault();
        media.muted = !media.muted;
        media.dispatchEvent(new Event('volumechange'));
      } else if ((e.key === 'f' || e.key === 'F') && isVideoActive) {
        e.preventDefault();
        toggleFullscreen();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, isMediaActive, isVideoActive, toggleFullscreen]);

  if (!isOpen || !resource) return null;

  const triggerDownload = () => {
    if (fileState.status !== 'ready') return;
    const anchor = document.createElement('a');
    anchor.href = fileState.blobUrl;
    anchor.download = fileState.fileName;
    anchor.rel = 'noopener noreferrer';
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
  };

  const handleCopyText = () => {
    if (fileState.status !== 'ready' || fileState.textContent === undefined) return;
    void copyText(fileState.textContent);
  };

  const openInNewTabUrl = resource.file
    ? fileState.status === 'ready' && fileState.category !== 'unsupported'
      ? fileState.blobUrl
      : null
    : normalizeSafeHttpUrl(resource.url);

  const metadataLine = resource.file
    ? `${resource.file.name} · ${formatBytes(resource.file.sizeBytes)}${
        fileState.status === 'ready'
          ? ` · ${CATEGORY_LABELS[fileState.category]}`
          : ''
      }`
    : resolvedUrl
      ? `${resolvedUrl.providerLabel} · ${new URL(resolvedUrl.originalUrl).hostname}`
      : 'Blocked or invalid URL';

  return (
    <ModalShell
      open
      onClose={onClose}
      onEscape={handleEscape}
      containerRef={dialogRef}
      ariaLabelledBy={titleId}
      maxWidthClass={isFullscreen ? 'max-w-none' : 'max-w-5xl'}
      backdropClassName={isFullscreen ? '!p-0' : 'max-sm:p-2'}
      panelClassName={
        isFullscreen
          ? 'fixed inset-0 z-50 flex h-dvh w-screen flex-col overflow-hidden !rounded-none !border-0 shadow-none'
          : 'flex h-[92vh] flex-col overflow-hidden !rounded-xl'
      }
    >
      {/* Header Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] bg-[var(--surface-2)] px-4 py-3">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <ResourceBadge kind={resource.kind} />
            <h2 id={titleId} className="truncate text-sm font-bold sm:text-base">
              {resource.title}
            </h2>
          </div>
          <div className="mt-0.5 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-xs text-[var(--text-muted)]">
            <p className="truncate">{metadataLine}</p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1.5 max-sm:gap-4">
          <Button
            variant="secondary"
            size="xs"
            touchTarget44
            aria-label={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
            onClick={toggleFullscreen}
            className="!p-1.5"
          >
            {isFullscreen ? (
              <Minimize2 className="h-4 w-4" />
            ) : (
              <Maximize2 className="h-4 w-4" />
            )}
          </Button>

          {openInNewTabUrl && (
            <a
              href={openInNewTabUrl}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Open in new tab"
              className={buttonClass({
                variant: 'secondary',
                size: 'sm',
                touchTarget44: true,
                className: 'gap-1 px-2.5',
              })}
            >
              <ExternalLink className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Open in new tab</span>
            </a>
          )}

          {resource.file && fileState.status === 'ready' && (
            <Button
              variant="secondary"
              size="sm"
              touchTarget44
              aria-label="Download"
              onClick={triggerDownload}
              className="gap-1 px-2.5"
            >
              <Download className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Download</span>
            </Button>
          )}

          <button
            type="button"
            aria-label="Close viewer"
            onClick={onClose}
            className={`${TOUCH_TARGET_44_CLASS} rounded-md p-1.5 text-[var(--text-secondary)] transition-colors hover:bg-[var(--surface-hover)] hover:text-[var(--text-primary)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--border-focus)] focus-visible:ring-offset-2`}
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Viewer Body */}
      <div className="flex min-h-0 flex-1 flex-col overflow-auto p-3 sm:p-4">
        {resource.file ? (
          <StoredFileView
            title={resource.title}
            fileState={fileState}
            mediaRef={mediaRef}
            playbackRate={playbackRate}
            onPlaybackRateChange={setPlaybackRate}
            isFullscreen={isFullscreen}
            onToggleFullscreen={toggleFullscreen}
            imageZoom={imageZoom}
            onImageZoomChange={setImageZoom}
            wordWrap={wordWrap}
            onToggleWordWrap={() => setWordWrap((prev) => !prev)}
            copied={copied}
            onCopyText={handleCopyText}
            onDownload={triggerDownload}
            onClose={onClose}
          />
        ) : (
          <ExternalEmbedView
            title={resource.title}
            resolvedUrl={resolvedUrl}
            iframeLoaded={iframeLoaded}
            onIframeLoad={() => setIframeLoaded(true)}
            mediaRef={mediaRef}
            playbackRate={playbackRate}
            onPlaybackRateChange={setPlaybackRate}
            isFullscreen={isFullscreen}
            onToggleFullscreen={toggleFullscreen}
            imageZoom={imageZoom}
            onImageZoomChange={setImageZoom}
          />
        )}
      </div>
    </ModalShell>
  );
}
