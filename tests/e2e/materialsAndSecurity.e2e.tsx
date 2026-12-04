import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MaterialList } from '@/components/MaterialList';
import type { LessonResource } from '@/types/course';
import {
  installBrowserMocks,
  makeManyLinesText,
  makeSyntheticFile,
  readIdbFileRecords,
  renderApp,
  resetBrowserState,
  STORAGE_KEYS,
  type BrowserMocksHandle,
} from './helpers/appHarness';
import { buildValidCourseExportPayload } from './helpers/fixtures';

function seedCatalogWithCustomResources(
  resources: LessonResource[],
  options?: { slug?: string; code?: string; title?: string }
): { slug: string; lessonId: string } {
  const envelope = buildValidCourseExportPayload({
    slug: options?.slug ?? 'a3-custom-materials-course',
    code: options?.code ?? 'MAT301',
    title: options?.title ?? 'Materials & Security Test Course',
  });
  const course = envelope.course;
  course.chapters[0].lessons[0].resources = resources;

  window.localStorage.setItem(
    STORAGE_KEYS.catalog,
    JSON.stringify({ version: 2, courses: [course] })
  );

  return {
    slug: course.slug,
    lessonId: course.chapters[0].lessons[0].id,
  };
}

async function getLessonMaterialsSection(): Promise<HTMLElement> {
  const heading = await screen.findByRole(
    'heading',
    { name: /Course Materials/i },
    { timeout: 5000 }
  );
  const headerRow = heading.parentElement;
  const section = headerRow?.parentElement;
  if (!section) {
    throw new Error('Could not locate Lesson MaterialsEditor container.');
  }
  return section;
}

async function uploadFileInNextMaterialRow(file: File): Promise<void> {
  const section = await getLessonMaterialsSection();
  fireEvent.click(within(section).getByRole('button', { name: /Add Material/i }));
  const uploadModeButtons = within(section).getAllByRole('button', { name: 'Upload' });
  fireEvent.click(uploadModeButtons[uploadModeButtons.length - 1]);
  const fileInput = within(section).getByLabelText('Upload material file');
  fireEvent.change(fileInput, { target: { files: [file] } });
}

async function findLeavingAppDialog(): Promise<HTMLElement> {
  let found: HTMLElement | undefined;
  await waitFor(() => {
    const dialogs = screen.getAllByRole('dialog');
    found = dialogs.find((d) =>
      Boolean(within(d).queryByRole('button', { name: /Open in new tab/i }))
    );
    expect(found).toBeDefined();
  });
  return found!;
}

