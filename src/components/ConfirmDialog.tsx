import { AlertTriangle, ExternalLink, X } from 'lucide-react';
import { ModalShell } from '@/components/ModalShell';
import { Button } from '@/components/ui/Button';
import { TOUCH_TARGET_44_CLASS } from '@/components/ui/buttonStyles';

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  variant?: 'danger' | 'external';
  targetUrl?: string;
  onConfirm: () => void;
  onCancel: () => void;
}

function extractHostname(rawUrl?: string): string {
  if (!rawUrl) return '';
  try {
    return new URL(rawUrl).hostname;
  } catch {
    return '';
  }
}

export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel,
  variant = 'danger',
  targetUrl,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  const isExternal = variant === 'external';
  const effectiveConfirmLabel = confirmLabel ?? (isExternal ? 'Open in new tab' : 'Delete');
  const targetHostname = extractHostname(targetUrl);

  return (
    <ModalShell
      open={open}
      onClose={onCancel}
      ariaLabel={title}
      maxWidthClass="max-w-md"
      panelClassName="p-5"
    >
      <div className="mb-3 flex items-start justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span
            className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${
              isExternal
                ? 'bg-[var(--status-warning-bg)] text-[var(--status-warning-text)]'
                : 'bg-[var(--status-danger-bg)] text-[var(--status-danger-text)]'
            }`}
          >
            {isExternal ? (
              <ExternalLink className="h-5 w-5" />
            ) : (
              <AlertTriangle className="h-5 w-5" />
            )}
          </span>
          <h2 className="text-base font-bold text-[var(--text-primary)]">{title}</h2>
        </div>
        <button
          type="button"
          onClick={onCancel}
          aria-label={isExternal ? 'Close' : 'Cancel'}
          className={`${TOUCH_TARGET_44_CLASS} rounded-md bg-[var(--surface-2)] p-1 text-[var(--text-muted)] hover:bg-[var(--surface-hover)] hover:text-[var(--text-primary)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--border-focus)]`}
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <p className={`${targetUrl ? 'mb-3' : 'mb-5'} text-sm text-[var(--text-secondary)]`}>
        {description}
      </p>

      {targetUrl && (
        <div className="mb-5 rounded-md border border-[var(--border-subtle)] bg-[var(--surface-inset)] px-3 py-2 text-xs">
          {targetHostname && (
            <div className="font-semibold text-[var(--text-primary)]">{targetHostname}</div>
          )}
          <div className="mt-0.5 break-all font-mono text-[var(--text-secondary)]">
            {targetUrl}
          </div>
        </div>
      )}

      <div className="flex items-center justify-end gap-2">
        <Button variant="secondary" size="md" onClick={onCancel}>
          Cancel
        </Button>
        <Button
          variant={isExternal ? 'primary' : 'danger-solid'}
          size="md"
          onClick={onConfirm}
        >
          {effectiveConfirmLabel}
        </Button>
      </div>
    </ModalShell>
  );
}
