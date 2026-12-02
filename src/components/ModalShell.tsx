import { useRef, type ReactNode, type RefObject } from 'react';
import { useDialogFocus } from '@/hooks/useDialogFocus';

export interface ModalShellProps {
  open: boolean;
  onClose: () => void;
  onEscape?: () => void;
  focusActive?: boolean;
  ariaLabel?: string;
  ariaLabelledBy?: string;
  maxWidthClass?: string;
  align?: 'center' | 'top';
  backdropClassName?: string;
  panelClassName?: string;
  closeOnBackdropClick?: boolean;
  containerRef?: RefObject<HTMLDivElement | null>;
  initialFocusRef?: RefObject<HTMLElement | null>;
  children: ReactNode;
}

export function ModalShell({
  open,
  onClose,
  onEscape,
  focusActive = true,
  ariaLabel,
  ariaLabelledBy,
  maxWidthClass = 'max-w-md',
  align = 'center',
  backdropClassName = '',
  panelClassName = '',
  closeOnBackdropClick = true,
  containerRef,
  initialFocusRef,
  children,
}: ModalShellProps) {
  const internalRef = useRef<HTMLDivElement>(null);
  const resolvedContainerRef = containerRef ?? internalRef;
  const resolvedInitialFocusRef = initialFocusRef ?? resolvedContainerRef;

  useDialogFocus({
    isOpen: open && focusActive,
    containerRef: resolvedContainerRef,
    initialFocusRef: resolvedInitialFocusRef,
    onEscape: onEscape ?? onClose,
  });

  if (!open) return null;

  const alignmentClass = align === 'top' ? 'items-start px-4 pt-20' : 'items-center p-4';

  return (
    <div
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          e.stopPropagation();
          if (closeOnBackdropClick) {
            onClose();
          }
        }
      }}
      className={`fixed inset-0 z-50 flex justify-center bg-[var(--backdrop-modal)] ${alignmentClass} ${backdropClassName}`.trim()}
    >
      <div
        ref={resolvedContainerRef}
        role="dialog"
        aria-modal="true"
        aria-label={ariaLabel}
        aria-labelledby={ariaLabelledBy}
        onClick={(e) => e.stopPropagation()}
        className={`w-full ${maxWidthClass} rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-1)] text-[var(--text-primary)] shadow-2xl focus:outline-none ${panelClassName}`.trim()}
      >
        {children}
      </div>
    </div>
  );
}
