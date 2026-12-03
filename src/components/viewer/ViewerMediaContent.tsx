import { Fragment, useMemo, type Dispatch, type RefObject, type SetStateAction } from 'react';
import {
  Check,
  Copy,
  Download,
  File as FileIcon,
  Music,
  WrapText,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { extractExtension } from '@/lib/materialValidation';
import {
  SYNTAX_TOKEN_CLASS,
  detectCodeLanguage,
  tokenizeCodeLines,
} from '@/lib/syntaxHighlight';
import { MAX_TEXT_PREVIEW_LINES, SPEED_OPTIONS } from '@/lib/viewerFileClassifier';

export interface ImageZoomState {
  mode: 'fit' | 'scale';
  zoom: number;
}

interface VideoPlayerViewProps {
  srcUrl: string;
  videoRef: RefObject<HTMLVideoElement | null>;
  playbackRate: number;
  onPlaybackRateChange: (rate: number) => void;
}

export function VideoPlayerView({
  srcUrl,
  videoRef,
  playbackRate,
  onPlaybackRateChange,
}: VideoPlayerViewProps) {
  return (
    <div className="flex h-full flex-col items-center justify-center gap-3">
      <video
        ref={videoRef}
        src={srcUrl}
        controls
        playsInline
        onLoadedMetadata={() => {
          if (videoRef.current) {
            videoRef.current.playbackRate = playbackRate;
          }
        }}
        className="max-h-[68vh] w-full rounded-lg bg-black"
      />
      <div className="flex flex-wrap items-center justify-between gap-2 self-stretch rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-2)] px-3 py-2 text-xs">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="font-medium text-[var(--text-secondary)]">Speed:</span>
          {SPEED_OPTIONS.map((rate) => (
            <Button
              key={rate}
              variant={playbackRate === rate ? 'solid' : 'secondary'}
              size="xs"
              touchTarget44
              aria-pressed={playbackRate === rate}
              onClick={() => onPlaybackRateChange(rate)}
              className="!py-0.5 font-mono"
            >
              {rate}x
            </Button>
          ))}
        </div>
        <span className="text-[11px] text-[var(--text-muted)]">
          Shortcuts: Space play/pause · ←/→ seek 5s · F fullscreen
        </span>
      </div>
    </div>
  );
}

interface AudioPlayerViewProps {
  srcUrl: string;
  label: string;
}

export function AudioPlayerView({ srcUrl, label }: AudioPlayerViewProps) {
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
        <audio controls src={srcUrl} className="w-full" />
      </div>
    </div>
  );
}

interface ImageViewerViewProps {
  srcUrl: string;
  altText: string;
  imageZoom: ImageZoomState;
  onImageZoomChange: Dispatch<SetStateAction<ImageZoomState>>;
}

export function ImageViewerView({
  srcUrl,
  altText,
  imageZoom,
  onImageZoomChange,
}: ImageViewerViewProps) {
  return (
    <div className="flex h-full flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-2)] px-3 py-2 text-xs">
        <div className="flex items-center gap-1.5">
          <Button
            variant="secondary"
            size="xs"
            touchTarget44
            aria-label="Zoom out"
            onClick={() =>
              onImageZoomChange((prev) => ({
                mode: 'scale',
                zoom: Math.max(0.25, Number((prev.zoom - 0.25).toFixed(2))),
              }))
            }
            className="gap-1"
          >
            <ZoomOut className="h-3.5 w-3.5" />-
          </Button>
          <Button
            variant="secondary"
            size="xs"
            touchTarget44
            onClick={() => onImageZoomChange({ mode: 'scale', zoom: 1 })}
            className="font-mono"
          >
            100%
          </Button>
          <Button
            variant="secondary"
            size="xs"
            touchTarget44
            aria-label="Zoom in"
            onClick={() =>
              onImageZoomChange((prev) => ({
                mode: 'scale',
                zoom: Math.min(3, Number((prev.zoom + 0.25).toFixed(2))),
              }))
            }
            className="gap-1"
          >
            <ZoomIn className="h-3.5 w-3.5" />+
          </Button>
          <Button
            variant="secondary"
            size="xs"
            touchTarget44
            onClick={() => onImageZoomChange({ mode: 'fit', zoom: 1 })}
          >
            Fit
          </Button>
        </div>
        <span
          data-testid="image-zoom-readout"
          className="font-mono text-xs font-semibold text-[var(--text-secondary)]"
        >
          {imageZoom.mode === 'fit' ? 'Fit' : `${Math.round(imageZoom.zoom * 100)}%`}
        </span>
      </div>

      <div className="flex min-h-0 flex-1 items-center justify-center overflow-auto rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-inset)] p-3">
        {imageZoom.mode === 'fit' ? (
          <img
            src={srcUrl}
            alt={altText}
            referrerPolicy="no-referrer"
            className="max-h-[68vh] max-w-full rounded-md object-contain"
          />
        ) : (
          <img
            src={srcUrl}
            alt={altText}
            referrerPolicy="no-referrer"
            style={{ width: `${Math.round(imageZoom.zoom * 100)}%` }}
            className="max-w-none rounded-md"
          />
        )}
      </div>
    </div>
  );
}

