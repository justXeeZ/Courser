import type { ReactNode } from 'react';
import { Star } from 'lucide-react';

export interface RecommendedGroupBoxProps {
  testId?: string;
  headerPaddingClass?: string;
  children: ReactNode;
}

export function RecommendedGroupBox({
  testId,
  headerPaddingClass = 'px-3 py-1.5',
  children,
}: RecommendedGroupBoxProps) {
  return (
    <div
      data-testid={testId}
      className="recommended-group-box m-2 overflow-hidden rounded-md"
    >
      <div
        className={`flex items-center gap-1.5 border-b border-[var(--recommended-border)]/40 ${headerPaddingClass}`.trim()}
      >
        <Star
          className="h-3.5 w-3.5 shrink-0 fill-current text-[var(--recommended-accent)]"
          aria-hidden="true"
        />
        <h4 className="text-xs font-semibold tracking-wide text-[var(--recommended-accent)] uppercase">
          Recommended
        </h4>
      </div>
      {children}
    </div>
  );
}
