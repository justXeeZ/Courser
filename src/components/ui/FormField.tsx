import type { ReactNode } from 'react';

export interface FormFieldProps {
  label: string;
  htmlFor?: string;
  error?: string;
  hint?: ReactNode;
  headerRight?: ReactNode;
  className?: string;
  labelClassName?: string;
  children: ReactNode;
}

export function FormField({
  label,
  htmlFor,
  error,
  hint,
  headerRight,
  className = '',
  labelClassName = '',
  children,
}: FormFieldProps) {
  const labelTextClass = `block text-xs font-medium text-[var(--text-secondary)] ${labelClassName}`.trim();

  return (
    <div className={className}>
      {headerRight ? (
        <div className="mb-1 flex items-center justify-between gap-2">
          <label htmlFor={htmlFor} className={labelTextClass}>
            {label}
          </label>
          {headerRight}
        </div>
      ) : (
        <label htmlFor={htmlFor} className={`mb-1 ${labelTextClass}`}>
          {label}
        </label>
      )}
      {children}
      {hint && !error && (
        <p className="mt-1 text-[11px] text-[var(--text-muted)]">{hint}</p>
      )}
      {error && (
        <p role="alert" className="mt-1 text-[11px] text-[var(--status-danger-text)]">
          {error}
        </p>
      )}
    </div>
  );
}