describe('Area A3 — Tier 1: Material Viewer, R2 Leaving-App Modal & Uploads', () => {
  let mocks: BrowserMocksHandle;

  beforeEach(async () => {
    await resetBrowserState();
    mocks = installBrowserMocks({ innerWidth: 1280 });
  });

  afterEach(async () => {
    mocks.restore();
    await resetBrowserState();
  });

  it('renders supported YouTube, audio, Vimeo, Google Drive, OneDrive, direct MP4, and direct image embeds in MaterialViewerModal', async () => {
    const demoView = renderApp(
      '/course/demo201-feature-showcase?lesson=demo201-ch1-l1-course-overview-tree-structure'
    );

    const lessonDrawer = await screen.findByRole(
      'dialog',
      { name: 'Course Overview & Tree Structure' },
      { timeout: 5000 }
    );
    await waitFor(() => {
      expect(lessonDrawer.contains(document.activeElement)).toBe(true);
    });
    const ytButton = within(lessonDrawer).getByRole('button', {
      name: /Course Intro Walkthrough Video/i,
    });
    fireEvent.click(ytButton);

    const ytDialog = await screen.findByRole(
      'dialog',
      {
        name: /Course Intro Walkthrough Video/i,
      },
      { timeout: 5000 }
    );
    const ytIframe = within(ytDialog).getByTitle('Course Intro Walkthrough Video');
    expect(ytIframe).toHaveAttribute(
      'src',
      'https://www.youtube-nocookie.com/embed/ZA-tUyM_y7s'
    );
    expect(ytIframe).toHaveAttribute('referrerpolicy', 'no-referrer');
    expect(ytIframe.getAttribute('allow') ?? '').toContain('accelerometer');
    expect(ytIframe.getAttribute('allow') ?? '').toContain('autoplay');

    fireEvent.click(within(ytDialog).getByRole('button', { name: 'Close viewer' }));

    const audioButton = screen.getByRole('button', {
      name: /Episode 01 Audio Summary: Big-O Intuition/i,
    });
    fireEvent.click(audioButton);

    const audioDialog = await screen.findByRole(
      'dialog',
      {
        name: /Episode 01 Audio Summary: Big-O Intuition/i,
      },
      { timeout: 5000 }
    );
    const audioEl = audioDialog.querySelector('audio');
    expect(audioEl).not.toBeNull();
    expect(audioEl).not.toHaveAttribute('controls');
    expect(within(audioDialog).getByRole('slider', { name: 'Seek' })).toBeInTheDocument();
    expect(audioEl).toHaveAttribute(
      'src',
      'https://interactive-examples.mdn.mozilla.net/media/cc0-audio/t-rex-roar.mp3'
    );

    demoView.unmount();
    await resetBrowserState();
    mocks.restore();
    mocks = installBrowserMocks({ innerWidth: 1280 });

    const { slug, lessonId } = seedCatalogWithCustomResources([
      {
        title: 'Vimeo Lecture',
        kind: 'video',
        url: 'https://vimeo.com/76979871',
      },
      {
        title: 'Drive Handout',
        kind: 'document',
        url: 'https://drive.google.com/file/d/abc123XYZ/view',
      },
      {
        title: 'OneDrive Deck',
        kind: 'slides',
        url: 'https://onedrive.live.com/embed?resid=123&authkey=456',
      },
      {
        title: 'Direct MP4 Recording',
        kind: 'video',
        url: 'https://example.edu/lecture.mp4',
      },
      {
        title: 'Direct Architecture PNG',
        kind: 'slides',
        url: 'https://example.edu/diagram.png',
      },
    ]);

    renderApp(`/course/${slug}?lesson=${lessonId}`);

    // Vimeo
    fireEvent.click(
      await screen.findByRole('button', { name: /Vimeo Lecture/i }, { timeout: 5000 })
    );
    const vimeoDialog = await screen.findByRole('dialog', { name: /Vimeo Lecture/i }, { timeout: 5000 });
    const vimeoIframe = within(vimeoDialog).getByTitle('Vimeo Lecture');
    expect(vimeoIframe).toHaveAttribute(
      'src',
      'https://player.vimeo.com/video/76979871?dnt=1'
    );
    expect(vimeoIframe).toHaveAttribute('referrerpolicy', 'no-referrer');
    expect(vimeoIframe.getAttribute('allow') ?? '').toContain('accelerometer');
    fireEvent.click(within(vimeoDialog).getByRole('button', { name: 'Close viewer' }));

    // Embeddable Google Drive
    fireEvent.click(screen.getByRole('button', { name: /Drive Handout/i }));
    const driveDialog = await screen.findByRole('dialog', { name: /Drive Handout/i });
    const driveIframe = within(driveDialog).getByTitle('Drive Handout');
    expect(driveIframe).toHaveAttribute(
      'src',
      'https://drive.google.com/file/d/abc123XYZ/preview'
    );
    expect(driveIframe).toHaveAttribute('referrerpolicy', 'no-referrer');
    fireEvent.click(within(driveDialog).getByRole('button', { name: 'Close viewer' }));

    // Embeddable OneDrive
    fireEvent.click(screen.getByRole('button', { name: /OneDrive Deck/i }));
    const oneDriveDialog = await screen.findByRole('dialog', { name: /OneDrive Deck/i });
    const oneDriveIframe = within(oneDriveDialog).getByTitle('OneDrive Deck');
    expect(oneDriveIframe).toHaveAttribute(
      'src',
      'https://onedrive.live.com/embed?resid=123&authkey=456'
    );
    expect(oneDriveIframe).toHaveAttribute('referrerpolicy', 'no-referrer');
    fireEvent.click(within(oneDriveDialog).getByRole('button', { name: 'Close viewer' }));

    // Direct MP4
    fireEvent.click(screen.getByRole('button', { name: /Direct MP4 Recording/i }));
    const mp4Dialog = await screen.findByRole('dialog', {
      name: /Direct MP4 Recording/i,
    });
    const videoEl = mp4Dialog.querySelector('video');
    expect(videoEl).not.toBeNull();
    expect(videoEl).not.toHaveAttribute('controls');
    expect(videoEl).toHaveAttribute('src', 'https://example.edu/lecture.mp4');
    fireEvent.click(within(mp4Dialog).getByRole('button', { name: /Playback speed/i }));
    expect(within(mp4Dialog).getByRole('menuitemradio', { name: '1.5x' })).toBeInTheDocument();
    fireEvent.click(within(mp4Dialog).getByRole('button', { name: 'Close viewer' }));

    // Direct Image ([SEC-008] referrerPolicy="no-referrer")
    fireEvent.click(screen.getByRole('button', { name: /Direct Architecture PNG/i }));
    const imgDialog = await screen.findByRole('dialog', {
      name: /Direct Architecture PNG/i,
    });
    const imgEl = within(imgDialog).getByAltText('Direct Architecture PNG');
    expect(imgEl).toHaveAttribute('src', 'https://example.edu/diagram.png');
    expect(imgEl).toHaveAttribute('referrerpolicy', 'no-referrer');
  }, 15_000);

  it('uploads .ts, .png, .mp3, and .pdf in Editor, saves course, and previews each in MaterialViewerModal with SEC-003 PDF hardening', async () => {
    renderApp('/editor/new');

    await getLessonMaterialsSection();

    const tsContent = 'export const greet = (name: string) => `Hi ${name}`;\nconsole.log(greet("Courser"));';
    const tsFile = makeSyntheticFile('starter.ts', tsContent, 'text/typescript');
    const pngFile = makeSyntheticFile(
      'diagram.png',
      new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
      'image/png'
    );
    const mp3File = makeSyntheticFile(
      'podcast.mp3',
      new Uint8Array([0x49, 0x44, 0x33, 0x03, 0x00]),
      'audio/mpeg'
    );
    const pdfFile = makeSyntheticFile(
      'slides.pdf',
      new TextEncoder().encode('%PDF-1.4\n1 0 obj\n<<>>\nendobj\ntrailer\n<<>>\n%%EOF'),
      'application/pdf'
    );

    await uploadFileInNextMaterialRow(tsFile);
    await screen.findByText('starter.ts');

    await uploadFileInNextMaterialRow(pngFile);
    await screen.findByText('diagram.png');

    await uploadFileInNextMaterialRow(mp3File);
    await screen.findByText('podcast.mp3');

    await uploadFileInNextMaterialRow(pdfFile);
    await screen.findByText('slides.pdf');

    await waitFor(async () => {
      const records = await readIdbFileRecords();
      expect(records).toHaveLength(4);
    });

    fireEvent.click(screen.getByRole('button', { name: 'Save Course' }));

    await screen.findByRole('heading', { name: 'New College Course' }, { timeout: 5000 });
    fireEvent.click(screen.getByRole('tab', { name: /Syllabus Checklist/i }));
    fireEvent.click(await screen.findByText('Course Introduction'));

    // 1. Uploaded .ts text/code viewer
    fireEvent.click(await screen.findByRole('button', { name: /starter\.ts/i }));
    const tsDialog = await screen.findByRole('dialog', { name: /starter\.ts/i }, { timeout: 5000 });
    expect(await within(tsDialog).findByText('2 lines')).toBeInTheDocument();
    expect(within(tsDialog).getByText('1')).toBeInTheDocument();
    expect(within(tsDialog).getByText('2')).toBeInTheDocument();
    expect(
      within(tsDialog).getByText(
        (_, el) =>
          el?.tagName === 'SPAN' &&
          el.textContent === 'export const greet = (name: string) => `Hi ${name}`;'
      )
    ).toBeInTheDocument();

    const wrapBtn = within(tsDialog).getByRole('button', { name: 'Wrap' });
    expect(wrapBtn).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(wrapBtn);
    expect(wrapBtn).toHaveAttribute('aria-pressed', 'false');

    fireEvent.click(within(tsDialog).getByRole('button', { name: 'Copy' }));
    expect(mocks.clipboardWriteSpy).toHaveBeenCalledWith(tsContent);
    await waitFor(() => {
      expect(within(tsDialog).getByRole('button', { name: 'Copied' })).toBeInTheDocument();
    });
    fireEvent.click(within(tsDialog).getByRole('button', { name: 'Close viewer' }));

    // 2. Uploaded .png image zoom viewer (Fit / 25%-300%)
    fireEvent.click(screen.getByRole('button', { name: /diagram\.png/i }));
    const pngDialog = await screen.findByRole('dialog', { name: /diagram\.png/i });
    expect(await within(pngDialog).findByAltText('diagram.png')).toBeInTheDocument();
    expect(within(pngDialog).getByTestId('image-zoom-readout')).toHaveTextContent('Fit');

    fireEvent.click(within(pngDialog).getByRole('button', { name: 'Zoom in' }));
    expect(within(pngDialog).getByTestId('image-zoom-readout')).toHaveTextContent('125%');

    for (let i = 0; i < 8; i += 1) {
      fireEvent.click(within(pngDialog).getByRole('button', { name: 'Zoom in' }));
    }
    expect(within(pngDialog).getByTestId('image-zoom-readout')).toHaveTextContent('300%');

    fireEvent.click(within(pngDialog).getByRole('button', { name: '100%' }));
    expect(within(pngDialog).getByTestId('image-zoom-readout')).toHaveTextContent('100%');

    for (let i = 0; i < 4; i += 1) {
      fireEvent.click(within(pngDialog).getByRole('button', { name: 'Zoom out' }));
    }
    expect(within(pngDialog).getByTestId('image-zoom-readout')).toHaveTextContent('25%');

    fireEvent.click(within(pngDialog).getByRole('button', { name: 'Fit' }));
    expect(within(pngDialog).getByTestId('image-zoom-readout')).toHaveTextContent('Fit');
    fireEvent.click(within(pngDialog).getByRole('button', { name: 'Close viewer' }));

    // 3. Uploaded .mp3 audio viewer
    fireEvent.click(screen.getByRole('button', { name: /podcast\.mp3/i }));
    const mp3Dialog = await screen.findByRole('dialog', { name: /podcast\.mp3/i });
    await waitFor(() => {
      const audioEl = mp3Dialog.querySelector('audio');
      expect(audioEl).not.toBeNull();
      expect(audioEl).not.toHaveAttribute('controls');
      expect(within(mp3Dialog).getByRole('slider', { name: 'Seek' })).toBeInTheDocument();
      expect(audioEl?.getAttribute('src') ?? '').toMatch(/^blob:/);
    });
    fireEvent.click(within(mp3Dialog).getByRole('button', { name: 'Close viewer' }));

    // 4. Uploaded .pdf viewer with [SEC-003] sandbox + application/pdf MIME + Open in new tab + Download
    fireEvent.click(screen.getByRole('button', { name: /slides\.pdf/i }));
    const pdfDialog = await screen.findByRole('dialog', { name: /slides\.pdf/i });
    const pdfIframe = await within(pdfDialog).findByTitle('slides.pdf');
    const pdfBlobUrl = pdfIframe.getAttribute('src') ?? '';
    expect(pdfBlobUrl).toMatch(/^blob:/);
    const createdPdfBlob = mocks.createdBlobs.find((b) => b.url === pdfBlobUrl);
    expect(createdPdfBlob?.type).toBe('application/pdf');
    expect(pdfIframe).toHaveAttribute('sandbox');
    expect(within(pdfDialog).getByRole('link', { name: /Open in new tab/i })).toHaveAttribute(
      'href',
      pdfBlobUrl
    );
    expect(within(pdfDialog).getByRole('button', { name: /Download/i })).toBeInTheDocument();
  }, 15_000);

  it('opens non-destructive leaving-app ConfirmDialog directly for generic https:// links in MaterialList (GUIDE101 Ch1 L1)', async () => {
    renderApp('/course/guide101-quick-start?lesson=guide101-ch1-l1-browsing-bookmarks');

    const guideBtn = await screen.findByRole(
      'button',
      {
        name: /Catalog Navigation Overview/i,
      },
      { timeout: 5000 }
    );
    fireEvent.click(guideBtn);

    // Must NOT open MaterialViewerModal or embed an external iframe
    expect(document.querySelector('iframe')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Close viewer' })).not.toBeInTheDocument();

    const confirmDialog = await findLeavingAppDialog();
    expect(confirmDialog.textContent ?? '').toMatch(/roadmap\.sh/i);
    expect(within(confirmDialog).getByRole('button', { name: /Open in new tab/i })).toBeInTheDocument();
    expect(within(confirmDialog).getByText('Cancel')).toBeInTheDocument();
    expect(within(confirmDialog).queryByRole('button', { name: /^Delete$/i })).not.toBeInTheDocument();

    // Cancel button closes without opening a tab
    fireEvent.click(within(confirmDialog).getByText('Cancel'));
    expect(mocks.openSpy).not.toHaveBeenCalled();

    // Escape closes without opening a tab
    fireEvent.click(guideBtn);
    await findLeavingAppDialog();
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(mocks.openSpy).not.toHaveBeenCalled();

    // Confirm opens in a new tab with noopener,noreferrer
    fireEvent.click(guideBtn);
    const confirmDialogAgain = await findLeavingAppDialog();
    fireEvent.click(
      within(confirmDialogAgain).getByRole('button', { name: /Open in new tab/i })
    );
    expect(mocks.openSpy).toHaveBeenCalledWith(
      'https://roadmap.sh/guides',
      '_blank',
      'noopener,noreferrer'
    );
  });

  it('opens leaving-app ConfirmDialog directly for CustomFieldsSection link fields in CourseItemDrawer (GUIDE101 S1 & DEMO201 S1)', async () => {
    const guideView = renderApp(
      '/course/guide101-quick-start?supplement=guide101-s1-supplements-sandbox'
    );

    const formatDocsControl = await screen.findByText('Format Docs', {}, { timeout: 5000 });
    fireEvent.click(formatDocsControl);

    expect(mocks.openSpy).not.toHaveBeenCalled();
    const guideConfirm = await findLeavingAppDialog();
    expect(guideConfirm.textContent ?? '').toContain('courser.app/docs/data-formats');
    fireEvent.click(within(guideConfirm).getByText('Cancel'));
    expect(mocks.openSpy).not.toHaveBeenCalled();

    fireEvent.click(formatDocsControl);
    const guideConfirmAgain = await findLeavingAppDialog();
    fireEvent.click(
      within(guideConfirmAgain).getByRole('button', { name: /Open in new tab/i })
    );
    expect(mocks.openSpy).toHaveBeenCalledWith(
      'https://courser.app/docs/data-formats',
      '_blank',
      'noopener,noreferrer'
    );

    guideView.unmount();
    await resetBrowserState();
    mocks.restore();
    mocks = installBrowserMocks({ innerWidth: 1280 });

    renderApp('/course/demo201-feature-showcase?supplement=demo201-s1-midterm-checkpoint');

    const formulaSheetControl = await screen.findByText('Formula Sheet', {}, { timeout: 5000 });
    fireEvent.click(formulaSheetControl);

    expect(mocks.openSpy).not.toHaveBeenCalled();
    const demoConfirm = await findLeavingAppDialog();
    expect(demoConfirm.textContent ?? '').toContain('ocw.mit.edu');
    fireEvent.click(within(demoConfirm).getByRole('button', { name: /Open in new tab/i }));
    expect(mocks.openSpy).toHaveBeenCalledWith(
      'https://ocw.mit.edu/courses/6-006-introduction-to-algorithms-spring-2020/',
      '_blank',
      'noopener,noreferrer'
    );
  });

  it('handles standalone <MaterialList resources={...} /> without onOpenMaterialViewer by opening leaving-app ConfirmDialog for generic links and in-app viewer for supported embeds', async () => {
    const resources: LessonResource[] = [
      {
        title: 'External Reference Docs',
        kind: 'document',
        url: 'https://example.org/docs',
      },
      {
        title: 'Supported YouTube Video',
        kind: 'video',
        url: 'https://www.youtube.com/watch?v=ZA-tUyM_y7s',
      },
    ];

    render(<MaterialList resources={resources} />);

    // Generic external link opens leaving-app ConfirmDialog directly (not raw <a target="_blank">)
    const extBtn = screen.getByRole('button', { name: /External Reference Docs/i });
    fireEvent.click(extBtn);

    expect(mocks.openSpy).not.toHaveBeenCalled();
    const confirmDialog = await findLeavingAppDialog();
    expect(confirmDialog.textContent ?? '').toContain('example.org/docs');
    fireEvent.click(within(confirmDialog).getByRole('button', { name: /Open in new tab/i }));
    expect(mocks.openSpy).toHaveBeenCalledWith(
      'https://example.org/docs',
      '_blank',
      'noopener,noreferrer'
    );

    // Supported embed opens in-app MaterialViewerModal rather than leaving-app confirmation
    const ytBtn = screen.getByRole('button', { name: /Supported YouTube Video/i });
    fireEvent.click(ytBtn);

    const viewerDialog = await screen.findByRole(
      'dialog',
      {
        name: /Supported YouTube Video/i,
      },
      { timeout: 5000 }
    );
    const ytIframe = within(viewerDialog).getByTitle('Supported YouTube Video');
    expect(ytIframe).toHaveAttribute(
      'src',
      'https://www.youtube-nocookie.com/embed/ZA-tUyM_y7s'
    );
    expect(within(viewerDialog).queryByText(/leaving/i)).not.toBeInTheDocument();
  });
});

describe('Area A3 — Tier 2: Boundary, Corner Cases & Security Hardening', () => {
  let mocks: BrowserMocksHandle;

  beforeEach(async () => {
    await resetBrowserState();
    mocks = installBrowserMocks({ innerWidth: 1280 });
  });

  afterEach(async () => {
    mocks.restore();
    await resetBrowserState();
  });

  it('sends generic http:// external links in MaterialList directly to leaving-app ConfirmDialog (not MaterialViewerModal fallback)', async () => {
    const { slug, lessonId } = seedCatalogWithCustomResources([
      {
        title: 'Legacy HTTP Notes',
        kind: 'document',
        url: 'http://example.com/notes',
      },
    ]);

    renderApp(`/course/${slug}?lesson=${lessonId}`);

    const httpBtn = await screen.findByRole(
      'button',
      { name: /Legacy HTTP Notes/i },
      { timeout: 5000 }
    );
    fireEvent.click(httpBtn);

    expect(screen.queryByText(/cannot be embedded directly/i)).not.toBeInTheDocument();
    const confirmDialog = await findLeavingAppDialog();
    expect(confirmDialog.textContent ?? '').toContain('http://example.com/notes');
    expect(within(confirmDialog).getByText('Cancel')).toBeInTheDocument();

    fireEvent.click(within(confirmDialog).getByRole('button', { name: /Open in new tab/i }));
    expect(mocks.openSpy).toHaveBeenCalledWith(
      'http://example.com/notes',
      '_blank',
      'noopener,noreferrer'
    );
  });

  it('keeps non-embeddable Google Drive folder and OneDrive short links in MaterialViewerModal fallback card (not leaving-app modal)', async () => {
    const { slug, lessonId } = seedCatalogWithCustomResources([
      {
        title: 'Shared Drive Folder',
        kind: 'document',
        url: 'https://drive.google.com/drive/folders/abc123',
      },
      {
        title: 'OneDrive Short Share',
        kind: 'slides',
        url: 'https://1drv.ms/x/s!abc',
      },
    ]);

    renderApp(`/course/${slug}?lesson=${lessonId}`);

    fireEvent.click(
      await screen.findByRole('button', { name: /Shared Drive Folder/i }, { timeout: 5000 })
    );
    const driveDialog = await screen.findByRole(
      'dialog',
      { name: /Shared Drive Folder/i },
      { timeout: 5000 }
    );
    expect(driveDialog.querySelector('iframe')).toBeNull();
    expect(within(driveDialog).getByText(/cannot be embedded directly/i)).toBeInTheDocument();
    expect(within(driveDialog).queryByText('Cancel')).not.toBeInTheDocument();
    const driveNewTabLinks = within(driveDialog).getAllByRole('link', {
      name: /Open in new tab/i,
    });
    expect(driveNewTabLinks[0]).toHaveAttribute(
      'href',
      'https://drive.google.com/drive/folders/abc123'
    );
    expect(driveNewTabLinks[0]).toHaveAttribute('rel', 'noopener noreferrer');
    fireEvent.click(within(driveDialog).getByRole('button', { name: 'Close viewer' }));

    fireEvent.click(screen.getByRole('button', { name: /OneDrive Short Share/i }));
    const oneDriveDialog = await screen.findByRole('dialog', {
      name: /OneDrive Short Share/i,
    });
    expect(oneDriveDialog.querySelector('iframe')).toBeNull();
    expect(within(oneDriveDialog).getByText(/cannot be embedded directly/i)).toBeInTheDocument();
    const oneDriveNewTabLinks = within(oneDriveDialog).getAllByRole('link', {
      name: /Open in new tab/i,
    });
    expect(oneDriveNewTabLinks[0]).toHaveAttribute('href', 'https://1drv.ms/x/s!abc');
    expect(oneDriveNewTabLinks[0]).toHaveAttribute('rel', 'noopener noreferrer');
  });

  it('renders external direct-pdf URLs in MaterialViewerModal with sandbox, referrerPolicy="no-referrer", and visible Open in new tab fallback', async () => {
    const { slug, lessonId } = seedCatalogWithCustomResources([
      {
        title: 'External PDF Slides',
        kind: 'slides',
        url: 'https://example.edu/slides.pdf',
      },
    ]);

    renderApp(`/course/${slug}?lesson=${lessonId}`);

    fireEvent.click(
      await screen.findByRole('button', { name: /External PDF Slides/i }, { timeout: 5000 })
    );

    const pdfDialog = await screen.findByRole(
      'dialog',
      { name: /External PDF Slides/i },
      { timeout: 5000 }
    );
    const pdfIframe = within(pdfDialog).getByTitle('External PDF Slides');
    expect(pdfIframe).toHaveAttribute('src', 'https://example.edu/slides.pdf');
    expect(pdfIframe).toHaveAttribute('sandbox');
    expect(pdfIframe).toHaveAttribute('referrerpolicy', 'no-referrer');

    const newTabLink = within(pdfDialog).getByRole('link', { name: /Open in new tab/i });
    expect(newTabLink).toHaveAttribute('href', 'https://example.edu/slides.pdf');
    expect(newTabLink).toHaveAttribute('target', '_blank');
    expect(newTabLink).toHaveAttribute('rel', 'noopener noreferrer');
  });

  it('rejects 0-byte files and [SEC-004] blocked extensions/MIME types in MaterialsEditor without writing to IndexedDB', async () => {
    renderApp('/editor/new');

    const section = await getLessonMaterialsSection();
    fireEvent.click(within(section).getByRole('button', { name: /Add Material/i }));
    fireEvent.click(within(section).getByRole('button', { name: 'Upload' }));

    const blockedSamples: Array<{ file: File; expectedPattern: RegExp }> = [
      {
        file: makeSyntheticFile('empty.txt', '', 'text/plain'),
        expectedPattern: /0 bytes|empty/i,
      },
      {
        file: makeSyntheticFile('page.html', '<html><body>xss</body></html>', 'text/html'),
        expectedPattern: /\.html|text\/html/i,
      },
      {
        file: makeSyntheticFile('vector.svg', '<svg onload="alert(1)"></svg>', 'image/svg+xml'),
        expectedPattern: /\.svg|image\/svg/i,
      },
      {
        file: makeSyntheticFile('data.xml', '<root><item/></root>', 'application/xml'),
        expectedPattern: /\.xml|application\/xml/i,
      },
      {
        file: makeSyntheticFile(
          'page.xhtml',
          '<html xmlns="http://www.w3.org/1999/xhtml"/>',
          'application/xhtml+xml'
        ),
        expectedPattern: /\.xhtml|application\/xhtml/i,
      },
      {
        file: makeSyntheticFile('style.xsl', '<xsl:stylesheet/>', 'text/xsl'),
        expectedPattern: /\.xsl|text\/xsl/i,
      },
      {
        file: makeSyntheticFile('archive.mhtml', 'From: <test@example.com>', 'multipart/related'),
        expectedPattern: /\.mhtml/i,
      },
      {
        file: makeSyntheticFile(
          'program.exe',
          new Uint8Array([0x4d, 0x5a, 0x90, 0x00]),
          'application/x-msdownload'
        ),
        expectedPattern: /\.exe|x-msdownload/i,
      },
      {
        file: makeSyntheticFile('evil.png', '<svg></svg>', 'image/svg'),
        expectedPattern: /image\/svg/i,
      },
      {
        file: makeSyntheticFile('evil-xml.png', '<svg></svg>', 'image/svg+xml'),
        expectedPattern: /image\/svg\+xml/i,
      },
    ];

    for (const { file: badFile, expectedPattern } of blockedSamples) {
      const fileInput = within(section).getByLabelText('Upload material file');
      fireEvent.change(fileInput, { target: { files: [badFile] } });

      await waitFor(() => {
        expect(within(section).getByRole('alert')).toHaveTextContent(expectedPattern);
      });

      const records = await readIdbFileRecords();
      expect(records).toEqual([]);
    }
  });

  it('handles >1 MB text preview fallback card and 10,000-line truncation banner in MaterialViewerModal', async () => {
    renderApp('/editor/new');
    await getLessonMaterialsSection();

    const hugeFile = makeSyntheticFile('huge.txt', 'a'.repeat(1_048_577), 'text/plain');
    const longFile = makeSyntheticFile('long.txt', makeManyLinesText(10_005), 'text/plain');

    await uploadFileInNextMaterialRow(hugeFile);
    await screen.findByText('huge.txt');

    await uploadFileInNextMaterialRow(longFile);
    await screen.findByText('long.txt');

    fireEvent.click(screen.getByRole('button', { name: 'Save Course' }));
    await screen.findByRole('heading', { name: 'New College Course' }, { timeout: 5000 });
    fireEvent.click(screen.getByRole('tab', { name: /Syllabus Checklist/i }));
    fireEvent.click(await screen.findByText('Course Introduction'));

    // > 1 MB text fallback card
    fireEvent.click(await screen.findByRole('button', { name: /huge\.txt/i }));
    const hugeDialog = await screen.findByRole('dialog', { name: /huge\.txt/i }, { timeout: 5000 });
    expect(
      await within(hugeDialog).findByText(/exceeds the 1 MB in-app preview limit/i)
    ).toBeInTheDocument();
    fireEvent.click(within(hugeDialog).getByRole('button', { name: 'Download File' }));
    expect(mocks.anchorClicks.some((c) => c.download === 'huge.txt')).toBe(true);
    fireEvent.click(within(hugeDialog).getByRole('button', { name: 'Close viewer' }));

    // 10,005-line truncation at 10,000 lines with warning banner
    fireEvent.click(screen.getByRole('button', { name: /long\.txt/i }));
    const longDialog = await screen.findByRole('dialog', { name: /long\.txt/i });
    expect(
      await within(longDialog).findByText(
        /Showing first 10,000 of 10,005 lines\. Download for the full file\./i
      )
    ).toBeInTheDocument();
    expect(within(longDialog).getByText('10005 lines')).toBeInTheDocument();
    expect(
      within(longDialog).getByText('Line 10000: Courser text viewer sample content')
    ).toBeInTheDocument();
    expect(
      within(longDialog).queryByText('Line 10001: Courser text viewer sample content')
    ).not.toBeInTheDocument();
  }, 15_000);

  it('enforces [SEC-009] least-privilege allow= on cloud embeds and [SEC-008] referrerPolicy="no-referrer" on external images', async () => {
    const { slug, lessonId } = seedCatalogWithCustomResources([
      {
        title: 'Cloud Google Drive',
        kind: 'document',
        url: 'https://drive.google.com/file/d/drive123/view',
      },
      {
        title: 'Cloud OneDrive',
        kind: 'slides',
        url: 'https://onedrive.live.com/embed?resid=999&authkey=abc',
      },
      {
        title: 'Video YouTube',
        kind: 'video',
        url: 'https://www.youtube.com/watch?v=ZA-tUyM_y7s',
      },
      {
        title: 'External Diagram',
        kind: 'slides',
        url: 'https://example.edu/diagram.png',
      },
      {
        title: 'Image Question Exam',
        kind: 'exam',
        assessment: {
          mode: 'exam',
          passingScorePercent: 50,
          shuffleQuestions: false,
          questions: [
            {
              id: 'sec008-q1',
              type: 'mcq',
              header: {
                text: 'Identify the component shown.',
                imageUrl: 'https://example.edu/q-diagram.png',
              },
              options: ['Option A', 'Option B'],
              correctIndices: [0],
              points: 1,
            },
          ],
        },
      },
    ]);

    renderApp(`/course/${slug}?lesson=${lessonId}`);

    // Google Drive iframe must NOT get accelerometer/autoplay allow= flags
    fireEvent.click(
      await screen.findByRole('button', { name: /Cloud Google Drive/i }, { timeout: 5000 })
    );
    const driveDialog = await screen.findByRole(
      'dialog',
      { name: /Cloud Google Drive/i },
      { timeout: 5000 }
    );
    const driveIframe = within(driveDialog).getByTitle('Cloud Google Drive');
    expect(driveIframe.getAttribute('allow') ?? '').not.toMatch(/accelerometer|autoplay/i);
    fireEvent.click(within(driveDialog).getByRole('button', { name: 'Close viewer' }));

    // OneDrive iframe must NOT get accelerometer/autoplay allow= flags
    fireEvent.click(screen.getByRole('button', { name: /Cloud OneDrive/i }));
    const oneDriveDialog = await screen.findByRole('dialog', { name: /Cloud OneDrive/i });
    const oneDriveIframe = within(oneDriveDialog).getByTitle('Cloud OneDrive');
    expect(oneDriveIframe.getAttribute('allow') ?? '').not.toMatch(/accelerometer|autoplay/i);
    fireEvent.click(within(oneDriveDialog).getByRole('button', { name: 'Close viewer' }));

    // YouTube iframe DOES retain video allow= flags
    fireEvent.click(screen.getByRole('button', { name: /Video YouTube/i }));
    const ytDialog = await screen.findByRole('dialog', { name: /Video YouTube/i });
    const ytIframe = within(ytDialog).getByTitle('Video YouTube');
    expect(ytIframe.getAttribute('allow') ?? '').toContain('accelerometer');
    expect(ytIframe.getAttribute('allow') ?? '').toContain('autoplay');
    fireEvent.click(within(ytDialog).getByRole('button', { name: 'Close viewer' }));

    // External image in MaterialViewerModal has referrerPolicy="no-referrer"
    fireEvent.click(screen.getByRole('button', { name: /External Diagram/i }));
    const imgDialog = await screen.findByRole('dialog', { name: /External Diagram/i });
    const viewerImg = within(imgDialog).getByAltText('External Diagram');
    expect(viewerImg).toHaveAttribute('referrerpolicy', 'no-referrer');
    fireEvent.click(within(imgDialog).getByRole('button', { name: 'Close viewer' }));

    // External image in AssessmentRunnerModal has referrerPolicy="no-referrer"
    fireEvent.click(screen.getByRole('button', { name: /Image Question Exam/i }));
    const examDialog = await screen.findByRole(
      'dialog',
      { name: /Image Question Exam/i },
      { timeout: 5000 }
    );
    fireEvent.click(within(examDialog).getByRole('button', { name: /Start Exam/i }));
    const questionImg = await within(examDialog).findByAltText('Question illustration');
    expect(questionImg).toHaveAttribute('src', 'https://example.edu/q-diagram.png');
    expect(questionImg).toHaveAttribute('referrerpolicy', 'no-referrer');
  });
});
