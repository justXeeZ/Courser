import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { buttonClass } from '@/components/ui/buttonStyles';

export interface CourseNotFoundViewProps {
  slug?: string;
  title?: string;
  description?: ReactNode;
  ctaLabel?: string;
  ctaTo?: string;
}

export function CourseNotFoundView({
  slug = '',
  title = 'Course Not Found',
  description,
  ctaLabel = 'Back to All Courses',
  ctaTo = '/',
}: CourseNotFoundViewProps) {
  return (
    <main
      id="main-content"
      className="min-h-[calc(100vh-64px)] bg-[var(--surface-canvas)] px-4 py-16 text-[var(--text-primary)]"
    >
      <div className="mx-auto max-w-md rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-1)] p-6 text-center shadow-xs">
        <h1 className="mb-2 text-xl font-bold text-[var(--text-primary)]">{title}</h1>
        <p className="mb-5 text-sm text-[var(--text-secondary)]">
          {description ?? (
            <>
              We could not find a course tree matching <code className="font-mono">{slug}</code>.
            </>
          )}
        </p>
        <Link
          to={ctaTo}
          className={buttonClass({
            variant: 'solid',
            size: 'md',
            className: 'px-4 py-2 font-semibold',
          })}
        >
          {ctaLabel}
        </Link>
      </div>
    </main>
  );
}
