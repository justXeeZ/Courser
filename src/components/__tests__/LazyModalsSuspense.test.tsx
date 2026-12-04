import { Suspense, lazy, useState, type ComponentType } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { ModalLoadingFallback } from '@/components/ModalLoadingFallback';
import { AssessmentBuilderModal } from '@/components/assessment/AssessmentBuilderModal';
import { AssessmentRunnerModal } from '@/components/assessment/AssessmentRunnerModal';
import { ImportCourseDialog } from '@/components/editor/ImportCourseDialog';
import { MaterialViewerModal } from '@/components/viewer/MaterialViewerModal';
import { ProgressProvider } from '@/store/ProgressProvider';

describe('ModalLoadingFallback & Suspense lazy boundary', () => {
  it('exposes aria-busy without role="dialog" or role="status" and uses semantic CSS tokens', () => {
    render(<ModalLoadingFallback />);

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.queryByRole('status')).not.toBeInTheDocument();

    const busyRegion = screen.getByLabelText('Loading');
    expect(busyRegion).toHaveAttribute('aria-busy', 'true');
    expect(busyRegion.className).toContain('bg-[var(--backdrop-modal)]');
    expect(busyRegion.firstElementChild?.className).toContain('bg-[var(--surface-1)]');
    expect(busyRegion.firstElementChild?.className).toContain('text-[var(--text-secondary)]');
  });

  it('shows non-dialog fallback while a lazy modal resolves and swaps cleanly to the dialog', async () => {
    let resolveImport!: (mod: { default: () => React.JSX.Element }) => void;
    const LazyDialog = lazy(
      () =>
        new Promise<{ default: () => React.JSX.Element }>((resolve) => {
          resolveImport = resolve;
        })
    );

    function Harness() {
      const [open, setOpen] = useState(false);
      return (
        <div>
          <button type="button" onClick={() => setOpen(true)}>
            Open Lazy Modal
          </button>
          {open && (
            <Suspense fallback={<ModalLoadingFallback />}>
              <LazyDialog />
            </Suspense>
          )}
        </div>
      );
    }

    render(<Harness />);
    expect(screen.queryByLabelText('Loading')).not.toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Open Lazy Modal' }));

    expect(screen.getByLabelText('Loading')).toHaveAttribute('aria-busy', 'true');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.queryByRole('status')).not.toBeInTheDocument();

    resolveImport({
      default: () => (
        <div role="dialog" aria-label="Resolved Lazy Modal">
          Ready
        </div>
      ),
    });

    expect(
      await screen.findByRole('dialog', { name: 'Resolved Lazy Modal' }, { timeout: 5000 })
    ).toBeInTheDocument();
    expect(screen.queryByLabelText('Loading')).not.toBeInTheDocument();
  });
});

