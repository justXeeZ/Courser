import type { DragEvent } from 'react';
import { AlertCircle, ClipboardList, Link2, Pin, Trash2, Upload } from 'lucide-react';
import { MaterialInteractivePanel } from '@/components/editor/MaterialInteractivePanel';
import {
  MaterialUploadDropzone,
  MaterialUploadPanel,
} from '@/components/editor/MaterialUploadPanel';
import { ReorderButtons } from '@/components/editor/ReorderButtons';
import { ResourceKindSelect } from '@/components/editor/ResourceKindSelect';
import { DangerButton } from '@/components/ui/DangerButton';
import { fieldInputClass } from '@/components/ui/formFieldStyles';
import type { ResourceMode, RowFeedback } from '@/hooks/useMaterialsEditorState';
import { getExpectedExtensionsHint } from '@/lib/materialValidation';
import type { LessonResource, ResourceKind } from '@/types/course';

export interface MaterialRowProps {
  res: LessonResource;
  rowKey: string;
  mode: ResourceMode;
  feedback: RowFeedback;
  isDragging: boolean;
  importOpen: boolean;
  importText: string;
  importError: string | null;
  errorKey?: string;
  rowValidationError?: string;
  canMoveUp: boolean;
  canMoveDown: boolean;
  onMove: (direction: -1 | 1) => void;
  onRemove: () => void;
  onUpdate: (patch: Partial<LessonResource>) => void;
  onKindChange: (nextKind: ResourceKind) => void;
  onSwitchMode: (nextMode: ResourceMode) => void;
  onDragStartOver: () => void;
  onDragLeave: () => void;
  onDrop: (e: DragEvent<HTMLDivElement>) => void;
  onFileInputChange: (file: File) => void;
  onRemoveFile: () => void;
  onUseSuggestedKind: (nextKind: ResourceKind) => void;
  onOpenBuilder: () => void;
  onToggleImportOpen: () => void;
  onCloseImport: () => void;
  onImportFileChange: (file: File | undefined) => void;
  onImportTextChange: (value: string) => void;
  onApplyAssessmentImport: () => void;
  onExportAssessment: () => void;
}

