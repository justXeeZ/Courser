import { CheckCircle2, RotateCcw, XCircle } from 'lucide-react';
import { RichMathText } from '@/components/RichMathText';
import { QuestionHeaderImage } from '@/components/assessment/QuestionHeaderImage';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import {
  formatCorrectAnswerLabel,
  formatUserAnswerLabel,
  type GradedAssessmentResult,
} from '@/lib/assessmentGrading';

export type ResultFilter = 'all' | 'incorrect' | 'unanswered' | 'flagged';

export interface AssessmentResultsPhaseProps {
  gradedResult: GradedAssessmentResult;
  isExam: boolean;
  flaggedIds: Set<string>;
  resultFilter: ResultFilter;
  onResultFilterChange: (filter: ResultFilter) => void;
  onRetake: () => void;
  onClose: () => void;
}

export function AssessmentResultsPhase({
  gradedResult,
  isExam,
  flaggedIds,
  resultFilter,
  onResultFilterChange,
  onRetake,
  onClose,
}: AssessmentResultsPhaseProps) {
  const filterPills: { key: ResultFilter; label: string }[] = [
    {
      key: 'all',
      label: `All (${gradedResult.questionGrades.length})`,
    },
    {
      key: 'incorrect',
      label: `Incorrect (${gradedResult.questionGrades.filter((g) => g.answered && !g.isCorrect).length})`,
    },
    {
      key: 'unanswered',
      label: `Unanswered (${gradedResult.questionGrades.filter((g) => !g.answered).length})`,
    },
    ...(isExam
      ? [
          {
            key: 'flagged' as const,
            label: `Flagged (${gradedResult.questionGrades.filter((g) => flaggedIds.has(g.question.id)).length})`,
          },
        ]
      : []),
  ];

  const filteredGrades = gradedResult.questionGrades
    .map((grade, idx) => ({ grade, idx }))
    .filter(({ grade }) => {
      if (resultFilter === 'incorrect') return grade.answered && !grade.isCorrect;
      if (resultFilter === 'unanswered') return !grade.answered;
      if (resultFilter === 'flagged') return flaggedIds.has(grade.question.id);
      return true;
    });

  return (
    <div className="min-h-0 flex-1 space-y-5 overflow-y-auto p-4 sm:p-6">
      <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-2)] p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2.5">
              <span className="font-mono text-2xl font-bold sm:text-3xl">
                {gradedResult.scorePercent}%
              </span>
              <span
                className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
                  gradedResult.passed
                    ? 'border-[var(--status-done-border)] bg-[var(--status-done-bg)] text-[var(--status-done-text)]'
                    : 'border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] text-[var(--status-danger-text)]'
                }`}
              >
                {gradedResult.passed ? (
                  <CheckCircle2 className="h-3.5 w-3.5" />
                ) : (
                  <XCircle className="h-3.5 w-3.5" />
                )}
                {gradedResult.passed ? 'Passed' : 'Not Passed'}
              </span>
            </div>
            <p className="mt-1 text-xs text-[var(--text-secondary)]">
              Score: {gradedResult.earnedPoints} / {gradedResult.totalPoints} pts · Pass
              threshold: {gradedResult.passThreshold}%
            </p>
          </div>

          <div className="flex items-center gap-2">
            <Button
              variant="secondary"
              size="sm"
              onClick={onRetake}
              className="border-[var(--border-subtle)] bg-[var(--surface-inset)] font-semibold text-[var(--text-primary)]"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Retake
            </Button>
            <Button
              variant="primary"
              size="sm"
              onClick={onClose}
              className="font-semibold"
            >
              Close
            </Button>
          </div>
        </div>
      </div>

      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-bold text-[var(--text-primary)]">
            Question Review
          </h3>
          <div className="flex flex-wrap items-center gap-1.5">
            {filterPills.map((pill) => (
              <button
                key={pill.key}
                type="button"
                aria-pressed={resultFilter === pill.key}
                onClick={() => onResultFilterChange(pill.key)}
                className={`rounded-full border px-2.5 py-0.5 text-xs font-medium transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--border-focus)] ${
                  resultFilter === pill.key
                    ? 'border-[var(--recommended-border)] bg-[var(--accent-purple-soft-bg)] text-[var(--accent-purple-text)]'
                    : 'border-[var(--border-subtle)] bg-[var(--surface-inset)] text-[var(--text-secondary)] hover:bg-[var(--surface-hover)]'
                }`}
              >
                {pill.label}
              </button>
            ))}
          </div>
        </div>

        {filteredGrades.length === 0 ? (
          <EmptyState role="status">
            {resultFilter === 'all' ? 'No questions' : `No ${resultFilter} questions`}
          </EmptyState>
        ) : (
          filteredGrades.map(({ grade, idx }) => {
            const userLabel = formatUserAnswerLabel(grade.question, grade.userAnswer);
            const correctLabel = formatCorrectAnswerLabel(grade.question);
            return (
              <div
                key={grade.question.id}
                className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-inset)] p-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-mono text-xs font-bold text-[var(--text-muted)]">
                    Question {idx + 1} · {grade.earnedPoints}/{grade.maxPoints} pts
                  </span>
                  <span
                    className={`rounded-full border px-2 py-0.5 text-[11px] font-semibold ${
                      !grade.answered
                        ? 'border-[var(--border-subtle)] bg-[var(--surface-2)] text-[var(--text-secondary)]'
                        : grade.isCorrect
                          ? 'border-[var(--status-done-border)] bg-[var(--status-done-bg)] text-[var(--status-done-text)]'
                          : 'border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] text-[var(--status-danger-text)]'
                    }`}
                  >
                    {!grade.answered
                      ? 'Unanswered'
                      : grade.isCorrect
                        ? 'Correct'
                        : 'Incorrect'}
                  </span>
                </div>

                <div className="mt-2 space-y-2">
                  <QuestionHeaderImage
                    imageFile={grade.question.header.imageFile}
                    imageUrl={grade.question.header.imageUrl}
                  />
                  {grade.question.header.text && (
                    <RichMathText
                      text={grade.question.header.text}
                      as="div"
                      className="text-sm font-medium text-[var(--text-primary)]"
                    />
                  )}
                </div>

                <div className="mt-3 space-y-1 text-xs">
                  <div>
                    <span className="font-semibold text-[var(--text-secondary)]">
                      Your answer:{' '}
                    </span>
                    <RichMathText text={userLabel} />
                  </div>
                  <div>
                    <span className="font-semibold text-[var(--status-done-text)]">
                      Correct answer:{' '}
                    </span>
                    <RichMathText text={correctLabel} />
                  </div>
                  {grade.question.explanation?.trim() && (
                    <div className="mt-2 rounded-md border border-[var(--border-subtle)] bg-[var(--surface-2)] p-2.5 text-[var(--text-secondary)]">
                      <span className="font-semibold">Explanation: </span>
                      <RichMathText text={grade.question.explanation} />
                    </div>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