describe('Lazy modal immediate-input commit race regression (React.lazy + Suspense)', () => {
  afterEach(() => {
    cleanup();
    localStorage.clear();
  });

  function createDeferredLazy<P extends object>() {
    let resolveImport!: (mod: { default: ComponentType<P> }) => void;
    const LazyComp = lazy(
      () =>
        new Promise<{ default: ComponentType<P> }>((resolve) => {
          resolveImport = resolve;
        })
    );
    return { LazyComp, resolveImport: (comp: ComponentType<P>) => resolveImport({ default: comp }) };
  }

  it('preserves immediate title/prompt input in lazy AssessmentBuilderModal across macrotask flush', async () => {
    const { LazyComp, resolveImport } = createDeferredLazy<
      React.ComponentProps<typeof AssessmentBuilderModal>
    >();
    const onSave = vi.fn();

    render(
      <Suspense fallback={<ModalLoadingFallback />}>
        <LazyComp
          isOpen
          courseCode="CS101"
          onSave={onSave}
          onClose={vi.fn()}
        />
      </Suspense>
    );

    expect(screen.getByLabelText('Loading')).toHaveAttribute('aria-busy', 'true');
    resolveImport(AssessmentBuilderModal);

    const dialog = await screen.findByRole('dialog', {}, { timeout: 5000 });
    const scope = within(dialog);

    fireEvent.change(scope.getByLabelText(/Assessment title/i), {
      target: { value: 'Midterm Diagnostic' },
    });
    fireEvent.change(scope.getByLabelText(/Question text/i), {
      target: { value: 'What is $2 + 2$?' },
    });

    await act(async () => {
      await new Promise((r) => setTimeout(r, 0));
    });

    expect(scope.getByLabelText(/Assessment title/i)).toHaveValue('Midterm Diagnostic');
    fireEvent.click(scope.getByRole('button', { name: /^Save$/i }));

    expect(onSave).toHaveBeenCalledWith(
      expect.objectContaining({
        suggestedTitle: 'Midterm Diagnostic',
      })
    );
  });

  it('preserves immediate Start Exam transition in lazy AssessmentRunnerModal across macrotask flush', async () => {
    const { LazyComp, resolveImport } = createDeferredLazy<
      React.ComponentProps<typeof AssessmentRunnerModal>
    >();

    render(
      <ProgressProvider>
        <Suspense fallback={<ModalLoadingFallback />}>
          <LazyComp
            isOpen
            courseSlug="cs101"
            itemId="cs101-l1"
            resource={{
              title: 'Lazy Exam',
              kind: 'exam',
              assessment: {
                mode: 'exam',
                questions: [
                  {
                    id: 'q1',
                    type: 'mcq',
                    header: { text: 'Question 1 prompt' },
                    options: ['Alpha', 'Beta'],
                    correctIndices: [0],
                  },
                ],
              },
            }}
            onClose={vi.fn()}
          />
        </Suspense>
      </ProgressProvider>
    );

    resolveImport(AssessmentRunnerModal);

    const dialog = await screen.findByRole('dialog', {}, { timeout: 5000 });
    const scope = within(dialog);

    fireEvent.click(scope.getByRole('button', { name: 'Start Exam' }));

    await act(async () => {
      await new Promise((r) => setTimeout(r, 0));
    });

    expect(scope.getByText('Question 1 prompt')).toBeInTheDocument();
    expect(scope.getByRole('button', { name: 'Review & Submit' })).toBeInTheDocument();
    expect(scope.queryByRole('button', { name: 'Start Exam' })).not.toBeInTheDocument();
  });

  it('preserves validation error in lazy ImportCourseDialog across macrotask flush', async () => {
    const { LazyComp, resolveImport } = createDeferredLazy<
      React.ComponentProps<typeof ImportCourseDialog>
    >();

    render(
      <Suspense fallback={<ModalLoadingFallback />}>
        <LazyComp
          open
          existingSlugs={[]}
          onImported={vi.fn()}
          onClose={vi.fn()}
        />
      </Suspense>
    );

    resolveImport(ImportCourseDialog);

    const dialog = await screen.findByRole('dialog', { name: 'Import Course' }, { timeout: 5000 });
    const scope = within(dialog);

    fireEvent.change(scope.getByLabelText(/^Course JSON$/i), {
      target: { value: '{bad' },
    });
    fireEvent.click(scope.getByRole('button', { name: /Import Course/i }));

    await waitFor(() => {
      expect(scope.getByRole('alert')).toBeInTheDocument();
    });

    await act(async () => {
      await new Promise((r) => setTimeout(r, 0));
    });

    expect(scope.getByRole('alert')).toBeInTheDocument();
  });

  it('preserves immediate 1.5x speed selection in lazy MaterialViewerModal across macrotask flush', async () => {
    const { LazyComp, resolveImport } = createDeferredLazy<
      React.ComponentProps<typeof MaterialViewerModal>
    >();

    render(
      <Suspense fallback={<ModalLoadingFallback />}>
        <LazyComp
          isOpen
          resource={{
            title: 'Lecture Video',
            kind: 'video',
            url: 'https://example.com/lecture.mp4',
          }}
          onClose={vi.fn()}
        />
      </Suspense>
    );

    resolveImport(MaterialViewerModal);

    const dialog = await screen.findByRole('dialog', { name: 'Lecture Video' }, { timeout: 5000 });
    const scope = within(dialog);

    const speedMenuBtn = scope.getByRole('button', { name: /Playback speed/i });
    fireEvent.click(speedMenuBtn);
    const speedOption = scope.getByRole('menuitemradio', { name: '1.5x' });
    fireEvent.click(speedOption);

    await act(async () => {
      await new Promise((r) => setTimeout(r, 0));
    });

    expect(scope.getByRole('button', { name: /Playback speed 1\.5x/i })).toBeInTheDocument();
  });
});
