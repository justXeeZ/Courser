import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { AssessmentRunnerModal } from '@/components/assessment/AssessmentRunnerModal';
import { deleteFile, listFileIds, putFile } from '@/lib/fileStore';
import { ProgressProvider } from '@/store/ProgressProvider';
import { PROGRESS_STORAGE_KEY } from '@/store/useProgressStore';
import type { LessonResource } from '@/types/course';

function renderWithProgress(ui: React.ReactElement) {
  return render(<ProgressProvider>{ui}</ProgressProvider>);
}

describe('AssessmentRunnerModal', () => {
  let origCreateObjectURL: typeof URL.createObjectURL;
  let origRevokeObjectURL: typeof URL.revokeObjectURL;
  let createObjectURLSpy: ReturnType<typeof vi.fn>;
  let revokeObjectURLSpy: ReturnType<typeof vi.fn>;

  beforeEach(async () => {
    localStorage.clear();
    const ids = await listFileIds();
    await Promise.all(ids.map((id) => deleteFile(id)));

    origCreateObjectURL = URL.createObjectURL;
    origRevokeObjectURL = URL.revokeObjectURL;
    let urlCounter = 0;
    createObjectURLSpy = vi.fn(() => `blob:runner-${++urlCounter}`);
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
  });

  afterEach(() => {
    cleanup();
    vi.useRealTimers();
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

  it('renders header imageFile & https imageUrl, renders KaTeX safely, and revokes object URLs on switch & unmount', async () => {
    const pngBytes = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 1, 2, 3]);
    await putFile(
      'math101-file-img00001',
      new Blob([pngBytes], { type: 'image/png' }),
      'triangle.png',
      'image/png'
    );

    const resource: LessonResource = {
      title: 'Geometry Quiz',
      kind: 'assignment',
      assessment: {
        mode: 'assignment',
        questions: [
          {
            id: 'q1',
            type: 'true-false',
            header: {
              text: 'Triangle $ABC$ has $<script>alert(1)</script>$',
              imageFile: {
                id: 'math101-file-img00001',
                name: 'triangle.png',
                mimeType: 'image/png',
                sizeBytes: pngBytes.byteLength,
              },
            },
            correctIndices: [0],
          },
          {
            id: 'q2',
            type: 'true-false',
            header: {
              text: 'External diagram',
              imageUrl: 'https://example.com/diagram.png',
            },
            correctIndices: [1],
          },
        ],
      },
    };

    const { unmount } = renderWithProgress(
      <AssessmentRunnerModal
        isOpen
        courseSlug="math101"
        itemId="math101-ch1-intro"
        resource={resource}
        onClose={vi.fn()}
      />
    );

    fireEvent.click(screen.getByRole('button', { name: 'Start Assignment' }));

    await waitFor(() => {
      expect(screen.getByAltText('triangle.png')).toHaveAttribute('src', 'blob:runner-1');
    });
    expect(document.querySelector('.katex')).not.toBeNull();
    expect(document.querySelector('script')).toBeNull();

    // Switching to q2 revokes q1's blob URL and renders https imageUrl
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    expect(revokeObjectURLSpy).toHaveBeenCalledWith('blob:runner-1');
    expect(screen.getByAltText('Question illustration')).toHaveAttribute(
      'src',
      'https://example.com/diagram.png'
    );

    // Jump back to q1 then unmount -> revokes newly created URL
    fireEvent.click(screen.getByRole('button', { name: 'Jump to question 1' }));
    await waitFor(() => {
      expect(screen.getByAltText('triangle.png')).toHaveAttribute('src', 'blob:runner-2');
    });
    unmount();
    expect(revokeObjectURLSpy).toHaveBeenCalledWith('blob:runner-2');
  });

  it('runs Assignment mode with Show Hint, Check Answer instant feedback, explanation, and score persistence', () => {
    const resource: LessonResource = {
      title: 'Calculus Practice',
      kind: 'assignment',
      assessment: {
        mode: 'assignment',
        passingScorePercent: 50,
        questions: [
          {
            id: 'q1',
            type: 'mcq',
            header: { text: 'Derivative of $x^2$?' },
            options: ['$x$', '$2x$'],
            correctIndices: [1],
            hint: 'Use the power rule $nx^{n-1}$.',
            explanation: '$\\frac{d}{dx}x^2 = 2x$.',
          },
        ],
      },
    };

    renderWithProgress(
      <AssessmentRunnerModal
        isOpen
        courseSlug="math101"
        itemId="math101-deriv"
        resource={resource}
        onClose={vi.fn()}
      />
    );

    fireEvent.click(screen.getByRole('button', { name: 'Start Assignment' }));

    const checkBtn = screen.getByRole('button', { name: 'Check Answer' });
    expect(checkBtn).toBeDisabled();

    // Hint is hidden by default and toggles open directly under question header
    expect(screen.queryByText(/power rule/i)).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Show Hint' }));
    const hintText = screen.getByText(/power rule/i);
    expect(hintText).toBeInTheDocument();
    const questionHeader = screen.getByText(/Derivative of/i);
    const firstRadio = screen.getAllByRole('radio')[0];
    expect(
      questionHeader.compareDocumentPosition(hintText) & Node.DOCUMENT_POSITION_FOLLOWING
    ).toBeTruthy();
    expect(
      hintText.compareDocumentPosition(firstRadio) & Node.DOCUMENT_POSITION_FOLLOWING
    ).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Hide Hint' }));
    expect(screen.queryByText(/power rule/i)).not.toBeInTheDocument();

    // Select answer & check
    fireEvent.click(screen.getAllByRole('radio')[1]);
    expect(checkBtn).toBeEnabled();
    fireEvent.click(checkBtn);

    expect(screen.getByText('Correct')).toBeInTheDocument();
    expect(screen.getByText(/Explanation:/)).toBeInTheDocument();

    // Review & Submit -> Submit Assignment records score once
    fireEvent.click(screen.getByRole('button', { name: 'Review & Submit' }));
    fireEvent.click(screen.getByRole('button', { name: 'Submit Assignment' }));
    expect(screen.getByText('100%')).toBeInTheDocument();
    expect(screen.getByText('Passed')).toBeInTheDocument();

    const stored = JSON.parse(localStorage.getItem(PROGRESS_STORAGE_KEY) || '{}');
    expect(stored.assessmentScores.math101['math101-deriv::Calculus Practice']).toMatchObject({
      bestScorePercent: 100,
      latestScorePercent: 100,
      attempts: 1,
      passed: true,
    });
  });

  it('runs Exam mode with flagging, jumpable navigator, weighted grading across all 4 types, review, and retake', () => {
    const resource: LessonResource = {
      title: 'Midterm Exam',
      kind: 'exam',
      assessment: {
        mode: 'exam',
        passingScorePercent: 70,
        questions: [
          {
            id: 'q1',
            type: 'mcq',
            header: { text: 'Q1 MCQ' },
            options: ['Wrong', 'Right'],
            correctIndices: [1],
            points: 2,
            explanation: 'Because Right is correct.',
          },
          {
            id: 'q2',
            type: 'multi-select',
            header: { text: 'Q2 Multi' },
            options: ['A', 'B', 'C'],
            correctIndices: [0, 2],
            points: 2,
          },
          {
            id: 'q3',
            type: 'true-false',
            header: { text: 'Q3 TF' },
            correctIndices: [0],
            points: 1,
          },
          {
            id: 'q4',
            type: 'short-answer',
            header: { text: 'Q4 Short' },
            acceptedAnswers: ['Euler'],
            caseSensitive: true,
            points: 5,
          },
        ],
      },
    };

    renderWithProgress(
      <AssessmentRunnerModal
        isOpen
        courseSlug="cs201"
        itemId="cs201-midterm"
        resource={resource}
        onClose={vi.fn()}
      />
    );

    fireEvent.click(screen.getByRole('button', { name: 'Start Exam' }));

    // Exam mode hides hints & Check Answer before submission
    expect(screen.queryByRole('button', { name: 'Check Answer' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Show Hint/i })).not.toBeInTheDocument();

    // Answer Q1 correctly (2 pts) and flag it with icon-only button
    fireEvent.click(screen.getAllByRole('radio')[1]);
    const flagBtn = screen.getByRole('button', { name: 'Flag question' });
    expect(flagBtn.textContent?.trim()).toBe('');
    expect(flagBtn).toHaveAttribute('aria-pressed', 'false');
    fireEvent.click(flagBtn);
    expect(screen.getByRole('button', { name: 'Unflag question' })).toHaveAttribute(
      'aria-pressed',
      'true'
    );
    expect(screen.getByRole('button', { name: 'Jump to question 1 (flagged)' })).toBeInTheDocument();

    // Jump to Q2 and answer partially (only A -> 0 pts for exact-set multi-select)
    fireEvent.click(screen.getByRole('button', { name: 'Jump to question 2' }));
    fireEvent.click(screen.getAllByRole('checkbox')[0]);

    // Jump to Q3 and answer correctly (1 pt)
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    fireEvent.click(screen.getAllByRole('radio')[0]);

    // Jump to Q4 and answer with exact case 'Euler' (5 pts)
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    fireEvent.change(screen.getByLabelText('Your answer'), { target: { value: 'Euler' } });

    // Review & Submit -> Submit Exam -> 8 / 10 pts = 80% -> Passed (>= 70%)
    fireEvent.click(screen.getByRole('button', { name: 'Review & Submit' }));
    fireEvent.click(screen.getByRole('button', { name: 'Submit Exam' }));
    expect(screen.getByText('80%')).toBeInTheDocument();
    expect(screen.getByText('Passed')).toBeInTheDocument();
    expect(screen.getByText(/Score: 8 \/ 10 pts/)).toBeInTheDocument();
    expect(screen.getByText(/Because Right is correct/)).toBeInTheDocument();

    let stored = JSON.parse(localStorage.getItem(PROGRESS_STORAGE_KEY) || '{}');
    expect(stored.assessmentScores.cs201['cs201-midterm::Midterm Exam']).toMatchObject({
      bestScorePercent: 80,
      latestScorePercent: 80,
      attempts: 1,
      passed: true,
    });

    // Retake -> Overview -> Start Exam -> jump to last question -> Review & Submit with unanswered -> ConfirmDialog -> 0% Not Passed
    fireEvent.click(screen.getByRole('button', { name: 'Retake' }));
    fireEvent.click(screen.getByRole('button', { name: 'Start Exam' }));
    fireEvent.click(screen.getByRole('button', { name: /Question 4/i }));
    fireEvent.click(screen.getByRole('button', { name: 'Review & Submit' }));
    fireEvent.click(screen.getByRole('button', { name: 'Submit Exam' }));
    // Confirm unanswered submission
    const confirmBtns = screen.getAllByRole('button', { name: 'Submit Exam' });
    fireEvent.click(confirmBtns[confirmBtns.length - 1]);
    expect(screen.getByText('0%')).toBeInTheDocument();
    expect(screen.getByText('Not Passed')).toBeInTheDocument();

    stored = JSON.parse(localStorage.getItem(PROGRESS_STORAGE_KEY) || '{}');
    expect(stored.assessmentScores.cs201['cs201-midterm::Midterm Exam']).toMatchObject({
      bestScorePercent: 80,
      latestScorePercent: 0,
      attempts: 2,
      passed: true,
    });
  });

  it('auto-submits Exam at 00:00 with already-entered answers (no stale closure)', () => {
    vi.useFakeTimers();
    const resource: LessonResource = {
      title: 'Timed Quiz',
      kind: 'exam',
      assessment: {
        mode: 'exam',
        timeLimitMinutes: 1,
        passingScorePercent: 70,
        questions: [
          {
            id: 'q1',
            type: 'true-false',
            header: { text: 'Timed Q' },
            correctIndices: [0],
          },
        ],
      },
    };

    renderWithProgress(
      <AssessmentRunnerModal
        isOpen
        courseSlug="phys101"
        itemId="phys101-q1"
        resource={resource}
        onClose={vi.fn()}
      />
    );

    // Timer does not tick during Overview phase
    act(() => {
      vi.advanceTimersByTime(10_000);
    });
    fireEvent.click(screen.getByRole('button', { name: 'Start Exam' }));

    expect(screen.getByLabelText('Time remaining')).toHaveTextContent('01:00');
    fireEvent.click(screen.getAllByRole('radio')[0]);

    act(() => {
      vi.advanceTimersByTime(60_000);
    });

    expect(screen.getByText('100%')).toBeInTheDocument();
    expect(screen.getByText('Passed')).toBeInTheDocument();
    const stored = JSON.parse(localStorage.getItem(PROGRESS_STORAGE_KEY) || '{}');
    expect(stored.assessmentScores.phys101['phys101-q1::Timed Quiz']).toMatchObject({
      bestScorePercent: 100,
      attempts: 1,
      passed: true,
    });
  });

  it('grades shuffled questions accurately by question id', () => {
    const resource: LessonResource = {
      title: 'Shuffled Test',
      kind: 'exam',
      assessment: {
        mode: 'exam',
        shuffleQuestions: true,
        questions: [
          {
            id: 'q-alpha',
            type: 'short-answer',
            header: { text: 'Alpha?' },
            acceptedAnswers: ['alpha'],
          },
          {
            id: 'q-beta',
            type: 'short-answer',
            header: { text: 'Beta?' },
            acceptedAnswers: ['beta'],
          },
        ],
      },
    };

    renderWithProgress(
      <AssessmentRunnerModal
        isOpen
        courseSlug="cs101"
        itemId="cs101-shuf"
        resource={resource}
        onClose={vi.fn()}
      />
    );

    fireEvent.click(screen.getByRole('button', { name: 'Start Exam' }));

    // Answer whichever question appeared first
    const firstHeader = screen.getByText(/Alpha\?|Beta\?/).textContent;
    fireEvent.change(screen.getByLabelText('Your answer'), {
      target: { value: firstHeader?.includes('Alpha') ? 'alpha' : 'beta' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    const secondHeader = screen.getByText(/Alpha\?|Beta\?/).textContent;
    fireEvent.change(screen.getByLabelText('Your answer'), {
      target: { value: secondHeader?.includes('Alpha') ? 'alpha' : 'beta' },
    });

    fireEvent.click(screen.getByRole('button', { name: 'Review & Submit' }));
    fireEvent.click(screen.getByRole('button', { name: 'Submit Exam' }));
    expect(screen.getByText('100%')).toBeInTheDocument();
  });

  it('guards closing mid-attempt with ConfirmDialog', () => {
    const onClose = vi.fn();
    const resource: LessonResource = {
      title: 'Guard Quiz',
      kind: 'exam',
      assessment: {
        mode: 'exam',
        questions: [
          {
            id: 'q1',
            type: 'true-false',
            header: { text: 'Guard Q' },
            correctIndices: [0],
          },
        ],
      },
    };

    renderWithProgress(
      <AssessmentRunnerModal
        isOpen
        courseSlug="cs101"
        itemId="cs101-guard"
        resource={resource}
        onClose={onClose}
      />
    );

    fireEvent.click(screen.getByRole('button', { name: 'Start Exam' }));
    fireEvent.click(screen.getByRole('button', { name: 'Close assessment' }));
    expect(screen.getByText('Leave assessment?')).toBeInTheDocument();
    expect(onClose).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: 'Leave Assessment' }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('renders KaTeX math for question prompts and chosen answers in Pre-Submit Review while keeping No answer fallback', () => {
    const resource: LessonResource = {
      title: 'Math Review Exam',
      kind: 'exam',
      assessment: {
        mode: 'exam',
        questions: [
          {
            id: 'q1',
            type: 'mcq',
            header: { text: 'Compute $\\int_0^1 x^2\\,dx$' },
            options: ['$\\frac{1}{3}$', '$\\frac{1}{2}$'],
            correctIndices: [0],
          },
          {
            id: 'q2',
            type: 'multi-select',
            header: { text: 'Select basis vectors' },
            options: ['$\\alpha$', '$\\beta$', '$\\gamma$'],
            correctIndices: [0, 2],
          },
          {
            id: 'q3',
            type: 'short-answer',
            header: { text: 'Verify $$e^{i\\pi} + 1 = 0$$' },
            acceptedAnswers: ['0'],
          },
        ],
      },
    };

    renderWithProgress(
      <AssessmentRunnerModal
        isOpen
        courseSlug="math201"
        itemId="math201-review"
        resource={resource}
        onClose={vi.fn()}
      />
    );

    fireEvent.click(screen.getByRole('button', { name: 'Start Exam' }));

    // Answer Q1 (MCQ)
    fireEvent.click(screen.getAllByRole('radio')[0]);
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));

    // Answer Q2 (multi-select A and C)
    const checkboxes = screen.getAllByRole('checkbox');
    fireEvent.click(checkboxes[0]);
    fireEvent.click(checkboxes[2]);
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));

    // Leave Q3 unanswered and open Pre-Submit Review
    fireEvent.click(screen.getByRole('button', { name: 'Review & Submit' }));
    expect(screen.getByText('Review Before Submitting')).toBeInTheDocument();

    const q1Row = screen.getByRole('button', { name: /Q1/i });
    expect(q1Row.querySelectorAll('.katex').length).toBeGreaterThanOrEqual(2);
    expect(q1Row.querySelector('.katex-html')).not.toBeNull();
    expect(q1Row.textContent).not.toContain('$');

    const q2Row = screen.getByRole('button', { name: /Q2/i });
    expect(q2Row.querySelectorAll('.katex').length).toBe(2);
    expect(q2Row.textContent).toContain('A, C');
    expect(q2Row.textContent).not.toContain('$');

    const q3Row = screen.getByRole('button', { name: /Q3/i });
    expect(q3Row.querySelector('.math-display .katex')).not.toBeNull();
    expect(q3Row.textContent).toContain('No answer');
    expect(q3Row.textContent).not.toContain('$');
  });

  it('sets referrerPolicy="no-referrer" on external question imageUrl images', () => {
    const resource: LessonResource = {
      title: 'Image Quiz',
      kind: 'exam',
      assessment: {
        mode: 'exam',
        questions: [
          {
            id: 'q1',
            type: 'true-false',
            header: {
              text: 'Inspect the diagram.',
              imageUrl: 'https://example.com/diagram.png',
            },
            correctIndices: [0],
          },
        ],
      },
    };

    renderWithProgress(
      <AssessmentRunnerModal
        isOpen
        courseSlug="cs101"
        itemId="cs101-img"
        resource={resource}
        onClose={vi.fn()}
      />
    );

    fireEvent.click(screen.getByRole('button', { name: 'Start Exam' }));
    const img = screen.getByAltText('Question illustration');
    expect(img).toHaveAttribute('referrerpolicy', 'no-referrer');
  });

  it('focuses dialog container on open, guards Escape with stacked ConfirmDialog, and applies 44px mobile hit targets on compact buttons', () => {
    const onClose = vi.fn();
    const resource: LessonResource = {
      title: 'A11y & Hit Target Check',
      kind: 'assignment',
      assessment: {
        mode: 'assignment',
        instructions: 'Read carefully.',
        questions: [
          {
            id: 'q1',
            type: 'true-false',
            header: { text: 'Question 1' },
            hint: 'Helpful hint',
            correctIndices: [0],
          },
        ],
      },
    };

    const { rerender } = renderWithProgress(
      <AssessmentRunnerModal
        isOpen
        courseSlug="cs101"
        itemId="cs101-a11y"
        resource={resource}
        onClose={onClose}
      />
    );

    const dialog = screen.getByRole('dialog');
    expect(dialog).toHaveFocus();

    const closeBtn = screen.getByRole('button', { name: 'Close assessment' });
    expect(closeBtn.className).toContain('max-sm:after:h-[44px]');
    expect(closeBtn.className).toContain('focus-visible:ring-2');

    // Escape in overview closes directly
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(1);

    // Start assignment -> check Instructions, Questions, and Show Hint hit targets
    fireEvent.click(screen.getByRole('button', { name: 'Start Assignment' }));
    expect(screen.getByRole('button', { name: 'Instructions' }).className).toContain(
      'max-sm:after:h-[44px]'
    );
    expect(screen.getByRole('button', { name: 'Questions' }).className).toContain(
      'max-sm:after:h-[44px]'
    );
    expect(screen.getByRole('button', { name: 'Show Hint' }).className).toContain(
      'max-sm:after:h-[44px]'
    );
    // Navigator grid pills remain compact without 44px ::after overlap
    expect(screen.getByRole('button', { name: 'Jump to question 1' }).className).not.toContain(
      'max-sm:after:h-[44px]'
    );

    // Escape in active phase opens ConfirmDialog; second Escape closes ConfirmDialog only
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.getByText('Leave assessment?')).toBeInTheDocument();
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByText('Leave assessment?')).not.toBeInTheDocument();
    expect(onClose).toHaveBeenCalledTimes(1);

    // Exam mode Flag button has 44px mobile hit target
    rerender(
      <ProgressProvider>
        <AssessmentRunnerModal
          isOpen
          courseSlug="cs101"
          itemId="cs101-a11y-exam"
          resource={{
            title: 'Exam Hit Target Check',
            kind: 'exam',
            assessment: {
              mode: 'exam',
              questions: [
                {
                  id: 'q1',
                  type: 'true-false',
                  header: { text: 'Exam Q1' },
                  correctIndices: [0],
                },
              ],
            },
          }}
          onClose={onClose}
        />
      </ProgressProvider>
    );
    fireEvent.click(screen.getByRole('button', { name: 'Start Exam' }));
    expect(screen.getByRole('button', { name: 'Flag question' }).className).toContain(
      'max-sm:after:h-[44px]'
    );
  });

  it('applies fixed modal height and renders dashed EmptyState for empty result filter views', () => {
    const resource: LessonResource = {
      title: 'Filter Empty State Quiz',
      kind: 'exam',
      assessment: {
        mode: 'exam',
        passingScorePercent: 50,
        questions: [
          {
            id: 'q1',
            type: 'true-false',
            header: { text: 'Single question' },
            correctIndices: [0],
          },
        ],
      },
    };

    renderWithProgress(
      <AssessmentRunnerModal
        isOpen
        courseSlug="cs101"
        itemId="cs101-empty-filters"
        resource={resource}
        onClose={vi.fn()}
      />
    );

    const dialog = screen.getByRole('dialog');
    expect(dialog.className).toContain('h-[92dvh]');
    expect(dialog.className).toContain('sm:h-[min(90dvh,780px)]');

    // Answer Q1 correctly without flagging -> Incorrect (0), Unanswered (0), Flagged (0)
    fireEvent.click(screen.getByRole('button', { name: 'Start Exam' }));
    fireEvent.click(screen.getAllByRole('radio')[0]);
    fireEvent.click(screen.getByRole('button', { name: 'Review & Submit' }));
    fireEvent.click(screen.getByRole('button', { name: 'Submit Exam' }));

    expect(screen.getByText('100%')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Incorrect (0)' }));
    const incorrectEmpty = screen.getByRole('status');
    expect(incorrectEmpty).toHaveTextContent('No incorrect questions');
    expect(incorrectEmpty.className).toContain('dashed-box');

    fireEvent.click(screen.getByRole('button', { name: 'Unanswered (0)' }));
    const unansweredEmpty = screen.getByRole('status');
    expect(unansweredEmpty).toHaveTextContent('No unanswered questions');
    expect(unansweredEmpty.className).toContain('dashed-box');

    fireEvent.click(screen.getByRole('button', { name: 'Flagged (0)' }));
    const flaggedEmpty = screen.getByRole('status');
    expect(flaggedEmpty).toHaveTextContent('No flagged questions');
    expect(flaggedEmpty.className).toContain('dashed-box');
  });
});
