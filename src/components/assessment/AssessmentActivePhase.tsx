import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Flag,
  HelpCircle,
  ListChecks,
  XCircle,
} from 'lucide-react';
import { RichMathText } from '@/components/RichMathText';
import { QuestionHeaderImage } from '@/components/assessment/QuestionHeaderImage';
import { Button } from '@/components/ui/Button';
import { TOUCH_TARGET_44_CLASS } from '@/components/ui/buttonStyles';
import { fieldInputClass } from '@/components/ui/formFieldStyles';
import {
  formatCorrectAnswerLabel,
  formatPointsLabel,
  getTrueFalseOptions,
  gradeQuestion,
  isQuestionAnswered,
  type UserAnswer,
} from '@/lib/assessmentGrading';
import type { AssessmentData, AssessmentQuestion } from '@/types/course';

export interface AssessmentActivePhaseProps {
  assessment: AssessmentData;
  orderedQuestions: AssessmentQuestion[];
  currentIndex: number;
  answers: Record<string, UserAnswer>;
  checkedIds: Record<string, boolean>;
  hintOpenIds: Record<string, boolean>;
  flaggedIds: Set<string>;
  instructionsOpen: boolean;
  navOpenMobile: boolean;
  answeredCount: number;
  unansweredCount: number;
  flaggedCount: number;
  onSelectIndex: (idx: number) => void;
  onToggleInstructions: () => void;
  onToggleNavMobile: () => void;
  onCloseNavMobile: () => void;
  onToggleHint: (questionId: string) => void;
  onSetAnswer: (questionId: string, answer: UserAnswer) => void;
  onToggleMultiSelectOption: (questionId: string, optionIdx: number) => void;
  onCheckAnswer: (questionId: string) => void;
  onToggleFlag: (questionId: string) => void;
  onPrevious: () => void;
  onNext: () => void;
  onGoToReview: () => void;
}

function getChoiceStyles(selected: boolean, isChecked: boolean, isOptionCorrect: boolean) {
  if (isChecked && isOptionCorrect) {
    return {
      cardStyle: 'border-[var(--status-done-border)] bg-[var(--status-done-bg)] text-[var(--status-done-text)]',
      keycapStyle: 'border-[var(--status-done-border)] bg-[var(--status-done-bg)] text-[var(--status-done-text)]',
    };
  }
  if (isChecked && selected && !isOptionCorrect) {
    return {
      cardStyle: 'border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] text-[var(--status-danger-text)]',
      keycapStyle: 'border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] text-[var(--status-danger-text)]',
    };
  }
  if (selected) {
    return {
      cardStyle: 'border-[var(--recommended-border)] bg-[var(--accent-purple-soft-bg)]',
      keycapStyle: 'border-[var(--recommended-border)] bg-[var(--cta-bg)] text-[var(--cta-text)]',
    };
  }
  return {
    cardStyle: 'border-[var(--border-subtle)] bg-[var(--surface-inset)] hover:bg-[var(--surface-hover)]',
    keycapStyle: 'border-[var(--border-subtle)] bg-[var(--surface-2)] text-[var(--text-secondary)]',
  };
}

