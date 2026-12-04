import { act, cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  installBrowserMocks,
  makeSyntheticFile,
  readIdbFileRecords,
  renderApp,
  resetBrowserState,
  STORAGE_KEYS,
  type BrowserMocksHandle,
} from './helpers/appHarness';
import {
  buildZipAttachmentPath,
  createCourseZipBlob,
  openCourseZipArchive,
} from '@/lib/courseZip';
import {
  buildCourseZipWithTwoAttachmentsFile,
  buildPrototypeAttackCourseJson,
  buildPrototypeAttackProgressJson,
  buildValidAssessmentExportPayload,
  buildValidCourseExportPayload,
  buildValidProgressBackupPayload,
} from './helpers/fixtures';

const OVER_50_MB_BYTES = 50 * 1024 * 1024 + 1;

function makeOversizedSpyFile(name: string): {
  file: File;
  textSpy: ReturnType<typeof vi.fn>;
} {
  const file = makeSyntheticFile(name, '{}', 'application/json', OVER_50_MB_BYTES);
  const textSpy = vi.fn().mockRejectedValue(new Error('Pre-read guard violated: file.text() was called'));
  Object.defineProperty(file, 'text', {
    configurable: true,
    value: textSpy,
  });
  return { file, textSpy };
}

async function openEditorChapter1Lesson1Materials(): Promise<HTMLElement> {
  await screen.findByLabelText(/Course Code/i, {}, { timeout: 5000 });
  const expandCh1 = screen.queryByRole('button', { name: /Expand Chapter 1/i });
  if (expandCh1) {
    fireEvent.click(expandCh1);
  }
  const lessonCard = document.querySelector('[data-edit-lesson]') as HTMLElement | null;
  if (!lessonCard) {
    throw new Error('Expected Lesson 1 editor card to be present in Chapter 1.');
  }
  const expandLessonBtn = lessonCard.querySelector(
    'button[aria-expanded="false"]'
  ) as HTMLButtonElement | null;
  if (expandLessonBtn) {
    fireEvent.click(expandLessonBtn);
  }
  return lessonCard;
}

