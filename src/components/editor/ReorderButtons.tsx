import { ArrowDown, ArrowUp } from 'lucide-react';
import { TOUCH_TARGET_COMPACT_CLASS } from '@/components/ui/buttonStyles';

interface ReorderButtonsProps {
  canMoveUp: boolean;
  canMoveDown: boolean;
  onMove: (direction: -1 | 1) => void;
  upLabel: string;
  downLabel: string;
}

const REORDER_BUTTON_CLASS = `${TOUCH_TARGET_COMPACT_CLASS} rounded border border-[var(--border-strong)] bg-[var(--surface-1)] p-1 text-[var(--text-secondary)] hover:bg-[var(--surface-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--border-focus)] disabled:opacity-30`;

export function ReorderButtons({
  canMoveUp,
  canMoveDown,
  onMove,
  upLabel,
  downLabel,
}: ReorderButtonsProps) {
  return (
    <div className="inline-flex items-center gap-1 max-sm:gap-1.5 sm:contents">
      <button
        type="button"
        disabled={!canMoveUp}
        onClick={() => onMove(-1)}
        title={upLabel}
        aria-label={upLabel}
        className={REORDER_BUTTON_CLASS}
      >
        <ArrowUp className="h-3 w-3" />
      </button>
      <button
        type="button"
        disabled={!canMoveDown}
        onClick={() => onMove(1)}
        title={downLabel}
        aria-label={downLabel}
        className={REORDER_BUTTON_CLASS}
      >
        <ArrowDown className="h-3 w-3" />
      </button>
    </div>
  );
}