export function AssessmentActivePhase({
  assessment,
  orderedQuestions,
  currentIndex,
  answers,
  checkedIds,
  hintOpenIds,
  flaggedIds,
  instructionsOpen,
  navOpenMobile,
  answeredCount,
  unansweredCount,
  flaggedCount,
  onSelectIndex,
  onToggleInstructions,
  onToggleNavMobile,
  onCloseNavMobile,
  onToggleHint,
  onSetAnswer,
  onToggleMultiSelectOption,
  onCheckAnswer,
  onToggleFlag,
  onPrevious,
  onNext,
  onGoToReview,
}: AssessmentActivePhaseProps) {
  const isExam = assessment.mode === 'exam';
  const currentQuestion = orderedQuestions[currentIndex] ?? orderedQuestions[0];
  const currentAnswer = answers[currentQuestion.id];
  const isChecked = !isExam && Boolean(checkedIds[currentQuestion.id]);
  const isHintOpen = !isExam && Boolean(hintOpenIds[currentQuestion.id]);
  const isFlagged = isExam && flaggedIds.has(currentQuestion.id);
  const currentGrade = isChecked ? gradeQuestion(currentQuestion, currentAnswer) : null;
  const isMultiSelect = currentQuestion.type === 'multi-select';
  const isChoiceQuestion =
    currentQuestion.type === 'mcq' || currentQuestion.type === 'true-false' || isMultiSelect;
  const optionsForCurrent =
    currentQuestion.type === 'true-false'
      ? getTrueFalseOptions(currentQuestion)
      : (currentQuestion.options ?? []);
  const progressPercent =
    orderedQuestions.length > 0 ? Math.round((answeredCount / orderedQuestions.length) * 100) : 0;

  const renderNavigatorPills = () => (
    <div className="grid grid-cols-5 gap-1.5 sm:grid-cols-6 lg:grid-cols-4">
      {orderedQuestions.map((q, idx) => {
        const answered = isQuestionAnswered(q, answers[q.id]);
        const flagged = isExam && flaggedIds.has(q.id);
        const checkedGrade = !isExam && checkedIds[q.id] ? gradeQuestion(q, answers[q.id]) : null;
        const isCurrent = idx === currentIndex;
        let pillColor = 'border-[var(--border-subtle)] bg-[var(--surface-inset)] text-[var(--text-secondary)] hover:bg-[var(--surface-hover)]';
        if (checkedGrade) {
          pillColor = checkedGrade.isCorrect
            ? 'border-[var(--status-done-border)] bg-[var(--status-done-bg)] text-[var(--status-done-text)]'
            : 'border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] text-[var(--status-danger-text)]';
        } else if (flagged) {
          pillColor = 'border-[var(--status-warning-border)] bg-[var(--status-warning-bg)] text-[var(--status-warning-text)]';
        } else if (answered) {
          pillColor = 'border-[var(--recommended-border)] bg-[var(--accent-purple-soft-bg)] text-[var(--accent-purple-text)]';
        }

        return (
          <button
            key={q.id}
            type="button"
            aria-label={`Jump to question ${idx + 1}${flagged ? ' (flagged)' : ''}`}
            aria-current={isCurrent ? 'step' : undefined}
            onClick={() => {
              onSelectIndex(idx);
              onCloseNavMobile();
            }}
            className={`inline-flex h-8 items-center justify-center gap-0.5 rounded-md border px-1.5 font-mono text-xs font-semibold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--border-focus)] ${pillColor} ${
              isCurrent ? 'ring-2 ring-[var(--border-focus)] ring-offset-1 ring-offset-[var(--surface-1)]' : ''
            }`}
          >
            <span>{idx + 1}</span>
            {flagged && <Flag className="h-2.5 w-2.5 fill-current" />}
          </button>
        );
      })}
    </div>
  );

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="border-b border-[var(--border-subtle)] bg-[var(--surface-1)] px-4 py-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-3">
            <span className="font-mono text-xs font-semibold text-[var(--text-secondary)]">
              Question {currentIndex + 1} of {orderedQuestions.length}
            </span>
            <span className="text-xs text-[var(--text-muted)]">
              {answeredCount}/{orderedQuestions.length} answered
            </span>
          </div>

          <div className="flex items-center gap-2">
            {assessment.instructions?.trim() && (
              <Button
                variant="secondary"
                size="xs"
                touchTarget44
                onClick={onToggleInstructions}
                aria-expanded={instructionsOpen}
                className="gap-1 border-[var(--border-subtle)] bg-[var(--surface-inset)] px-2.5"
              >
                Instructions
                {instructionsOpen ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
              </Button>
            )}
            <Button
              variant="secondary"
              size="xs"
              touchTarget44
              onClick={onToggleNavMobile}
              aria-expanded={navOpenMobile}
              className="gap-1 border-[var(--border-subtle)] bg-[var(--surface-inset)] px-2.5 lg:hidden"
            >
              <ListChecks className="h-3.5 w-3.5" />
              Questions
            </Button>
          </div>
        </div>

        <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[var(--surface-2)]">
          <div className="h-full rounded-full bg-[var(--cta-bg)] transition-all duration-200" style={{ width: `${progressPercent}%` }} />
        </div>

        {instructionsOpen && assessment.instructions?.trim() && (
          <div className="mt-2.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-2)] p-3 text-xs text-[var(--text-secondary)]">
            <RichMathText text={assessment.instructions} as="div" />
          </div>
        )}

        {navOpenMobile && (
          <div className="mt-3 border-t border-[var(--border-subtle)] pt-3 lg:hidden">{renderNavigatorPills()}</div>
        )}
      </div>

      <div className="grid min-h-0 flex-1 grid-cols-1 lg:grid-cols-[1fr_240px]">
        <div className="min-h-0 space-y-4 overflow-y-auto p-4 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-mono text-xs font-semibold text-[var(--text-muted)]">
              Question {currentIndex + 1} of {orderedQuestions.length} · {formatPointsLabel(currentQuestion.points ?? 1)}
            </span>
            {!isExam && currentQuestion.hint?.trim() && (
              <Button
                variant="secondary"
                size="xs"
                touchTarget44
                onClick={() => onToggleHint(currentQuestion.id)}
                aria-expanded={isHintOpen}
                className="border-[var(--border-subtle)] bg-[var(--surface-inset)] px-2.5"
              >
                <HelpCircle className="h-3.5 w-3.5 text-[var(--status-warning-text)]" />
                {isHintOpen ? 'Hide Hint' : 'Show Hint'}
              </Button>
            )}
          </div>

          <div className="space-y-3">
            <QuestionHeaderImage imageFile={currentQuestion.header.imageFile} imageUrl={currentQuestion.header.imageUrl} />
            {currentQuestion.header.text && (
              <RichMathText text={currentQuestion.header.text} as="div" className="text-base font-medium leading-relaxed text-[var(--text-primary)]" />
            )}
          </div>

          {!isExam && isHintOpen && currentQuestion.hint?.trim() && (
            <div className="rounded-lg border border-[var(--status-warning-border)] bg-[var(--status-warning-bg)] p-3 text-xs text-[var(--status-warning-text)]">
              <span className="font-semibold">Hint: </span>
              <RichMathText text={currentQuestion.hint} />
            </div>
          )}

          {isChoiceQuestion && (
            <div className="space-y-2">
              {optionsForCurrent.map((opt, idx) => {
                const selected = isMultiSelect
                  ? Array.isArray(currentAnswer) && currentAnswer.includes(idx)
                  : currentAnswer === idx;
                const isOptionCorrect = isMultiSelect
                  ? (currentQuestion.correctIndices ?? []).includes(idx)
                  : currentQuestion.correctIndices?.[0] === idx;
                const keycap = String.fromCharCode(65 + idx);
                const { cardStyle, keycapStyle } = getChoiceStyles(selected, isChecked, isOptionCorrect);

                return (
                  <label key={idx} className={`flex cursor-pointer items-start gap-3 rounded-lg border p-3 text-sm transition-colors ${cardStyle}`}>
                    <input
                      type={isMultiSelect ? 'checkbox' : 'radio'}
                      name={isMultiSelect ? undefined : `answer-${currentQuestion.id}`}
                      checked={selected}
                      disabled={isChecked}
                      onChange={() =>
                        isMultiSelect
                          ? onToggleMultiSelectOption(currentQuestion.id, idx)
                          : onSetAnswer(currentQuestion.id, idx)
                      }
                      className={isMultiSelect ? 'mt-1 h-4 w-4 shrink-0 rounded accent-[var(--cta-bg)]' : 'sr-only'}
                    />
                    <span aria-hidden="true" className={`mt-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded border font-mono text-xs font-bold ${keycapStyle}`}>
                      {keycap}
                    </span>
                    <RichMathText text={opt} className="flex-1 pt-0.5" />
                  </label>
                );
              })}
            </div>
          )}

          {currentQuestion.type === 'short-answer' && (
            <input
              type="text"
              aria-label="Your answer"
              disabled={isChecked}
              value={typeof currentAnswer === 'string' ? currentAnswer : ''}
              onChange={(e) => onSetAnswer(currentQuestion.id, e.target.value)}
              placeholder="Type your answer..."
              className={fieldInputClass({ className: 'rounded-lg border-[var(--border-subtle)] px-3 py-2' })}
            />
          )}

          {!isExam && (
            <div className="space-y-3 pt-1">
              <Button
                variant="solid"
                size="sm"
                disabled={isChecked || !isQuestionAnswered(currentQuestion, currentAnswer)}
                onClick={() => onCheckAnswer(currentQuestion.id)}
                className="px-3.5 font-semibold"
              >
                Check Answer
              </Button>

              {isChecked && currentGrade && (
                <div
                  className={`rounded-lg border p-3 text-xs ${
                    currentGrade.isCorrect
                      ? 'border-[var(--status-done-border)] bg-[var(--status-done-bg)] text-[var(--status-done-text)]'
                      : 'border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] text-[var(--status-danger-text)]'
                  }`}
                >
                  <div className="flex items-center gap-1.5 font-semibold">
                    {currentGrade.isCorrect ? <CheckCircle2 className="h-4 w-4" /> : <XCircle className="h-4 w-4" />}
                    {currentGrade.isCorrect ? 'Correct' : 'Incorrect'}
                  </div>
                  {!currentGrade.isCorrect && (
                    <div className="mt-1">
                      <span className="font-semibold">Accepted / Correct: </span>
                      <RichMathText text={formatCorrectAnswerLabel(currentQuestion)} />
                    </div>
                  )}
                  {currentQuestion.explanation?.trim() && (
                    <div className="mt-1.5 border-t border-current/15 pt-1.5">
                      <span className="font-semibold">Explanation: </span>
                      <RichMathText text={currentQuestion.explanation} />
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>

        <aside className="hidden border-l border-[var(--border-subtle)] bg-[var(--surface-2)] p-4 lg:flex lg:flex-col lg:gap-4 lg:overflow-y-auto">
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">Question Navigator</h3>
            <p className="mt-0.5 text-[11px] text-[var(--text-secondary)]">
              {answeredCount} answered · {unansweredCount} remaining
              {isExam && flaggedCount > 0 ? ` · ${flaggedCount} flagged` : ''}
            </p>
          </div>
          {renderNavigatorPills()}
          <div className="mt-auto space-y-1.5 border-t border-[var(--border-subtle)] pt-3 text-[11px] text-[var(--text-muted)]">
            <div className="flex items-center gap-2">
              <span className="h-2.5 w-2.5 rounded-sm border border-[var(--recommended-border)] bg-[var(--accent-purple-soft-bg)]" />
              <span>Answered / Active</span>
            </div>
            {isExam && (
              <div className="flex items-center gap-2">
                <span className="h-2.5 w-2.5 rounded-sm border border-[var(--status-warning-border)] bg-[var(--status-warning-bg)]" />
                <span>Flagged for review</span>
              </div>
            )}
            <div className="flex items-center gap-2">
              <span className="h-2.5 w-2.5 rounded-sm border border-[var(--border-subtle)] bg-[var(--surface-inset)]" />
              <span>Unanswered</span>
            </div>
          </div>
        </aside>
      </div>

      <div className="flex items-center justify-between gap-3 border-t border-[var(--border-subtle)] bg-[var(--surface-2)] px-4 py-3">
        <Button variant="secondary" size="sm" disabled={currentIndex === 0} onClick={onPrevious} className="border-[var(--border-subtle)] bg-[var(--surface-inset)]">
          <ArrowLeft className="h-3.5 w-3.5" />
          Previous
        </Button>

        <div className="flex items-center gap-2">
          {isExam && (
            <button
              type="button"
              onClick={() => onToggleFlag(currentQuestion.id)}
              aria-label={isFlagged ? 'Unflag question' : 'Flag question'}
              aria-pressed={isFlagged}
              title={isFlagged ? 'Unflag question' : 'Flag question'}
              className={`${TOUCH_TARGET_44_CLASS} inline-flex h-8 w-8 items-center justify-center rounded-md border transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--border-focus)] focus-visible:ring-offset-2 ${
                isFlagged
                  ? 'border-[var(--status-warning-border)] bg-[var(--status-warning-bg)] text-[var(--status-warning-text)]'
                  : 'border-[var(--border-subtle)] bg-[var(--surface-inset)] text-[var(--text-secondary)] hover:bg-[var(--surface-hover)]'
              }`}
            >
              <Flag className={`h-4 w-4 ${isFlagged ? 'fill-current' : ''}`} />
            </button>
          )}
          {currentIndex < orderedQuestions.length - 1 ? (
            <Button variant="secondary" size="sm" onClick={onNext} className="border-[var(--border-subtle)] bg-[var(--surface-inset)]">
              Next
              <ArrowRight className="h-3.5 w-3.5" />
            </Button>
          ) : (
            <Button variant="primary" size="sm" onClick={onGoToReview} className="px-4 font-semibold">
              Review &amp; Submit
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
