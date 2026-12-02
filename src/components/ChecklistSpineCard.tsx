import type { ReactNode } from 'react';
import { ChevronDown, ChevronRight, Info } from 'lucide-react';
import { ItemStatusBadge, ItemStatusIcon } from '@/components/ItemStatusBadge';
import { TOUCH_TARGET_44_CLASS } from '@/components/ui/buttonStyles';
import type { ProgressStats } from '@/store/useProgressStore';
import type { LessonStatus } from '@/types/course';

export interface ChecklistSpineCardProps {
  accent: 'amber' | 'teal';
  title: string;
  summary: string;
  weekRange?: string;
  isLeaf: boolean;
  trackable: boolean;
  leafStatus: LessonStatus;
  resourceCount?: number;
  stats: ProgressStats | null;
  isParentComplete: boolean;
  isCollapsed: boolean;
  isFilteredOut: boolean;
  tagsTestId?: string;
  onOpen?: () => void;
  onToggleCollapse: () => void;
  onToggleDone: () => void;
  children?: ReactNode;
}

export function ChecklistSpineCard({
  accent,
  title,
  summary,
  weekRange,
  isLeaf,
  trackable,
  leafStatus,
  resourceCount = 0,
  stats,
  isParentComplete,
  isCollapsed,
  isFilteredOut,
  tagsTestId,
  onOpen,
  onToggleCollapse,
  onToggleDone,
  children,
}: ChecklistSpineCardProps) {
  const accentBorderClass =
    accent === 'amber'
      ? 'border-l-[var(--accent-amber)]'
      : 'border-l-[var(--accent-teal)]';

  const tagClass =
    accent === 'amber'
      ? 'border-[var(--tag-amber-border)] bg-[var(--tag-amber-bg)] text-[var(--tag-amber-text)]'
      : 'border-[var(--tag-teal-border)] bg-[var(--tag-teal-bg)] text-[var(--tag-teal-text)]';

  const isTitleCrossed =
    (isLeaf && trackable && (leafStatus === 'done' || leafStatus === 'skipped')) ||
    isParentComplete;

  return (
    <div
      data-filtered-out={isFilteredOut ? 'true' : undefined}
      className={`overflow-hidden rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-1)] shadow-xs transition-opacity ${
        isFilteredOut ? 'opacity-40' : ''
      }`}
    >
      <div
        className={`flex items-start justify-between gap-3 border-l-4 ${accentBorderClass} bg-[var(--surface-chapter-header)] px-4 py-3 sm:items-center ${
          !isLeaf && !isCollapsed ? 'border-b border-[var(--border-subtle)]' : ''
        }`}
      >
        <div className="flex min-w-0 flex-1 items-start gap-3">
          {!isLeaf && (
            <button
              type="button"
              onClick={onToggleCollapse}
              aria-expanded={!isCollapsed}
              aria-label={`${isCollapsed ? 'Expand' : 'Collapse'} ${title}`}
              className={`${TOUCH_TARGET_44_CLASS} mt-1 shrink-0 rounded p-0.5 text-[var(--text-muted)] transition-colors hover:bg-[var(--surface-hover)] hover:text-[var(--text-primary)]`}
            >
              {isCollapsed ? (
                <ChevronRight className="h-4 w-4" />
              ) : (
                <ChevronDown className="h-4 w-4" />
              )}
            </button>
          )}
          {isLeaf && trackable && (
            <button
              type="button"
              onClick={onToggleDone}
              aria-label={`Toggle done for ${title}`}
              className={`${TOUCH_TARGET_44_CLASS} mt-0.5 shrink-0 text-[var(--text-muted)] transition-colors hover:text-[var(--accent-done)]`}
            >
              <ItemStatusIcon status={leafStatus} size="md" />
            </button>
          )}
          {isLeaf && !trackable && (
            <Info
              className="mt-0.5 h-5 w-5 shrink-0 text-[var(--accent-teal)]"
              aria-hidden="true"
            />
          )}

          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              {onOpen ? (
                <button
                  type="button"
                  onClick={onOpen}
                  className={`font-roadmap break-words [overflow-wrap:anywhere] text-left text-lg font-bold hover:underline ${
                    isTitleCrossed
                      ? 'text-[var(--text-muted)] line-through'
                      : 'text-[var(--text-primary)]'
                  }`}
                >
                  {title}
                </button>
              ) : (
                <h2
                  className={`font-roadmap break-words [overflow-wrap:anywhere] text-lg font-bold ${
                    isTitleCrossed
                      ? 'text-[var(--text-muted)] line-through'
                      : 'text-[var(--text-primary)]'
                  }`}
                >
                  {title}
                </h2>
              )}

              {isLeaf && trackable && leafStatus === 'learning' && (
                <ItemStatusBadge status="learning" />
              )}
              {isLeaf && trackable && leafStatus === 'skipped' && (
                <ItemStatusBadge status="skipped" />
              )}
            </div>
            <p className="text-xs text-[var(--text-secondary)]">{summary}</p>
          </div>
        </div>

        <div
          data-testid={tagsTestId}
          className="flex shrink-0 flex-col items-end gap-1.5 text-xs sm:flex-row sm:flex-wrap sm:items-center sm:gap-2"
        >
          {weekRange && (
            <span className={`rounded border px-2 py-0.5 font-medium ${tagClass}`}>
              {weekRange}
            </span>
          )}
          {isLeaf ? (
            <span
              className={`hidden rounded border px-2 py-0.5 font-medium sm:inline ${tagClass}`}
            >
              {`${resourceCount} ${resourceCount === 1 ? 'Material' : 'Materials'}`}
            </span>
          ) : stats && stats.total > 0 ? (
            <>
              {stats.skipped > 0 && (
                <span className="rounded border border-[var(--status-skipped-border)] bg-[var(--status-skipped-bg)] px-2 py-0.5 font-medium text-[var(--status-skipped-text)]">
                  {stats.skipped} skipped
                </span>
              )}
              <span className="rounded bg-[var(--solid-bg)] px-2 py-0.5 font-mono font-semibold text-[var(--solid-text)]">
                {stats.done}/{stats.required}
              </span>
            </>
          ) : null}
        </div>
      </div>

      {!isLeaf && !isCollapsed && children}
    </div>
  );
}
