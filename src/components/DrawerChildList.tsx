import type { ReactNode } from 'react';
import { ChevronRight, Info } from 'lucide-react';
import { ItemStatusIcon } from '@/components/ItemStatusBadge';
import { TOUCH_TARGET_44_CLASS } from '@/components/ui/buttonStyles';
import type { LessonStatus } from '@/types/course';

export interface DrawerChildItem {
  id: string;
  title: string;
  summary: string;
  trackable?: boolean;
}

interface DrawerChildListProps {
  title: string;
  icon: ReactNode;
  items: DrawerChildItem[];
  statuses: Record<string, LessonStatus>;
  onSelectItem?: (itemId: string) => void;
  onToggleItemDone?: (itemId: string) => void;
  className?: string;
}

/**
 * Shared checklist-styled child item container used for sub-lessons and
 * child supplements in CourseItemDrawer.
 */
export function DrawerChildList({
  title,
  icon,
  items,
  statuses,
  onSelectItem,
  onToggleItemDone,
  className = '',
}: DrawerChildListProps) {
  if (items.length === 0) return null;

  return (
    <div className={className}>
      <h3 className="mb-2.5 flex items-center gap-1.5 text-xs font-semibold tracking-wider text-[var(--text-muted)] uppercase">
        {icon}
        {title} ({items.length})
      </h3>
      <ul className="divide-y divide-[var(--border-subtle)] overflow-hidden rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-1)]">
        {items.map((item) => {
          const trackable = item.trackable !== false;
          const status: LessonStatus = trackable ? (statuses[item.id] ?? 'todo') : 'todo';
          const statusIcon = trackable ? (
            <ItemStatusIcon status={status} size="sm" />
          ) : (
            <Info className="h-4 w-4 shrink-0 text-[var(--accent-teal)]" aria-hidden="true" />
          );

          return (
            <li
              key={item.id}
              className="flex items-center gap-2 px-3 py-2.5 transition-colors hover:bg-[var(--surface-hover)]"
            >
              {trackable && onToggleItemDone ? (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onToggleItemDone(item.id);
                  }}
                  aria-label={`Toggle done for ${item.title}`}
                  className={`${TOUCH_TARGET_44_CLASS} shrink-0 rounded p-0.5 text-[var(--text-muted)] transition-colors hover:text-[var(--accent-done)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--border-focus)]`}
                >
                  {statusIcon}
                </button>
              ) : (
                statusIcon
              )}
              <button
                type="button"
                onClick={() => onSelectItem?.(item.id)}
                className="flex min-w-0 flex-1 items-center gap-3 rounded text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--border-focus)]"
              >
                <div className="min-w-0 flex-1">
                  <div
                    className={`text-sm font-medium ${
                      trackable && (status === 'done' || status === 'skipped')
                        ? 'text-[var(--text-muted)] line-through'
                        : 'text-[var(--text-primary)]'
                    }`}
                  >
                    {item.title}
                  </div>
                  <div className="truncate text-xs text-[var(--text-muted)]">
                    {item.summary}
                  </div>
                </div>
                <ChevronRight className="h-4 w-4 shrink-0 text-[var(--text-muted)]" />
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
