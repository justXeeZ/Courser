import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { ProgressBackupDialog } from '@/components/ProgressBackupDialog';
import { MAX_IMPORT_FILE_BYTES } from '@/lib/materialValidation';
import { ProgressProvider } from '@/store/ProgressProvider';
import { loadProgressState } from '@/store/useProgressStore';

describe('ProgressBackupDialog', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('rejects > 50 MB progress JSON files before calling FileReader.readAsText, resets input value, and shows alert', () => {
    const readAsTextSpy = vi.spyOn(FileReader.prototype, 'readAsText');

    render(
      <ProgressProvider>
        <ProgressBackupDialog open={true} onClose={vi.fn()} />
      </ProgressProvider>
    );

    const closeBtn = screen.getByRole('button', { name: 'Close backup dialog' });
    expect(closeBtn).toHaveClass('max-sm:after:h-[44px]', 'max-sm:after:w-[44px]');

    const fileInput = screen.getByLabelText('Upload progress JSON file') as HTMLInputElement;
    const oversizedFile = new File(['{}'], 'huge-progress.json', { type: 'application/json' });
    Object.defineProperty(oversizedFile, 'size', { value: MAX_IMPORT_FILE_BYTES + 1 });

    fireEvent.change(fileInput, { target: { files: [oversizedFile] } });

    expect(readAsTextSpy).not.toHaveBeenCalled();
    expect(fileInput.value).toBe('');
    expect(screen.getByRole('alert')).toHaveTextContent(/50 MB/i);
  });

  it('reads valid progress JSON file <= 50 MB, hides textarea with Loaded/Remove file UI, and restores progress upon confirmation', async () => {
    render(
      <ProgressProvider>
        <ProgressBackupDialog open={true} onClose={vi.fn()} />
      </ProgressProvider>
    );

    expect(screen.getByText('college-course-progress.json')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^Restore Progress$/i })).toBeDisabled();

    const validBackup = JSON.stringify({
      version: 1,
      statuses: {
        'guide101-quick-start': {
          'guide101-ch1-l1-browsing-bookmarks': 'done',
        },
      },
      bookmarks: ['guide101-quick-start'],
    });

    const closeBtn = screen.getByRole('button', { name: 'Close backup dialog' });
    expect(closeBtn).toHaveClass('max-sm:after:h-[44px]', 'max-sm:after:w-[44px]');

    const fileInput = screen.getByLabelText('Upload progress JSON file') as HTMLInputElement;
    const validFile = new File([validBackup], 'progress-backup.json', {
      type: 'application/json',
    });

    fireEvent.change(fileInput, { target: { files: [validFile] } });

    await waitFor(() => {
      expect(screen.getByText(/Loaded:\s*progress-backup\.json/)).toBeInTheDocument();
    });
    expect(screen.queryByLabelText('Restore from JSON')).not.toBeInTheDocument();
    expect(screen.queryByText(/Browse File/i)).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^Remove file$/i })).toBeInTheDocument();
    expect(document.querySelector('.text-\\[var\\(--accent-purple\\)\\]')).not.toBeNull();
    expect(screen.getByRole('button', { name: /^Restore Progress$/i })).toBeEnabled();

    // Remove file restores Browse File and textarea, and disables Restore Progress again
    fireEvent.click(screen.getByRole('button', { name: /^Remove file$/i }));
    expect(screen.getByLabelText('Restore from JSON')).toBeInTheDocument();
    expect(screen.getByText(/Browse File/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^Restore Progress$/i })).toBeDisabled();

    // Re-upload and restore
    fireEvent.change(screen.getByLabelText('Upload progress JSON file'), {
      target: { files: [validFile] },
    });
    await waitFor(() => {
      expect(screen.getByText(/Loaded:\s*progress-backup\.json/)).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: /^Restore Progress$/i }));
    const confirmDialog = screen.getByRole('dialog', { name: /Restore progress from JSON\?/i });
    expect(confirmDialog).toBeInTheDocument();

    fireEvent.click(within(confirmDialog).getByRole('button', { name: /^Restore Progress$/i }));
    expect(screen.getByRole('status')).toHaveTextContent('Progress restored for all courses.');

    const persisted = loadProgressState(window.localStorage);
    expect(persisted.bookmarks).toEqual(['guide101-quick-start']);
    expect(persisted.statuses['guide101-quick-start']?.['guide101-ch1-l1-browsing-bookmarks']).toBe(
      'done'
    );
  });

  it('restores focus to the "Restore Progress" button when ConfirmDialog is canceled', () => {
    render(
      <ProgressProvider>
        <ProgressBackupDialog open={true} onClose={vi.fn()} />
      </ProgressProvider>
    );

    const textarea = screen.getByLabelText('Restore from JSON');
    fireEvent.change(textarea, {
      target: { value: JSON.stringify({ version: 1, statuses: {}, bookmarks: [] }) },
    });

    const restoreBtn = screen.getByRole('button', { name: /^Restore Progress$/i });
    restoreBtn.focus();
    expect(document.activeElement).toBe(restoreBtn);

    fireEvent.click(restoreBtn);
    const confirmDialog = screen.getByRole('dialog', { name: /Restore progress from JSON\?/i });
    expect(confirmDialog).toBeInTheDocument();

    fireEvent.click(within(confirmDialog).getByText('Cancel'));
    expect(
      screen.queryByRole('dialog', { name: /Restore progress from JSON\?/i })
    ).not.toBeInTheDocument();
    expect(document.activeElement).toBe(restoreBtn);
  });
});
