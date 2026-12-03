import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { ChecklistSpineCard } from '@/components/ChecklistSpineCard';

describe('ChecklistSpineCard', () => {
  it('renders container card with accent border, tagsTestId, collapse chevron touch target, and children when expanded', () => {
    const onToggleCollapse = vi.fn();
    const onOpen = vi.fn();

    const { rerender } = render(
      <ChecklistSpineCard
        accent="amber"
        title="Chapter 1"
        summary="Intro"
        weekRange="W1"
        isLeaf={false}
        trackable={false}
        leafStatus="todo"
        stats={{ total: 4, required: 3, done: 1, learning: 1, skipped: 1, todo: 1, percentDone: 33 }}
        isParentComplete={false}
        isCollapsed={false}
        isFilteredOut={false}
        tagsTestId="checklist-chapter-tags"
        onOpen={onOpen}
        onToggleCollapse={onToggleCollapse}
        onToggleDone={vi.fn()}
      >
        <div>Child Lessons</div>
      </ChecklistSpineCard>
    );

    const collapseBtn = screen.getByRole('button', { name: 'Collapse Chapter 1' });
    expect(collapseBtn).toHaveAttribute('aria-expanded', 'true');
    expect(collapseBtn).toHaveClass('max-sm:after:h-[44px]', 'max-sm:after:w-[44px]');
    fireEvent.click(collapseBtn);
    expect(onToggleCollapse).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole('button', { name: 'Chapter 1' }));
    expect(onOpen).toHaveBeenCalledTimes(1);

    expect(screen.getByTestId('checklist-chapter-tags')).toBeInTheDocument();
    expect(screen.getByText('1 skipped')).toBeInTheDocument();
    expect(screen.getByText('1/3')).toBeInTheDocument();
    expect(screen.getByText('Child Lessons')).toBeInTheDocument();

    rerender(
      <ChecklistSpineCard
        accent="teal"
        title="Chapter 1"
        summary="Intro"
        isLeaf={false}
        trackable={false}
        leafStatus="todo"
        stats={null}
        isParentComplete
        isCollapsed
        isFilteredOut
        onToggleCollapse={onToggleCollapse}
        onToggleDone={vi.fn()}
      >
        <div>Child Lessons</div>
      </ChecklistSpineCard>
    );

    expect(screen.queryByText('Child Lessons')).not.toBeInTheDocument();
    const heading = screen.getByRole('heading', { level: 2, name: 'Chapter 1' });
    expect(heading).toHaveClass('line-through');
    expect(heading.closest('[data-filtered-out="true"]')).toHaveClass('opacity-40');
  });

  it('renders leaf trackable toggle button, status badge, and material count', () => {
    const onToggleDone = vi.fn();
    render(
      <ChecklistSpineCard
        accent="teal"
        title="Supplement A"
        summary="Extra reading"
        isLeaf
        trackable
        leafStatus="skipped"
        resourceCount={2}
        stats={null}
        isParentComplete={false}
        isCollapsed={false}
        isFilteredOut={false}
        onToggleCollapse={vi.fn()}
        onToggleDone={onToggleDone}
      >
        <div>Should not appear for leaf</div>
      </ChecklistSpineCard>
    );

    const toggleBtn = screen.getByRole('button', { name: 'Toggle done for Supplement A' });
    expect(toggleBtn).toHaveClass('max-sm:after:h-[44px]', 'max-sm:after:w-[44px]');
    fireEvent.click(toggleBtn);
    expect(onToggleDone).toHaveBeenCalledTimes(1);

    expect(screen.getByText('Skipped')).toBeInTheDocument();
    expect(screen.getByText('2 Materials')).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 2, name: 'Supplement A' })).toHaveClass(
      'line-through'
    );
    expect(screen.queryByText('Should not appear for leaf')).not.toBeInTheDocument();
  });
});
