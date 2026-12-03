import { AlertCircle, AlertTriangle, Download, Upload, Wrench } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { buttonClass } from '@/components/ui/buttonStyles';
import { fieldInputClass } from '@/components/ui/formFieldStyles';
import type { RowFeedback } from '@/hooks/useMaterialsEditorState';
import type { LessonResource } from '@/types/course';

interface MaterialInteractivePanelProps {
  res: LessonResource;
  feedback: RowFeedback;
  importOpen: boolean;
  importText: string;
  importError: string | null;
  onOpenBuilder: () => void;
  onToggleImportOpen: () => void;
  onCloseImport: () => void;
  onImportFileChange: (file: File | undefined) => void;
  onImportTextChange: (value: string) => void;
  onApplyAssessmentImport: () => void;
  onExportAssessment: () => void;
}

export function MaterialInteractivePanel({
  res,
  feedback,
  importOpen,
  importText,
  importError,
  onOpenBuilder,
  onToggleImportOpen,
  onCloseImport,
  onImportFileChange,
  onImportTextChange,
  onApplyAssessmentImport,
  onExportAssessment,
}: MaterialInteractivePanelProps) {
  return (
    <div className="space-y-2">
      {res.assessment ? (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded border border-[var(--border-subtle)] bg-[var(--surface-inset)] px-2.5 py-2 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1 rounded bg-[var(--solid-bg)] px-2 py-0.5 font-medium text-[var(--solid-text)]">
              {res.assessment.mode === 'exam' ? 'Exam' : 'Assignment'} ·{' '}
              {res.assessment.questions.length}{' '}
              {res.assessment.questions.length === 1 ? 'question' : 'questions'}
            </span>
            {res.assessment.timeLimitMinutes && (
              <span className="rounded border border-[var(--border-subtle)] bg-[var(--surface-1)] px-1.5 py-0.5 font-mono text-[11px] text-[var(--text-secondary)]">
                {res.assessment.timeLimitMinutes} min
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <Button variant="secondary" size="xs" onClick={onOpenBuilder} className="gap-1 rounded text-[11px]">
              <Wrench className="h-3 w-3" />
              Build / Edit
            </Button>
            <Button variant="secondary" size="xs" onClick={onToggleImportOpen} className="gap-1 rounded text-[11px]">
              <Upload className="h-3 w-3" />
              Import JSON
            </Button>
            <Button variant="secondary" size="xs" onClick={onExportAssessment} className="gap-1 rounded text-[11px]">
              <Download className="h-3 w-3" />
              Export JSON
            </Button>
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-dashed border-[var(--border-strong)] bg-[var(--surface-inset)] px-3 py-2.5 text-xs">
          <span className="text-[var(--text-secondary)]">
            No interactive exam or assignment configured yet.
          </span>
          <div className="flex flex-wrap items-center gap-1.5">
            <Button
              variant="solid"
              size="xs"
              onClick={onOpenBuilder}
              className="gap-1 rounded px-2.5 text-[11px] font-semibold"
            >
              <Wrench className="h-3 w-3" />
              Build / Edit
            </Button>
            <Button
              variant="secondary"
              size="xs"
              onClick={onToggleImportOpen}
              className="gap-1 rounded px-2.5 text-[11px]"
            >
              <Upload className="h-3 w-3" />
              Import JSON
            </Button>
          </div>
        </div>
      )}

      {importOpen && (
        <div className="space-y-2 rounded-md border border-[var(--border-subtle)] bg-[var(--surface-2)] p-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-medium text-[var(--text-secondary)]">
              Import <code className="font-mono">.assessment.json</code> or bare Assessment JSON
            </span>
            <label
              className={buttonClass({
                variant: 'secondary',
                size: 'xs',
                className:
                  'cursor-pointer gap-1 rounded text-[11px] focus-within:ring-2 focus-within:ring-[var(--border-focus)] focus-within:ring-offset-2',
              })}
            >
              <Upload className="h-3 w-3" />
              Choose JSON file
              <input
                type="file"
                accept=".json,.assessment.json,application/json"
                aria-label="Import assessment JSON file"
                className="sr-only"
                onChange={(e) => {
                  onImportFileChange(e.target.files?.[0]);
                  e.target.value = '';
                }}
              />
            </label>
          </div>

          <textarea
            rows={4}
            aria-label="Paste assessment JSON"
            value={importText}
            onChange={(e) => onImportTextChange(e.target.value)}
            placeholder='{"format": "college-assessment", "version": 1, ...}'
            className={fieldInputClass({ size: 'xs', className: 'p-2 font-mono' })}
          />

          {importError && (
            <p
              role="alert"
              className="rounded border border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] px-2.5 py-1.5 text-xs text-[var(--status-danger-text)]"
            >
              {importError}
            </p>
          )}

          <div className="flex flex-wrap justify-end gap-2">
            <Button variant="secondary" size="xs" onClick={onCloseImport} className="rounded px-2.5">
              Close Import
            </Button>
            <Button variant="solid" size="xs" onClick={onApplyAssessmentImport} className="rounded px-3 font-semibold">
              Apply Import
            </Button>
          </div>
        </div>
      )}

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
          className="flex items-start gap-1.5 rounded border border-[var(--status-warning-border)] bg-[var(--status-warning-bg)] px-2.5 py-1.5 text-xs text-[var(--status-warning-text)]"
        >
          <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          <span>{feedback.warning}</span>
        </div>
      )}
    </div>
  );
}
