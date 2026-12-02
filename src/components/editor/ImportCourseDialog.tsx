import { useLayoutEffect, useRef, useState } from 'react';
import { AlertCircle, FileUp, Upload, X } from 'lucide-react';
import { ModalShell } from '@/components/ModalShell';
import { Button } from '@/components/ui/Button';
import { buttonClass, TOUCH_TARGET_44_CLASS } from '@/components/ui/buttonStyles';
import { FormField } from '@/components/ui/FormField';
import { fieldInputClass } from '@/components/ui/formFieldStyles';
import { parseCourseImport } from '@/lib/courseExchange';
import { readBlobAsText } from '@/lib/fileRead';
import { MAX_IMPORT_FILE_BYTES } from '@/lib/materialValidation';
import type { CourseTree } from '@/types/course';

interface ImportCourseDialogProps {
  open: boolean;
  existingSlugs: string[];
  onImported: (course: CourseTree, warnings: string[]) => void;
  onClose: () => void;
}

export function ImportCourseDialog({
  open,
  existingSlugs,
  onImported,
  onClose,
}: ImportCourseDialogProps) {
  const [jsonText, setJsonText] = useState('');
  const [fileName, setFileName] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [importing, setImporting] = useState(false);

  const prevOpenRef = useRef(open);

  useLayoutEffect(() => {
    const wasOpen = prevOpenRef.current;
    prevOpenRef.current = open;
    if (open && !wasOpen) {
      setError(null);
    }
  }, [open]);

  const handleFileChange = async (file: File | undefined) => {
    if (!file) return;
    setError(null);
    if (file.size > MAX_IMPORT_FILE_BYTES) {
      setError('Course JSON file exceeds the 50 MB import size limit.');
      return;
    }
    try {
      const content = await readBlobAsText(file);
      setJsonText(content);
      setFileName(file.name);
    } catch {
      setError('Could not read the selected file.');
    }
  };

  const handleSubmit = async () => {
    setError(null);
    setImporting(true);
    try {
      const result = await parseCourseImport(jsonText, existingSlugs);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setJsonText('');
      setFileName(null);
      onImported(result.course, result.warnings);
      onClose();
    } catch {
      setError('Failed to import course data. Please check browser storage availability.');
    } finally {
      setImporting(false);
    }
  };

  return (
    <ModalShell
      open={open}
      onClose={onClose}
      ariaLabel="Import Course"
      maxWidthClass="max-w-lg"
      panelClassName="p-5"
    >
      <div className="mb-3 flex items-start justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--status-warning-bg)] text-[var(--status-warning-text)]">
            <Upload className="h-4 w-4" />
          </span>
          <div>
            <h2 className="text-base font-bold text-[var(--text-primary)]">
              Import Course JSON
            </h2>
            <p className="text-xs text-[var(--text-muted)]">
              Upload a <code className="font-mono">.course.json</code> export or paste course JSON.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label="Close import dialog"
          className={`${TOUCH_TARGET_44_CLASS} rounded-md bg-[var(--surface-2)] p-1 text-[var(--text-muted)] hover:bg-[var(--surface-hover)] hover:text-[var(--text-primary)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--border-focus)]`}
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="space-y-3">
        <div className="dashed-box flex flex-wrap items-center justify-between gap-2 rounded-md bg-[var(--surface-inset)] px-3 py-2.5">
          <div className="flex items-center gap-2 text-xs text-[var(--text-secondary)]">
            <FileUp className="h-4 w-4 shrink-0 text-[var(--text-muted)]" />
            <span>{fileName ? `Loaded: ${fileName}` : 'Choose a .course.json or .json file'}</span>
          </div>
          <label
            className={buttonClass({
              variant: 'secondary',
              size: 'xs',
              className:
                'cursor-pointer gap-1 rounded px-2.5 text-[var(--text-primary)] focus-within:ring-2 focus-within:ring-[var(--border-focus)] focus-within:ring-offset-2',
            })}
          >
            <span>Browse File</span>
            <input
              type="file"
              accept=".json,.course.json,application/json"
              aria-label="Upload course JSON file"
              className="sr-only"
              onChange={(e) => {
                void handleFileChange(e.target.files?.[0]);
                e.target.value = '';
              }}
            />
          </label>
        </div>

        <FormField label="Course JSON" htmlFor="import-course-json">
          <textarea
            id="import-course-json"
            rows={7}
            value={jsonText}
            onChange={(e) => {
              setJsonText(e.target.value);
              setError(null);
            }}
            placeholder='Paste .course.json envelope or bare course object here...'
            className={fieldInputClass({ size: 'xs', className: 'rounded-md p-2.5 font-mono' })}
          />
        </FormField>

        {error && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-md border border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] px-3 py-2 text-xs text-[var(--status-danger-text)]"
          >
            <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            <span>{error}</span>
          </div>
        )}
      </div>

      <div className="mt-4 flex items-center justify-end gap-2">
        <Button variant="secondary" size="md" onClick={onClose}>
          Cancel
        </Button>
        <Button
          variant="primary"
          size="md"
          onClick={() => void handleSubmit()}
          disabled={!jsonText.trim() || importing}
          className="font-semibold"
        >
          <Upload className="h-3.5 w-3.5" />
          {importing ? 'Importing...' : 'Import Course'}
        </Button>
      </div>
    </ModalShell>
  );
}
