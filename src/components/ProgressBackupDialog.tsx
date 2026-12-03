import { useEffect, useId, useRef, useState } from 'react';
import { AlertCircle, CheckCircle2, Download, FileUp, Upload, X } from 'lucide-react';
import { BRAND } from '@/config/brand';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { ModalShell } from '@/components/ModalShell';
import { Button } from '@/components/ui/Button';
import { buttonClass, TOUCH_TARGET_44_CLASS } from '@/components/ui/buttonStyles';
import { FormField } from '@/components/ui/FormField';
import { fieldInputClass } from '@/components/ui/formFieldStyles';
import { downloadBlob } from '@/lib/browserDownload';
import { readBlobAsText } from '@/lib/fileRead';
import { formatBytes, MAX_IMPORT_FILE_BYTES } from '@/lib/materialValidation';
import { useProgress } from '@/store/useProgressStore';

interface ProgressBackupDialogProps {
  open: boolean;
  onClose: () => void;
  course?: {
    slug: string;
    code: string;
    title: string;
  };
}

export function ProgressBackupDialog({ open, onClose, course }: ProgressBackupDialogProps) {
  const {
    exportProgressJson,
    importProgressJson,
    exportCourseProgressJson,
    importCourseProgressJson,
  } = useProgress();

  const [scope, setScope] = useState<'course' | 'all'>(course ? 'course' : 'all');
  const [importText, setImportText] = useState('');
  const [loadedFile, setLoadedFile] = useState<{ name: string; size: number } | null>(null);
  const [importNotice, setImportNotice] = useState<{ ok: boolean; text: string } | null>(null);
  const [confirmRestoreOpen, setConfirmRestoreOpen] = useState(false);

  const prevOpenRef = useRef(open);
  const titleId = useId();

  const courseSlug = course?.slug;

  useEffect(() => {
    const wasOpen = prevOpenRef.current;
    prevOpenRef.current = open;
    if (open !== wasOpen) {
      setScope(courseSlug ? 'course' : 'all');
      setImportNotice(null);
      setLoadedFile(null);
      setImportText('');
    }
  }, [open, courseSlug]);

  const isCourseScope = Boolean(course && scope === 'course');
  const exportFilename =
    isCourseScope && course ? `${course.slug}-progress.json` : BRAND.progressBackupFilename;

  const handleDownload = () => {
    const json = isCourseScope && course ? exportCourseProgressJson(course.slug) : exportProgressJson();
    const blob = new Blob([json], { type: 'application/json' });
    downloadBlob(blob, exportFilename);
  };

  const handleFileChange = async (file: File | undefined) => {
    if (!file) return;
    if (file.size > MAX_IMPORT_FILE_BYTES) {
      setImportNotice({
        ok: false,
        text: 'Progress backup JSON file exceeds the 50 MB import size limit.',
      });
      return;
    }
    try {
      const text = await readBlobAsText(file);
      setImportText(text);
      setLoadedFile({ name: file.name, size: file.size });
      setImportNotice(null);
    } catch {
      setImportNotice({ ok: false, text: 'Could not read the selected file.' });
    }
  };

  const handleImportSubmit = () => {
    if (!loadedFile && !importText.trim()) return;
    setConfirmRestoreOpen(true);
  };

  const handleConfirmRestore = () => {
    setConfirmRestoreOpen(false);
    const result =
      isCourseScope && course
        ? importCourseProgressJson(course.slug, importText)
        : importProgressJson(importText);

    if (result.ok) {
      setImportNotice({
        ok: true,
        text:
          isCourseScope && course
            ? `Progress restored for ${course.code}.`
            : 'Progress restored for all courses.',
      });
      setImportText('');
      setLoadedFile(null);
    } else {
      setImportNotice({ ok: false, text: result.error });
    }
  };

  return (
    <>
      <ModalShell
        open={open}
        onClose={onClose}
        ariaLabelledBy={titleId}
        maxWidthClass="max-w-md"
        panelClassName="rounded-xl p-5"
      >
        <div className="mb-3 flex items-center justify-between gap-2">
          <h2 id={titleId} className="text-base font-bold text-[var(--text-primary)]">
            Backup &amp; Restore Progress
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close backup dialog"
            className={`${TOUCH_TARGET_44_CLASS} rounded-md bg-[var(--surface-2)] p-1.5 text-[var(--text-secondary)] hover:bg-[var(--surface-hover)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--border-focus)]`}
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {course && (
          <div
            role="tablist"
            aria-label="Backup scope"
            className="mb-3 grid grid-cols-2 gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-2)] p-1"
          >
            <button
              type="button"
              role="tab"
              aria-selected={scope === 'course'}
              onClick={() => {
                setScope('course');
                setImportNotice(null);
              }}
              className={`rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--border-focus)] ${
                scope === 'course'
                  ? 'bg-[var(--solid-bg)] text-[var(--solid-text)]'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              This Course ({course.code})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={scope === 'all'}
              onClick={() => {
                setScope('all');
                setImportNotice(null);
              }}
              className={`rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--border-focus)] ${
                scope === 'all'
                  ? 'bg-[var(--solid-bg)] text-[var(--solid-text)]'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              All Courses
            </button>
          </div>
        )}

        <p className="mb-3 text-xs text-[var(--text-secondary)]">
          {isCourseScope && course
            ? `Export or restore progress, bookmark, and assessment scores for ${course.code} only.`
            : 'Your progress is saved locally in this browser. Export a portable file to transfer across devices or keep a semester copy.'}
        </p>

        <p className="mb-3 text-xs text-[var(--text-secondary)]">
          <code className="rounded bg-[var(--surface-inset)] px-1.5 py-0.5 font-mono text-[var(--text-primary)]">
            {exportFilename}
          </code>{' '}
          will be exported
        </p>

        <Button
          variant="primary"
          size="md"
          onClick={handleDownload}
          className="mb-4 w-full gap-2 py-2"
        >
          <Download className="h-4 w-4" />
          {isCourseScope && course ? `Download ${course.code} Progress` : 'Download Progress'}
        </Button>

        <div className="space-y-3 border-t border-[var(--border-subtle)] pt-3">
          <div className="dashed-box flex flex-wrap items-center justify-between gap-2 rounded-md bg-[var(--surface-inset)] px-3 py-2.5">
            <div className="flex min-w-0 items-center gap-2 text-xs text-[var(--text-secondary)]">
              <FileUp
                className={`h-4 w-4 shrink-0 ${
                  loadedFile ? 'text-[var(--accent-purple)]' : 'text-[var(--text-muted)]'
                }`}
              />
              {loadedFile ? (
                <span className="truncate">
                  Loaded: {loadedFile.name}{' '}
                  <span className="text-[var(--text-muted)]">
                    ({formatBytes(loadedFile.size)})
                  </span>
                </span>
              ) : (
                <span>Choose a .json backup file</span>
              )}
            </div>
            {loadedFile ? (
              <Button
                variant="secondary"
                size="xs"
                onClick={() => {
                  setLoadedFile(null);
                  setImportText('');
                  setImportNotice(null);
                }}
              >
                Clear
              </Button>
            ) : (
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
                  accept=".json,application/json"
                  aria-label="Upload progress JSON file"
                  className="sr-only"
                  onChange={(e) => {
                    void handleFileChange(e.target.files?.[0]);
                    e.target.value = '';
                  }}
                />
              </label>
            )}
          </div>

          {!loadedFile && (
            <FormField
              label="Restore from JSON"
              htmlFor="import-progress-json"
              labelClassName="text-xs text-[var(--text-secondary)]"
            >
              <textarea
                id="import-progress-json"
                rows={4}
                value={importText}
                onChange={(e) => {
                  setImportText(e.target.value);
                  setImportNotice(null);
                }}
                placeholder='Paste exported JSON here (e.g. {"version":1,...})'
                className={fieldInputClass({
                  size: 'xs',
                  className: 'rounded-md py-2 font-mono',
                })}
              />
            </FormField>
          )}

          {importNotice && (
            <div
              role={importNotice.ok ? 'status' : 'alert'}
              className={`flex items-center gap-1.5 rounded border px-2.5 py-1.5 text-xs ${
                importNotice.ok
                  ? 'border-[var(--status-done-border)] bg-[var(--status-done-bg)] text-[var(--status-done-text)]'
                  : 'border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] text-[var(--status-danger-text)]'
              }`}
            >
              {importNotice.ok ? (
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
              ) : (
                <AlertCircle className="h-3.5 w-3.5 shrink-0" />
              )}
              {importNotice.text}
            </div>
          )}

          <Button
            variant="solid"
            size="md"
            onClick={handleImportSubmit}
            disabled={!loadedFile && !importText.trim()}
            className="w-full gap-2 py-2 font-semibold disabled:opacity-40!"
          >
            <Upload className="h-4 w-4" />
            {isCourseScope && course ? `Restore ${course.code} Progress` : 'Restore Progress'}
          </Button>
        </div>
      </ModalShell>

      <ConfirmDialog
        open={open && confirmRestoreOpen}
        title={
          isCourseScope && course
            ? `Restore ${course.code} progress from JSON?`
            : 'Restore progress from JSON?'
        }
        description={
          isCourseScope && course
            ? `This will overwrite your saved progress, bookmark, and assessment scores for ${course.code} only. Other courses will remain unchanged.`
            : 'This will overwrite your current saved progress, bookmarks, and assessment scores across all courses.'
        }
        confirmLabel="Restore Progress"
        onConfirm={handleConfirmRestore}
        onCancel={() => setConfirmRestoreOpen(false)}
      />
    </>
  );
}