export function MaterialRow({
  res,
  mode,
  feedback,
  isDragging,
  importOpen,
  importText,
  importError,
  errorKey,
  rowValidationError,
  canMoveUp,
  canMoveDown,
  onMove,
  onRemove,
  onUpdate,
  onKindChange,
  onSwitchMode,
  onDragStartOver,
  onDragLeave,
  onDrop,
  onFileInputChange,
  onRemoveFile,
  onUseSuggestedKind,
  onOpenBuilder,
  onToggleImportOpen,
  onCloseImport,
  onImportFileChange,
  onImportTextChange,
  onApplyAssessmentImport,
  onExportAssessment,
}: MaterialRowProps) {
  const expectedHint = getExpectedExtensionsHint(res.kind);
  const showInteractiveTab = res.kind === 'exam' || res.kind === 'assignment';

  const modeBtnClass = (active: boolean) =>
    `inline-flex items-center gap-1 rounded px-2 py-0.5 text-[11px] font-medium transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--border-focus)] ${
      active
        ? 'bg-[var(--solid-bg)] text-[var(--solid-text)]'
        : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
    }`;

  return (
    <div
      data-error-key={errorKey}
      data-field-error={rowValidationError ? 'true' : undefined}
      className={`space-y-2 p-2.5 transition-colors ${
        rowValidationError
          ? 'bg-[var(--status-danger-bg)] ring-1 ring-inset ring-[var(--status-danger-border)]/50'
          : ''
      }`}
    >
      <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
        <div className="order-1 shrink-0">
          <ResourceKindSelect value={res.kind} onChange={onKindChange} />
        </div>

        <input
          type="text"
          value={res.title}
          onChange={(e) => onUpdate({ title: e.target.value })}
          placeholder="Material title"
          aria-label="Material title"
          className={fieldInputClass({
            size: 'xs',
            className: 'order-3 w-full basis-full sm:order-2 sm:w-auto sm:basis-auto sm:min-w-[140px] sm:flex-1',
          })}
        />

        <div
          data-testid="material-source-row"
          className="order-4 flex w-full flex-wrap items-center gap-1.5 sm:contents"
        >
          <div
            role="group"
            aria-label="Material source mode"
            className="inline-flex shrink-0 flex-wrap rounded border border-[var(--border-strong)] bg-[var(--surface-inset)] p-0.5 sm:order-3"
          >
            <button type="button" onClick={() => onSwitchMode('link')} aria-pressed={mode === 'link'} className={modeBtnClass(mode === 'link')}>
              <Link2 className="h-3 w-3" />
              Link
            </button>
            <button type="button" onClick={() => onSwitchMode('upload')} aria-pressed={mode === 'upload'} className={modeBtnClass(mode === 'upload')}>
              <Upload className="h-3 w-3" />
              Upload
            </button>
            {showInteractiveTab && (
              <button type="button" onClick={() => onSwitchMode('interactive')} aria-pressed={mode === 'interactive'} className={modeBtnClass(mode === 'interactive')}>
                <ClipboardList className="h-3 w-3" />
                Interactive
              </button>
            )}
          </div>

          {mode === 'link' && (
            <input
              type="url"
              value={res.url ?? ''}
              onChange={(e) => onUpdate({ url: e.target.value, file: undefined, assessment: undefined })}
              placeholder="https://..."
              aria-label="Material URL"
              className={fieldInputClass({
                size: 'xs',
                className: 'min-w-[130px] flex-1 px-2.5 font-mono sm:order-5 sm:w-full sm:basis-full',
              })}
            />
          )}

          {mode === 'upload' && (
            <MaterialUploadDropzone
              res={res}
              kind={res.kind}
              expectedHint={expectedHint}
              isDragging={isDragging}
              onDragStartOver={onDragStartOver}
              onDragLeave={onDragLeave}
              onDrop={onDrop}
              onFileInputChange={onFileInputChange}
              onRemoveFile={onRemoveFile}
            />
          )}
        </div>

        <div className="order-2 ml-auto flex shrink-0 items-center gap-1 max-sm:gap-1.5 sm:order-4 sm:ml-0">
          <button
            type="button"
            onClick={() => onUpdate({ recommended: res.recommended ? undefined : true })}
            aria-pressed={Boolean(res.recommended)}
            aria-label={res.recommended ? 'Unpin recommended material' : 'Pin as recommended'}
            title={res.recommended ? 'Pinned as recommended' : 'Pin as recommended'}
            className={`inline-flex items-center gap-1 rounded border px-1.5 py-1 text-[11px] font-medium transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--border-focus)] focus-visible:ring-offset-2 ${
              res.recommended
                ? 'border-[var(--recommended-border)] bg-[var(--recommended-label-bg)] text-[var(--recommended-accent)]'
                : 'border-[var(--border-strong)] bg-[var(--surface-1)] text-[var(--text-secondary)] hover:bg-[var(--surface-hover)] hover:text-[var(--text-primary)]'
            }`}
          >
            <Pin className="h-3 w-3" />
          </button>

          <ReorderButtons
            canMoveUp={canMoveUp}
            canMoveDown={canMoveDown}
            onMove={onMove}
            upLabel="Move material up"
            downLabel="Move material down"
          />

          <DangerButton size="xs" onClick={onRemove} title="Delete material" aria-label="Remove material">
            <Trash2 className="h-3 w-3" />
          </DangerButton>
        </div>
      </div>

      {mode === 'upload' && (
        <MaterialUploadPanel
          res={res}
          expectedHint={expectedHint}
          feedback={feedback}
          onUseSuggestedKind={onUseSuggestedKind}
        />
      )}

      {mode === 'interactive' && (
        <MaterialInteractivePanel
          res={res}
          feedback={feedback}
          importOpen={importOpen}
          importText={importText}
          importError={importError}
          onOpenBuilder={onOpenBuilder}
          onToggleImportOpen={onToggleImportOpen}
          onCloseImport={onCloseImport}
          onImportFileChange={onImportFileChange}
          onImportTextChange={onImportTextChange}
          onApplyAssessmentImport={onApplyAssessmentImport}
          onExportAssessment={onExportAssessment}
        />
      )}

      {rowValidationError && (
        <p role="alert" className="flex items-center gap-1.5 text-xs font-medium text-[var(--status-danger-text)]">
          <AlertCircle className="h-3.5 w-3.5 shrink-0" />
          <span>{rowValidationError}</span>
        </p>
      )}
    </div>
  );
}
