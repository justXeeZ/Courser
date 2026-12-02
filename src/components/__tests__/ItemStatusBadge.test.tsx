import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { ItemStatusBadge, ItemStatusIcon } from '@/components/ItemStatusBadge';

describe('ItemStatusBadge & ItemStatusIcon', () => {
  it('renders ItemStatusIcon for all statuses and sm/md sizes', () => {
    const { container, rerender } = render(<ItemStatusIcon status="done" size="sm" />);
    expect(container.querySelector('svg')).toHaveClass('h-4', 'w-4', 'text-[var(--accent-done)]');

    rerender(<ItemStatusIcon status="learning" size="md" />);
    expect(container.querySelector('svg')).toHaveClass(
      'h-5',
      'w-5',
      'text-[var(--status-learning-icon)]'
    );

    rerender(<ItemStatusIcon status="skipped" />);
    expect(container.querySelector('svg')).toHaveClass('text-[var(--status-skipped-text)]');

    rerender(<ItemStatusIcon status="todo" />);
    expect(container.querySelector('svg')).toHaveClass('text-[var(--text-muted)]');
  });

  it('renders ItemStatusBadge for learning and skipped with or without count', () => {
    const { rerender } = render(<ItemStatusBadge status="learning" />);
    const learning = screen.getByText('Learning');
    expect(learning).toHaveClass(
      'bg-[var(--status-learning-bg)]',
      'text-[var(--status-learning-text)]',
      'text-[11px]'
    );

    rerender(<ItemStatusBadge status="skipped" count={3} className="shrink-0" />);
    const skipped = screen.getByText('3 Skipped');
    expect(skipped).toHaveClass(
      'bg-[var(--status-skipped-bg)]',
      'text-[var(--status-skipped-text)]',
      'shrink-0'
    );
    expect(skipped.className).not.toContain('text-[11px]');
  });
});
