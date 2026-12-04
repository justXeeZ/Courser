import type { ReactNode } from 'react';
import {
  buttonClass,
  type ButtonSize,
  type ButtonVariant,
} from '@/components/ui/buttonStyles';

export interface FilePickerButtonProps {
  accept?: string;
  ariaLabel: string;
  onFileSelect: (file: File | undefined) => void;
  variant?: ButtonVariant;
  size?: ButtonSize;
  touchTarget44?: boolean;
  className?: string;
  children: ReactNode;
}

/**
 * Shared accessible file-picker trigger styled as a Button wrapping an sr-only
 * `<input type="file">`. Resets `e.target.value` so selecting the same file
 * consecutively still fires `onChange`.
 */
export function FilePickerButton({
  accept,
  ariaLabel,
  onFileSelect,
  variant = 'secondary',
  size = 'xs',
  touchTarget44 = false,
  className = '',
  children,
}: FilePickerButtonProps) {
  return (
    <label
      className={buttonClass({
        variant,
        size,
        touchTarget44,
        className: [
          'focus-within:ring-2 focus-within:ring-[var(--border-focus)] focus-within:ring-offset-2',
          className,
        ]
          .filter(Boolean)
          .join(' '),
      })}
    >
      {children}
      <input
        type="file"
        accept={accept}
        aria-label={ariaLabel}
        className="sr-only"
        onChange={(e) => {
          onFileSelect(e.target.files?.[0]);
          e.target.value = '';
        }}
      />
    </label>
  );
}
