import { fireEvent, render, screen } from '@testing-library/react';
import { useRef } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { ModalShell } from '@/components/ModalShell';

describe('ModalShell', () => {
  it('returns null when open is false', () => {
    render(
      <ModalShell open={false} onClose={vi.fn()} ariaLabel="Hidden modal">
        <p>Body</p>
      </ModalShell>
    );
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('renders dialog with semantic tokens, alignment, maxWidthClass, and panelClassName', () => {
    render(
      <ModalShell
        open
        onClose={vi.fn()}
        ariaLabel="Sample modal"
        align="top"
        maxWidthClass="max-w-lg"
        panelClassName="custom-panel"
      >
        <p>Modal content</p>
      </ModalShell>
    );

    const dialog = screen.getByRole('dialog', { name: 'Sample modal' });
    expect(dialog).toHaveAttribute('aria-modal', 'true');
    expect(dialog).toHaveClass(
      'max-w-lg',
      'bg-[var(--surface-1)]',
      'border-[var(--border-subtle)]',
      'text-[var(--text-primary)]',
      'custom-panel'
    );
    expect(dialog.parentElement).toHaveClass('items-start', 'pt-20', 'bg-[var(--backdrop-modal)]');
  });

  it('closes on backdrop click and stops propagation, while ignoring inner clicks', () => {
    const onParentClick = vi.fn();
    const onClose = vi.fn();

    render(
      <div onClick={onParentClick}>
        <ModalShell open onClose={onClose} ariaLabel="Backdrop modal">
          <button type="button">Inner Button</button>
        </ModalShell>
      </div>
    );

    const dialog = screen.getByRole('dialog', { name: 'Backdrop modal' });
    fireEvent.click(screen.getByRole('button', { name: 'Inner Button' }));
    expect(onClose).not.toHaveBeenCalled();
    expect(onParentClick).not.toHaveBeenCalled();

    fireEvent.click(dialog.parentElement!);
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(onParentClick).not.toHaveBeenCalled();
  });

  it('honors closeOnBackdropClick={false} and routes Escape to onEscape ?? onClose', () => {
    const onClose = vi.fn();
    const onEscape = vi.fn();

    render(
      <ModalShell
        open
        onClose={onClose}
        onEscape={onEscape}
        closeOnBackdropClick={false}
        ariaLabel="Strict modal"
      >
        <button type="button">Close</button>
      </ModalShell>
    );

    const dialog = screen.getByRole('dialog', { name: 'Strict modal' });
    fireEvent.click(dialog.parentElement!);
    expect(onClose).not.toHaveBeenCalled();

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(onEscape).toHaveBeenCalledTimes(1);
    expect(onClose).not.toHaveBeenCalled();
  });

  it('focuses dialog container (not close X) when initialFocusRef is omitted, traps Tab, and restores focus on close', () => {
    const trigger = document.createElement('button');
    document.body.appendChild(trigger);
    trigger.focus();

    const onClose = vi.fn();
    const { rerender } = render(
      <ModalShell open onClose={onClose} ariaLabel="Focus trap modal">
        <button type="button">Close X</button>
        <button type="button">Confirm</button>
      </ModalShell>
    );

    const dialog = screen.getByRole('dialog', { name: 'Focus trap modal' });
    const closeBtn = screen.getByRole('button', { name: 'Close X' });
    const confirmBtn = screen.getByRole('button', { name: 'Confirm' });

    expect(dialog).toHaveAttribute('tabindex', '-1');
    expect(document.activeElement).toBe(dialog);
    expect(document.activeElement).not.toBe(closeBtn);

    // Tab wraps within focusables
    confirmBtn.focus();
    fireEvent.keyDown(window, { key: 'Tab' });
    expect(document.activeElement).toBe(closeBtn);

    fireEvent.keyDown(window, { key: 'Tab', shiftKey: true });
    expect(document.activeElement).toBe(confirmBtn);

    rerender(
      <ModalShell open={false} onClose={onClose} ariaLabel="Focus trap modal">
        <button type="button">Close X</button>
        <button type="button">Confirm</button>
      </ModalShell>
    );
    expect(document.activeElement).toBe(trigger);
    trigger.remove();
  });

  it('respects explicit initialFocusRef and focusActive={false}', () => {
    function CustomFocusModal({ focusActive }: { focusActive: boolean }) {
      const inputRef = useRef<HTMLInputElement | null>(null);
      return (
        <ModalShell
          open
          onClose={vi.fn()}
          focusActive={focusActive}
          initialFocusRef={inputRef}
          ariaLabel="Input focus modal"
        >
          <button type="button">Top X</button>
          <input ref={inputRef} aria-label="Primary field" />
        </ModalShell>
      );
    }

    const { rerender } = render(<CustomFocusModal focusActive={false} />);
    const input = screen.getByLabelText('Primary field');
    expect(document.activeElement).not.toBe(input);

    rerender(<CustomFocusModal focusActive />);
    expect(document.activeElement).toBe(input);
  });
});
