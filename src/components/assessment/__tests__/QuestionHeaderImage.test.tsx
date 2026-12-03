import { render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { QuestionHeaderImage } from '@/components/assessment/QuestionHeaderImage';
import * as fileStore from '@/lib/fileStore';
import { deleteFile, putFile } from '@/lib/fileStore';

describe('QuestionHeaderImage', () => {
  const createdIds: string[] = [];

  afterEach(async () => {
    vi.restoreAllMocks();
    for (const id of createdIds) {
      await deleteFile(id).catch(() => {});
    }
    createdIds.length = 0;
  });

  it('loads IndexedDB imageFile, renders objectUrl, and revokes on id change and unmount', async () => {
    const id1 = 'qimg-test-1';
    const id2 = 'qimg-test-2';
    createdIds.push(id1, id2);
    await putFile(id1, new Blob(['img1'], { type: 'image/png' }), 'diagram1.png', 'image/png');
    await putFile(id2, new Blob(['img2'], { type: 'image/png' }), 'diagram2.png', 'image/png');

    let seq = 0;
    const createSpy = vi
      .spyOn(URL, 'createObjectURL')
      .mockImplementation(() => `blob:qimg-${++seq}`);
    const revokeSpy = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});

    const { rerender, unmount } = render(
      <QuestionHeaderImage
        imageFile={{ id: id1, name: 'diagram1.png', mimeType: 'image/png', sizeBytes: 4 }}
        loadingText="Loading preview..."
      />
    );

    expect(screen.getByText('Loading preview...')).toBeInTheDocument();

    const img1 = await screen.findByRole('img', { name: 'diagram1.png' });
    expect(img1).toHaveAttribute('src', 'blob:qimg-1');
    expect(createSpy).toHaveBeenCalledTimes(1);

    rerender(
      <QuestionHeaderImage
        imageFile={{ id: id2, name: 'diagram2.png', mimeType: 'image/png', sizeBytes: 4 }}
      />
    );

    await waitFor(() => {
      expect(revokeSpy).toHaveBeenCalledWith('blob:qimg-1');
    });
    const img2 = await screen.findByRole('img', { name: 'diagram2.png' });
    expect(img2).toHaveAttribute('src', 'blob:qimg-2');

    unmount();
    expect(revokeSpy).toHaveBeenCalledWith('blob:qimg-2');
  });

  it('shows warning message when imageFile is missing from IndexedDB', async () => {
    render(
      <QuestionHeaderImage
        imageFile={{ id: 'missing-id', name: 'lost.png', mimeType: 'image/png', sizeBytes: 10 }}
      />
    );

    const warning = await screen.findByText(/lost\.png.*unavailable in local storage/i);
    expect(warning).toHaveClass('text-[var(--status-warning-text)]');
  });

  it('shows warning immediately when imageFile.id is empty and when getFile rejects', async () => {
    render(
      <QuestionHeaderImage
        imageFile={{ id: '', name: 'broken.png', mimeType: 'image/png', sizeBytes: 0 }}
        loadingText="Loading image..."
      />
    );

    expect(screen.queryByText('Loading image...')).not.toBeInTheDocument();
    const emptyIdWarning = screen.getByText(/broken\.png.*unavailable in local storage/i);
    expect(emptyIdWarning).toHaveClass('text-[var(--status-warning-text)]');

    vi.spyOn(fileStore, 'getFile').mockRejectedValueOnce(new Error('IndexedDB unavailable'));
    render(
      <QuestionHeaderImage
        imageFile={{ id: 'err-id', name: 'errored.png', mimeType: 'image/png', sizeBytes: 10 }}
      />
    );

    const rejectedWarning = await screen.findByText(/errored\.png.*unavailable in local storage/i);
    expect(rejectedWarning).toHaveClass('text-[var(--status-warning-text)]');
  });

  it('renders safe http/https imageUrl with referrerPolicy="no-referrer" and blocks unsafe schemes', () => {
    const { rerender, container } = render(
      <QuestionHeaderImage
        imageUrl="  https://example.com/chart.png  "
        altFallback="Question header"
        maxHeightClass="max-h-48"
      />
    );

    const img = screen.getByRole('img', { name: 'Question header' });
    expect(img).toHaveAttribute('src', 'https://example.com/chart.png');
    expect(img).toHaveAttribute('referrerpolicy', 'no-referrer');
    expect(img).toHaveClass('max-h-48', 'border-[var(--border-subtle)]');

    rerender(<QuestionHeaderImage imageUrl="javascript:alert(1)" />);
    expect(container.firstChild).toBeNull();

    rerender(<QuestionHeaderImage imageUrl="data:image/svg+xml,<svg/>" />);
    expect(container.firstChild).toBeNull();
  });
});
