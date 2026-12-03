import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { ReorderButtons } from '@/components/editor/ReorderButtons';

describe('ReorderButtons', () => {
  it('renders focus-visible ring, 44px mobile touch targets, non-overlapping mobile gap, and fires onMove(-1)/onMove(1)', () => {
    const onMove = vi.fn();
    const { container, rerender } = render(
      <ReorderButtons
        canMoveUp
        canMoveDown
        onMove={onMove}
        upLabel="Move item up"
        downLabel="Move item down"
      />
    );

    const wrapper = container.firstElementChild;
    expect(wrapper).toHaveClass('max-sm:gap-1.5');

    const upBtn = screen.getByRole('button', { name: 'Move item up' });
    const downBtn = screen.getByRole('button', { name: 'Move item down' });

    for (const btn of [upBtn, downBtn]) {
      expect(btn).toHaveAttribute('type', 'button');
      expect(btn).toHaveClass(
        'focus-visible:outline-none',
        'focus-visible:ring-2',
        'focus-visible:ring-[var(--border-focus)]',
        'max-sm:after:h-[44px]',
        'max-sm:after:-inset-x-0.5'
      );
    }

    fireEvent.click(upBtn);
    fireEvent.click(downBtn);
    expect(onMove).toHaveBeenNthCalledWith(1, -1);
    expect(onMove).toHaveBeenNthCalledWith(2, 1);

    onMove.mockClear();
    rerender(
      <ReorderButtons
        canMoveUp={false}
        canMoveDown={false}
        onMove={onMove}
        upLabel="Move item up"
        downLabel="Move item down"
      />
    );

    expect(screen.getByRole('button', { name: 'Move item up' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Move item down' })).toBeDisabled();
  });
});
