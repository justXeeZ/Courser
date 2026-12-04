import type { ReactNode } from 'react';
import { X } from 'lucide-react';
import { TOUCH_TARGET_44_CLASS } from '@/components/ui/buttonStyles';

export type DialogHeaderTone = 'accent' | 'warning' | 'danger';

const HEADER_TONE_CLASSES: Record<DialogHeaderTone, string> = {
  accent: 'bg-[var(--accent-purple-soft-bg)] text-[var(--accent-purple)]',
  warning: 'bg-[var(--status-warning-bg)] text-[var(--status-warning-text)]',
  danger: 'bg-[var(--status-danger-bg)] text-[var(--status-danger-text)]',
};

export interface DialogHeaderProps {
  icon: ReactNode;
  tone?: DialogHeaderTone;
  title: string;
  titleId?: string;
  subtitle?: ReactNode;
  onClose?: () => void;
  closeLabel?: string;
}

/**
 * Shared header for compact modal dialogs with a circular semantic icon badge,
 * title, optional subtitle, and an optional accessible close button.
 */
export function DialogHeader({
  icon,
  tone = 'accent',
  title,
  titleId,
  subtitle,
  onClose,
  closeLabel = 'Close dialog',
}: DialogHeaderProps) {
  return (
    <div className="mb-3 flex items-start justify-between gap-3">
      <div className={`flex min-w-0 gap-2.5 ${subtitle ? 'items-start' : 'items-center'}`}>
        <span
          aria-hidden="true"
          className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${HEADER_TONE_CLASSES[tone]}`}
        >
          {icon}
        </span>
        <div className="min-w-0">
          <h2 id={titleId} className="text-base font-bold text-[var(--text-primary)]">
            {title}
          </h2>
          {subtitle && <div className="mt-0.5 text-xs text-[var(--text-muted)]">{subtitle}</div>}
        </div>
      </div>

      {onClose && (
        <button
          type="button"
          onClick={onClose}
          aria-label={closeLabel}
          className={`${TOUCH_TARGET_44_CLASS} shrink-0 rounded-md bg-[var(--surface-2)] p-1.5 text-[var(--text-muted)] transition-colors hover:bg-[var(--surface-hover)] hover:text-[var(--text-primary)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--border-focus)]`}
        >
          <X className="h-4 w-4" />
        </button>
      )}
    </div>
  );
}
