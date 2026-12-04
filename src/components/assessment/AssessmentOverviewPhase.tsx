import { Play } from 'lucide-react';
import { RichMathText } from '@/components/RichMathText';
import { Button } from '@/components/ui/Button';
import { formatPointsLabel } from '@/lib/assessmentGrading';
import type { AssessmentData } from '@/types/course';

export interface AssessmentOverviewPhaseProps {
  title: string;
  assessment: AssessmentData;
  questionCount: number;
  totalPoints: number;
  onCancel: () => void;
  onStart: () => void;
}

export function AssessmentOverviewPhase({
  title,
  assessment,
  questionCount,
  totalPoints,
  onCancel,
  onStart,
}: AssessmentOverviewPhaseProps) {
  const isExam = assessment.mode === 'exam';

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="min-h-0 flex-1 overflow-y-auto p-5 sm:p-8">
        <div className="mx-auto max-w-2xl space-y-6">
          <div className="space-y-2">
            <p className="font-mono text-xs font-semibold uppercase tracking-wider text-[var(--accent-purple-text)]">
              {isExam ? 'Timed Exam Overview' : 'Practice Assignment Overview'}
            </p>
            <h3 className="text-xl font-bold text-[var(--text-primary)] sm:text-2xl">
              {title}
            </h3>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-2)] p-3">
              <div className="text-[11px] font-medium text-[var(--text-muted)]">
                Questions
              </div>
              <div className="mt-1 font-mono text-lg font-bold text-[var(--text-primary)]">
                {questionCount}
              </div>
            </div>
            <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-2)] p-3">
              <div className="text-[11px] font-medium text-[var(--text-muted)]">
                Total Points
              </div>
              <div className="mt-1 font-mono text-lg font-bold text-[var(--text-primary)]">
                {formatPointsLabel(totalPoints)}
              </div>
            </div>
            <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-2)] p-3">
              <div className="text-[11px] font-medium text-[var(--text-muted)]">
                Pass Score
              </div>
              <div className="mt-1 font-mono text-lg font-bold text-[var(--text-primary)]">
                {assessment.passingScorePercent ?? 70}%
              </div>
            </div>
            <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-2)] p-3">
              <div className="text-[11px] font-medium text-[var(--text-muted)]">
                Time Limit
              </div>
              <div className="mt-1 font-mono text-lg font-bold text-[var(--text-primary)]">
                {isExam && assessment.timeLimitMinutes
                  ? `${assessment.timeLimitMinutes} min`
                  : 'Untimed'}
              </div>
            </div>
          </div>

          {assessment.instructions?.trim() && (
            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-2)] p-4 text-sm text-[var(--text-secondary)]">
              <div className="mb-1.5 text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
                Instructions
              </div>
              <RichMathText text={assessment.instructions} as="div" />
            </div>
          )}

          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-inset)] p-4 text-xs text-[var(--text-secondary)]">
            {isExam ? (
              <p>
                Exam mode: hints and per-question answer checking are not available. Your answers
                are graded only after you submit, and correct answers and explanations are shown
                in your results. You can flag questions for review and jump between questions before
                submitting.
                {assessment.timeLimitMinutes
                  ? ' The timer starts when you click Start Exam.'
                  : ''}
              </p>
            ) : (
              <p>
                Assignment mode: you can reveal hints and check each answer as you go before
                submitting your final score.
              </p>
            )}
          </div>
        </div>
      </div>

      <div className="flex justify-end gap-3 border-t border-[var(--border-subtle)] bg-[var(--surface-2)] px-4 py-3 sm:px-6">
        <Button
          variant="secondary"
          size="md"
          onClick={onCancel}
          className="rounded-lg border-[var(--border-subtle)] bg-[var(--surface-inset)] px-4 py-2"
        >
          Cancel
        </Button>
        <Button
          variant="primary"
          size="md"
          onClick={onStart}
          className="gap-2 rounded-lg px-5 py-2 font-semibold"
        >
          <Play className="h-4 w-4 fill-current" />
          {isExam ? 'Start Exam' : 'Start Assignment'}
        </Button>
      </div>
    </div>
  );
}
