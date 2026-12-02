import { useEffect, useState } from 'react';
import { AlertCircle, Download, FileArchive, X } from 'lucide-react';
import { ModalShell } from '@/components/ModalShell';
import { Button } from '@/components/ui/Button';
import { TOUCH_TARGET_44_CLASS } from '@/components/ui/buttonStyles';
import { downloadBlob } from '@/lib/browserDownload';
import { buildCourseExport } from '@/lib/courseExchange';
import { collectReferencedFileIds, getFile } from '@/lib/fileStore';
import { formatBytes } from '@/lib/materialValidation';
import type { CourseTree } from '@/types/course';

interface ExportCourseDialogProps {
  open: boolean;
  course: CourseTree;
  onClose: () => void;
}

export function ExportCourseDialog({ open, course, onClose }: ExportCourseDialogProps) {
  const [includeFiles, setIncludeFiles] = useState(true);
  const [fileSummary, setFileSummary] = useState<{ count: number; totalBytes: number } | null>(null);
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;

    setIncludeFiles(true);
    setError(null);

    let cancelled = false;
    const referencedIds = Array.from(collectReferencedFileIds([course]));

    if (referencedIds.length === 0) {
      setFileSummary({ count: 0, totalBytes: 0 });
      return;
    }

    (async () => {
      try {
        let count = 0;
        let totalBytes = 0;
        for (const id of referencedIds) {
          const record = await getFile(id);
          if (record) {
            count += 1;
            totalBytes += record.sizeBytes;
          }
        }
        if (!cancelled) {
          setFileSummary({ count, totalBytes });
        }
      } catch {
        if (!cancelled) {
          setFileSummary({ count: referencedIds.length, totalBytes: 0 });
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [open, course]);

  const handleExport = async () => {
    setExporting(true);
    setError(null);
    try {
      const json = await buildCourseExport(course, { includeFiles });
      const blob = new Blob([json], { type: 'application/json' });
      downloadBlob(blob, `${course.slug}.course.json`);
      onClose();
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to export course.';
      setError(message);
    } finally {
      setExporting(false);
    }
  };

  return (
    <ModalShell
      open={open}
      onClose={onClose}
      ariaLabel="Export Course"
      maxWidthClass="max-w-md"
      panelClassName="p-5"
    >
      <div className="mb-3 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <span className="inline-flex h-8 w-8 items-center justify-center rounded-md bg-[var(--status-warning-bg)] text-[var(--status-warning-text)]">
            <FileArchive className="h-4 w-4" />
          </span>
          <h2 className="text-base font-bold text-[var(--text-primary)]">
            Export Course
          </h2>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close export dialog"
          className={`${TOUCH_TARGET_44_CLASS} rounded-md bg-[var(--surface-2)] p-1.5 text-[var(--text-secondary)] hover:bg-[var(--surface-hover)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--border-focus)]`}
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <p className="mb-4 text-xs text-[var(--text-secondary)]">
        Download <span className="font-semibold">{course.code}: {course.title}</span> as a
        portable <code className="font-mono">.course.json</code> file that can be shared or
        re-imported from the New Course page.
      </p>

      <label
        htmlFor="export-include-files"
        className="mb-4 flex cursor-pointer items-start gap-2.5 rounded-md border border-[var(--border-strong)] bg-[var(--surface-inset)] p-3"
      >
        <input
          id="export-include-files"
          type="checkbox"
          aria-label="Include uploaded files"
          checked={includeFiles}
          onChange={(e) => setIncludeFiles(e.target.checked)}
          className="mt-0.5 h-4 w-4 rounded border-[var(--border-strong)] accent-[var(--accent-purple)]"
        />
        <div className="text-xs">
          <div className="font-medium text-[var(--text-primary)]">
            Include uploaded files
          </div>
          <div className="mt-0.5 text-[var(--text-muted)]">
            {fileSummary === null
              ? 'Calculating attached file size...'
              : fileSummary.count === 0
                ? 'No uploaded file attachments in this course (URL links only).'
                : `Embed ${fileSummary.count} uploaded file${fileSummary.count === 1 ? '' : 's'} (${formatBytes(fileSummary.totalBytes)}) as base64. Uncheck for a lightweight export.`}
          </div>
        </div>
      </label>

      {error && (
        <div
          role="alert"
          className="mb-3 flex items-center gap-1.5 rounded border border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] px-2.5 py-2 text-xs text-[var(--status-danger-text)]"
        >
          <AlertCircle className="h-3.5 w-3.5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <div className="flex items-center justify-end gap-2">
        <Button variant="secondary" size="md" onClick={onClose}>
          Cancel
        </Button>
        <Button
          variant="primary"
          size="md"
          disabled={exporting}
          onClick={() => void handleExport()}
        >
          <Download className="h-4 w-4" />
          {exporting ? 'Exporting...' : `Export ${course.slug}.course.json`}
        </Button>
      </div>
    </ModalShell>
  );
}
