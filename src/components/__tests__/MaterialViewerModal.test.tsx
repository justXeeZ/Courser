import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MaterialViewerModal } from '@/components/viewer/MaterialViewerModal';
import * as fileStore from '@/lib/fileStore';
import type { StoredFileRecord } from '@/lib/storage/types';
import type { LessonResource } from '@/types/course';

describe('MaterialViewerModal', () => {
  let origCreateObjectURL: typeof URL.createObjectURL;
  let origRevokeObjectURL: typeof URL.revokeObjectURL;
  let createObjectURLSpy: ReturnType<typeof vi.fn>;
  let revokeObjectURLSpy: ReturnType<typeof vi.fn>;
  let anchorClickSpy: ReturnType<typeof vi.spyOn>;
  let clipboardWriteSpy: ReturnType<typeof vi.fn>;

  beforeEach(async () => {
    const ids = await fileStore.listFileIds();
    await Promise.all(ids.map((id) => fileStore.deleteFile(id)));

    origCreateObjectURL = URL.createObjectURL;
    origRevokeObjectURL = URL.revokeObjectURL;
    let count = 0;
    createObjectURLSpy = vi.fn(() => `blob:viewer-${++count}`);
    revokeObjectURLSpy = vi.fn();

    Object.defineProperty(URL, 'createObjectURL', {
      configurable: true,
      writable: true,
      value: createObjectURLSpy,
    });
    Object.defineProperty(URL, 'revokeObjectURL', {
      configurable: true,
      writable: true,
      value: revokeObjectURLSpy,
    });

    anchorClickSpy = vi
      .spyOn(HTMLAnchorElement.prototype, 'click')
      .mockImplementation(() => {});

    clipboardWriteSpy = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText: clipboardWriteSpy },
    });
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    Object.defineProperty(URL, 'createObjectURL', {
      configurable: true,
      writable: true,
      value: origCreateObjectURL,
    });
    Object.defineProperty(URL, 'revokeObjectURL', {
      configurable: true,
      writable: true,
      value: origRevokeObjectURL,
    });
  });

  it('returns null when closed or resource is null, and dismisses via Escape, backdrop, and Close button', () => {
    const onClose = vi.fn();
    const resource: LessonResource = {
      title: 'Syllabus Link',
      kind: 'document',
      url: 'https://example.com/syllabus',
    };

    const { rerender } = render(
      <MaterialViewerModal isOpen={false} resource={resource} onClose={onClose} />
    );
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    rerender(<MaterialViewerModal isOpen resource={null} onClose={onClose} />);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    rerender(<MaterialViewerModal isOpen resource={resource} onClose={onClose} />);
    expect(screen.getByRole('dialog', { name: 'Syllabus Link' })).toBeInTheDocument();

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole('button', { name: 'Close viewer' }));
    expect(onClose).toHaveBeenCalledTimes(2);

    fireEvent.click(screen.getByRole('dialog').parentElement!);
    expect(onClose).toHaveBeenCalledTimes(3);
  });

  it('renders uploaded PDF and revokes blob object URL on close and unmount', async () => {
    const pdfBytes = new TextEncoder().encode('%PDF-1.4');
    await fileStore.putFile(
      'cs101-file-pdf1',
      new Blob([pdfBytes], { type: 'application/pdf' }),
      'notes.pdf',
      'application/pdf'
    );

    const resource: LessonResource = {
      title: 'Lecture Notes PDF',
      kind: 'document',
      file: {
        id: 'cs101-file-pdf1',
        name: 'notes.pdf',
        mimeType: 'application/pdf',
        sizeBytes: pdfBytes.byteLength,
      },
    };

    const { rerender, unmount } = render(
      <MaterialViewerModal isOpen resource={resource} onClose={vi.fn()} />
    );

    const iframe = await screen.findByTitle('Lecture Notes PDF');
    expect(iframe).toHaveAttribute('src', 'blob:viewer-1');
    expect(screen.getByRole('link', { name: /Open in new tab/i })).toHaveAttribute(
      'href',
      'blob:viewer-1'
    );

    rerender(<MaterialViewerModal isOpen={false} resource={resource} onClose={vi.fn()} />);
    expect(revokeObjectURLSpy).toHaveBeenCalledWith('blob:viewer-1');

    rerender(<MaterialViewerModal isOpen resource={resource} onClose={vi.fn()} />);
    await screen.findByTitle('Lecture Notes PDF');
    unmount();
    expect(revokeObjectURLSpy).toHaveBeenCalledWith('blob:viewer-2');
  });

  it('renders uploaded video with MIME fallback, playback speeds, and guarded keyboard shortcuts', async () => {
    const movBytes = new Uint8Array([0, 0, 0, 20, 102, 116, 121, 112]);
    await fileStore.putFile(
      'cs101-file-vid1',
      new Blob([movBytes]),
      'lecture.mov',
      ''
    );

    const resource: LessonResource = {
      title: 'Recorded Lecture',
      kind: 'video',
      file: {
        id: 'cs101-file-vid1',
        name: 'lecture.mov',
        mimeType: '',
        sizeBytes: movBytes.byteLength,
      },
    };

    render(<MaterialViewerModal isOpen resource={resource} onClose={vi.fn()} />);

    await waitFor(() => {
      expect(document.querySelector('video')).not.toBeNull();
    });
    const video = document.querySelector('video') as HTMLVideoElement;
    expect(video).toHaveAttribute('src', 'blob:viewer-1');
    expect(createObjectURLSpy.mock.calls[0][0].type).toBe('video/quicktime');

    const playSpy = vi.spyOn(video, 'play').mockResolvedValue(undefined);
    const pauseSpy = vi.spyOn(video, 'pause').mockImplementation(() => {});
    Object.defineProperty(video, 'duration', { configurable: true, value: 100 });
    Object.defineProperty(video, 'paused', { configurable: true, value: true });

    // Speed menu
    const speedTrigger = screen.getByRole('button', { name: /Playback speed/i });
    fireEvent.click(speedTrigger);
    const speed15 = screen.getByRole('menuitemradio', { name: '1.5x' });
    fireEvent.click(speed15);
    expect(screen.getByRole('button', { name: /Playback speed 1\.5x/i })).toBeInTheDocument();
    expect(video.playbackRate).toBe(1.5);

    // Space plays when target is not a button
    fireEvent.keyDown(window, { key: ' ' });
    expect(playSpy).toHaveBeenCalledTimes(1);

    // Space is ignored when focused on a button
    fireEvent.keyDown(screen.getByRole('button', { name: /Playback speed/i }), { key: ' ' });
    expect(playSpy).toHaveBeenCalledTimes(1);
    expect(pauseSpy).not.toHaveBeenCalled();

    // ArrowRight / ArrowLeft seek +/- 5s
    fireEvent.keyDown(window, { key: 'ArrowRight' });
    expect(video.currentTime).toBe(5);
    fireEvent.keyDown(window, { key: 'ArrowLeft' });
    expect(video.currentTime).toBe(0);

    // M toggles mute
    expect(video.muted).toBe(false);
    fireEvent.keyDown(window, { key: 'm' });
    expect(video.muted).toBe(true);

    // F toggles fullscreen CSS fallback
    fireEvent.keyDown(window, { key: 'f' });
    expect(screen.getAllByRole('button', { name: 'Exit fullscreen' }).length).toBeGreaterThan(0);
  });

  it('renders uploaded audio and zoomable images', async () => {
    const audioBytes = new Uint8Array([1, 2, 3, 4]);
    await fileStore.putFile(
      'cs101-file-aud1',
      new Blob([audioBytes], { type: 'audio/mp4' }),
      'podcast.m4a',
      'audio/mp4'
    );

    const audioResource: LessonResource = {
      title: 'Audio Episode',
      kind: 'video',
      file: {
        id: 'cs101-file-aud1',
        name: 'podcast.m4a',
        mimeType: 'audio/mp4',
        sizeBytes: audioBytes.byteLength,
      },
    };

    const { rerender } = render(
      <MaterialViewerModal isOpen resource={audioResource} onClose={vi.fn()} />
    );

    await waitFor(() => {
      expect(document.querySelector('audio')).toHaveAttribute('src', 'blob:viewer-1');
    });
    const audio = document.querySelector('audio') as HTMLAudioElement;
    const audioPlaySpy = vi.spyOn(audio, 'play').mockResolvedValue(undefined);
    Object.defineProperty(audio, 'duration', { configurable: true, value: 60 });
    Object.defineProperty(audio, 'paused', { configurable: true, value: true });

    fireEvent.keyDown(window, { key: ' ' });
    expect(audioPlaySpy).toHaveBeenCalledTimes(1);
    fireEvent.keyDown(window, { key: 'ArrowRight' });
    expect(audio.currentTime).toBe(5);
    fireEvent.keyDown(window, { key: 'm' });
    expect(audio.muted).toBe(true);
    fireEvent.keyDown(window, { key: 'f' });
    expect(screen.queryByRole('button', { name: 'Exit fullscreen' })).not.toBeInTheDocument();

    const imgBytes = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 1]);
    await fileStore.putFile(
      'cs101-file-img1',
      new Blob([imgBytes], { type: 'image/png' }),
      'architecture.png',
      'image/png'
    );

    rerender(
      <MaterialViewerModal
        isOpen
        resource={{
          title: 'Architecture Diagram',
          kind: 'slides',
          file: {
            id: 'cs101-file-img1',
            name: 'architecture.png',
            mimeType: 'image/png',
            sizeBytes: imgBytes.byteLength,
          },
        }}
        onClose={vi.fn()}
      />
    );

    const img = await screen.findByAltText('Architecture Diagram');
    expect(img).toHaveAttribute('src', 'blob:viewer-2');
    expect(screen.getByTestId('image-zoom-readout')).toHaveTextContent('Fit');

    fireEvent.click(screen.getByRole('button', { name: 'Zoom in' }));
    expect(screen.getByTestId('image-zoom-readout')).toHaveTextContent('125%');
    expect(img).toHaveStyle({ width: '125%' });

    fireEvent.click(screen.getByRole('button', { name: '100%' }));
    expect(screen.getByTestId('image-zoom-readout')).toHaveTextContent('100%');

    fireEvent.click(screen.getByRole('button', { name: 'Zoom out' }));
    expect(screen.getByTestId('image-zoom-readout')).toHaveTextContent('75%');

    fireEvent.click(screen.getByRole('button', { name: 'Fit' }));
    expect(screen.getByTestId('image-zoom-readout')).toHaveTextContent('Fit');
  });

  it('renders UTF-8 text/code via FileReader fallback with line numbers, wrap toggle, and copy', async () => {
    const code = 'def hello():\n    return "<script>safe</script>"\nprint(hello())';
    const blob = new Blob([code], { type: 'text/x-python' });
    await fileStore.putFile('cs101-file-py1', blob, 'hello.py', 'text/x-python');

    render(
      <MaterialViewerModal
        isOpen
        resource={{
          title: 'Python Starter',
          kind: 'lab',
          file: {
            id: 'cs101-file-py1',
            name: 'hello.py',
            mimeType: 'text/x-python',
            sizeBytes: blob.size,
          },
        }}
        onClose={vi.fn()}
      />
    );

    expect(await screen.findByText('3 lines')).toBeInTheDocument();
    expect(
      screen.getByText((_, el) => el?.tagName === 'SPAN' && el.textContent === 'def hello():')
    ).toBeInTheDocument();
    expect(screen.getByText('def').className).toContain('text-[var(--syntax-keyword)]');
    expect(screen.getByText('1')).toBeInTheDocument();
    expect(screen.getByText('2')).toBeInTheDocument();
    expect(screen.getByText('3')).toBeInTheDocument();
    expect(document.querySelector('script')).toBeNull();
    expect(createObjectURLSpy.mock.calls[0][0].type).toBe('text/plain;charset=utf-8');

    const wrapBtn = screen.getByRole('button', { name: 'Wrap' });
    expect(wrapBtn).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(wrapBtn);
    expect(wrapBtn).toHaveAttribute('aria-pressed', 'false');

    fireEvent.click(screen.getByRole('button', { name: 'Copy' }));
    expect(clipboardWriteSpy).toHaveBeenCalledWith(code);
    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Copied' })).toBeInTheDocument();
    });
  });

  it('shows download card for unsupported binaries and blocked .svg without inline preview', async () => {
    const svgBytes = new TextEncoder().encode('<svg onload="alert(1)"></svg>');
    await fileStore.putFile(
      'cs101-file-svg1',
      new Blob([svgBytes], { type: 'image/svg+xml' }),
      'diagram.svg',
      'image/svg+xml'
    );

    const { rerender } = render(
      <MaterialViewerModal
        isOpen
        resource={{
          title: 'Vector File',
          kind: 'document',
          file: {
            id: 'cs101-file-svg1',
            name: 'diagram.svg',
            mimeType: 'image/svg+xml',
            sizeBytes: svgBytes.byteLength,
          },
        }}
        onClose={vi.fn()}
      />
    );

    expect(
      await screen.findByText(/In-app preview is not available for this file format/i)
    ).toBeInTheDocument();
    expect(document.querySelector('img')).toBeNull();
    expect(document.querySelector('iframe')).toBeNull();

    const pptxBytes = new Uint8Array([80, 75, 3, 4]);
    await fileStore.putFile(
      'cs101-file-ppt1',
      new Blob([pptxBytes], {
        type: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
      }),
      'slides.pptx',
      'application/vnd.openxmlformats-officedocument.presentationml.presentation'
    );

    rerender(
      <MaterialViewerModal
        isOpen
        resource={{
          title: 'Deck',
          kind: 'slides',
          file: {
            id: 'cs101-file-ppt1',
            name: 'slides.pptx',
            mimeType: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
            sizeBytes: pptxBytes.byteLength,
          },
        }}
        onClose={vi.fn()}
      />
    );

    expect(await screen.findByText('slides.pptx')).toBeInTheDocument();
    fireEvent.click(screen.getAllByRole('button', { name: 'Download' })[0]);
    expect(anchorClickSpy).toHaveBeenCalledTimes(1);
  });

  it('handles missing files and prevents leaked URLs during async getFile race conditions', async () => {
    let resolveDeferred!: (rec: StoredFileRecord | undefined) => void;
    const deferred = new Promise<StoredFileRecord | undefined>((res) => {
      resolveDeferred = res;
    });
    const getFileSpy = vi.spyOn(fileStore, 'getFile').mockReturnValueOnce(deferred);

    const resourceA: LessonResource = {
      title: 'Slow PDF',
      kind: 'document',
      file: {
        id: 'cs101-file-slow',
        name: 'slow.pdf',
        mimeType: 'application/pdf',
        sizeBytes: 10,
      },
    };

    const { rerender } = render(
      <MaterialViewerModal isOpen resource={resourceA} onClose={vi.fn()} />
    );
    expect(screen.getByRole('status')).toHaveTextContent('Loading file...');

    // Close before deferred resolves
    rerender(<MaterialViewerModal isOpen={false} resource={resourceA} onClose={vi.fn()} />);
    resolveDeferred({
      id: 'cs101-file-slow',
      name: 'slow.pdf',
      mimeType: 'application/pdf',
      sizeBytes: 10,
      blob: new Blob(['%PDF'], { type: 'application/pdf' }),
      createdAt: Date.now(),
    });
    await Promise.resolve();
    expect(createObjectURLSpy).not.toHaveBeenCalled();

    // Missing file renders alert
    getFileSpy.mockRestore();
    rerender(
      <MaterialViewerModal
        isOpen
        resource={{
          title: 'Missing PDF',
          kind: 'document',
          file: {
            id: 'cs101-file-missing',
            name: 'missing.pdf',
            mimeType: 'application/pdf',
            sizeBytes: 10,
          },
        }}
        onClose={vi.fn()}
      />
    );

    expect(await screen.findByRole('alert')).toHaveTextContent(
      /could not be found in local browser storage/i
    );
  });

  it('renders embeddable links, fallback cards for non-embeddable links, and blocks unsafe URLs', () => {
    const { rerender } = render(
      <MaterialViewerModal
        isOpen
        resource={{
          title: 'Lecture Video',
          kind: 'video',
          url: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
        }}
        onClose={vi.fn()}
      />
    );

    const ytIframe = screen.getByTitle('Lecture Video');
    expect(ytIframe).toHaveAttribute(
      'src',
      'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ'
    );
    expect(screen.getByText('Loading preview...')).toBeInTheDocument();
    fireEvent.load(ytIframe);
    expect(screen.queryByText('Loading preview...')).not.toBeInTheDocument();

    // Non-embeddable OneDrive share link
    rerender(
      <MaterialViewerModal
        isOpen
        resource={{
          title: 'OneDrive Handout',
          kind: 'document',
          url: 'https://1drv.ms/w/s!AbCdEf',
        }}
        onClose={vi.fn()}
      />
    );
    expect(document.querySelector('iframe')).toBeNull();
    expect(screen.getByText(/cannot be embedded directly/i)).toBeInTheDocument();
    const openLinks = screen.getAllByRole('link', { name: /Open in new tab/i });
    expect(openLinks[0]).toHaveAttribute('rel', 'noopener noreferrer');

    // General external webpage no longer renders inside an iframe (R2)
    rerender(
      <MaterialViewerModal
        isOpen
        resource={{
          title: 'Notion Notes',
          kind: 'document',
          url: 'https://www.notion.so/course-notes-123',
        }}
        onClose={vi.fn()}
      />
    );
    expect(document.querySelector('iframe')).toBeNull();
    expect(screen.queryByTestId('external-embed-header-warning')).not.toBeInTheDocument();
    expect(screen.getByText(/cannot be embedded directly/i)).toBeInTheDocument();

    // Unsafe javascript: URL
    rerender(
      <MaterialViewerModal
        isOpen
        resource={{
          title: 'Bad Link',
          kind: 'document',
          url: 'javascript:alert(1)',
        }}
        onClose={vi.fn()}
      />
    );
    expect(screen.getByRole('alert')).toHaveTextContent(/Unsafe or unsupported URL/i);
    expect(document.querySelector('a')).toBeNull();
    expect(document.querySelector('iframe')).toBeNull();
  });

  it('hardens PDF iframes with sandbox="allow-downloads", forces application/pdf MIME, sets referrerPolicy on images, restricts allow= on Drive/OneDrive, and blocks .xml/.mhtml/image/svg inline', async () => {
    const createdBlobs: Blob[] = [];
    createObjectURLSpy.mockImplementation((obj: Blob | MediaSource) => {
      if (obj instanceof Blob) createdBlobs.push(obj);
      return `blob:hardened-${createdBlobs.length}`;
    });

    // 1. Uploaded PDF stored with text/html MIME is forced to application/pdf and rendered with sandbox="allow-downloads"
    await fileStore.putFile(
      'cs101-file-pdfhard1',
      new Blob(['%PDF-1.4'], { type: 'text/html' }),
      'handout.pdf',
      'application/pdf'
    );

    const { rerender } = render(
      <MaterialViewerModal
        isOpen
        resource={{
          title: 'Hardened PDF',
          kind: 'document',
          file: {
            id: 'cs101-file-pdfhard1',
            name: 'handout.pdf',
            mimeType: 'application/pdf',
            sizeBytes: 8,
          },
        }}
        onClose={vi.fn()}
      />
    );

    const blobPdfIframe = await screen.findByTitle('Hardened PDF');
    expect(blobPdfIframe).toHaveAttribute('sandbox', 'allow-downloads');
    expect(createdBlobs.some((b) => b.type === 'application/pdf')).toBe(true);
    expect(screen.getAllByRole('link', { name: /Open in new tab/i })).toHaveLength(1);
    expect(screen.getAllByRole('button', { name: /Download/i })).toHaveLength(1);

    // 2. External direct-pdf has sandbox="allow-downloads" and referrerPolicy="no-referrer"
    rerender(
      <MaterialViewerModal
        isOpen
        resource={{
          title: 'External PDF',
          kind: 'slides',
          url: 'https://example.com/slides.pdf',
        }}
        onClose={vi.fn()}
      />
    );
    const directPdfIframe = screen.getByTitle('External PDF');
    expect(directPdfIframe).toHaveAttribute('sandbox', 'allow-downloads');
    expect(directPdfIframe).toHaveAttribute('referrerpolicy', 'no-referrer');

    // 3. Direct external image uses referrerPolicy="no-referrer"
    rerender(
      <MaterialViewerModal
        isOpen
        resource={{
          title: 'Diagram Image',
          kind: 'document',
          url: 'https://example.com/diagram.png',
        }}
        onClose={vi.fn()}
      />
    );
    const extImg = screen.getByAltText('Diagram Image');
    expect(extImg).toHaveAttribute('referrerpolicy', 'no-referrer');

    // 4. YouTube retains allow= & allowFullScreen; Google Drive preview omits allow= & allowFullScreen
    rerender(
      <MaterialViewerModal
        isOpen
        resource={{
          title: 'YT Lecture',
          kind: 'video',
          url: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
        }}
        onClose={vi.fn()}
      />
    );
    const ytFrame = screen.getByTitle('YT Lecture');
    expect(ytFrame.getAttribute('allow')).toContain('autoplay');
    expect(ytFrame).toHaveAttribute('allowfullscreen');

    rerender(
      <MaterialViewerModal
        isOpen
        resource={{
          title: 'Drive Doc',
          kind: 'document',
          url: 'https://drive.google.com/file/d/abc123XYZ/view',
        }}
        onClose={vi.fn()}
      />
    );
    const driveFrame = screen.getByTitle('Drive Doc');
    expect(driveFrame).not.toHaveAttribute('allow');
    expect(driveFrame).not.toHaveAttribute('allowfullscreen');

    // 5. XML / image/svg stored files fall back to download-only
    await fileStore.putFile(
      'cs101-file-xmlhard1',
      new Blob(['<xml/>'], { type: 'application/xml' }),
      'feed.xml',
      'application/xml'
    );
    rerender(
      <MaterialViewerModal
        isOpen
        resource={{
          title: 'XML Feed',
          kind: 'document',
          file: {
            id: 'cs101-file-xmlhard1',
            name: 'feed.xml',
            mimeType: 'application/xml',
            sizeBytes: 6,
          },
        }}
        onClose={vi.fn()}
      />
    );
    expect(await screen.findByText(/In-app preview is not available for this file format/i)).toBeInTheDocument();
  });

  it('focuses dialog container on open, exits CSS fullscreen before closing on Escape, and renders exact External Link copy', () => {
    const onClose = vi.fn();
    render(
      <MaterialViewerModal
        isOpen
        resource={{
          title: 'External Site',
          kind: 'document',
          url: 'https://example.com/article',
        }}
        onClose={onClose}
      />
    );

    const dialog = screen.getByRole('dialog', { name: 'External Site' });
    expect(dialog).toHaveFocus();
    expect(
      screen.getByText('This External Link cannot be embedded directly inside the app.')
    ).toBeInTheDocument();

    // Compact header buttons carry 44px mobile touch targets
    expect(screen.getByRole('button', { name: 'Enter fullscreen' }).className).toContain(
      'max-sm:after:h-[44px]'
    );
    expect(screen.getByRole('button', { name: 'Close viewer' }).className).toContain(
      'max-sm:after:h-[44px]'
    );
    expect(screen.getAllByRole('link', { name: 'Open in new tab' })[0].className).toContain(
      'max-sm:after:h-[44px]'
    );

    // Enter CSS fullscreen -> first Escape exits fullscreen, second Escape closes modal
    fireEvent.click(screen.getByRole('button', { name: 'Enter fullscreen' }));
    expect(dialog.className).toContain('!rounded-none');
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(onClose).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'Enter fullscreen' })).toBeInTheDocument();

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('ignores video shortcuts in select/contentEditable targets, preserves bg-black on video & embeds, and uses info/purple CSS tokens', async () => {
    const videoBytes = new Uint8Array([0, 0, 0, 20, 102, 116, 121, 112]);
    await fileStore.putFile(
      'cs101-file-vid-tokens',
      new Blob([videoBytes], { type: 'video/mp4' }),
      'clip.mp4',
      'video/mp4'
    );

    const { rerender } = render(
      <MaterialViewerModal
        isOpen
        resource={{
          title: 'Video Clip',
          kind: 'video',
          file: {
            id: 'cs101-file-vid-tokens',
            name: 'clip.mp4',
            mimeType: 'video/mp4',
            sizeBytes: videoBytes.byteLength,
          },
        }}
        onClose={vi.fn()}
      />
    );

    await waitFor(() => {
      expect(document.querySelector('video')).not.toBeNull();
    });
    const video = document.querySelector('video') as HTMLVideoElement;
    expect(video.className).toContain('bg-black');

    const playSpy = vi.spyOn(video, 'play').mockResolvedValue(undefined);
    const select = document.createElement('select');
    const editable = document.createElement('div');
    editable.contentEditable = 'true';
    document.body.append(select, editable);

    fireEvent.keyDown(select, { key: ' ' });
    fireEvent.keyDown(editable, { key: 'ArrowRight' });
    expect(playSpy).not.toHaveBeenCalled();
    expect(video.currentTime).toBe(0);
    select.remove();
    editable.remove();

    // Audio circle uses --accent-purple-* tokens
    const audioBytes = new Uint8Array([1, 2, 3, 4]);
    await fileStore.putFile(
      'cs101-file-aud-tokens',
      new Blob([audioBytes], { type: 'audio/mpeg' }),
      'track.mp3',
      'audio/mpeg'
    );
    rerender(
      <MaterialViewerModal
        isOpen
        resource={{
          title: 'Audio Track',
          kind: 'video',
          file: {
            id: 'cs101-file-aud-tokens',
            name: 'track.mp3',
            mimeType: 'audio/mpeg',
            sizeBytes: audioBytes.byteLength,
          },
        }}
        onClose={vi.fn()}
      />
    );
    await waitFor(() => {
      expect(document.querySelector('audio')).not.toBeNull();
    });
    expect(document.querySelector('.bg-\\[var\\(--accent-purple-soft-bg\\)\\]')).not.toBeNull();

    // Text viewer resets Copied state on resource change and uses --status-info-* on active Wrap
    const textBlobA = new Blob(['line 1'], { type: 'text/plain' });
    const textBlobB = new Blob(['line 2'], { type: 'text/plain' });
    await fileStore.putFile('cs101-file-txt-a', textBlobA, 'a.txt', 'text/plain');
    await fileStore.putFile('cs101-file-txt-b', textBlobB, 'b.txt', 'text/plain');

    rerender(
      <MaterialViewerModal
        isOpen
        resource={{
          title: 'Text A',
          kind: 'document',
          file: {
            id: 'cs101-file-txt-a',
            name: 'a.txt',
            mimeType: 'text/plain',
            sizeBytes: textBlobA.size,
          },
        }}
        onClose={vi.fn()}
      />
    );

    const wrapBtn = await screen.findByRole('button', { name: 'Wrap' });
    expect(wrapBtn.className).toContain('!bg-[var(--status-info-bg)]');
    expect(wrapBtn.className).toContain('!border-[var(--status-info-border)]');
    expect(wrapBtn.className).toContain('!text-[var(--status-info-text)]');

    fireEvent.click(screen.getByRole('button', { name: 'Copy' }));
    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Copied' })).toBeInTheDocument();
    });

    rerender(
      <MaterialViewerModal
        isOpen
        resource={{
          title: 'Text B',
          kind: 'document',
          file: {
            id: 'cs101-file-txt-b',
            name: 'b.txt',
            mimeType: 'text/plain',
            sizeBytes: textBlobB.size,
          },
        }}
        onClose={vi.fn()}
      />
    );
    await screen.findByText('line 2');
    expect(screen.getByRole('button', { name: 'Copy' })).toBeInTheDocument();

    // YouTube embed preserves bg-black letterbox
    rerender(
      <MaterialViewerModal
        isOpen
        resource={{
          title: 'YouTube Video',
          kind: 'video',
          url: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
        }}
        onClose={vi.fn()}
      />
    );
    expect(screen.getByTitle('YouTube Video').className).toContain('bg-black');
  });

  it('exits native fullscreen on Escape without calling onClose when document.fullscreenElement is non-null', () => {
    const onClose = vi.fn();
    const origFullscreenDescriptor = Object.getOwnPropertyDescriptor(document, 'fullscreenElement');
    const origExitFullscreen = document.exitFullscreen;
    const exitFullscreenMock = vi.fn().mockResolvedValue(undefined);

    const videoPlaceholder = document.createElement('div');
    Object.defineProperty(document, 'fullscreenElement', {
      configurable: true,
      get: () => videoPlaceholder,
    });
    Object.defineProperty(document, 'exitFullscreen', {
      configurable: true,
      writable: true,
      value: exitFullscreenMock,
    });

    try {
      render(
        <MaterialViewerModal
          isOpen
          resource={{
            title: 'Fullscreen Video',
            kind: 'video',
            url: 'https://example.com/lecture.mp4',
          }}
          onClose={onClose}
        />
      );

      fireEvent.keyDown(window, { key: 'Escape' });
      expect(exitFullscreenMock).toHaveBeenCalledTimes(1);
      expect(onClose).not.toHaveBeenCalled();
    } finally {
      if (origFullscreenDescriptor) {
        Object.defineProperty(document, 'fullscreenElement', origFullscreenDescriptor);
      } else {
        Reflect.deleteProperty(document, 'fullscreenElement');
      }
      Object.defineProperty(document, 'exitFullscreen', {
        configurable: true,
        writable: true,
        value: origExitFullscreen,
      });
    }
  });
});
