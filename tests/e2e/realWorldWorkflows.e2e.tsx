import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { openCourseZipArchive } from '@/lib/courseZip';
import {
  STORAGE_KEYS,
  installBrowserMocks,
  makeSyntheticFile,
  readIdbFileRecords,
  renderApp,
  resetBrowserState,
  withIsolatedTabSession,
  type BrowserMocksHandle,
} from './helpers/appHarness';

function getTopDialog(): HTMLElement {
  const dialogs = screen.getAllByRole('dialog');
  expect(dialogs.length).toBeGreaterThan(0);
  return dialogs[dialogs.length - 1];
}

function assertHitTargetAtLeast44Px(el: HTMLElement): void {
  const rect = el.getBoundingClientRect();
  if (rect.width > 0 && rect.height > 0) {
    expect(rect.width).toBeGreaterThanOrEqual(44);
    expect(rect.height).toBeGreaterThanOrEqual(44);
    return;
  }
  const className = el.getAttribute('class') ?? '';
  const hasHeightClass =
    /(?:^|\s)(?:max-sm:)?(?:min-h-\[44px\]|min-h-11|h-11)(?:\s|$)/.test(className) ||
    /(?:after|before):[^\s]*(?:-inset-(?!x-|y-)|-inset-y-|min-h-\[44px\]|min-h-11|h-11|h-\[44px\])/.test(
      className
    );
  const hasWidthClass =
    /(?:^|\s)(?:max-sm:)?(?:min-w-\[44px\]|min-w-11|w-11)(?:\s|$)/.test(className) ||
    /(?:after|before):[^\s]*(?:-inset-(?!x-|y-)|-inset-x-|min-w-\[44px\]|min-w-11|w-11|w-\[44px\])/.test(
      className
    );
  const inlineMinH = parseFloat(el.style.minHeight || '0');
  const inlineMinW = parseFloat(el.style.minWidth || '0');
  expect((hasHeightClass && hasWidthClass) || (inlineMinH >= 44 && inlineMinW >= 44)).toBe(true);
}

async function deleteCourseFromCatalog(courseTitle: string): Promise<void> {
  fireEvent.click(screen.getByRole('button', { name: `Delete ${courseTitle}` }));
  const confirmDialog = getTopDialog();
  fireEvent.click(within(confirmDialog).getByRole('button', { name: /^Delete Course$/i }));
}

