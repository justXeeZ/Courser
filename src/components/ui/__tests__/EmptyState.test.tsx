import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { EmptyState } from '@/components/ui/EmptyState';

describe('EmptyState', () => {
  afterEach(() => {
    cleanup();
  });

  it('renders dashed-box and muted text styling with optional role="status" and className', () => {
    const { rerender } = render(<EmptyState>No items found</EmptyState>);

    const defaultEl = screen.getByText('No items found');
    expect(defaultEl.className).toContain('dashed-box');
    expect(defaultEl.className).toContain('text-[var(--text-muted)]');
    expect(defaultEl).not.toHaveAttribute('role');

    rerender(
      <EmptyState role="status" className="text-center">
        No incorrect questions
      </EmptyState>
    );

    const statusEl = screen.getByRole('status');
    expect(statusEl).toHaveTextContent('No incorrect questions');
    expect(statusEl.className).toContain('dashed-box');
    expect(statusEl.className).toContain('text-[var(--text-muted)]');
    expect(statusEl.className).toContain('text-center');
  });
});
