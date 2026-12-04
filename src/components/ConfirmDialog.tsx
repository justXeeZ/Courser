import { AlertTriangle, ExternalLink } from 'lucide-react';
import { ModalShell } from '@/components/ModalShell';
import { Button } from '@/components/ui/Button';
import { DialogHeader } from '@/components/ui/DialogHeader';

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
      <DialogHeader
        icon={
          isExternal ? (
            <ExternalLink className="h-5 w-5" />
          ) : (
            <AlertTriangle className="h-5 w-5" />
          )
        }
        tone={isExternal ? 'warning' : 'danger'}
        title={title}
        onClose={onCancel}
        closeLabel={isExternal ? 'Close' : 'Cancel'}
      />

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