describe('Tier 4: Real-World End-to-End Student & Instructor Workflows', () => {
  let mocks: BrowserMocksHandle;

  beforeEach(async () => {
    await resetBrowserState();
    mocks = installBrowserMocks({ innerWidth: 1280, matchMediaDark: false });
  });

  afterEach(async () => {
    mocks.restore();
    await resetBrowserState();
  });

  it('Workflow 1: First-time student onboarding, tree/checklist tracking, R2 external link, interactive LaTeX exam & persistence', async () => {
    const view = renderApp('/');

    // 1. Verify Catalog tabs ("All Courses") & department grouping
    const allCoursesTab = screen.getByRole('tab', { name: 'All Courses' });
    expect(allCoursesTab).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('tab', { name: 'Bookmarked' })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'In Progress' })).toBeInTheDocument();

    const deptHeadings = screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent);
    expect(deptHeadings).toEqual(['Preparatory', 'Computer Science']);

    // 2. Bookmark GUIDE101 -> Navbar updates & Bookmarked tab filters cleanly
    fireEvent.click(
      screen.getByRole('button', { name: 'Bookmark Quick Start: Using Course Trees' })
    );
    const navBookmarkLink = screen.getByRole('link', { name: 'Bookmarked (1)' });
    expect(within(navBookmarkLink).getByText('1')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('tab', { name: 'Bookmarked' }));
    expect(screen.getByText('Quick Start: Using Course Trees')).toBeInTheDocument();
    expect(screen.queryByText('Feature Showcase: Sample Course')).not.toBeInTheDocument();

    // 3. Open GUIDE101 and track progress via drawer, shortcuts (L/D/S), Shift+Click, right-click pill, and checklist
    fireEvent.click(screen.getByRole('link', { name: 'Quick Start: Using Course Trees' }));
    expect(
      await screen.findByRole(
        'heading',
        { level: 1, name: 'Quick Start: Using Course Trees' },
        { timeout: 5000 }
      )
    ).toBeInTheDocument();

    // Open lesson 1-1 via tree click -> mark Learning via drawer button -> mark Done via 'D' shortcut
    fireEvent.click(screen.getByRole('button', { name: /Browsing & Bookmarks, status todo/i }));
    let drawer = getTopDialog();
    fireEvent.click(within(drawer).getByRole('button', { name: 'Learning' }));
    expect(screen.getAllByText(/1 Learning/).length).toBeGreaterThan(0);

    fireEvent.keyDown(window, { key: 'd' });
    expect(screen.getAllByText(/1 of 14 Required Items Done/i).length).toBeGreaterThan(0);

    // Click generic external material -> leaving-app ConfirmDialog (no iframe) -> Confirm calls window.open(..., '_blank', 'noopener,noreferrer')
    fireEvent.click(within(drawer).getByRole('button', { name: /Catalog Navigation Overview/i }));
    const leavingDialog = getTopDialog();
    expect(leavingDialog).toHaveTextContent(/roadmap\.sh/i);
    expect(document.querySelector('iframe[src*="roadmap.sh"]')).toBeNull();
    fireEvent.click(within(leavingDialog).getByRole('button', { name: 'Open in new tab' }));
    expect(mocks.openSpy).toHaveBeenCalledWith(
      'https://roadmap.sh/guides',
      '_blank',
      'noopener,noreferrer'
    );

    // Close drawer, open lesson 1-2, verify done prerequisite chip navigates back to lesson 1-1
    fireEvent.keyDown(window, { key: 'Escape' });
    fireEvent.click(screen.getByRole('button', { name: /Searching with Ctrl\+K, status todo/i }));
    drawer = getTopDialog();
    const prereqBox = within(drawer).getByText(/Recommended Prerequisites/i).parentElement!;
    const prereqChip = within(prereqBox).getByRole('button', { name: /Browsing & Bookmarks/i });
    fireEvent.click(prereqChip);
    expect(screen.getByRole('dialog', { name: 'Browsing & Bookmarks' })).toBeInTheDocument();

    // Mark lesson 2-2 as Skip via 'S' shortcut -> denominator drops from 14 to 13
    fireEvent.keyDown(window, { key: 'Escape' });
    fireEvent.click(screen.getByRole('button', { name: /^Prerequisites, status todo/i }));
    fireEvent.keyDown(window, { key: 's' });
    expect(screen.getAllByText(/1 Skipped/i).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/1 of 13 Required Items Done/i).length).toBeGreaterThan(0);
    fireEvent.keyDown(window, { key: 'Escape' });

    // Shift+Click lesson 2-1 -> toggles Done (2 of 13)
    fireEvent.click(
      screen.getByRole('button', { name: /Chapters vs Sub-Lessons, status todo/i }),
      { shiftKey: true }
    );
    expect(screen.getAllByText(/2 of 13 Required Items Done/i).length).toBeGreaterThan(0);

    // Right-click lesson 3-1 -> QuickStatusPill -> mark Learning
    const lesson31Node = screen.getByRole('button', {
      name: /Learning, Done & Skip, status todo/i,
    });
    fireEvent.contextMenu(lesson31Node);
    const pill = screen.getByTestId('quick-status-pill');
    fireEvent.click(within(pill).getByRole('menuitem', { name: 'Learning' }));
    expect(screen.getAllByText(/1 Learning/i).length).toBeGreaterThan(0);
    fireEvent.keyDown(window, { key: 'Escape' });

    // Switch to Syllabus Checklist -> toggle lesson 3-2 Done (3 of 13)
    fireEvent.click(screen.getByRole('tab', { name: 'Syllabus Checklist' }));
    fireEvent.click(
      screen.getByRole('button', { name: 'Toggle done for Right-click & Shift+Click' })
    );
    expect(screen.getAllByText(/3 of 13 Required Items Done/i).length).toBeGreaterThan(0);

    // 4. Jump via Ctrl+K SearchModal to DEMO201 lesson with Interactive Exam
    fireEvent.keyDown(window, { key: 'k', ctrlKey: true });
    const searchInput = screen.getByPlaceholderText(
      /Search courses, departments, chapters, or lessons/i
    );
    fireEvent.change(searchInput, { target: { value: 'Asymptotic Notation' } });
    fireEvent.click(
      screen.getByRole('button', { name: /^Asymptotic Notation & Recurrences/i })
    );

    const demoDrawer = await screen.findByRole('dialog', {
      name: 'Asymptotic Notation & Recurrences',
    });
    // Mark lesson Learning so DEMO201 is also tracked in progress
    fireEvent.click(within(demoDrawer).getByRole('button', { name: 'Learning' }));

    // Launch Interactive Exam
    fireEvent.click(
      within(demoDrawer).getByRole('button', {
        name: /Interactive Quiz: Asymptotics & Master Theorem/i,
      })
    );
    const examDialog = await screen.findByRole(
      'dialog',
      { name: /Interactive Quiz: Asymptotics & Master Theorem/i },
      { timeout: 5000 }
    );
    expect(within(examDialog).getByText(/Timed Exam Overview/i)).toBeInTheDocument();
    fireEvent.click(within(examDialog).getByRole('button', { name: 'Start Exam' }));

    // Q1 (MCQ) - verify KaTeX rendered in Active phase
    expect(examDialog.querySelectorAll('.katex').length).toBeGreaterThan(0);
    const q1Radios = within(examDialog).getAllByRole('radio');
    fireEvent.click(q1Radios[1]); // \Theta(n \log n)
    fireEvent.click(within(examDialog).getByRole('button', { name: 'Next' }));

    // Q2 (Multi-select)
    const q2Checkboxes = within(examDialog).getAllByRole('checkbox');
    fireEvent.click(q2Checkboxes[0]);
    fireEvent.click(q2Checkboxes[1]);
    fireEvent.click(q2Checkboxes[3]);
    fireEvent.click(within(examDialog).getByRole('button', { name: 'Next' }));

    // Q3 (True/False)
    const q3Radios = within(examDialog).getAllByRole('radio');
    fireEvent.click(q3Radios[0]);
    fireEvent.click(within(examDialog).getByRole('button', { name: 'Next' }));

    // Q4 (Short Answer)
    fireEvent.change(within(examDialog).getByRole('textbox', { name: 'Your answer' }), {
      target: { value: '2' },
    });
    fireEvent.click(within(examDialog).getByRole('button', { name: 'Review & Submit' }));

    // Phase 3: Pre-Submit Review -> verify LaTeX renders in both prompt & chosen answer ([DES-003])
    expect(within(examDialog).getByText('Review Before Submitting')).toBeInTheDocument();
    const q1ReviewBtn = within(examDialog).getByRole('button', { name: /^Q1 — Answered/i });
    expect(q1ReviewBtn.querySelectorAll('.katex').length).toBeGreaterThanOrEqual(2);

    fireEvent.click(within(examDialog).getByRole('button', { name: 'Submit Exam' }));

    // Phase 4: Results -> verify 100%, Passed, and KaTeX
    expect(within(examDialog).getByText('100%')).toBeInTheDocument();
    expect(within(examDialog).getByText('Passed')).toBeInTheDocument();
    expect(examDialog.querySelectorAll('.katex').length).toBeGreaterThan(0);
    fireEvent.click(within(examDialog).getByRole('button', { name: 'Close' }));

    // Verify Best: 100% badge appears in MaterialList
    expect(within(demoDrawer).getByText('Best: 100%')).toBeInTheDocument();

    // 5. Return to Catalog -> In Progress tab lists both DEMO201 & GUIDE101
    fireEvent.keyDown(window, { key: 'Escape' });
    fireEvent.click(screen.getByRole('link', { name: 'All Courses' }));
    fireEvent.click(screen.getByRole('tab', { name: 'In Progress' }));
    expect(screen.getByText('Feature Showcase: Sample Course')).toBeInTheDocument();
    expect(screen.getByText('Quick Start: Using Course Trees')).toBeInTheDocument();

    // 6. Remount persistence check
    view.unmount();
    renderApp('/?tab=in-progress');
    expect(screen.getByRole('link', { name: 'Bookmarked (1)' })).toBeInTheDocument();
    expect(screen.getByText('Feature Showcase: Sample Course')).toBeInTheDocument();
    expect(screen.getByText('Quick Start: Using Course Trees')).toBeInTheDocument();
  }, 15_000);

  it('Workflow 2: Instructor course authoring, PDF/PNG/LaTeX attachments, Live Tree Preview jump, export, clean re-import & sandboxed playback', async () => {
    const view1 = renderApp('/editor/new');

    expect(await screen.findByText('NEW COURSE', {}, { timeout: 5000 })).toBeInTheDocument();

    // 1. Author course metadata
    fireEvent.change(screen.getByLabelText(/Course Code/i), { target: { value: 'PHYS301' } });
    fireEvent.change(screen.getByLabelText(/Course Title/i), {
      target: { value: 'Quantum Lab Seminar' },
    });
    fireEvent.change(screen.getByLabelText(/Department/i), { target: { value: 'Physics' } });
    fireEvent.change(screen.getByLabelText(/^Year$/i), { target: { value: '3' } });
    fireEvent.click(screen.getByRole('radio', { name: '1st' }));
    fireEvent.change(screen.getByLabelText(/^Credits$/i), { target: { value: '4' } });
    fireEvent.change(screen.getByLabelText(/Course Description/i), {
      target: { value: 'Quantum mechanics laboratory seminar with interactive checks.' },
    });

    // 2. Chapter 1 Week 1-3 + Lesson 1 attachments (PDF, PNG, Interactive LaTeX Assignment)
    fireEvent.change(screen.getByLabelText('Chapter 1 week from'), { target: { value: '1' } });
    fireEvent.change(screen.getByLabelText('Chapter 1 week to'), { target: { value: '3' } });

    const ch1El = document.querySelector('[data-edit-chapter]') as HTMLElement;
    const lesson1El = within(ch1El).getByText('Course Introduction').closest('[data-edit-lesson]') as HTMLElement;

    // Upload PDF
    fireEvent.click(within(lesson1El).getByRole('button', { name: 'Add Material' }));
    let uploadButtons = within(lesson1El).getAllByRole('button', { name: 'Upload' });
    fireEvent.click(uploadButtons[uploadButtons.length - 1]);
    let fileInputs = lesson1El.querySelectorAll<HTMLInputElement>(
      'input[aria-label="Upload material file"]'
    );
    const pdfFile = makeSyntheticFile(
      'lab-manual.pdf',
      '%PDF-1.4\n% Quantum lab manual content\n',
      'application/pdf'
    );
    fireEvent.change(fileInputs[fileInputs.length - 1], { target: { files: [pdfFile] } });
    await waitFor(() => {
      expect(within(lesson1El).getByText('lab-manual.pdf')).toBeInTheDocument();
    });

    // Upload PNG
    fireEvent.click(within(lesson1El).getByRole('button', { name: 'Add Material' }));
    uploadButtons = within(lesson1El).getAllByRole('button', { name: 'Upload' });
    fireEvent.click(uploadButtons[uploadButtons.length - 1]);
    fileInputs = lesson1El.querySelectorAll<HTMLInputElement>(
      'input[aria-label="Upload material file"]'
    );
    const pngFile = makeSyntheticFile(
      'apparatus.png',
      new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]),
      'image/png'
    );
    fireEvent.change(fileInputs[fileInputs.length - 1], { target: { files: [pngFile] } });
    await waitFor(() => {
      expect(within(lesson1El).getByText('apparatus.png')).toBeInTheDocument();
    });

    // Author Interactive LaTeX Assignment
    fireEvent.click(within(lesson1El).getByRole('button', { name: 'Add Material' }));
    const kindSelects = within(lesson1El).getAllByLabelText('Resource kind');
    fireEvent.change(kindSelects[kindSelects.length - 1], { target: { value: 'assignment' } });
    const titleInputs = within(lesson1El).getAllByLabelText('Material title');
    fireEvent.change(titleInputs[titleInputs.length - 1], {
      target: { value: 'Wavefunction Check' },
    });
    const interactiveButtons = within(lesson1El).getAllByRole('button', { name: 'Interactive' });
    fireEvent.click(interactiveButtons[interactiveButtons.length - 1]);
    fireEvent.click(within(lesson1El).getByRole('button', { name: 'Build / Edit' }));

    const builderDialog = await screen.findByRole(
      'dialog',
      { name: 'Assessment Builder' },
      { timeout: 5000 }
    );
    fireEvent.change(within(builderDialog).getByLabelText('Instructions'), {
      target: { value: 'Evaluate $\\psi(x)$ carefully.' },
    });
    fireEvent.change(within(builderDialog).getByLabelText('Question text'), {
      target: { value: 'What is $E_1$ when $E_n = n^2 E_0$?' },
    });
    fireEvent.change(within(builderDialog).getByLabelText('Option 1'), {
      target: { value: '$E_0$' },
    });
    fireEvent.change(within(builderDialog).getByLabelText('Option 2'), {
      target: { value: '$4E_0$' },
    });
    fireEvent.click(within(builderDialog).getByRole('button', { name: 'Save' }));

    // 3. Add Chapter 2 as a leaf milestone (delete its default sub-lesson)
    fireEvent.click(screen.getByRole('button', { name: /^Add$/i }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'Add Chapter' }));
    fireEvent.change(screen.getByLabelText('Chapter 2 title'), {
      target: { value: '2. Final Oral Defense' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Delete Topic 2.1' }));

    // 4. Add Spine Supplement with DD/MM/YYYY date + link custom fields
    fireEvent.click(screen.getByRole('button', { name: /^Add$/i }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'Add Supplement' }));
    const spineSupEl = document.querySelector('[data-edit-supplement]') as HTMLElement;
    fireEvent.change(within(spineSupEl).getByLabelText('Supplement Title'), {
      target: { value: 'Lab Safety & Schedule' },
    });
    fireEvent.change(within(spineSupEl).getByLabelText('Supplement Summary'), {
      target: { value: 'Mandatory safety orientation.' },
    });

    fireEvent.click(within(spineSupEl).getByRole('button', { name: 'Add Field' }));
    fireEvent.change(within(spineSupEl).getByLabelText('Custom field 1 type'), {
      target: { value: 'date' },
    });
    fireEvent.change(within(spineSupEl).getByLabelText('Custom field 1 label'), {
      target: { value: 'Briefing Date' },
    });
    fireEvent.change(within(spineSupEl).getByLabelText('Custom field 1 day'), {
      target: { value: '15' },
    });
    fireEvent.change(within(spineSupEl).getByLabelText('Custom field 1 month'), {
      target: { value: '09' },
    });
    fireEvent.change(within(spineSupEl).getByLabelText('Custom field 1 year'), {
      target: { value: '2026' },
    });

    fireEvent.click(within(spineSupEl).getByRole('button', { name: 'Add Field' }));
    fireEvent.change(within(spineSupEl).getByLabelText('Custom field 2 type'), {
      target: { value: 'link' },
    });
    fireEvent.change(within(spineSupEl).getByLabelText('Custom field 2 label'), {
      target: { value: 'Safety Portal' },
    });
    fireEvent.change(within(spineSupEl).getByLabelText('Custom field 2 value'), {
      target: { value: 'https://physics.example.edu/safety' },
    });

    // 5. Use Live Tree Preview click-to-jump back to Chapter 1
    fireEvent.click(screen.getByRole('tab', { name: 'Live Tree Preview' }));
    expect(screen.getByRole('button', { name: /Chapter 2\. Final Oral Defense/i })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Chapter 1\. Foundations/i }));
    const editorTab = screen.getByRole('tab', { name: /Course & Content Editor/i });
    expect(editorTab).toHaveAttribute('aria-selected', 'true');
    expect(within(screen.getByTestId('editor-sticky-bar')).getByText('Ch1')).toBeInTheDocument();

    // 6. Save Course -> lands on /course/phys301-quantum-lab-seminar
    fireEvent.click(screen.getByRole('button', { name: 'Save Course' }));
    expect(
      await screen.findByRole('tab', { name: 'Course Tree' }, { timeout: 5000 })
    ).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { level: 1, name: 'Quantum Lab Seminar' })
    ).toBeInTheDocument();

    // 7. Export .course.zip with files
    fireEvent.click(screen.getByRole('button', { name: 'Export Course' }));
    const exportDialog = getTopDialog();
    const includeCheckbox = within(exportDialog).getByRole('checkbox', {
      name: 'Include uploaded files',
    });
    expect(includeCheckbox).toBeChecked();
    await waitFor(() => {
      expect(within(exportDialog).getByText(/2 uploaded files \(/i)).toBeInTheDocument();
    });
    expect(
      within(exportDialog).getByText('phys301-quantum-lab-seminar.course.zip')
    ).toBeInTheDocument();
    const blobsBeforeExport = mocks.createdBlobs.length;
    fireEvent.click(
      within(exportDialog).getByRole('button', { name: 'Export Course' })
    );
    await waitFor(() => {
      expect(mocks.createdBlobs.length).toBeGreaterThan(blobsBeforeExport);
    });
    const exportedZipBlob = mocks.createdBlobs[mocks.createdBlobs.length - 1].blob as Blob;
    const opened = await openCourseZipArchive(exportedZipBlob, 50 * 1024 * 1024);
    expect(opened.ok).toBe(true);
    if (!opened.ok) return;
    const parsedExport = JSON.parse(opened.archive.courseJsonText) as {
      attachments?: Array<{ name: string }>;
    };
    expect(parsedExport.attachments?.map((a) => a.name).sort()).toEqual([
      'apparatus.png',
      'lab-manual.pdf',
    ]);
    await opened.archive.close();

    // 8. Clear browser storage & IDB, then import into fresh catalog
    view1.unmount();
    await resetBrowserState();

    renderApp('/editor/new');
    expect(await screen.findByText('NEW COURSE', {}, { timeout: 5000 })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Import Course' }));
    const importDialog = await screen.findByRole(
      'dialog',
      { name: 'Import Course' },
      { timeout: 5000 }
    );
    const importFile = new File([exportedZipBlob], 'phys301-quantum-lab-seminar.course.zip', {
      type: 'application/zip',
    });
    fireEvent.change(within(importDialog).getByLabelText('Upload course file'), {
      target: { files: [importFile] },
    });
    await waitFor(() => {
      expect(within(importDialog).getByRole('button', { name: 'Import Course' })).toBeEnabled();
    });
    fireEvent.click(within(importDialog).getByRole('button', { name: 'Import Course' }));
    await waitFor(
      () => {
        const alertEl = within(importDialog).queryByRole('alert');
        if (alertEl) {
          throw new Error(`Import failed with alert: ${alertEl.textContent}`);
        }
        expect(screen.getByText(/Imported — review and click Save/i)).toBeInTheDocument();
      },
      { timeout: 5000 }
    );

    fireEvent.click(screen.getByRole('button', { name: 'Save Course' }));
    expect(
      await screen.findByRole('tab', { name: 'Course Tree' }, { timeout: 5000 })
    ).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { level: 1, name: 'Quantum Lab Seminar' })
    ).toBeInTheDocument();

    // 9. Verify Spine Supplement date + link custom field leaving-app dialog
    fireEvent.click(screen.getByRole('button', { name: /Lab Safety & Schedule/i }));
    const supDrawer = getTopDialog();
    expect(within(supDrawer).getByText('15/09/2026')).toBeInTheDocument();
    fireEvent.click(within(supDrawer).getByRole('button', { name: /Safety Portal/i }));
    const linkConfirm = getTopDialog();
    expect(linkConfirm).toHaveTextContent(/physics\.example\.edu/i);
    fireEvent.click(within(linkConfirm).getByText('Cancel'));
    fireEvent.keyDown(window, { key: 'Escape' });

    // 10. Open Lesson 1 -> open PDF ([SEC-003] sandbox), PNG, and run Assignment end-to-end
    fireEvent.click(screen.getByRole('button', { name: /Course Introduction, status todo/i }));
    const lessonDrawer = getTopDialog();

    fireEvent.click(within(lessonDrawer).getByRole('button', { name: /lab-manual\.pdf/i }));
    const pdfViewer = await screen.findByRole(
      'dialog',
      { name: 'lab-manual.pdf' },
      { timeout: 5000 }
    );
    const pdfIframe = await waitFor(() => {
      const el = within(pdfViewer).getByTitle('lab-manual.pdf');
      expect(el.tagName).toBe('IFRAME');
      return el;
    });
    expect(pdfIframe).toHaveAttribute('sandbox');
    expect(pdfIframe.getAttribute('sandbox') ?? '').not.toContain('allow-same-origin');
    expect(within(pdfViewer).getByRole('link', { name: 'Open in new tab' })).toBeVisible();
    expect(within(pdfViewer).getByRole('button', { name: 'Download' })).toBeVisible();
    fireEvent.keyDown(window, { key: 'Escape' });

    fireEvent.click(within(lessonDrawer).getByRole('button', { name: /apparatus\.png/i }));
    const imgViewer = await screen.findByRole(
      'dialog',
      { name: 'apparatus.png' },
      { timeout: 5000 }
    );
    expect(await within(imgViewer).findByAltText('apparatus.png')).toBeInTheDocument();
    fireEvent.keyDown(window, { key: 'Escape' });

    fireEvent.click(within(lessonDrawer).getByRole('button', { name: /Wavefunction Check/i }));
    const assignDialog = await screen.findByRole(
      'dialog',
      { name: 'Wavefunction Check' },
      { timeout: 5000 }
    );
    fireEvent.click(within(assignDialog).getByRole('button', { name: 'Start Assignment' }));
    expect(assignDialog.querySelectorAll('.katex').length).toBeGreaterThan(0);
    fireEvent.click(within(assignDialog).getAllByRole('radio')[0]);
    fireEvent.click(within(assignDialog).getByRole('button', { name: 'Check Answer' }));
    expect(within(assignDialog).getByText('Correct')).toBeInTheDocument();
    fireEvent.click(within(assignDialog).getByRole('button', { name: 'Review & Submit' }));
    fireEvent.click(within(assignDialog).getByRole('button', { name: 'Submit Assignment' }));
    expect(within(assignDialog).getByText('100%')).toBeInTheDocument();
    fireEvent.click(within(assignDialog).getByRole('button', { name: 'Close' }));
    expect(within(lessonDrawer).getByText('Best: 100%')).toBeInTheDocument();
  }, 20_000);

  it('Workflow 3: Semester-end backup, catalog reset, selective single-course restore & full restore across remounts', async () => {
    const view1 = renderApp('/');

    // 1. Track progress + bookmark on GUIDE101
    fireEvent.click(
      screen.getByRole('button', { name: 'Bookmark Quick Start: Using Course Trees' })
    );
    fireEvent.click(screen.getByRole('link', { name: 'Quick Start: Using Course Trees' }));
    await screen.findByRole(
      'heading',
      { level: 1, name: 'Quick Start: Using Course Trees' },
      { timeout: 5000 }
    );
    fireEvent.click(
      screen.getByRole('button', { name: /Browsing & Bookmarks, status todo/i }),
      { shiftKey: true }
    );
    fireEvent.click(screen.getByRole('link', { name: 'All Courses' }));

    // 2. Track progress + interactive assignment score on DEMO201
    fireEvent.click(screen.getByRole('link', { name: 'Feature Showcase: Sample Course' }));
    await screen.findByRole(
      'heading',
      { level: 1, name: 'Feature Showcase: Sample Course' },
      { timeout: 5000 }
    );
    fireEvent.click(
      screen.getByRole('button', { name: /Course Overview & Tree Structure, status todo/i }),
      { shiftKey: true }
    );
    fireEvent.click(
      screen.getByRole('button', { name: /Amortized Potential Analysis, status todo/i })
    );
    const amortDrawer = getTopDialog();
    fireEvent.click(
      within(amortDrawer).getByRole('button', {
        name: /Interactive Assignment: Potential Method Practice/i,
      })
    );
    const assignModal = await screen.findByRole(
      'dialog',
      { name: /Interactive Assignment: Potential Method Practice/i },
      { timeout: 5000 }
    );
    fireEvent.click(within(assignModal).getByRole('button', { name: 'Start Assignment' }));
    fireEvent.click(within(assignModal).getAllByRole('radio')[1]); // 2
    fireEvent.click(within(assignModal).getByRole('button', { name: 'Next' }));
    fireEvent.change(within(assignModal).getByRole('textbox', { name: 'Your answer' }), {
      target: { value: '0' },
    });
    fireEvent.click(within(assignModal).getByRole('button', { name: 'Review & Submit' }));
    fireEvent.click(within(assignModal).getByRole('button', { name: 'Submit Assignment' }));
    expect(within(assignModal).getByText('100%')).toBeInTheDocument();
    fireEvent.click(within(assignModal).getByRole('button', { name: 'Close' }));
    expect(within(amortDrawer).getByText('Best: 100%')).toBeInTheDocument();
    fireEvent.keyDown(window, { key: 'Escape' });

    // 3. Export single-course backup (This Course) & full backup (All Courses) from DEMO201
    fireEvent.click(screen.getByRole('button', { name: 'Backup Progress' }));
    let backupDialog = getTopDialog();
    expect(within(backupDialog).getByRole('tab', { name: 'This Course (DEMO201)' })).toHaveAttribute(
      'aria-selected',
      'true'
    );

    let blobCount = mocks.createdBlobs.length;
    fireEvent.click(
      within(backupDialog).getByRole('button', { name: 'Download DEMO201 Progress' })
    );
    expect(mocks.createdBlobs.length).toBe(blobCount + 1);
    const demo201BackupJson = await mocks.createdBlobs[mocks.createdBlobs.length - 1].readText();

    fireEvent.click(within(backupDialog).getByRole('tab', { name: 'All Courses' }));
    blobCount = mocks.createdBlobs.length;
    fireEvent.click(within(backupDialog).getByRole('button', { name: 'Download Progress' }));
    expect(mocks.createdBlobs.length).toBe(blobCount + 1);
    const fullBackupJson = await mocks.createdBlobs[mocks.createdBlobs.length - 1].readText();
    fireEvent.keyDown(window, { key: 'Escape' });

    // 4. Reset catalog via deleting both courses and clicking Restore Sample Courses
    fireEvent.click(screen.getByRole('link', { name: 'All Courses' }));
    await deleteCourseFromCatalog('Quick Start: Using Course Trees');
    await deleteCourseFromCatalog('Feature Showcase: Sample Course');
    expect(screen.getByText('Your course catalog is empty.')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Restore Sample Courses' }));
    expect(screen.getByText('Quick Start: Using Course Trees')).toBeInTheDocument();
    expect(screen.getByText('Feature Showcase: Sample Course')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Bookmarked (0)' })).toBeInTheDocument();

    // 5. Selective single-course restore for DEMO201 only
    fireEvent.click(screen.getByRole('link', { name: 'Feature Showcase: Sample Course' }));
    await screen.findByRole(
      'heading',
      { level: 1, name: 'Feature Showcase: Sample Course' },
      { timeout: 5000 }
    );
    fireEvent.click(screen.getByRole('button', { name: 'Backup Progress' }));
    backupDialog = getTopDialog();
    fireEvent.change(within(backupDialog).getByLabelText('Restore from JSON'), {
      target: { value: demo201BackupJson },
    });
    fireEvent.click(
      within(backupDialog).getByRole('button', { name: 'Restore DEMO201 Progress' })
    );
    const confirmSingle = getTopDialog();
    fireEvent.click(within(confirmSingle).getByRole('button', { name: 'Restore Progress' }));
    expect(within(backupDialog).getByText('Progress restored for DEMO201.')).toBeInTheDocument();
    fireEvent.keyDown(window, { key: 'Escape' });

    // Verify DEMO201 restored while GUIDE101 remains unprogress/unbookmarked
    fireEvent.click(screen.getByRole('link', { name: 'All Courses' }));
    expect(screen.getByRole('link', { name: 'Bookmarked (0)' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('tab', { name: 'In Progress' }));
    expect(screen.getByText('Feature Showcase: Sample Course')).toBeInTheDocument();
    expect(screen.queryByText('Quick Start: Using Course Trees')).not.toBeInTheDocument();

    // 6. Clear progress again and restore Full Backup (All Courses)
    fireEvent.click(screen.getByRole('button', { name: /Backup & Restore Progress/i }));
    backupDialog = getTopDialog();
    fireEvent.change(within(backupDialog).getByLabelText('Restore from JSON'), {
      target: { value: '{"version":1,"statuses":{},"bookmarks":[]}' },
    });
    fireEvent.click(within(backupDialog).getByRole('button', { name: 'Restore Progress' }));
    fireEvent.click(within(getTopDialog()).getByRole('button', { name: 'Restore Progress' }));
    expect(within(backupDialog).getByText('Progress restored for all courses.')).toBeInTheDocument();

    fireEvent.change(within(backupDialog).getByLabelText('Restore from JSON'), {
      target: { value: fullBackupJson },
    });
    fireEvent.click(within(backupDialog).getByRole('button', { name: 'Restore Progress' }));
    fireEvent.click(within(getTopDialog()).getByRole('button', { name: 'Restore Progress' }));
    expect(within(backupDialog).getByText('Progress restored for all courses.')).toBeInTheDocument();
    fireEvent.keyDown(window, { key: 'Escape' });

    // 7. Remount and verify statuses, bookmarks, and Best: 100% score survive
    view1.unmount();
    renderApp('/?tab=in-progress');
    expect(screen.getByRole('link', { name: 'Bookmarked (1)' })).toBeInTheDocument();
    expect(screen.getByText('Quick Start: Using Course Trees')).toBeInTheDocument();
    expect(screen.getByText('Feature Showcase: Sample Course')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('link', { name: 'Feature Showcase: Sample Course' }));
    await screen.findByRole(
      'heading',
      { level: 1, name: 'Feature Showcase: Sample Course' },
      { timeout: 5000 }
    );
    fireEvent.click(
      screen.getByRole('button', { name: /Amortized Potential Analysis, status todo/i })
    );
    expect(within(getTopDialog()).getByText('Best: 100%')).toBeInTheDocument();
  }, 15_000);

  it('Workflow 4: Mobile study session (375x812 Dark Mode), auto-fit tree, >=44px touch targets, Notes tab, YouTube embed & leaving-app dialog', async () => {
    mocks.setViewportWidth(375);
    renderApp('/');

    // 1. Toggle Dark mode (System -> Light -> Dark) & bookmark DEMO201
    fireEvent.click(screen.getByRole('button', { name: /^Theme: System/i }));
    fireEvent.click(screen.getByRole('button', { name: /^Theme: Light/i }));
    expect(document.documentElement.classList.contains('dark')).toBe(true);
    expect(window.localStorage.getItem(STORAGE_KEYS.theme)).toBe('dark');

    fireEvent.click(
      screen.getByRole('button', { name: 'Bookmark Feature Showcase: Sample Course' })
    );

    // Verify Navbar hides "Bookmarked" label on mobile while showing badge ([DES-001])
    const navBookmarkLink = screen.getByRole('link', { name: 'Bookmarked (1)' });
    expect(within(navBookmarkLink).getByText('Bookmarked')).toHaveClass('hidden', 'sm:inline');
    expect(within(navBookmarkLink).getByText('1')).toBeVisible();

    // 2. Open DEMO201 Tree -> initial auto-fit zoom < 100% ([DES-002])
    fireEvent.click(screen.getByRole('link', { name: 'Feature Showcase: Sample Course' }));
    expect(
      await screen.findByRole(
        'heading',
        { level: 1, name: 'Feature Showcase: Sample Course' },
        { timeout: 5000 }
      )
    ).toBeInTheDocument();

    const resetZoomBtn = screen.getByRole('button', { name: 'Reset zoom' });
    const zoomMatch = /(\d+)%/.exec(resetZoomBtn.textContent ?? '');
    expect(zoomMatch).not.toBeNull();
    expect(Number(zoomMatch?.[1])).toBeLessThan(100);

    // 3. Verify & interact with >= 44x44px hit-target controls ([DES-019])
    const headerBookmarkBtn = screen.getByRole('button', { name: 'Remove from bookmarks' });
    const headerExpandBtn = screen.getByRole('button', { name: 'Expand course actions' });
    const zoomInBtn = screen.getByRole('button', { name: 'Zoom in' });
    const fitBtn = screen.getByRole('button', { name: 'Fit tree to screen' });
    const filterDoneBtn = screen.getAllByRole('button', { name: 'Done' })[0];

    assertHitTargetAtLeast44Px(headerBookmarkBtn);
    assertHitTargetAtLeast44Px(headerExpandBtn);
    assertHitTargetAtLeast44Px(zoomInBtn);
    assertHitTargetAtLeast44Px(fitBtn);
    assertHitTargetAtLeast44Px(filterDoneBtn);

    fireEvent.click(headerExpandBtn);
    expect(headerExpandBtn).toHaveAttribute('aria-expanded', 'true');
    fireEvent.click(zoomInBtn);
    fireEvent.click(fitBtn);

    // 4. Open drawer -> verify "Materials" and "Notes" tabs ([DES-007]), open YouTube embed & leaving-app modal
    fireEvent.click(
      screen.getByRole('button', { name: /Course Overview & Tree Structure, status todo/i })
    );
    const drawer = getTopDialog();
    expect(within(drawer).getByRole('tab', { name: 'Materials' })).toBeInTheDocument();
    const notesTab = within(drawer).getByRole('tab', { name: 'Notes' });
    expect(notesTab).toBeInTheDocument();
    expect(within(drawer).queryByRole('tab', { name: 'Study Notes' })).not.toBeInTheDocument();

    fireEvent.click(notesTab);
    expect(within(drawer).getByText(/Key Study Notes/i)).toBeInTheDocument();
    fireEvent.click(within(drawer).getByRole('tab', { name: 'Materials' }));

    // Open YouTube video in-app
    fireEvent.click(within(drawer).getByRole('button', { name: /Course Intro Walkthrough Video/i }));
    const ytViewer = await screen.findByRole(
      'dialog',
      { name: 'Course Intro Walkthrough Video' },
      { timeout: 5000 }
    );
    const ytIframe = within(ytViewer).getByTitle('Course Intro Walkthrough Video');
    expect(ytIframe).toHaveAttribute(
      'src',
      expect.stringContaining('https://www.youtube-nocookie.com/embed/ZA-tUyM_y7s')
    );
    expect(ytIframe).toHaveAttribute('referrerPolicy', 'no-referrer');
    fireEvent.keyDown(window, { key: 'Escape' });

    // Trigger leaving-app ConfirmDialog on generic external link
    fireEvent.click(
      within(drawer).getByRole('button', { name: /Lecture 01 Slides: Course Roadmap/i })
    );
    const leavingDialog = getTopDialog();
    expect(leavingDialog).toHaveTextContent(/ocw\.mit\.edu/i);
    fireEvent.click(within(leavingDialog).getByRole('button', { name: 'Open in new tab' }));
    expect(mocks.openSpy).toHaveBeenCalledWith(
      'https://ocw.mit.edu/courses/6-006-introduction-to-algorithms-spring-2020/pages/lecture-notes/',
      '_blank',
      'noopener,noreferrer'
    );
  });

  it('Workflow 5: Multi-tab concurrent authoring, chapter deletion prerequisite pruning ([CODE-002]), IDB lease protection ([SEC-002]) & corrupt progress recovery ([SEC-001])', async () => {
    // Tab 1 opens /editor/new and uploads an unsaved file
    const tab1 = renderApp('/editor/new');
    expect(await screen.findByText('NEW COURSE', {}, { timeout: 5000 })).toBeInTheDocument();

    const tab1El = tab1.container;
    const tab1LessonEl = tab1El.querySelector('[data-edit-lesson]') as HTMLElement;
    expect(tab1LessonEl).not.toBeNull();
    fireEvent.click(within(tab1LessonEl).getByRole('button', { name: 'Add Material' }));
    fireEvent.click(within(tab1LessonEl).getByRole('button', { name: 'Upload' }));
    const tab1FileInput = tab1LessonEl.querySelector(
      'input[aria-label="Upload material file"]'
    ) as HTMLInputElement;
    const tab1File = makeSyntheticFile(
      'tab1-draft-notes.txt',
      'Unsaved file in Tab 1',
      'text/plain'
    );
    fireEvent.change(tab1FileInput, { target: { files: [tab1File] } });

    await waitFor(async () => {
      const records = await readIdbFileRecords();
      expect(records.some((r) => r.name === 'tab1-draft-notes.txt')).toBe(true);
    });

    // Tab 2 edits DEMO201 in an isolated tab session, deletes Chapter 2 (referenced by Chapter 3 and Spine Supplement S1), saves, and closes
    await withIsolatedTabSession(async () => {
      const tab2 = renderApp('/course/demo201-feature-showcase/edit');
      const tab2El = tab2.container;
      expect(await within(tab2El).findByText('EDIT COURSE', {}, { timeout: 5000 })).toBeInTheDocument();

      const ch2Card = tab2El.querySelector(
        '[data-edit-chapter="demo201-ch2-six-lesson-deep-dive"]'
      ) as HTMLElement;
      expect(ch2Card).not.toBeNull();
      fireEvent.click(within(ch2Card).getByRole('button', { name: 'Delete chapter' }));
      const confirmDeleteCh2 = getTopDialog();
      fireEvent.click(within(confirmDeleteCh2).getByRole('button', { name: 'Delete Chapter' }));

      // Save in Tab 2 must succeed because dangling prerequisites on Ch3 and Spine S1 are pruned ([CODE-002])
      fireEvent.click(within(tab2El).getByRole('button', { name: 'Save Course' }));
      expect(
        await within(tab2El).findByRole('tab', { name: 'Course Tree' }, { timeout: 5000 })
      ).toBeInTheDocument();
      expect(
        within(tab2El).getByRole('heading', {
          level: 1,
          name: 'Feature Showcase: Sample Course',
        })
      ).toBeInTheDocument();
      expect(within(tab2El).queryByRole('button', { name: /Six-Lesson Deep Dive/i })).toBeNull();

      tab2.unmount();
    });

    // Tab 1's file must still survive in IndexedDB after Tab 2 saved and closed
    const recordsAfterTab2Close = await readIdbFileRecords();
    expect(recordsAfterTab2Close.some((r) => r.name === 'tab1-draft-notes.txt')).toBe(true);

    // Simulate corrupt JSON in progress storage on a fresh reload (Tab 3) while Tab 1 remains open
    const corruptRaw = '{"version":1,"statuses":BROKEN_JSON';
    window.localStorage.setItem(STORAGE_KEYS.progress, corruptRaw);

    await withIsolatedTabSession(async () => {
      const tab3 = renderApp('/');
      const tab3El = tab3.container;

      // Verify [SEC-001] recovery alert banner & _corrupt_backup preservation
      const alertBanner = await within(tab3El).findByRole('alert');
      expect(alertBanner).toHaveTextContent(/progress/i);
      expect(window.localStorage.getItem(STORAGE_KEYS.progressCorruptBackup)).toBe(corruptRaw);

      // Verify Tab 2's pruned DEMO201 course loads cleanly without Ch2
      fireEvent.click(within(tab3El).getByRole('link', { name: 'Feature Showcase: Sample Course' }));
      expect(
        await within(tab3El).findByRole(
          'heading',
          {
            level: 1,
            name: 'Feature Showcase: Sample Course',
          },
          { timeout: 5000 }
        )
      ).toBeInTheDocument();
      expect(within(tab3El).queryByRole('button', { name: /Six-Lesson Deep Dive/i })).toBeNull();
      expect(within(tab3El).getByRole('button', { name: /Midterm Checkpoint/i })).toBeInTheDocument();

      // Wait briefly for any startup GC effect on Tab 3 to settle, then verify Tab 1's IDB file is intact ([SEC-002])
      await new Promise((resolve) => setTimeout(resolve, 40));
      const recordsAfterTab3Load = await readIdbFileRecords();
      expect(recordsAfterTab3Load.some((r) => r.name === 'tab1-draft-notes.txt')).toBe(true);

      tab3.unmount();
    });
    tab1.unmount();
  }, 20_000);

  it('Workflow 6: Unknown route 404 recovery ([DES-018]), Data Formats TOC, and Dirty Editor Guard Save & Leave via SearchModal', async () => {
    // 1. Unknown top-level route renders NotFoundPage without redirecting silently
    const view = renderApp('/this-route-does-not-exist-404');
    expect(screen.getByRole('link', { name: 'Back to All Courses' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { level: 1, name: 'Courser' })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('link', { name: 'Back to All Courses' }));
    expect(screen.getByRole('heading', { level: 1, name: 'Courser' })).toBeInTheDocument();

    // 2. Explore Data Formats page
    fireEvent.click(screen.getByRole('link', { name: /Data formats/i }));
    expect(
      await screen.findByRole(
        'heading',
        { name: /Course & Progress JSON Formats/i },
        { timeout: 5000 }
      )
    ).toBeInTheDocument();

    // 3. Edit DEMO201, make unsaved edit, press Ctrl+K, jump to GUIDE101 lesson -> Save & Leave
    fireEvent.keyDown(window, { key: 'k', ctrlKey: true });
    fireEvent.change(
      screen.getByPlaceholderText(/Search courses, departments, chapters, or lessons/i),
      { target: { value: 'DEMO201' } }
    );
    fireEvent.click(
      screen.getByRole('button', { name: /DEMO201: Feature Showcase: Sample Course/i })
    );
    await screen.findByRole(
      'heading',
      { level: 1, name: 'Feature Showcase: Sample Course' },
      { timeout: 5000 }
    );
    fireEvent.click(screen.getByRole('link', { name: 'Edit Course' }));
    expect(await screen.findByText('EDIT COURSE', {}, { timeout: 5000 })).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/Course Title/i), {
      target: { value: 'Feature Showcase: Revised Edition' },
    });

    fireEvent.keyDown(window, { key: 'k', ctrlKey: true });
    fireEvent.change(
      screen.getByPlaceholderText(/Search courses, departments, chapters, or lessons/i),
      { target: { value: 'Searching with Ctrl+K' } }
    );
    fireEvent.click(screen.getByRole('button', { name: /Searching with Ctrl\+K/i }));

    // Dirty editor guard modal intercepts navigation
    const unsavedDialog = screen.getByRole('dialog', { name: 'Unsaved changes' });
    fireEvent.click(within(unsavedDialog).getByRole('button', { name: 'Save & Leave' }));

    // Lands directly in GUIDE101 lesson drawer & persisted edited DEMO201 title
    expect(
      await screen.findByRole('dialog', { name: 'Searching with Ctrl+K' })
    ).toBeInTheDocument();
    fireEvent.keyDown(window, { key: 'Escape' });

    view.unmount();
    renderApp('/');
    expect(screen.getByText('Feature Showcase: Revised Edition')).toBeInTheDocument();
  }, 15_000);

  it('Workflow 7: Tablet viewport (768px) layout across Catalog, Course View, and Course Editor', async () => {
    mocks.setViewportWidth(768);
    renderApp('/');

    // 1. Catalog at 768px (md: breakpoint active): search label visible & responsive multi-column grid
    const searchBtn = screen.getByRole('button', { name: 'Search courses and lessons' });
    expect(within(searchBtn).getByText('Search lessons...')).toHaveClass('hidden', 'md:inline');
    expect(within(searchBtn).getByText('Ctrl K')).toHaveClass('hidden', 'md:inline');

    const deptGrid = screen.getByText('Feature Showcase: Sample Course').closest('.grid');
    expect(deptGrid).not.toBeNull();
    expect(deptGrid).toHaveClass('sm:grid-cols-2', 'md:grid-cols-3');

    // 2. Course View at 768px (sm: breakpoint active): toolbar expanded & tree rendered
    fireEvent.click(screen.getByRole('link', { name: 'Feature Showcase: Sample Course' }));
    expect(
      await screen.findByRole(
        'heading',
        { level: 1, name: 'Feature Showcase: Sample Course' },
        { timeout: 5000 }
      )
    ).toBeInTheDocument();

    const extraActions = document.getElementById('course-header-extra-actions');
    expect(extraActions).not.toBeNull();
    expect(extraActions).toHaveClass(
      'sm:visible',
      'sm:opacity-100',
      'sm:max-w-none',
      'sm:pointer-events-auto'
    );
    expect(screen.getByRole('button', { name: 'Expand course actions' })).toHaveClass('sm:hidden');
    expect(
      within(extraActions as HTMLElement).getByRole('link', { name: 'Edit Course' })
    ).toBeInTheDocument();
    expect(
      within(extraActions as HTMLElement).getByRole('button', { name: 'Download SVG' })
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: /Course Overview & Tree Structure, status todo/i })
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Reset zoom' })).toBeInTheDocument();

    // 3. Course Editor at 768px: sm:grid-cols-12 custom fields, sm:contents material row & logical Tab order
    fireEvent.click(screen.getByRole('link', { name: 'Edit Course' }));
    expect(await screen.findByText('EDIT COURSE', {}, { timeout: 5000 })).toBeInTheDocument();

    const stickyBar = screen.getByTestId('editor-sticky-bar');
    fireEvent.click(within(stickyBar).getByRole('button', { name: /^Add$/i }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'Add Supplement' }));

    const addFieldBtn = screen.getByRole('button', { name: 'Add Field' });
    const supCard = addFieldBtn.closest('[data-edit-supplement]') as HTMLElement | null;
    expect(supCard).not.toBeNull();
    const supScope = within(supCard as HTMLElement);

    fireEvent.click(addFieldBtn);
    const typeSelect = supScope.getByLabelText('Custom field 1 type');
    const customFieldRow = typeSelect.closest('.sm\\:grid-cols-12');
    expect(customFieldRow).not.toBeNull();
    expect(customFieldRow).toHaveClass('flex-wrap', 'sm:grid', 'sm:grid-cols-12');

    const labelInput = supScope.getByLabelText('Custom field 1 label');
    const valueInput = supScope.getByLabelText('Custom field 1 value');
    const removeFieldBtn = supScope.getByRole('button', { name: 'Remove custom field 1' });
    expect(labelInput.parentElement?.parentElement).toHaveClass('sm:contents');
    expect(
      Boolean(typeSelect.compareDocumentPosition(labelInput) & Node.DOCUMENT_POSITION_FOLLOWING)
    ).toBe(true);
    expect(
      Boolean(labelInput.compareDocumentPosition(valueInput) & Node.DOCUMENT_POSITION_FOLLOWING)
    ).toBe(true);
    expect(
      Boolean(valueInput.compareDocumentPosition(removeFieldBtn) & Node.DOCUMENT_POSITION_FOLLOWING)
    ).toBe(true);

    fireEvent.click(supScope.getByRole('button', { name: 'Add Material' }));
    const sourceRow = supScope.getByTestId('material-source-row');
    expect(sourceRow).toHaveClass('sm:contents');

    const kindSelect = supScope.getByLabelText('Resource kind');
    const matTitle = supScope.getByLabelText('Material title');
    const linkModeBtn = within(sourceRow).getByRole('button', { name: 'Link' });
    const matUrl = within(sourceRow).getByLabelText('Material URL');
    const pinBtn = supScope.getByRole('button', { name: 'Pin as recommended' });
    const removeMatBtn = supScope.getByRole('button', { name: 'Remove material' });

    expect(
      Boolean(kindSelect.compareDocumentPosition(matTitle) & Node.DOCUMENT_POSITION_FOLLOWING)
    ).toBe(true);
    expect(
      Boolean(matTitle.compareDocumentPosition(linkModeBtn) & Node.DOCUMENT_POSITION_FOLLOWING)
    ).toBe(true);
    expect(
      Boolean(linkModeBtn.compareDocumentPosition(matUrl) & Node.DOCUMENT_POSITION_FOLLOWING)
    ).toBe(true);
    expect(
      Boolean(matUrl.compareDocumentPosition(pinBtn) & Node.DOCUMENT_POSITION_FOLLOWING)
    ).toBe(true);
    expect(
      Boolean(pinBtn.compareDocumentPosition(removeMatBtn) & Node.DOCUMENT_POSITION_FOLLOWING)
    ).toBe(true);
  }, 15_000);
});
