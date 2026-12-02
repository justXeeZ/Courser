import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { getCourseItemTitle, type CourseItem } from '@/lib/courseItems';

interface DrawerNavFooterProps {
  prevItem?: CourseItem;
  nextItem?: CourseItem;
  onSelectItem?: (itemId: string) => void;
  showStatusShortcuts: boolean;
}

const KBD_CLASS =
  'rounded border border-[var(--border-subtle)] bg-[var(--surface-2)] px-1 text-[var(--text-secondary)]';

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
        <Button
          variant="secondary"
          size="sm"
          disabled={!prevItem}
          onClick={() => prevItem && onSelectItem?.(prevItem.id)}
          className="min-w-0 gap-1"
        >
          <ChevronLeft className="h-3.5 w-3.5 shrink-0" />
          <span className="truncate">{prevTitle}</span>
        </Button>
        <Button
          variant="secondary"
          size="sm"
          disabled={!nextItem}
          onClick={() => nextItem && onSelectItem?.(nextItem.id)}
          className="min-w-0 gap-1"
        >
          <span className="truncate">{nextTitle}</span>
          <ChevronRight className="h-3.5 w-3.5 shrink-0" />
        </Button>
      </div>
      <p className="mt-2.5 text-center text-xs text-[var(--text-muted)]">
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
