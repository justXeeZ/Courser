import { Download, File as FileIcon } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { formatBytes } from '@/lib/materialValidation';

export interface UnsupportedFileCardProps {
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  message?: string;
  onDownload: () => void;
}

export function UnsupportedFileCard({
  fileName,
  mimeType,
  sizeBytes,
  message = 'In-app preview is not available for this file format.',
  onDownload,
}: UnsupportedFileCardProps) {
  return (
    <div className="flex min-h-[360px] flex-1 flex-col items-center justify-center p-6">
      <div className="max-w-md rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-2)] p-6 text-center">
        <FileIcon className="mx-auto mb-3 h-10 w-10 text-[var(--text-muted)]" />
        <p className="text-sm font-semibold text-[var(--text-primary)]">{fileName}</p>
        <p className="mt-1 font-mono text-xs text-[var(--text-muted)]">
          {mimeType} · {formatBytes(sizeBytes)}
        </p>
        <p className="mt-3 text-xs text-[var(--text-secondary)]">{message}</p>
        <Button
          variant="primary"
          size="sm"
          onClick={onDownload}
          className="mt-4 px-4 py-2 font-semibold"
        >
          <Download className="h-3.5 w-3.5" />
          Download
        </Button>
      </div>
    </div>
  );
}
