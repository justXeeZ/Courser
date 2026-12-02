export const TOUCH_TARGET_44_CLASS =
  "relative max-sm:after:absolute max-sm:after:left-1/2 max-sm:after:top-1/2 max-sm:after:h-[44px] max-sm:after:w-[44px] max-sm:after:-translate-x-1/2 max-sm:after:-translate-y-1/2 max-sm:after:content-['']";

export type ButtonVariant = 'primary' | 'secondary' | 'solid' | 'danger-solid';
export type ButtonSize = 'xs' | 'sm' | 'md';

export interface ButtonClassOptions {
  variant?: ButtonVariant;
  size?: ButtonSize;
  touchTarget44?: boolean;
  className?: string;
}

const BUTTON_BASE_CLASS =
  'inline-flex items-center justify-center gap-1.5 rounded-md font-medium transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--border-focus)] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50';

const BUTTON_VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary:
    'border border-[var(--cta-border)] bg-[var(--cta-bg)] text-[var(--cta-text)] hover:bg-[var(--cta-bg-hover)]',
  secondary:
    'border border-[var(--border-strong)] bg-[var(--surface-1)] text-[var(--text-secondary)] hover:bg-[var(--surface-hover)] hover:text-[var(--text-primary)]',
  solid:
    'border border-transparent bg-[var(--solid-bg)] text-[var(--solid-text)] hover:bg-[var(--solid-bg-hover)]',
  'danger-solid':
    'border border-transparent bg-[var(--danger-solid-bg)] text-[var(--danger-solid-text)] hover:bg-[var(--danger-solid-hover)]',
};

const BUTTON_SIZE_CLASSES: Record<ButtonSize, string> = {
  xs: 'px-2 py-1 text-xs',
  sm: 'px-3 py-1.5 text-xs',
  md: 'px-3.5 py-1.5 text-sm',
};

export function buttonClass({
  variant = 'secondary',
  size = 'md',
  touchTarget44 = false,
  className = '',
}: ButtonClassOptions = {}): string {
  return [
    BUTTON_BASE_CLASS,
    BUTTON_VARIANT_CLASSES[variant],
    BUTTON_SIZE_CLASSES[size],
    touchTarget44 ? TOUCH_TARGET_44_CLASS : '',
    className,
  ]
    .filter(Boolean)
    .join(' ');
}

export type DangerButtonSize = 'xs' | 'sm' | 'md';

export interface DangerButtonClassOptions {
  size?: DangerButtonSize;
  touchTarget44?: boolean;
  className?: string;
}

const DANGER_BASE_CLASS =
  'inline-flex items-center justify-center gap-1.5 rounded border border-[var(--status-danger-border)] bg-[var(--surface-1)] font-medium text-[var(--status-danger-text)] transition-colors hover:border-[var(--danger-solid-bg)] hover:bg-[var(--danger-solid-bg)] hover:text-[var(--danger-solid-text)] focus:outline-none focus-visible:border-[var(--danger-solid-bg)] focus-visible:bg-[var(--danger-solid-bg)] focus-visible:text-[var(--danger-solid-text)] focus-visible:ring-2 focus-visible:ring-[var(--border-focus)] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-35';

const DANGER_SIZE_CLASSES: Record<DangerButtonSize, string> = {
  xs: 'p-1 text-xs',
  sm: 'px-2.5 py-1 text-xs',
  md: 'px-3.5 py-1.5 text-sm',
};

export function dangerButtonClass({
  size = 'xs',
  touchTarget44 = false,
  className = '',
}: DangerButtonClassOptions = {}): string {
  return [
    DANGER_BASE_CLASS,
    DANGER_SIZE_CLASSES[size],
    touchTarget44 ? TOUCH_TARGET_44_CLASS : '',
    className,
  ]
    .filter(Boolean)
    .join(' ');
}
