import { fireEvent, render, screen } from '@testing-library/react';
import { createRef } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { Button } from '@/components/ui/Button';
import {
  TOUCH_TARGET_44_CLASS,
  buttonClass,
  dangerButtonClass,
} from '@/components/ui/buttonStyles';
import { DangerButton } from '@/components/ui/DangerButton';
import { DialogHeader } from '@/components/ui/DialogHeader';
import { FilePickerButton } from '@/components/ui/FilePickerButton';
import { FormField } from '@/components/ui/FormField';
import { fieldInputClass } from '@/components/ui/formFieldStyles';

describe('UI Primitives', () => {
  it('Button & buttonClass render all variants, sizes, forwardRef, and touchTarget44', () => {
    const ref = createRef<HTMLButtonElement>();
    const { rerender } = render(
      <Button ref={ref} variant="primary" size="sm" touchTarget44 className="group/btn">
        Primary
      </Button>
    );
    const btn = screen.getByRole('button', { name: 'Primary' });
    expect(ref.current).toBe(btn);
    expect(btn).toHaveAttribute('type', 'button');
    expect(btn).toHaveClass(
      'bg-[var(--cta-bg)]',
      'border-[var(--cta-border)]',
      'text-[var(--cta-text)]',
      'group/btn',
      'max-sm:after:h-[44px]',
      'max-sm:after:w-[44px]'
    );

    rerender(
      <Button variant="danger-solid" size="xs" disabled>
        Delete
      </Button>
    );
    const dangerSolid = screen.getByRole('button', { name: 'Delete' });
    expect(dangerSolid).toBeDisabled();
    expect(dangerSolid).toHaveClass(
      'bg-[var(--danger-solid-bg)]',
      'text-[var(--danger-solid-text)]',
      'px-2',
      'py-1'
    );

    expect(buttonClass({ variant: 'secondary', size: 'md' })).toContain(
      'bg-[var(--surface-1)]'
    );
    expect(buttonClass({ variant: 'solid', touchTarget44: true })).toContain(
      TOUCH_TARGET_44_CLASS
    );

    rerender(
      <Button variant="dashed" tone="amber" size="sm">
        Dashed Amber
      </Button>
    );
    expect(screen.getByRole('button', { name: 'Dashed Amber' })).toHaveClass(
      'dashed-box',
      'bg-[var(--surface-2)]',
      'text-[var(--tag-amber-text)]',
      'hover:border-[var(--tag-amber-border)]',
      'hover:bg-[var(--tag-amber-bg)]'
    );

    rerender(
      <Button variant="dashed" tone="peach" size="sm">
        Dashed Peach
      </Button>
    );
    expect(screen.getByRole('button', { name: 'Dashed Peach' })).toHaveClass(
      'dashed-box',
      'text-[var(--tag-peach-text)]',
      'hover:border-[var(--tag-peach-border)]'
    );

    rerender(
      <Button variant="dashed" tone="teal" size="xs">
        Dashed Teal
      </Button>
    );
    expect(screen.getByRole('button', { name: 'Dashed Teal' })).toHaveClass(
      'dashed-box',
      'text-[var(--tag-teal-text)]',
      'hover:border-[var(--tag-teal-border)]'
    );
  });

  it('DangerButton & dangerButtonClass use danger tokens, border, focus ring, and forwardRef', () => {
    const ref = createRef<HTMLButtonElement>();
    render(
      <DangerButton ref={ref} size="sm" touchTarget44>
        Remove
      </DangerButton>
    );

    const btn = screen.getByRole('button', { name: 'Remove' });
    expect(ref.current).toBe(btn);
    expect(btn).toHaveAttribute('type', 'button');
    expect(btn).toHaveClass(
      'border',
      'border-[var(--status-danger-border)]',
      'text-[var(--status-danger-text)]',
      'hover:bg-[var(--danger-solid-bg)]',
      'hover:text-[var(--danger-solid-text)]',
      'focus-visible:ring-2',
      'focus-visible:ring-[var(--border-focus)]',
      'max-sm:after:h-[44px]',
      'max-sm:after:w-[44px]'
    );
    expect(dangerButtonClass({ size: 'md' })).toContain('px-3.5');
  });

  it('FormField & fieldInputClass render labels, headerRight, hint/error switching, and error border tokens', () => {
    const { rerender } = render(
      <FormField
        label="Course Title"
        htmlFor="course-title"
        hint="Keep it concise"
        headerRight={<span>Optional</span>}
      >
        <input id="course-title" className={fieldInputClass({ size: 'xs' })} />
      </FormField>
    );

    expect(screen.getByLabelText('Course Title')).toHaveClass(
      'bg-[var(--surface-inset)]',
      'border-[var(--border-strong)]',
      'text-[var(--text-primary)]',
      'px-2'
    );
    expect(screen.getByText('Optional')).toBeInTheDocument();
    expect(screen.getByText('Keep it concise')).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();

    rerender(
      <FormField label="Course Title" htmlFor="course-title" hint="Keep it concise" error="Required">
        <input
          id="course-title"
          className={fieldInputClass({ hasError: true, size: 'sm' })}
        />
      </FormField>
    );

    expect(screen.queryByText('Keep it concise')).not.toBeInTheDocument();
    const alert = screen.getByRole('alert');
    expect(alert).toHaveTextContent('Required');
    expect(alert).toHaveClass('text-[var(--status-danger-text)]');
    expect(screen.getByLabelText('Course Title')).toHaveClass(
      'border-[var(--status-danger-border)]'
    );
  });

  it('DialogHeader renders circular semantic badge, title, optional subtitle, and close button', () => {
    const onClose = vi.fn();
    const { rerender } = render(
      <DialogHeader
        icon={<span data-testid="hdr-icon" />}
        tone="accent"
        title="Export Course"
        titleId="export-title"
        subtitle="Download portable file"
        onClose={onClose}
        closeLabel="Close export"
      />
    );

    const heading = screen.getByRole('heading', { name: 'Export Course' });
    expect(heading).toHaveAttribute('id', 'export-title');
    const badge = screen.getByTestId('hdr-icon').parentElement;
    expect(badge).toHaveClass(
      'rounded-full',
      'h-9',
      'w-9',
      'bg-[var(--accent-purple-soft-bg)]',
      'text-[var(--accent-purple)]'
    );
    expect(screen.getByText('Download portable file')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Close export' }));
    expect(onClose).toHaveBeenCalledTimes(1);

    rerender(
      <DialogHeader icon={<span data-testid="hdr-icon" />} tone="danger" title="Delete Course" />
    );
    expect(screen.getByTestId('hdr-icon').parentElement).toHaveClass(
      'rounded-full',
      'bg-[var(--status-danger-bg)]',
      'text-[var(--status-danger-text)]'
    );
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  it('FilePickerButton passes selected file and clears input value so repeat selections fire', () => {
    const onFileSelect = vi.fn();
    render(
      <FilePickerButton accept=".json" ariaLabel="Pick JSON file" onFileSelect={onFileSelect}>
        Browse File
      </FilePickerButton>
    );

    const input = screen.getByLabelText('Pick JSON file') as HTMLInputElement;
    const file = new File(['{}'], 'sample.json', { type: 'application/json' });
    fireEvent.change(input, { target: { files: [file] } });

    expect(onFileSelect).toHaveBeenCalledWith(file);
    expect(input.value).toBe('');
  });
});
