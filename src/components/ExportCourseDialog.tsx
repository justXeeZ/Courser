import { useEffect, useState } from 'react';
import { AlertCircle, Download, FileArchive } from 'lucide-react';
import { ModalShell } from '@/components/ModalShell';
import { Button } from '@/components/ui/Button';
import { DialogHeader } from '@/components/ui/DialogHeader';
import { downloadBlob } from '@/lib/browserDownload';
import { buildCoursePackageExport } from '@/lib/courseExchange';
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

  const willExportZip = includeFiles && (fileSummary?.count ?? 0) > 0;
  const exportFilename = `${course.slug}.${willExportZip ? 'course.zip' : 'course.json'}`;

  const handleExport = async () => {
    setExporting(true);
    setError(null);
    try {
      const pkg = await buildCoursePackageExport(course, { includeFiles });
      downloadBlob(pkg.blob, pkg.filename);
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
      <DialogHeader
        icon={<FileArchive className="h-5 w-5" />}
        tone="accent"
        title="Export Course"
        onClose={onClose}
        closeLabel="Close export dialog"
      />

      <p className="mb-3 text-xs text-[var(--text-secondary)]">
        Download <span className="font-semibold">{course.code}: {course.title}</span> as a
        portable file that can be shared or re-imported from the New Course page.
      </p>

      {fileSummary !== null && fileSummary.count > 0 && (
        <label
          htmlFor="export-include-files"
          className="mb-4 flex cursor-pointer flex-wrap items-center justify-between gap-x-3 gap-y-1 text-xs"
        >
          <span className="inline-flex items-center gap-2 font-medium text-[var(--text-primary)]">
            <input
              id="export-include-files"
              type="checkbox"
              aria-label="Include uploaded files"
              checked={includeFiles}
              onChange={(e) => setIncludeFiles(e.target.checked)}
              className="h-4 w-4 rounded border-[var(--border-strong)] accent-[var(--accent-purple)]"
            />
            <span>Include uploaded files</span>
          </span>
          <span className="text-[var(--text-muted)]">
            {`${fileSummary.count} uploaded file${fileSummary.count === 1 ? '' : 's'} (${formatBytes(fileSummary.totalBytes)})`}
          </span>
        </label>
      )}

      <p className="mb-4 text-xs text-[var(--text-secondary)]">
        <code className="rounded bg-[var(--surface-inset)] px-1.5 py-0.5 font-mono text-[var(--text-primary)]">
          {exportFilename}
        </code>{' '}
        will be exported
      </p>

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
          {exporting ? 'Exporting...' : 'Export Course'}
        </Button>
      </div>
    </ModalShell>
  );
}
