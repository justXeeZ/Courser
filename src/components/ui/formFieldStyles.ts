export type FieldInputSize = 'xs' | 'sm';

export interface FieldInputClassOptions {
  hasError?: boolean;
  size?: FieldInputSize;
  className?: string;
}

const BASE_INPUT_CLASS =
  'w-full border bg-[var(--surface-inset)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--border-focus)] focus:ring-2 focus:ring-[var(--border-focus)]/20 focus:outline-none disabled:cursor-not-allowed disabled:opacity-50';

const INPUT_SIZE_CLASSES: Record<FieldInputSize, string> = {
  xs: 'rounded px-2 py-1 text-xs',
  sm: 'rounded-md px-2.5 py-1.5 text-sm',
};

export function fieldInputClass({
  hasError = false,
  size = 'sm',
  className = '',
}: FieldInputClassOptions = {}): string {
  const borderClass = hasError
    ? 'border-[var(--status-danger-border)] ring-1 ring-[var(--status-danger-border)]/30'
    : 'border-[var(--border-strong)]';
  return [BASE_INPUT_CLASS, INPUT_SIZE_CLASSES[size], borderClass, className]
    .filter(Boolean)
    .join(' ');
}
