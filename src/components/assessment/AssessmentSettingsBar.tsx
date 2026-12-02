import { Upload } from 'lucide-react';
import { RichMathText } from '@/components/RichMathText';
import { Button } from '@/components/ui/Button';
import { buttonClass } from '@/components/ui/buttonStyles';
import { FormField } from '@/components/ui/FormField';
import { fieldInputClass } from '@/components/ui/formFieldStyles';
import type { AssessmentData } from '@/types/course';

export interface AssessmentSettingsBarProps {
  modeFieldId: string;
  timeLimitFieldId: string;
  passingScoreFieldId: string;
  instructionsFieldId: string;
  draft: AssessmentData;
  importOpen: boolean;
  importText: string;
  importError: string | null;
  onImportTextChange: (value: string) => void;
  onImportFileChange: (file: File | undefined) => void;
  onCloseImport: () => void;
  onApplyImport: () => void;
  onModeChange: (mode: 'exam' | 'assignment') => void;
  onTimeLimitChange: (minutes: number | undefined) => void;
  onPassingScoreChange: (percent: number | undefined) => void;
  onShuffleChange: (shuffle: boolean) => void;
  onInstructionsChange: (instructions: string) => void;
}

export function AssessmentSettingsBar({
  modeFieldId,
  timeLimitFieldId,
  passingScoreFieldId,
  instructionsFieldId,
  draft,
  importOpen,
  importText,
  importError,
  onImportTextChange,
  onImportFileChange,
  onCloseImport,
  onApplyImport,
  onModeChange,
  onTimeLimitChange,
  onPassingScoreChange,
  onShuffleChange,
  onInstructionsChange,
}: AssessmentSettingsBarProps) {
  return (
    <>
      {importOpen && (
        <div className="border-b border-[var(--border-subtle)] bg-[var(--surface-2)] px-4 py-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs font-semibold text-[var(--text-secondary)]">
              Import `.assessment.json` or bare Assessment JSON
            </p>
            <label
              className={buttonClass({
                variant: 'secondary',
                size: 'xs',
                className:
                  'cursor-pointer px-2.5 focus-within:ring-2 focus-within:ring-[var(--border-focus)] focus-within:ring-offset-2',
              })}
            >
              <Upload className="h-3.5 w-3.5" />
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
            className={fieldInputClass({ size: 'xs', className: 'mt-2 font-mono' })}
          />
          {importError && (
            <p
              role="alert"
              className="mt-2 rounded-md border border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] px-3 py-1.5 text-xs text-[var(--status-danger-text)]"
            >
              {importError}
            </p>
          )}
          <div className="mt-2 flex justify-end gap-2">
            <Button
              variant="secondary"
              size="xs"
              onClick={onCloseImport}
              className="px-2.5"
            >
              Close Import
            </Button>
            <Button
              variant="solid"
              size="xs"
              onClick={onApplyImport}
              className="px-3 font-semibold"
            >
              Apply Import
            </Button>
          </div>
        </div>
      )}

      <div className="border-b border-[var(--border-subtle)] bg-[var(--surface-2)] px-4 py-3">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <FormField label="Mode" htmlFor={modeFieldId}>
            <select
              id={modeFieldId}
              aria-label="Assessment mode"
              value={draft.mode}
              onChange={(e) =>
                onModeChange(e.target.value as 'exam' | 'assignment')
              }
              className={fieldInputClass()}
            >
              <option value="exam">Exam</option>
              <option value="assignment">Assignment</option>
            </select>
          </FormField>

          <FormField label="Time Limit (min)" htmlFor={timeLimitFieldId}>
            <input
              id={timeLimitFieldId}
              type="number"
              min={1}
              step={1}
              aria-label="Time limit (minutes)"
              placeholder="No limit"
              value={draft.timeLimitMinutes ?? ''}
              onChange={(e) => {
                const raw = e.target.value;
                onTimeLimitChange(raw === '' ? undefined : Number(raw));
              }}
              className={fieldInputClass()}
            />
          </FormField>

          <FormField label="Passing Score (%)" htmlFor={passingScoreFieldId}>
            <input
              id={passingScoreFieldId}
              type="number"
              min={0}
              max={100}
              step={1}
              aria-label="Passing score (%)"
              placeholder="70"
              value={draft.passingScorePercent ?? ''}
              onChange={(e) => {
                const raw = e.target.value;
                onPassingScoreChange(raw === '' ? undefined : Number(raw));
              }}
              className={fieldInputClass()}
            />
          </FormField>

          <div className="flex items-end pb-1.5">
            <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-[var(--text-secondary)]">
              <input
                type="checkbox"
                aria-label="Shuffle questions"
                checked={Boolean(draft.shuffleQuestions)}
                onChange={(e) => onShuffleChange(e.target.checked)}
                className="h-4 w-4 rounded border-[var(--border-strong)] accent-[var(--cta-bg)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--border-focus)]"
              />
              Shuffle Questions
            </label>
          </div>
        </div>

        <div className="mt-2.5 grid grid-cols-1 gap-2.5 lg:grid-cols-2">
          <FormField label="Instructions (LaTeX supported)" htmlFor={instructionsFieldId}>
            <textarea
              id={instructionsFieldId}
              rows={2}
              aria-label="Instructions"
              value={draft.instructions ?? ''}
              onChange={(e) => onInstructionsChange(e.target.value)}
              placeholder="Optional instructions shown before starting (supports $LaTeX$)"
              className={fieldInputClass()}
            />
          </FormField>
          {draft.instructions?.trim() ? (
            <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--surface-inset)] p-2.5 text-xs">
              <div className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-[var(--text-muted)]">
                Instructions Preview
              </div>
              <RichMathText text={draft.instructions} as="div" />
            </div>
          ) : (
            <div className="hidden items-center rounded-md border border-dashed border-[var(--border-subtle)] px-3 text-xs text-[var(--text-muted)] lg:flex">
              Live LaTeX instructions preview appears here when entered.
            </div>
          )}
        </div>
      </div>
    </>
  );
}
