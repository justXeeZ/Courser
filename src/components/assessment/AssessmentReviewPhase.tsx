import { Flag } from 'lucide-react';
import { RichMathText } from '@/components/RichMathText';
import { Button } from '@/components/ui/Button';
import {
  getTrueFalseOptions,
  isQuestionAnswered,
  type UserAnswer,
} from '@/lib/assessmentGrading';
import type { AssessmentQuestion } from '@/types/course';

export interface AssessmentReviewPhaseProps {
  isExam: boolean;
  orderedQuestions: AssessmentQuestion[];
  answers: Record<string, UserAnswer>;
  flaggedIds: Set<string>;
  answeredCount: number;
  unansweredCount: number;
  flaggedCount: number;
  onJumpToQuestion: (idx: number) => void;
  onBackToQuestions: () => void;
  onSubmit: () => void;
}

export function AssessmentReviewPhase({
  isExam,
  orderedQuestions,
  answers,
  flaggedIds,
  answeredCount,
  unansweredCount,
  flaggedCount,
  onJumpToQuestion,
  onBackToQuestions,
  onSubmit,
}: AssessmentReviewPhaseProps) {
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="min-h-0 flex-1 space-y-5 overflow-y-auto p-4 sm:p-6">
        <div>
          <h3 className="text-base font-bold text-[var(--text-primary)]">
            Review Before Submitting
          </h3>
          <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
            Check your progress below. Click any question to return and edit your answer.
          </p>
        </div>

        <div className="grid grid-cols-3 gap-3">
          <div className="rounded-lg border border-[var(--recommended-border)] bg-[var(--accent-purple-soft-bg)] p-3">
            <div className="text-[11px] font-medium text-[var(--accent-purple-text)]">
              Answered
            </div>
            <div className="mt-0.5 font-mono text-lg font-bold text-[var(--accent-purple-text)]">
              {answeredCount}
            </div>
          </div>
          <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-2)] p-3">
            <div className="text-[11px] font-medium text-[var(--text-muted)]">
              Unanswered
            </div>
            <div className="mt-0.5 font-mono text-lg font-bold text-[var(--text-primary)]">
              {unansweredCount}
            </div>
          </div>
          <div className="rounded-lg border border-[var(--status-warning-border)] bg-[var(--status-warning-bg)] p-3">
            <div className="text-[11px] font-medium text-[var(--status-warning-text)]">
              Flagged
            </div>
            <div className="mt-0.5 font-mono text-lg font-bold text-[var(--status-warning-text)]">
              {isExam ? flaggedCount : 0}
            </div>
          </div>
        </div>

        <div className="space-y-2">
          {orderedQuestions.map((q, idx) => {
            const ans = answers[q.id];
            const answered = isQuestionAnswered(q, ans);
            const flagged = isExam && flaggedIds.has(q.id);
            const opts =
              q.type === 'true-false' ? getTrueFalseOptions(q) : (q.options ?? []);

            let chosenLetters: string | null = null;
            let chosenText: string | null = null;
            if (answered) {
              if ((q.type === 'mcq' || q.type === 'true-false') && typeof ans === 'number') {
                chosenLetters = String.fromCharCode(65 + ans);
                chosenText = opts[ans] ?? '';
              } else if (q.type === 'multi-select' && Array.isArray(ans)) {
                const sorted = [...ans].sort((a, b) => a - b);
                chosenLetters = sorted.map((i) => String.fromCharCode(65 + i)).join(', ');
                chosenText = sorted.map((i) => opts[i] ?? '').join(', ');
              } else if (typeof ans === 'string') {
                chosenText = ans.trim();
              }
            }

            const reviewAriaLabel = [
              `Q${idx + 1}`,
              answered ? 'Answered' : 'Unanswered',
              flagged ? 'Flagged' : null,
              q.header.text || null,
              answered ? [chosenLetters, chosenText].filter(Boolean).join(' ') || null : 'No answer',
            ]
              .filter(Boolean)
              .join(' — ');

            return (
              <button
                key={q.id}
                type="button"
                aria-label={reviewAriaLabel}
                onClick={() => onJumpToQuestion(idx)}
                className="flex w-full items-center justify-between gap-3 rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-inset)] p-3 text-left transition-colors hover:border-[var(--border-strong)] hover:bg-[var(--surface-hover)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--border-focus)]"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs font-bold text-[var(--text-primary)]">
                      Q{idx + 1}
                    </span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                        answered
                          ? 'bg-[var(--accent-purple-soft-bg)] text-[var(--accent-purple-text)]'
                          : 'bg-[var(--surface-2)] text-[var(--text-muted)]'
                      }`}
                    >
                      {answered ? 'Answered' : 'Unanswered'}
                    </span>
                    {flagged && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-[var(--status-warning-bg)] px-2 py-0.5 text-[11px] font-semibold text-[var(--status-warning-text)]">
                        <Flag className="h-2.5 w-2.5 fill-current" />
                        Flagged
                      </span>
                    )}
                  </div>
                  {q.header.text && (
                    <RichMathText
                      text={q.header.text}
                      as="span"
                      className="mt-1 block truncate text-xs text-[var(--text-secondary)]"
                    />
                  )}
                </div>

                <div className="flex w-36 shrink-0 items-center gap-1.5 rounded-md border border-[var(--border-subtle)] bg-[var(--surface-2)] px-2.5 py-1.5 text-xs sm:w-52">
                  {answered ? (
                    <>
                      {chosenLetters && (
                        <span className="inline-flex shrink-0 items-center justify-center rounded border border-[var(--recommended-border)] bg-[var(--accent-purple-soft-bg)] px-1.5 py-0.5 font-mono text-[10px] font-bold text-[var(--accent-purple-text)]">
                          {chosenLetters}
                        </span>
                      )}
                      <RichMathText
                        text={chosenText ?? ''}
                        className="min-w-0 flex-1 truncate text-[var(--text-primary)]"
                      />
                    </>
                  ) : (
                    <span className="truncate text-[var(--text-muted)]">No answer</span>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      <div className="flex items-center justify-between gap-3 border-t border-[var(--border-subtle)] bg-[var(--surface-2)] px-4 py-3">
        <Button
          variant="secondary"
          size="sm"
          onClick={onBackToQuestions}
          className="border-[var(--border-subtle)] bg-[var(--surface-inset)]"
        >
          Back to Questions
        </Button>

        <Button
          variant="primary"
          size="sm"
          onClick={onSubmit}
          className="px-4 font-semibold"
        >
          {isExam ? 'Submit Exam' : 'Submit Assignment'}
        </Button>
      </div>
    </div>
  );
}
