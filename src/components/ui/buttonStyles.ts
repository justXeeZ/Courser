export const TOUCH_TARGET_44_CLASS =
  "relative max-sm:after:absolute max-sm:after:left-1/2 max-sm:after:top-1/2 max-sm:after:h-[44px] max-sm:after:w-[44px] max-sm:after:-translate-x-1/2 max-sm:after:-translate-y-1/2 max-sm:after:content-['']";

export const TOUCH_TARGET_COMPACT_CLASS =
  "relative max-sm:after:absolute max-sm:after:-inset-x-0.5 max-sm:after:top-1/2 max-sm:after:h-[44px] max-sm:after:-translate-y-1/2 max-sm:after:content-['']";

export type ButtonVariant = 'primary' | 'secondary' | 'solid' | 'danger-solid' | 'dashed';
export type ButtonSize = 'xs' | 'sm' | 'md';
export type ButtonTone = 'neutral' | 'amber' | 'peach' | 'teal';

export interface ButtonClassOptions {
  variant?: ButtonVariant;
  size?: ButtonSize;
  tone?: ButtonTone;
  touchTarget44?: boolean;
  touchTargetCompact?: boolean;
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
  dashed: 'dashed-box bg-[var(--surface-2)]',
};

const DASHED_TONE_CLASSES: Record<ButtonTone, string> = {
  neutral:
    'text-[var(--text-secondary)] hover:bg-[var(--surface-hover)] hover:text-[var(--text-primary)]',
  amber:
    'text-[var(--tag-amber-text)] hover:border-[var(--tag-amber-border)] hover:bg-[var(--tag-amber-bg)]',
  peach:
    'text-[var(--tag-peach-text)] hover:border-[var(--tag-peach-border)] hover:bg-[var(--tag-peach-bg)]',
  teal: 'text-[var(--tag-teal-text)] hover:border-[var(--tag-teal-border)] hover:bg-[var(--tag-teal-bg)]',
};

const BUTTON_SIZE_CLASSES: Record<ButtonSize, string> = {
  xs: 'px-2 py-1 text-xs',
  sm: 'px-3 py-1.5 text-xs',
  md: 'px-3.5 py-1.5 text-sm',
};

export function buttonClass({
  variant = 'secondary',
  size = 'md',
  tone = 'neutral',
  touchTarget44 = false,
  touchTargetCompact = false,
  className = '',
}: ButtonClassOptions = {}): string {
  return [
    BUTTON_BASE_CLASS,
    BUTTON_VARIANT_CLASSES[variant],
    variant === 'dashed' ? DASHED_TONE_CLASSES[tone] : '',
    BUTTON_SIZE_CLASSES[size],
    touchTargetCompact ? TOUCH_TARGET_COMPACT_CLASS : touchTarget44 ? TOUCH_TARGET_44_CLASS : '',
    className,
  ]
    .filter(Boolean)
    .join(' ');
}

export type DangerButtonSize = 'xs' | 'sm' | 'md';

export interface DangerButtonClassOptions {
  size?: DangerButtonSize;
  touchTarget44?: boolean;
  touchTargetCompact?: boolean;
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
  touchTargetCompact = false,
  className = '',
}: DangerButtonClassOptions = {}): string {
  return [
    DANGER_BASE_CLASS,
    DANGER_SIZE_CLASSES[size],
    touchTargetCompact ? TOUCH_TARGET_COMPACT_CLASS : touchTarget44 ? TOUCH_TARGET_44_CLASS : '',
    className,
  ]
    .filter(Boolean)
    .join(' ');
}

export type GhostIconButtonTone = 'neutral' | 'danger' | 'purple';

export interface GhostIconButtonClassOptions {
  tone?: GhostIconButtonTone;
  active?: boolean;
  className?: string;
}

const GHOST_ICON_BASE_CLASS = `${TOUCH_TARGET_44_CLASS} inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--border-focus)]`;

export function ghostIconButtonClass({
  tone = 'neutral',
  active = false,
  className = '',
}: GhostIconButtonClassOptions = {}): string {
  let toneClass: string;
  if (tone === 'purple' && active) {
    toneClass = 'text-[var(--accent-purple)] opacity-100';
  } else if (tone === 'danger') {
    toneClass =
      'text-[var(--text-muted)] opacity-75 group-hover:opacity-100 hover:text-[var(--status-danger-text)] hover:opacity-100 focus-visible:text-[var(--status-danger-text)] focus-visible:opacity-100';
  } else {
    toneClass =
      'text-[var(--text-muted)] opacity-75 group-hover:opacity-100 hover:text-[var(--text-primary)] hover:opacity-100 focus-visible:text-[var(--text-primary)] focus-visible:opacity-100';
  }

  return [GHOST_ICON_BASE_CLASS, toneClass, className].filter(Boolean).join(' ');
}
