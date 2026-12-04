import type { DragEvent } from 'react';
import { AlertCircle, AlertTriangle, FileUp, Sparkles, Upload } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { buttonClass } from '@/components/ui/buttonStyles';
import type { RowFeedback } from '@/hooks/useMaterialsEditorState';
import { formatBytes } from '@/lib/materialValidation';
import { RESOURCE_BADGE_STYLES } from '@/lib/theme';
import type { LessonResource, ResourceKind } from '@/types/course';

interface MaterialUploadDropzoneProps {
  res: LessonResource;
  kind: ResourceKind;
  expectedHint: string;
  isDragging: boolean;
  onDragStartOver: () => void;
  onDragLeave: () => void;
  onDrop: (e: DragEvent<HTMLDivElement>) => void;
  onFileInputChange: (file: File) => void;
  onRemoveFile: () => void;
}

export function MaterialUploadDropzone({
  res,
  kind,
  expectedHint,
  isDragging,
  onDragStartOver,
  onDragLeave,
  onDrop,
  onFileInputChange,
  onRemoveFile,
}: MaterialUploadDropzoneProps) {
  if (res.file) {
    return (
      <div className="flex min-w-0 flex-1 flex-wrap items-center justify-between gap-2 rounded border border-[var(--border-subtle)] bg-[var(--surface-inset)] px-2.5 py-1 text-xs sm:order-5 sm:w-full sm:basis-full sm:py-1.5">
        <div className="flex min-w-0 items-center gap-2">
          <FileUp className="h-3.5 w-3.5 shrink-0 text-[var(--border-focus)]" />
          <span className="truncate font-medium text-[var(--text-primary)]">{res.file.name}</span>
          <span className="shrink-0 rounded bg-[var(--surface-2)] px-1.5 py-0.5 font-mono text-[11px] text-[var(--text-secondary)]">
            {formatBytes(res.file.sizeBytes)}
          </span>
        </div>
        <Button variant="secondary" size="xs" onClick={onRemoveFile} className="rounded py-0.5 text-[11px]">
          Remove file
        </Button>
      </div>
    );
  }

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        onDragStartOver();
      }}
      onDragEnter={(e) => {
        e.preventDefault();
        onDragStartOver();
      }}
      onDragLeave={onDragLeave}
      onDrop={onDrop}
      className={`flex min-w-0 flex-1 items-center gap-1.5 rounded-md transition-colors max-sm:basis-full max-sm:flex-col max-sm:items-center max-sm:justify-center max-sm:gap-1.5 max-sm:rounded-md max-sm:border max-sm:border-dashed max-sm:border-[var(--border-strong)] max-sm:bg-[var(--surface-inset)] max-sm:px-3 max-sm:py-2.5 max-sm:text-center sm:order-5 sm:w-full sm:basis-full sm:flex-col sm:justify-center sm:border sm:border-dashed sm:px-3 sm:py-3 sm:text-center ${
        isDragging
          ? 'sm:border-[var(--border-focus)] sm:bg-[var(--surface-hover)]'
          : 'sm:border-[var(--border-strong)] sm:bg-[var(--surface-inset)]'
      }`}
    >
      <Upload className="hidden h-4 w-4 text-[var(--text-muted)] sm:block" />
      <p className="hidden text-xs text-[var(--text-secondary)] sm:block">
        Drag &amp; drop a file here, or choose from your computer
      </p>
      <label
        className={buttonClass({
          variant: 'secondary',
          size: 'xs',
          className:
            'cursor-pointer gap-1 rounded px-2.5 text-[var(--text-primary)] focus-within:ring-2 focus-within:ring-[var(--border-focus)] focus-within:ring-offset-2',
        })}
      >
        <Upload className="h-3 w-3 sm:hidden" />
        <span>Choose File</span>
        <input
          type="file"
          aria-label="Upload material file"
          className="sr-only"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) onFileInputChange(file);
            e.target.value = '';
          }}
        />
      </label>
      <p className="text-[11px] text-[var(--text-muted)]">
        Expected for <strong className="font-medium text-[var(--text-secondary)]">{kind}</strong>:{' '}
        <code className="font-mono">{expectedHint}</code>
      </p>
    </div>
  );
}

interface MaterialUploadPanelProps {
  res: LessonResource;
  expectedHint: string;
  feedback: RowFeedback;
  onUseSuggestedKind: (nextKind: ResourceKind) => void;
}

export function MaterialUploadPanel({
  res,
  expectedHint,
  feedback,
  onUseSuggestedKind,
}: MaterialUploadPanelProps) {
  const suggestedKind = feedback.suggestedKind;
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[var(--text-muted)]">
        {res.file && (
          <span>
            Expected for{' '}
            <strong className="font-medium text-[var(--text-secondary)]">{res.kind}</strong>:{' '}
            <code className="font-mono">{expectedHint}</code>
          </span>
        )}

        {feedback.autoSuggested && suggestedKind && (
          <span className="inline-flex items-center gap-1 rounded border border-[var(--status-info-border)]/40 bg-[var(--status-info-bg)] px-1.5 py-0.5 text-[11px] font-medium text-[var(--status-info-text)]">
            <Sparkles className="h-3 w-3" />
            Auto-suggested kind: {RESOURCE_BADGE_STYLES[suggestedKind].label}
          </span>
        )}
      </div>

      {feedback.error && (
        <div
          role="alert"
          className="flex items-start gap-1.5 rounded border border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] px-2.5 py-1.5 text-xs text-[var(--status-danger-text)]"
        >
          <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          <span>{feedback.error}</span>
        </div>
      )}

      {feedback.warning && (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-2 rounded border border-[var(--status-warning-border)] bg-[var(--status-warning-bg)] px-2.5 py-1.5 text-xs text-[var(--status-warning-text)]"
        >
          <span className="flex items-start gap-1.5">
            <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            <span>{feedback.warning}</span>
          </span>

          {suggestedKind && suggestedKind !== res.kind && (
            <Button
              variant="secondary"
              size="xs"
              onClick={() => onUseSuggestedKind(suggestedKind)}
              className="shrink-0 rounded border-[var(--status-warning-border)] py-0.5 text-[11px] text-[var(--status-warning-text)]"
            >
              Use {suggestedKind}
            </Button>
          )}
        </div>
      )}
    </div>
  );
}
