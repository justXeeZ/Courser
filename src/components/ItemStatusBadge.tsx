import { Ban, BookOpen, CheckCircle2, Circle } from 'lucide-react';
import type { LessonStatus } from '@/types/course';

export interface ItemStatusIconProps {
  status: LessonStatus;
  size?: 'sm' | 'md';
  className?: string;
}

export function ItemStatusIcon({
  status,
  size = 'md',
  className = '',
}: ItemStatusIconProps) {
  const dim = size === 'sm' ? 'h-4 w-4' : 'h-5 w-5';
  const base = `${dim} shrink-0 ${className}`.trim();

  if (status === 'done') {
    return <CheckCircle2 className={`${base} text-[var(--accent-done)]`} />;
  }
  if (status === 'learning') {
    return <BookOpen className={`${base} text-[var(--status-learning-icon)]`} />;
  }
  if (status === 'skipped') {
    return <Ban className={`${base} text-[var(--status-skipped-text)]`} />;
  }
  return <Circle className={`${base} text-[var(--text-muted)]`} />;
}

export interface ItemStatusBadgeProps {
  status: 'learning' | 'skipped';
  count?: number;
  className?: string;
}

export function ItemStatusBadge({
  status,
  count,
  className = '',
}: ItemStatusBadgeProps) {
  const sizeClass = count === undefined ? 'text-[11px]' : '';
  if (status === 'learning') {
    return (
      <span
        className={`inline-flex items-center gap-1 rounded border border-[var(--status-learning-border)] bg-[var(--status-learning-bg)] px-1.5 py-0.5 font-medium text-[var(--status-learning-text)] ${sizeClass} ${className}`.trim()}
      >
        <BookOpen className="h-3 w-3 text-[var(--status-learning-icon)]" />
        {count !== undefined ? `${count} Learning` : 'Learning'}
      </span>
    );
  }

  return (
    <span
      className={`inline-flex items-center gap-1 rounded border border-[var(--status-skipped-border)] bg-[var(--status-skipped-bg)] px-1.5 py-0.5 font-medium text-[var(--status-skipped-text)] ${sizeClass} ${className}`.trim()}
    >
      <Ban className="h-3 w-3" />
      {count !== undefined ? `${count} Skipped` : 'Skipped'}
    </span>
  );
}
