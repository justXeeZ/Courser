import { ChevronLeft, ChevronRight } from 'lucide-react';
import { getCourseItemTitle, type CourseItem } from '@/lib/courseItems';

interface DrawerNavFooterProps {
  prevItem?: CourseItem;
  nextItem?: CourseItem;
  onSelectItem?: (itemId: string) => void;
  showStatusShortcuts: boolean;
}

const KBD_CLASS =
  'rounded border border-slate-200 bg-slate-100 px-1 text-slate-700 dark:border-slate-700 dark:bg-[#1b2436] dark:text-slate-300';

/**
 * Shared Prev/Next spine footer and keyboard shortcut legend used in
 * CourseItemDrawer.
 */
export function DrawerNavFooter({
  prevItem,
  nextItem,
  onSelectItem,
  showStatusShortcuts,
}: DrawerNavFooterProps) {
  const prevTitle = prevItem ? getCourseItemTitle(prevItem) : 'Start of course';
  const nextTitle = nextItem ? getCourseItemTitle(nextItem) : 'End of course';

  return (
    <>
      <div
        data-testid="drawer-nav-footer"
        className="flex items-center justify-between gap-2"
      >
        <button
          type="button"
          disabled={!prevItem}
          onClick={() => prevItem && onSelectItem?.(prevItem.id)}
          className="inline-flex min-w-0 items-center gap-1 rounded-md border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40 dark:border-slate-600 dark:bg-[#1b2436] dark:text-slate-200 dark:hover:bg-slate-700"
        >
          <ChevronLeft className="h-3.5 w-3.5 shrink-0" />
          <span className="truncate">{prevTitle}</span>
        </button>
        <button
          type="button"
          disabled={!nextItem}
          onClick={() => nextItem && onSelectItem?.(nextItem.id)}
          className="inline-flex min-w-0 items-center gap-1 rounded-md border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40 dark:border-slate-600 dark:bg-[#1b2436] dark:text-slate-200 dark:hover:bg-slate-700"
        >
          <span className="truncate">{nextTitle}</span>
          <ChevronRight className="h-3.5 w-3.5 shrink-0" />
        </button>
      </div>
      <p className="mt-2.5 text-center text-xs text-slate-500 dark:text-slate-400">
        Shortcuts:{' '}
        {showStatusShortcuts && (
          <>
            <kbd className={KBD_CLASS}>L</kbd> Learning ·{' '}
            <kbd className={KBD_CLASS}>D</kbd> Done ·{' '}
            <kbd className={KBD_CLASS}>S</kbd> Skip ·{' '}
          </>
        )}
        <kbd className={KBD_CLASS}>←/→</kbd> Prev/Next ·{' '}
        <kbd className={KBD_CLASS}>Esc</kbd> Close
      </p>
    </>
  );
}