interface TextFileViewProps {
  text: string;
  name: string;
  textTooLarge?: boolean;
  wordWrap: boolean;
  onToggleWordWrap: () => void;
  copied: boolean;
  onCopyText: () => void;
  onDownload: () => void;
}

export function TextFileView({
  text,
  name,
  textTooLarge,
  wordWrap,
  onToggleWordWrap,
  copied,
  onCopyText,
  onDownload,
}: TextFileViewProps) {
  const allLines = useMemo(
    () => (textTooLarge ? [] : text.replace(/\r\n/g, '\n').split('\n')),
    [text, textTooLarge]
  );
  const isLineTruncated = allLines.length > MAX_TEXT_PREVIEW_LINES;
  const lines = useMemo(
    () => (isLineTruncated ? allLines.slice(0, MAX_TEXT_PREVIEW_LINES) : allLines),
    [allLines, isLineTruncated]
  );
  const tokenizedLines = useMemo(() => {
    if (textTooLarge) return [];
    const lang = detectCodeLanguage(name);
    return tokenizeCodeLines(lines, lang);
  }, [lines, name, textTooLarge]);

  if (textTooLarge) {
    return (
      <div className="flex min-h-[360px] flex-1 flex-col items-center justify-center p-6">
        <div className="max-w-md rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-2)] p-6 text-center">
          <FileIcon className="mx-auto mb-3 h-10 w-10 text-[var(--text-muted)]" />
          <p className="text-sm font-semibold text-[var(--text-primary)]">{name}</p>
          <p className="mt-2 text-xs text-[var(--text-secondary)]">
            This text file exceeds the 1 MB in-app preview limit. Download it to inspect the full
            contents.
          </p>
          <Button
            variant="primary"
            size="sm"
            onClick={onDownload}
            className="mt-4 px-4 py-2 font-semibold"
          >
            <Download className="h-3.5 w-3.5" />
            Download File
          </Button>
        </div>
      </div>
    );
  }

  const ext = extractExtension(name) || '.txt';

  return (
    <div className="flex h-full flex-col gap-2.5">
      {isLineTruncated && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[var(--status-warning-border)] bg-[var(--status-warning-bg)] px-3 py-2 text-xs text-[var(--status-warning-text)]">
          <span>
            Showing first {MAX_TEXT_PREVIEW_LINES.toLocaleString()} of{' '}
            {allLines.length.toLocaleString()} lines. Download for the full file.
          </span>
          <Button
            variant="primary"
            size="xs"
            onClick={onDownload}
            className="gap-1 px-2.5 font-semibold"
          >
            <Download className="h-3 w-3" />
            Download
          </Button>
        </div>
      )}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-2)] px-3 py-2 text-xs">
        <div className="flex items-center gap-2 font-mono text-[var(--text-secondary)]">
          <span className="rounded border border-[var(--border-subtle)] bg-[var(--surface-inset)] px-1.5 py-0.5 text-[11px] font-semibold uppercase text-[var(--text-primary)]">
            {ext}
          </span>
          <span>{allLines.length} lines</span>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="secondary"
            size="xs"
            touchTarget44
            aria-pressed={wordWrap}
            onClick={onToggleWordWrap}
            className={
              wordWrap
                ? 'gap-1 !border-[var(--status-info-border)] !bg-[var(--status-info-bg)] !text-[var(--status-info-text)] hover:!bg-[var(--status-info-bg)] hover:!text-[var(--status-info-text)]'
                : 'gap-1'
            }
          >
            <WrapText className="h-3.5 w-3.5" />
            Wrap
          </Button>
          <Button
            variant="secondary"
            size="xs"
            touchTarget44
            onClick={onCopyText}
            className="gap-1 px-2.5"
          >
            {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
            <span role="status" aria-live="polite">
              {copied ? 'Copied' : 'Copy'}
            </span>
          </Button>
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-auto rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-inset)] p-3 font-mono text-xs leading-relaxed text-[var(--text-primary)]">
        {lines.map((line, idx) => (
          <div key={idx} className="flex gap-3">
            <span className="w-10 shrink-0 select-none text-right tabular-nums text-[var(--text-muted)]">
              {idx + 1}
            </span>
            <span
              className={
                wordWrap ? 'min-w-0 flex-1 whitespace-pre-wrap break-words' : 'whitespace-pre'
              }
            >
              {line.length > 0
                ? tokenizedLines[idx].map((token, tokenIdx) => {
                    const tokenClass = SYNTAX_TOKEN_CLASS[token.type];
                    return tokenClass ? (
                      <span key={tokenIdx} className={tokenClass}>
                        {token.text}
                      </span>
                    ) : (
                      <Fragment key={tokenIdx}>{token.text}</Fragment>
                    );
                  })
                : ' '}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