describe('Area A5: Assessments, LaTeX, Backup & Import/Export (E2E)', () => {
  let mocks: BrowserMocksHandle;

  beforeEach(async () => {
    await resetBrowserState();
    mocks = installBrowserMocks();
  });

  afterEach(async () => {
    vi.useRealTimers();
    mocks.restore();
    vi.restoreAllMocks();
    await resetBrowserState();
  });

  // =========================================================================
  // Tier 1: Feature Coverage (>= 5 tests)
  // =========================================================================

  it('Tier 1.1: runs DEMO201 Exam across all 4 phases with 4 question types, flag, navigator jump, timer, Passed/Not Passed, and result filters', async () => {
    renderApp('/course/demo201-feature-showcase');

    const lessonNode = await screen.findByRole(
      'button',
      {
        name: /Asymptotic Notation & Recurrences/i,
      },
      { timeout: 5000 }
    );
    fireEvent.click(lessonNode);

    const examBtn = await screen.findByRole('button', {
      name: /Interactive Quiz: Asymptotics & Master Theorem/i,
    });
    fireEvent.click(examBtn);

    // Phase 1: Pre-Start Overview
    const dialog = await screen.findByRole(
      'dialog',
      {
        name: /Interactive Quiz: Asymptotics & Master Theorem/i,
      },
      { timeout: 5000 }
    );
    expect(within(dialog).getByText('Timed Exam Overview')).toBeInTheDocument();
    expect(within(dialog).getByText('4')).toBeInTheDocument();
    expect(within(dialog).getByText('6 pts')).toBeInTheDocument();
    expect(within(dialog).getByText('70%')).toBeInTheDocument();
    expect(within(dialog).getByText('15 min')).toBeInTheDocument();
    expect(dialog.querySelector('.katex')).not.toBeNull();

    // Phase 2: Active — verify countdown timer ticks
    vi.useFakeTimers();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Start Exam' }));
    expect(within(dialog).getByLabelText('Time remaining')).toHaveTextContent('15:00');
    act(() => {
      vi.advanceTimersByTime(3000);
    });
    expect(within(dialog).getByLabelText('Time remaining')).toHaveTextContent('14:57');
    vi.useRealTimers();

    // Exam mode hides instant Check Answer and Show Hint
    expect(within(dialog).queryByRole('button', { name: 'Check Answer' })).not.toBeInTheDocument();
    expect(within(dialog).queryByRole('button', { name: /Show Hint/i })).not.toBeInTheDocument();

    // Q1 (MCQ, 2 pts): select \Theta(n log n) [index 1] & Flag question
    fireEvent.click(within(dialog).getAllByRole('radio')[1]);
    fireEvent.click(within(dialog).getByRole('button', { name: 'Flag question' }));
    expect(within(dialog).getByRole('button', { name: 'Unflag question' })).toHaveAttribute(
      'aria-pressed',
      'true'
    );
    expect(
      within(dialog).getByRole('button', { name: 'Jump to question 1 (flagged)' })
    ).toBeInTheDocument();

    // Jump via navigator to Q4 (Short Answer, 1 pt): answer '2'
    fireEvent.click(within(dialog).getByRole('button', { name: 'Jump to question 4' }));
    expect(within(dialog).getByText('Question 4 of 4')).toBeInTheDocument();
    fireEvent.change(within(dialog).getByLabelText('Your answer'), {
      target: { value: '2' },
    });

    // Jump via navigator to Q2 (Multi-Select, 2 pts): select [0, 1, 3]
    fireEvent.click(within(dialog).getByRole('button', { name: 'Jump to question 2' }));
    expect(within(dialog).getByText('Question 2 of 4')).toBeInTheDocument();
    const q2Checks = within(dialog).getAllByRole('checkbox');
    fireEvent.click(q2Checks[0]);
    fireEvent.click(q2Checks[1]);
    fireEvent.click(q2Checks[3]);

    // Move to Q3 (True/False, 1 pt): select True [index 0]
    fireEvent.click(within(dialog).getByRole('button', { name: 'Next' }));
    expect(within(dialog).getByText('Question 3 of 4')).toBeInTheDocument();
    fireEvent.click(within(dialog).getAllByRole('radio')[0]);

    // Jump to Q4 to reveal "Review & Submit"
    fireEvent.click(within(dialog).getByRole('button', { name: 'Jump to question 4' }));
    fireEvent.click(within(dialog).getByRole('button', { name: 'Review & Submit' }));

    // Phase 3: Pre-Submit Review
    expect(within(dialog).getByText('Review Before Submitting')).toBeInTheDocument();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Submit Exam' }));

    // Phase 4: Results (100% Passed)
    expect(within(dialog).getByText('100%')).toBeInTheDocument();
    expect(within(dialog).getByText('Passed')).toBeInTheDocument();
    expect(within(dialog).getByText(/Score: 6 \/ 6 pts/)).toBeInTheDocument();

    // Retake to exercise Not Passed + Incorrect / Unanswered / Flagged filters
    fireEvent.click(within(dialog).getByRole('button', { name: 'Retake' }));
    fireEvent.click(within(dialog).getByRole('button', { name: 'Start Exam' }));

    // Q1: answer incorrectly (index 0) and flag it
    fireEvent.click(within(dialog).getAllByRole('radio')[0]);
    fireEvent.click(within(dialog).getByRole('button', { name: 'Flag question' }));

    // Q2: answer correctly [0, 1, 3] (2 pts)
    fireEvent.click(within(dialog).getByRole('button', { name: 'Next' }));
    const retakeChecks = within(dialog).getAllByRole('checkbox');
    fireEvent.click(retakeChecks[0]);
    fireEvent.click(retakeChecks[1]);
    fireEvent.click(retakeChecks[3]);

    // Leave Q3 unanswered; jump to Q4 and answer '2' (1 pt) -> 3/6 = 50% Not Passed
    fireEvent.click(within(dialog).getByRole('button', { name: 'Jump to question 4' }));
    fireEvent.change(within(dialog).getByLabelText('Your answer'), {
      target: { value: '2' },
    });

    fireEvent.click(within(dialog).getByRole('button', { name: 'Review & Submit' }));
    fireEvent.click(within(dialog).getByRole('button', { name: 'Submit Exam' }));
    // Confirm unanswered questions prompt
    const submitButtons = screen.getAllByRole('button', { name: 'Submit Exam' });
    fireEvent.click(submitButtons[submitButtons.length - 1]);

    expect(within(dialog).getByText('50%')).toBeInTheDocument();
    expect(within(dialog).getByText('Not Passed')).toBeInTheDocument();

    // Exercise All / Incorrect / Unanswered / Flagged filter pills
    const allPill = within(dialog).getByRole('button', { name: 'All (4)' });
    const incorrectPill = within(dialog).getByRole('button', { name: 'Incorrect (1)' });
    const unansweredPill = within(dialog).getByRole('button', { name: 'Unanswered (1)' });
    const flaggedPill = within(dialog).getByRole('button', { name: 'Flagged (1)' });

    expect(allPill).toHaveAttribute('aria-pressed', 'true');
    expect(within(dialog).getAllByText(/Question \d ·/)).toHaveLength(4);

    fireEvent.click(incorrectPill);
    expect(incorrectPill).toHaveAttribute('aria-pressed', 'true');
    expect(within(dialog).getByText(/Question 1 · 0\/2 pts/)).toBeInTheDocument();
    expect(within(dialog).queryByText(/Question 3 ·/)).not.toBeInTheDocument();

    fireEvent.click(unansweredPill);
    expect(unansweredPill).toHaveAttribute('aria-pressed', 'true');
    expect(within(dialog).getByText(/Question 3 · 0\/1 pts/)).toBeInTheDocument();
    expect(within(dialog).queryByText(/Question 1 ·/)).not.toBeInTheDocument();

    fireEvent.click(flaggedPill);
    expect(flaggedPill).toHaveAttribute('aria-pressed', 'true');
    expect(within(dialog).getByText(/Question 1 · 0\/2 pts/)).toBeInTheDocument();
    expect(within(dialog).queryByText(/Question 2 ·/)).not.toBeInTheDocument();
  }, 15_000);

  it('Tier 1.2: runs DEMO201 Assignment with Show/Hide Hint, instant Check, submit, Best badge, and persistence across remount', async () => {
    renderApp('/course/demo201-feature-showcase');

    const lessonNode = await screen.findByRole(
      'button',
      {
        name: /Amortized Potential Analysis/i,
      },
      { timeout: 5000 }
    );
    fireEvent.click(lessonNode);

    const assignmentBtn = await screen.findByRole('button', {
      name: /Interactive Assignment: Potential Method Practice/i,
    });
    fireEvent.click(assignmentBtn);

    const dialog = await screen.findByRole(
      'dialog',
      {
        name: /Interactive Assignment: Potential Method Practice/i,
      },
      { timeout: 5000 }
    );
    expect(within(dialog).getByText('Practice Assignment Overview')).toBeInTheDocument();
    expect(within(dialog).getByText('Untimed')).toBeInTheDocument();

    fireEvent.click(within(dialog).getByRole('button', { name: 'Start Assignment' }));

    // Toggle Hint on Q1
    expect(within(dialog).queryByText(/bits flip from/i)).not.toBeInTheDocument();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Show Hint' }));
    expect(within(dialog).getByText(/bits flip from/i)).toBeInTheDocument();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Hide Hint' }));
    expect(within(dialog).queryByText(/bits flip from/i)).not.toBeInTheDocument();

    // Instant Check disabled until answered
    const checkBtn = within(dialog).getByRole('button', { name: 'Check Answer' });
    expect(checkBtn).toBeDisabled();
    fireEvent.click(within(dialog).getAllByRole('radio')[1]);
    expect(checkBtn).toBeEnabled();
    fireEvent.click(checkBtn);
    expect(within(dialog).getByText('Correct')).toBeInTheDocument();
    expect(within(dialog).getByText(/Explanation:/)).toBeInTheDocument();

    // Q2: check an incorrect answer first, then submit (50% < 60% Not Passed)
    fireEvent.click(within(dialog).getByRole('button', { name: 'Next' }));
    fireEvent.change(within(dialog).getByLabelText('Your answer'), {
      target: { value: '99' },
    });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Check Answer' }));
    expect(within(dialog).getByText('Incorrect')).toBeInTheDocument();
    expect(within(dialog).getByText(/Accepted \/ Correct:/)).toBeInTheDocument();

    fireEvent.click(within(dialog).getByRole('button', { name: 'Review & Submit' }));
    fireEvent.click(within(dialog).getByRole('button', { name: 'Submit Assignment' }));
    expect(within(dialog).getByText('50%')).toBeInTheDocument();
    expect(within(dialog).getByText('Not Passed')).toBeInTheDocument();

    fireEvent.click(within(dialog).getByRole('button', { name: 'Close' }));
    expect(await screen.findByText('Best: 50%')).toBeInTheDocument();

    // Retake for 100% and verify Best badge updates & persists across remount
    fireEvent.click(
      screen.getByRole('button', { name: /Interactive Assignment: Potential Method Practice/i })
    );
    const dialog2 = await screen.findByRole('dialog', {
      name: /Interactive Assignment: Potential Method Practice/i,
    });
    fireEvent.click(within(dialog2).getByRole('button', { name: 'Start Assignment' }));
    fireEvent.click(within(dialog2).getAllByRole('radio')[1]);
    fireEvent.click(within(dialog2).getByRole('button', { name: 'Next' }));
    fireEvent.change(within(dialog2).getByLabelText('Your answer'), {
      target: { value: '0' },
    });
    fireEvent.click(within(dialog2).getByRole('button', { name: 'Review & Submit' }));
    fireEvent.click(within(dialog2).getByRole('button', { name: 'Submit Assignment' }));
    expect(within(dialog2).getByText('100%')).toBeInTheDocument();
    expect(within(dialog2).getByText('Passed')).toBeInTheDocument();
    fireEvent.click(within(dialog2).getByRole('button', { name: 'Close' }));

    expect(await screen.findByText('Best: 100%')).toBeInTheDocument();

    // Remount app and verify Best: 100% persists from localStorage
    cleanup();
    const view = renderApp(
      '/course/demo201-feature-showcase?lesson=demo201-ch2-l3-amortized-potential-analysis'
    );
    expect(await view.findByText('Best: 100%', {}, { timeout: 5000 })).toBeInTheDocument();
  }, 15_000);

  it('Tier 1.3: AssessmentBuilderModal builds all 4 question types, sets referrerPolicy="no-referrer" on header image URL, exports/imports .assessment.json, and saves into course', async () => {
    renderApp('/editor/new');

    const lessonCard = await openEditorChapter1Lesson1Materials();
    fireEvent.click(within(lessonCard).getByRole('button', { name: /Add Material/i }));

    fireEvent.change(within(lessonCard).getByLabelText('Resource kind'), {
      target: { value: 'exam' },
    });
    fireEvent.click(within(lessonCard).getByRole('button', { name: /^Interactive$/i }));
    fireEvent.click(within(lessonCard).getByRole('button', { name: /Build \/ Edit/i }));

    const builderDialog = await screen.findByRole(
      'dialog',
      { name: 'Assessment Builder' },
      { timeout: 5000 }
    );
    fireEvent.change(within(builderDialog).getByLabelText('Assessment title'), {
      target: { value: 'A5 Builder Exam' },
    });

    // Q1: MCQ + Header Image URL ([SEC-008] http:// warning & referrerPolicy="no-referrer")
    fireEvent.change(within(builderDialog).getByLabelText('Question text'), {
      target: { value: 'Solve $x^2 = 4$' },
    });
    const imageUrlInput = within(builderDialog).getByLabelText('Question image URL');
    const headerImageSection =
      (imageUrlInput.closest('div')?.parentElement?.textContent?.includes('Header Image')
        ? imageUrlInput.closest('div')?.parentElement
        : imageUrlInput.closest('div')) ?? builderDialog;
    const httpWarningRe =
      /mixed[- ]content|insecure|may be blocked|non-https|(?:http:\/\/|unencrypted)[^\n]*(?:block|warn|https|insecure)/i;

    expect(headerImageSection.textContent ?? '').not.toMatch(httpWarningRe);
    fireEvent.change(imageUrlInput, {
      target: { value: 'http://example.com/diagram.png' },
    });
    expect(headerImageSection.textContent ?? '').toMatch(httpWarningRe);
    fireEvent.change(imageUrlInput, {
      target: { value: 'https://example.com/diagram.png' },
    });
    expect(headerImageSection.textContent ?? '').not.toMatch(httpWarningRe);
    const headerImg = within(builderDialog).getByAltText('Question header');
    expect(headerImg).toHaveAttribute('src', 'https://example.com/diagram.png');
    expect(headerImg).toHaveAttribute('referrerpolicy', 'no-referrer');

    // Q2: Multi-Select
    fireEvent.click(within(builderDialog).getByRole('button', { name: /Add Question/i }));
    fireEvent.change(within(builderDialog).getByLabelText('Question type'), {
      target: { value: 'multi-select' },
    });
    fireEvent.change(within(builderDialog).getByLabelText('Question text'), {
      target: { value: 'Select all primes' },
    });
    fireEvent.click(within(builderDialog).getByLabelText('Mark option 2 as correct'));

    // Q3: True/False
    fireEvent.click(within(builderDialog).getByRole('button', { name: /Add Question/i }));
    fireEvent.change(within(builderDialog).getByLabelText('Question type'), {
      target: { value: 'true-false' },
    });
    fireEvent.change(within(builderDialog).getByLabelText('Question text'), {
      target: { value: '2 is prime' },
    });
    fireEvent.click(within(builderDialog).getByLabelText('Mark option 1 as correct'));

    // Q4: Short Answer
    fireEvent.click(within(builderDialog).getByRole('button', { name: /Add Question/i }));
    fireEvent.change(within(builderDialog).getByLabelText('Question type'), {
      target: { value: 'short-answer' },
    });
    fireEvent.change(within(builderDialog).getByLabelText('Question text'), {
      target: { value: 'Answer to everything?' },
    });
    fireEvent.change(within(builderDialog).getByLabelText('Accepted answer 1'), {
      target: { value: '42' },
    });

    // Export .assessment.json
    fireEvent.click(within(builderDialog).getByRole('button', { name: /Export JSON/i }));
    await waitFor(() => {
      expect(mocks.anchorClicks).toHaveLength(1);
    });
    expect(mocks.anchorClicks[0].download).toBe('a5-builder-exam.assessment.json');
    const exportedAssessment = JSON.parse(await mocks.createdBlobs[0].readText()) as {
      format: string;
      version: number;
      title: string;
      assessment: { questions: Array<{ type: string; header: { imageUrl?: string } }> };
    };
    expect(exportedAssessment.format).toBe('college-assessment');
    expect(exportedAssessment.version).toBe(1);
    expect(exportedAssessment.title).toBe('A5 Builder Exam');
    expect(exportedAssessment.assessment.questions.map((q) => q.type)).toEqual([
      'mcq',
      'multi-select',
      'true-false',
      'short-answer',
    ]);
    expect(exportedAssessment.assessment.questions[0].header.imageUrl).toBe(
      'https://example.com/diagram.png'
    );

    // Import .assessment.json via buildValidAssessmentExportPayload
    fireEvent.click(within(builderDialog).getByRole('button', { name: /Import JSON/i }));
    const importedPayload = buildValidAssessmentExportPayload({
      title: 'Imported Builder Quiz',
    });
    const importFile = makeSyntheticFile(
      'imported.assessment.json',
      JSON.stringify(importedPayload),
      'application/json'
    );
    fireEvent.change(within(builderDialog).getByLabelText('Import assessment JSON file'), {
      target: { files: [importFile] },
    });
    await waitFor(() => {
      expect(within(builderDialog).getByLabelText('Paste assessment JSON')).not.toHaveValue('');
    });
    fireEvent.click(within(builderDialog).getByRole('button', { name: 'Apply Import' }));

    await waitFor(() => {
      expect(within(builderDialog).getByLabelText('Assessment title')).toHaveValue(
        'Imported Builder Quiz'
      );
    });
    expect(within(builderDialog).getByLabelText('Question text')).toHaveValue(
      'What is the tight bound for $$T(n) = 2T(n/2) + n$$?'
    );

    // Save assessment into course & save course
    fireEvent.click(within(builderDialog).getByRole('button', { name: 'Save' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(within(lessonCard).getByText(/Exam · 2 questions/)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Save Course/i }));
    const savedLessonNode = await screen.findByRole(
      'button',
      {
        name: /Course Introduction/i,
      },
      { timeout: 5000 }
    );
    fireEvent.click(savedLessonNode);
    expect(
      await screen.findByRole('button', { name: /Imported Builder Quiz/i }, { timeout: 5000 })
    ).toBeInTheDocument();
  }, 15_000);

  it('Tier 1.4: ExportCourseDialog & ImportCourseDialog export DEMO201 with/without files, auto-suffix duplicate slug, and restore attachments into IDB', async () => {
    // First attach a file to DEMO201 so we can verify export with & without uploaded files
    renderApp('/course/demo201-feature-showcase/edit');
    const lessonCard = await openEditorChapter1Lesson1Materials();
    fireEvent.click(within(lessonCard).getByRole('button', { name: /Add Material/i }));

    const noteFile = makeSyntheticFile('demo-notes.txt', 'DEMO201 portable note', 'text/plain');
    // Switch the newly added material row (last row) to Upload mode first
    const uploadModeButtons = within(lessonCard).getAllByRole('button', { name: /^Upload$/i });
    fireEvent.click(uploadModeButtons[uploadModeButtons.length - 1]);
    const activeUploadInputs = within(lessonCard).getAllByLabelText('Upload material file');
    fireEvent.change(activeUploadInputs[activeUploadInputs.length - 1], {
      target: { files: [noteFile] },
    });
    expect(await within(lessonCard).findByText('demo-notes.txt')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Save Course/i }));
    const exportBtn = await screen.findByRole('button', { name: 'Export Course' }, { timeout: 5000 });

    // Export WITH uploaded files (.course.zip)
    fireEvent.click(exportBtn);
    const exportDialog1 = await screen.findByRole('dialog', { name: 'Export Course' });
    const includeCheckbox1 = await within(exportDialog1).findByLabelText('Include uploaded files');
    expect(includeCheckbox1).toBeChecked();
    expect(await within(exportDialog1).findByText(/1 uploaded file \(/)).toBeInTheDocument();
    expect(
      within(exportDialog1).getByText('demo201-feature-showcase.course.zip')
    ).toBeInTheDocument();
    fireEvent.click(
      within(exportDialog1).getByRole('button', { name: 'Export Course' })
    );
    await waitFor(() => {
      expect(mocks.anchorClicks).toHaveLength(1);
    });
    expect(mocks.anchorClicks[0].download).toBe('demo201-feature-showcase.course.zip');
    const withFilesZipBlob = mocks.createdBlobs[0].blob as Blob;
    const openedZip = await openCourseZipArchive(withFilesZipBlob, 50 * 1024 * 1024);
    expect(openedZip.ok).toBe(true);
    if (!openedZip.ok) return;
    const withFilesEnvelope = JSON.parse(openedZip.archive.courseJsonText) as {
      version: number;
      attachments?: Array<{ name: string; path: string }>;
    };
    expect(withFilesEnvelope.version).toBe(2);
    expect(withFilesEnvelope.attachments).toHaveLength(1);
    expect(withFilesEnvelope.attachments?.[0].name).toBe('demo-notes.txt');
    const zippedNoteBlob = await openedZip.archive.readAttachmentBlob(
      withFilesEnvelope.attachments![0].path,
      'text/plain'
    );
    expect(zippedNoteBlob).not.toBeNull();
    await openedZip.archive.close();

    // Export WITHOUT uploaded files (.course.json)
    fireEvent.click(screen.getByRole('button', { name: 'Export Course' }));
    const exportDialog2 = await screen.findByRole('dialog', { name: 'Export Course' });
    fireEvent.click(await within(exportDialog2).findByLabelText('Include uploaded files'));
    expect(within(exportDialog2).getByLabelText('Include uploaded files')).not.toBeChecked();
    expect(
      within(exportDialog2).getByText('demo201-feature-showcase.course.json')
    ).toBeInTheDocument();
    fireEvent.click(
      within(exportDialog2).getByRole('button', { name: 'Export Course' })
    );
    await waitFor(() => {
      expect(mocks.anchorClicks).toHaveLength(2);
    });
    expect(mocks.anchorClicks[1].download).toBe('demo201-feature-showcase.course.json');
    const withoutFilesEnvelope = JSON.parse(await mocks.createdBlobs[1].readText()) as {
      attachments?: unknown;
    };
    expect(withoutFilesEnvelope.attachments).toBeUndefined();

    // Navigate to /editor/new and import exported .course.zip -> duplicate slug auto-suffixed to -2 with warning banner
    fireEvent.click(screen.getByRole('link', { name: /New Course/i }));
    await screen.findByLabelText(/Course Code/i, {}, { timeout: 5000 });

    fireEvent.click(screen.getByRole('button', { name: /Import Course/i }));
    const importDialog = await screen.findByRole(
      'dialog',
      { name: 'Import Course' },
      { timeout: 5000 }
    );
    const courseZipFile = new File([withFilesZipBlob], 'demo201-feature-showcase.course.zip', {
      type: 'application/zip',
    });
    fireEvent.change(within(importDialog).getByLabelText('Upload course file'), {
      target: { files: [courseZipFile] },
    });
    await waitFor(() => {
      expect(
        within(importDialog).getByText(/Loaded:\s*demo201-feature-showcase\.course\.zip/)
      ).toBeInTheDocument();
    });
    expect(within(importDialog).queryByLabelText('Course JSON')).not.toBeInTheDocument();
    fireEvent.click(within(importDialog).getByRole('button', { name: 'Import Course' }));
    await waitFor(() => {
      const alert = within(importDialog).queryByRole('alert');
      if (alert) {
        throw new Error(`Unexpected ImportCourseDialog alert: ${alert.textContent}`);
      }
      expect(screen.queryByRole('dialog', { name: 'Import Course' })).not.toBeInTheDocument();
    }, { timeout: 3000 });

    const warningBanner = await screen.findByRole('status', {}, { timeout: 3000 });
    expect(warningBanner).toHaveTextContent('Imported — review and click Save');
    expect(warningBanner).toHaveTextContent(
      'Course slug "demo201-feature-showcase" already exists; renamed to "demo201-feature-showcase-2".'
    );
    expect(screen.getByLabelText(/URL Slug/i)).toHaveValue('demo201-feature-showcase-2');

    // Also import buildValidCourseExportPayload with attachment as .course.zip and verify IDB restoration
    const attachmentText = 'Portable attachment text restored to IDB.';
    const oldFileId = 'e2e101-file-deadbeef';
    const attachmentPath = buildZipAttachmentPath(oldFileId, 'portable-syllabus.txt');
    const portableCourse = buildValidCourseExportPayload({
      attachments: [
        {
          id: oldFileId,
          name: 'portable-syllabus.txt',
          mimeType: 'text/plain',
          sizeBytes: attachmentText.length,
          path: attachmentPath,
        },
      ],
    });
    portableCourse.course.chapters[0].lessons[0].resources.push({
      title: 'Portable Syllabus',
      kind: 'document',
      file: {
        id: oldFileId,
        name: 'portable-syllabus.txt',
        mimeType: 'text/plain',
        sizeBytes: attachmentText.length,
      },
    });
    const portableZipBlob = await createCourseZipBlob(JSON.stringify(portableCourse), [
      { path: attachmentPath, blob: new Blob([attachmentText], { type: 'text/plain' }) },
    ]);
    const portableZipFile = new File([portableZipBlob], 'e2e101.course.zip', {
      type: 'application/zip',
    });

    fireEvent.click(screen.getByRole('button', { name: /Import Course/i }));
    const importDialog2 = await screen.findByRole(
      'dialog',
      { name: 'Import Course' },
      { timeout: 5000 }
    );
    fireEvent.change(within(importDialog2).getByLabelText('Upload course file'), {
      target: { files: [portableZipFile] },
    });
    await waitFor(() => {
      expect(within(importDialog2).getByText(/Loaded:\s*e2e101\.course\.zip/)).toBeInTheDocument();
    });
    fireEvent.click(within(importDialog2).getByRole('button', { name: 'Import Course' }));

    await waitFor(() => {
      expect(screen.getByLabelText(/Course Code/i)).toHaveValue('E2E101');
    });

    const idbFiles = await readIdbFileRecords();
    const restoredFile = idbFiles.find((r) => r.name === 'portable-syllabus.txt');
    expect(restoredFile).toBeDefined();
    expect(restoredFile?.id).toMatch(/^e2e101-file-[0-9a-f]{8}$/);
    expect(restoredFile?.id).not.toBe(oldFileId);
    expect(restoredFile?.sizeBytes).toBe(attachmentText.length);
  }, 15_000);

  it('Tier 1.5: ProgressBackupDialog exports and restores progress from CoursePage (This Course vs All Courses) and CatalogPage', async () => {
    // Seed learning status in GUIDE101 first
    renderApp('/course/guide101-quick-start?lesson=guide101-ch1-l1-browsing-bookmarks');
    const guideDrawer = await screen.findByRole(
      'dialog',
      {
        name: /Browsing & Bookmarks/i,
      },
      { timeout: 5000 }
    );
    fireEvent.click(within(guideDrawer).getByRole('button', { name: 'Learning' }));

    // Navigate to DEMO201 and mark a lesson Done
    fireEvent.click(screen.getByRole('link', { name: /All Courses/i }));
    const demoLink = await screen.findByRole('link', {
      name: /^Feature Showcase: Sample Course$/i,
    });
    fireEvent.click(demoLink);

    const demoLesson = await screen.findByRole(
      'button',
      {
        name: /Course Overview & Tree Structure/i,
      },
      { timeout: 5000 }
    );
    fireEvent.click(demoLesson);
    const demoDrawer = await screen.findByRole('dialog', {
      name: /Course Overview & Tree Structure/i,
    });
    fireEvent.click(within(demoDrawer).getByRole('button', { name: 'Done' }));
    fireEvent.click(within(demoDrawer).getByRole('button', { name: /Close lesson drawer/i }));

    // Open ProgressBackupDialog from CoursePage
    fireEvent.click(screen.getByRole('button', { name: 'Backup Progress' }));
    const courseBackupDialog = await screen.findByRole('dialog', {
      name: /Backup & Restore Progress/i,
    });
    const thisCourseTab = within(courseBackupDialog).getByRole('tab', {
      name: /This Course \(DEMO201\)/i,
    });
    const allCoursesTab = within(courseBackupDialog).getByRole('tab', {
      name: /All Courses/i,
    });
    expect(thisCourseTab).toHaveAttribute('aria-selected', 'true');
    expect(allCoursesTab).toHaveAttribute('aria-selected', 'false');

    // Download This Course scope
    expect(
      within(courseBackupDialog).getByText('demo201-feature-showcase-progress.json')
    ).toBeInTheDocument();
    fireEvent.click(
      within(courseBackupDialog).getByRole('button', { name: /^Download DEMO201 Progress$/i })
    );
    expect(mocks.anchorClicks[0].download).toBe('demo201-feature-showcase-progress.json');
    const singleCourseBackup = JSON.parse(await mocks.createdBlobs[0].readText()) as {
      statuses: Record<string, Record<string, string>>;
    };
    expect(singleCourseBackup.statuses['demo201-feature-showcase']).toBeDefined();
    expect(singleCourseBackup.statuses['guide101-quick-start']).toBeUndefined();

    // Switch to All Courses tab and download
    fireEvent.click(allCoursesTab);
    expect(allCoursesTab).toHaveAttribute('aria-selected', 'true');
    expect(within(courseBackupDialog).getByText('college-course-progress.json')).toBeInTheDocument();
    fireEvent.click(
      within(courseBackupDialog).getByRole('button', { name: /^Download Progress$/i })
    );
    expect(mocks.anchorClicks[1].download).toBe('college-course-progress.json');
    const allBackup = JSON.parse(await mocks.createdBlobs[1].readText()) as {
      statuses: Record<string, Record<string, string>>;
    };
    expect(allBackup.statuses['demo201-feature-showcase']).toBeDefined();
    expect(allBackup.statuses['guide101-quick-start']).toBeDefined();

    // Switch back to This Course and restore updated DEMO201 progress (preserving GUIDE101)
    fireEvent.click(thisCourseTab);
    const updatedDemoProgress = buildValidProgressBackupPayload({
      statuses: {
        'demo201-feature-showcase': {
          'demo201-ch1-l2-left-branch-placement-example': 'done',
        },
      },
      bookmarks: ['demo201-feature-showcase'],
    });
    fireEvent.change(within(courseBackupDialog).getByLabelText('Restore from JSON'), {
      target: { value: JSON.stringify(updatedDemoProgress) },
    });
    fireEvent.click(
      within(courseBackupDialog).getByRole('button', { name: /Restore DEMO201 Progress/i })
    );
    const confirmCourseRestore = await screen.findByRole('dialog', {
      name: /Restore DEMO201 progress from JSON\?/i,
    });
    fireEvent.click(within(confirmCourseRestore).getByRole('button', { name: 'Restore Progress' }));
    expect(await within(courseBackupDialog).findByRole('status')).toHaveTextContent(
      'Progress restored for DEMO201.'
    );

    const savedAfterCourseRestore = JSON.parse(
      window.localStorage.getItem(STORAGE_KEYS.progress) ?? '{}'
    ) as { statuses: Record<string, Record<string, string>> };
    expect(
      savedAfterCourseRestore.statuses['demo201-feature-showcase']?.[
        'demo201-ch1-l2-left-branch-placement-example'
      ]
    ).toBe('done');
    expect(
      savedAfterCourseRestore.statuses['guide101-quick-start']?.[
        'guide101-ch1-l1-browsing-bookmarks'
      ]
    ).toBe('learning');

    fireEvent.click(within(courseBackupDialog).getByRole('button', { name: 'Close backup dialog' }));

    // Now test ProgressBackupDialog from CatalogPage
    fireEvent.click(screen.getByRole('link', { name: /All Courses/i }));
    const backupBtn = await screen.findByRole('button', {
      name: /Backup & Restore Progress/i,
    });
    fireEvent.click(backupBtn);

    const catalogBackupDialog = await screen.findByRole('dialog', {
      name: /Backup & Restore Progress/i,
    });
    expect(within(catalogBackupDialog).queryByRole('tab')).not.toBeInTheDocument();

    const fullRestorePayload = buildValidProgressBackupPayload({
      statuses: {
        'guide101-quick-start': {
          'guide101-ch1-l1-browsing-bookmarks': 'done',
        },
      },
      bookmarks: ['guide101-quick-start'],
    });
    const backupFile = makeSyntheticFile(
      'backup.json',
      JSON.stringify(fullRestorePayload),
      'application/json'
    );
    fireEvent.change(within(catalogBackupDialog).getByLabelText('Upload progress JSON file'), {
      target: { files: [backupFile] },
    });
    await waitFor(() => {
      expect(within(catalogBackupDialog).getByText(/Loaded:\s*backup\.json/)).toBeInTheDocument();
    });
    expect(within(catalogBackupDialog).queryByLabelText('Restore from JSON')).not.toBeInTheDocument();
    fireEvent.click(within(catalogBackupDialog).getByRole('button', { name: 'Restore Progress' }));
    const confirmFullRestore = await screen.findByRole('dialog', {
      name: /Restore progress from JSON\?/i,
    });
    fireEvent.click(within(confirmFullRestore).getByRole('button', { name: 'Restore Progress' }));
    expect(await within(catalogBackupDialog).findByRole('status')).toHaveTextContent(
      'Progress restored for all courses.'
    );

    const savedAfterFullRestore = JSON.parse(
      window.localStorage.getItem(STORAGE_KEYS.progress) ?? '{}'
    ) as { statuses: Record<string, Record<string, string>>; bookmarks: string[] };
    expect(
      savedAfterFullRestore.statuses['guide101-quick-start']?.[
        'guide101-ch1-l1-browsing-bookmarks'
      ]
    ).toBe('done');
    expect(savedAfterFullRestore.bookmarks).toEqual(['guide101-quick-start']);
  }, 15_000);

  // =========================================================================
  // Tier 2: Boundary & Corner Cases (>= 5 tests)
  // =========================================================================

  it('Tier 2.1: [DES-003] & [SEC-010] renders KaTeX on Pre-Submit Review for prompt & chosenText, keeps currency "$50 and $60" literal, and bounds \\rule{9999em}{9999em}', async () => {
    // Part A: DEMO201 Exam Pre-Submit Review KaTeX rendering ([DES-003])
    renderApp('/course/demo201-feature-showcase?lesson=demo201-ch2-l1-asymptotic-notation-recurrences');

    fireEvent.click(
      await screen.findByRole(
        'button',
        {
          name: /Interactive Quiz: Asymptotics & Master Theorem/i,
        },
        { timeout: 5000 }
      )
    );
    const examDialog = await screen.findByRole(
      'dialog',
      {
        name: /Interactive Quiz: Asymptotics & Master Theorem/i,
      },
      { timeout: 5000 }
    );
    fireEvent.click(within(examDialog).getByRole('button', { name: 'Start Exam' }));

    // Answer Q1 (index 1: $\Theta(n \log n)$) and Q2 (indices 0, 1: $n$, $n \log n$)
    fireEvent.click(within(examDialog).getAllByRole('radio')[1]);
    fireEvent.click(within(examDialog).getByRole('button', { name: 'Next' }));
    const checks = within(examDialog).getAllByRole('checkbox');
    fireEvent.click(checks[0]);
    fireEvent.click(checks[1]);

    // Jump to last question and enter Review
    fireEvent.click(within(examDialog).getByRole('button', { name: 'Jump to question 4' }));
    fireEvent.click(within(examDialog).getByRole('button', { name: 'Review & Submit' }));
    expect(within(examDialog).getByText('Review Before Submitting')).toBeInTheDocument();

    const q1ReviewRow = within(examDialog).getByRole('button', { name: /Q1/i });
    expect(q1ReviewRow.querySelectorAll('.katex').length).toBeGreaterThanOrEqual(2);
    expect(q1ReviewRow.textContent).not.toContain('$');

    const q2ReviewRow = within(examDialog).getByRole('button', { name: /Q2/i });
    expect(q2ReviewRow.querySelectorAll('.katex').length).toBeGreaterThanOrEqual(3);
    expect(q2ReviewRow.textContent).not.toContain('$');

    // Part B: Currency "$50 and $60" literal & \rule{9999em}{9999em} bounded ([SEC-010])
    const latexBoundaryCourse = buildValidCourseExportPayload({
      code: 'TEX201',
      slug: 'tex201-latex-boundaries',
      title: 'LaTeX Boundary Test Course',
    });
    latexBoundaryCourse.course.chapters[0].lessons[0].resources.push({
      title: 'LaTeX Boundary Exam',
      kind: 'exam',
      assessment: {
        mode: 'exam',
        questions: [
          {
            id: 'tex-q1',
            type: 'true-false',
            header: {
              text: 'Bounded rule: $\\rule{9999em}{9999em}$',
            },
            correctIndices: [0],
          },
          {
            id: 'tex-q2',
            type: 'true-false',
            header: {
              text: 'Total cost is $50 and $60 today.',
            },
            correctIndices: [0],
          },
        ],
      },
    });

    cleanup();
    renderApp('/editor/new');
    await screen.findByLabelText(/Course Code/i, {}, { timeout: 5000 });
    fireEvent.click(screen.getByRole('button', { name: /Import Course/i }));
    const importDialog = await screen.findByRole(
      'dialog',
      { name: 'Import Course' },
      { timeout: 5000 }
    );
    fireEvent.change(within(importDialog).getByLabelText('Course JSON'), {
      target: { value: JSON.stringify(latexBoundaryCourse) },
    });
    fireEvent.click(within(importDialog).getByRole('button', { name: 'Import Course' }));
    await waitFor(() => {
      expect(screen.getByLabelText(/Course Code/i)).toHaveValue('TEX201');
    });
    fireEvent.click(screen.getByRole('button', { name: /Save Course/i }));

    fireEvent.click(await screen.findByRole('button', { name: /Getting Started/i }, { timeout: 5000 }));
    fireEvent.click(await screen.findByRole('button', { name: /LaTeX Boundary Exam/i }));

    const boundaryDialog = await screen.findByRole(
      'dialog',
      {
        name: /LaTeX Boundary Exam/i,
      },
      { timeout: 5000 }
    );
    fireEvent.click(within(boundaryDialog).getByRole('button', { name: 'Start Exam' }));

    // Check \rule{9999em}{9999em} is capped at maxSize: 20 (20em, never 9999em)
    const ruleEl = boundaryDialog.querySelector('.katex-rule') as HTMLElement | null;
    expect(ruleEl).not.toBeNull();
    expect(ruleEl?.style.borderRightWidth).toBe('20em');
    expect(ruleEl?.style.borderTopWidth).toBe('20em');

    // Check currency "$50 and $60" renders as literal text without KaTeX parsing
    fireEvent.click(within(boundaryDialog).getByRole('button', { name: 'Next' }));
    const currencyText = within(boundaryDialog).getByText('Total cost is $50 and $60 today.');
    expect(currencyText).toBeInTheDocument();
    expect(currencyText.querySelector('.katex')).toBeNull();
  });

  it('Tier 2.2: AssessmentRunnerModal prompts "Leave assessment?" on close mid-attempt and "Submit with unanswered questions?" on incomplete submit', async () => {
    renderApp('/course/demo201-feature-showcase?lesson=demo201-ch2-l1-asymptotic-notation-recurrences');

    fireEvent.click(
      await screen.findByRole(
        'button',
        {
          name: /Interactive Quiz: Asymptotics & Master Theorem/i,
        },
        { timeout: 5000 }
      )
    );

    // Phase 1 Overview closes immediately without confirmation
    const dialog1 = await screen.findByRole(
      'dialog',
      {
        name: /Interactive Quiz: Asymptotics & Master Theorem/i,
      },
      { timeout: 5000 }
    );
    fireEvent.click(within(dialog1).getByRole('button', { name: 'Close assessment' }));
    expect(
      screen.queryByRole('dialog', { name: /Interactive Quiz: Asymptotics & Master Theorem/i })
    ).not.toBeInTheDocument();

    // Re-open & Start Exam
    fireEvent.click(
      screen.getByRole('button', {
        name: /Interactive Quiz: Asymptotics & Master Theorem/i,
      })
    );
    const dialog2 = await screen.findByRole('dialog', {
      name: /Interactive Quiz: Asymptotics & Master Theorem/i,
    });
    fireEvent.click(within(dialog2).getByRole('button', { name: 'Start Exam' }));

    // Answer Q1 only, then try closing mid-attempt
    fireEvent.click(within(dialog2).getAllByRole('radio')[1]);
    fireEvent.click(within(dialog2).getByRole('button', { name: 'Close assessment' }));

    const leavePrompt1 = await screen.findByRole('dialog', { name: 'Leave assessment?' });
    expect(
      within(leavePrompt1).getByText('Your in-progress answers will be lost if you close now.')
    ).toBeInTheDocument();
    fireEvent.click(within(leavePrompt1).getAllByRole('button', { name: 'Cancel' })[1]);
    expect(screen.queryByRole('dialog', { name: 'Leave assessment?' })).not.toBeInTheDocument();
    // Q1 answer preserved
    expect(within(dialog2).getByText('1/4 answered')).toBeInTheDocument();

    // Proceed to Review & Submit with 3 unanswered questions
    fireEvent.click(within(dialog2).getByRole('button', { name: 'Jump to question 4' }));
    fireEvent.click(within(dialog2).getByRole('button', { name: 'Review & Submit' }));
    fireEvent.click(within(dialog2).getByRole('button', { name: 'Submit Exam' }));

    const unansweredPrompt = await screen.findByRole('dialog', {
      name: 'Submit with unanswered questions?',
    });
    expect(
      within(unansweredPrompt).getByText('You still have 3 unanswered questions. Submit anyway?')
    ).toBeInTheDocument();
    fireEvent.click(within(unansweredPrompt).getAllByRole('button', { name: 'Cancel' })[1]);
    expect(within(dialog2).getByText('Review Before Submitting')).toBeInTheDocument();

    // Closing from Review also prompts "Leave assessment?"
    fireEvent.click(within(dialog2).getByRole('button', { name: 'Close assessment' }));
    const leavePrompt2 = await screen.findByRole('dialog', { name: 'Leave assessment?' });
    fireEvent.click(within(leavePrompt2).getByRole('button', { name: 'Leave Assessment' }));

    expect(
      screen.queryByRole('dialog', { name: /Interactive Quiz: Asymptotics & Master Theorem/i })
    ).not.toBeInTheDocument();
    expect(screen.queryByText(/Best:/)).not.toBeInTheDocument();
  });

  it('Tier 2.3: [SEC-006] enforces 50 MB pre-read size guard (> 52,428,800 bytes) without reading file bytes across all 4 UI import inputs', async () => {
    const readAsTextSpy = vi
      .spyOn(FileReader.prototype, 'readAsText')
      .mockImplementation(() => {
        throw new Error('Pre-read guard violated: FileReader.readAsText() was called');
      });

    // 1. ImportCourseDialog
    renderApp('/editor/new');
    await screen.findByLabelText(/Course Code/i, {}, { timeout: 5000 });
    fireEvent.click(screen.getByRole('button', { name: /Import Course/i }));
    const courseImportDialog = await screen.findByRole(
      'dialog',
      { name: 'Import Course' },
      { timeout: 5000 }
    );
    const oversizedCourseFile = makeOversizedSpyFile('huge-course.course.json');
    fireEvent.change(within(courseImportDialog).getByLabelText('Upload course file'), {
      target: { files: [oversizedCourseFile.file] },
    });
    const courseAlert = await within(courseImportDialog).findByRole('alert');
    expect(courseAlert.textContent).toMatch(/50\s*MB/i);
    expect(oversizedCourseFile.textSpy).not.toHaveBeenCalled();
    expect(readAsTextSpy).not.toHaveBeenCalled();
    fireEvent.click(within(courseImportDialog).getByRole('button', { name: 'Close import dialog' }));

    // 2. MaterialsEditor assessment import
    const lessonCard = await openEditorChapter1Lesson1Materials();
    fireEvent.click(within(lessonCard).getByRole('button', { name: /Add Material/i }));
    fireEvent.change(within(lessonCard).getByLabelText('Resource kind'), {
      target: { value: 'exam' },
    });
    fireEvent.click(within(lessonCard).getByRole('button', { name: /^Interactive$/i }));
    fireEvent.click(within(lessonCard).getByRole('button', { name: /Import JSON/i }));

    const oversizedMatAssessment = makeOversizedSpyFile('huge-mat.assessment.json');
    fireEvent.change(within(lessonCard).getByLabelText('Import assessment JSON file'), {
      target: { files: [oversizedMatAssessment.file] },
    });
    const matAlert = await within(lessonCard).findByRole('alert');
    expect(matAlert.textContent).toMatch(/50\s*MB/i);
    expect(oversizedMatAssessment.textSpy).not.toHaveBeenCalled();
    expect(readAsTextSpy).not.toHaveBeenCalled();

    // 3. AssessmentBuilderModal JSON import
    fireEvent.click(within(lessonCard).getByRole('button', { name: /Build \/ Edit/i }));
    const builderDialog = await screen.findByRole(
      'dialog',
      { name: 'Assessment Builder' },
      { timeout: 5000 }
    );
    fireEvent.click(within(builderDialog).getByRole('button', { name: /Import JSON/i }));
    const oversizedBuilderFile = makeOversizedSpyFile('huge-builder.assessment.json');
    fireEvent.change(within(builderDialog).getByLabelText('Import assessment JSON file'), {
      target: { files: [oversizedBuilderFile.file] },
    });
    const builderAlert = await within(builderDialog).findByRole('alert');
    expect(builderAlert.textContent).toMatch(/50\s*MB/i);
    expect(oversizedBuilderFile.textSpy).not.toHaveBeenCalled();
    expect(readAsTextSpy).not.toHaveBeenCalled();

    // 4. ProgressBackupDialog
    cleanup();
    renderApp('/');
    fireEvent.click(await screen.findByRole('button', { name: /Backup & Restore Progress/i }));
    const backupDialog = await screen.findByRole('dialog', {
      name: /Backup & Restore Progress/i,
    });
    const oversizedProgressFile = makeOversizedSpyFile('huge-progress.json');
    fireEvent.change(within(backupDialog).getByLabelText('Upload progress JSON file'), {
      target: { files: [oversizedProgressFile.file] },
    });
    const backupAlert = await within(backupDialog).findByRole('alert');
    expect(backupAlert.textContent).toMatch(/50\s*MB/i);
    expect(oversizedProgressFile.textSpy).not.toHaveBeenCalled();
    expect(readAsTextSpy).not.toHaveBeenCalled();
  });

  it('Tier 2.4: [SEC-005] rejects prototype-polluting slugs ("constructor", "prototype") on course import and prototype keys ("__proto__", "constructor", "prototype") on progress backup import', async () => {
    // Course import prototype-key slug rejection
    renderApp('/editor/new');
    await screen.findByLabelText(/Course Code/i, {}, { timeout: 5000 });
    fireEvent.click(screen.getByRole('button', { name: /Import Course/i }));
    const importDialog = await screen.findByRole(
      'dialog',
      { name: 'Import Course' },
      { timeout: 5000 }
    );

    for (const badSlug of ['constructor', 'prototype'] as const) {
      fireEvent.change(within(importDialog).getByLabelText('Course JSON'), {
        target: { value: buildPrototypeAttackCourseJson(badSlug) },
      });
      fireEvent.click(within(importDialog).getByRole('button', { name: 'Import Course' }));
      const alert = await within(importDialog).findByRole('alert');
      expect(alert).toBeInTheDocument();
      expect(screen.queryByRole('status')).not.toBeInTheDocument();
    }

    // Progress backup import prototype-key rejection
    cleanup();
    renderApp('/');
    fireEvent.click(await screen.findByRole('button', { name: /Backup & Restore Progress/i }));
    const backupDialog = await screen.findByRole('dialog', {
      name: /Backup & Restore Progress/i,
    });

    for (const badKey of ['__proto__', 'constructor', 'prototype'] as const) {
      fireEvent.change(within(backupDialog).getByLabelText('Restore from JSON'), {
        target: { value: buildPrototypeAttackProgressJson(badKey) },
      });
      fireEvent.click(within(backupDialog).getByRole('button', { name: 'Restore Progress' }));
      const confirmDialog = await screen.findByRole('dialog', {
        name: /Restore progress from JSON\?/i,
      });
      fireEvent.click(within(confirmDialog).getByRole('button', { name: 'Restore Progress' }));

      const alert = await within(backupDialog).findByRole('alert');
      expect(alert).toBeInTheDocument();
    }

    expect(window.localStorage.getItem(STORAGE_KEYS.progress) ?? '').not.toContain(
      'sec501-ch1-l1-intro'
    );
  });

  it('Tier 2.5: [SEC-011] rolls back IndexedDB attachments when a 2nd attachment fails with quota error mid-import', async () => {
    renderApp('/editor/new');
    await screen.findByLabelText(/Course Code/i, {}, { timeout: 5000 });
    fireEvent.click(screen.getByRole('button', { name: /Import Course/i }));
    const importDialog = await screen.findByRole(
      'dialog',
      { name: 'Import Course' },
      { timeout: 5000 }
    );

    expect(await readIdbFileRecords()).toEqual([]);

    const origPut = IDBObjectStore.prototype.put;
    let putCalls = 0;
    const putSpy = vi
      .spyOn(IDBObjectStore.prototype, 'put')
      .mockImplementation(function (this: IDBObjectStore, value: unknown, key?: IDBValidKey) {
        putCalls += 1;
        if (putCalls === 2) {
          throw new DOMException('Quota exceeded', 'QuotaExceededError');
        }
        return origPut.call(this, value, key);
      });

    try {
      const zipFile = await buildCourseZipWithTwoAttachmentsFile();
      fireEvent.change(within(importDialog).getByLabelText('Upload course file'), {
        target: { files: [zipFile] },
      });
      await waitFor(() => {
        expect(
          within(importDialog).getByText(new RegExp(`Loaded:\\s*${zipFile.name}`))
        ).toBeInTheDocument();
      });
      fireEvent.click(within(importDialog).getByRole('button', { name: 'Import Course' }));

      const alert = await within(importDialog).findByRole('alert');
      expect(alert).toBeInTheDocument();
      expect(putSpy).toHaveBeenCalledTimes(2);

      // 1st attachment must be rolled back cleanly — 0 orphaned files remain in IndexedDB
      await waitFor(async () => {
        expect(await readIdbFileRecords()).toEqual([]);
      });
    } finally {
      putSpy.mockRestore();
    }
  });
});
