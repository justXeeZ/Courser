import type { ReactNode } from 'react';

interface EmptyStateProps {
  children: ReactNode;
  className?: string;
  role?: 'status';
}

export function EmptyState({ children, className = '', role }: EmptyStateProps) {
  return (
    <div
      role={role}
      className={`dashed-box rounded-lg p-4 text-sm text-[var(--text-muted)] ${className}`.trim()}
    >
      {children}
    </div>
  );
}
