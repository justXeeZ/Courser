import { useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Clock, X } from 'lucide-react';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { ModalShell } from '@/components/ModalShell';
import { ResourceBadge } from '@/components/ResourceBadge';
import { AssessmentActivePhase } from '@/components/assessment/AssessmentActivePhase';
import { AssessmentOverviewPhase } from '@/components/assessment/AssessmentOverviewPhase';
import {
  AssessmentResultsPhase,
  type ResultFilter,
} from '@/components/assessment/AssessmentResultsPhase';
import { AssessmentReviewPhase } from '@/components/assessment/AssessmentReviewPhase';
import { TOUCH_TARGET_44_CLASS } from '@/components/ui/buttonStyles';
import {
  formatTimer,
  gradeAssessment,
  isQuestionAnswered,
  shuffleArray,
  type GradedAssessmentResult,
  type UserAnswer,
} from '@/lib/assessmentGrading';
import { useProgress } from '@/store/useProgressStore';
import type { AssessmentQuestion, LessonResource } from '@/types/course';

export interface AssessmentRunnerModalProps {
  isOpen: boolean;
  courseSlug: string;
  itemId: string;
  resource: LessonResource;
  onClose: () => void;
}

type RunnerPhase = 'overview' | 'active' | 'review' | 'results';

export function AssessmentRunnerModal({
  isOpen,
  courseSlug,
  itemId,
  resource,
  onClose,
}: AssessmentRunnerModalProps) {
  const titleId = useId();
  const { recordAssessmentScore } = useProgress();
  const assessment = resource.assessment;

  const [phase, setPhase] = useState<RunnerPhase>('overview');
  const [orderedQuestions, setOrderedQuestions] = useState<AssessmentQuestion[]>([]);
  const [currentIndex, setCurrentIndex] = useState<number>(0);
  const [answers, setAnswers] = useState<Record<string, UserAnswer>>({});
  const [checkedIds, setCheckedIds] = useState<Record<string, boolean>>({});
  const [hintOpenIds, setHintOpenIds] = useState<Record<string, boolean>>({});
  const [flaggedIds, setFlaggedIds] = useState<Set<string>>(() => new Set());
  const [gradedResult, setGradedResult] = useState<GradedAssessmentResult | null>(null);
  const [secondsLeft, setSecondsLeft] = useState<number | null>(null);
  const [instructionsOpen, setInstructionsOpen] = useState<boolean>(false);
  const [navOpenMobile, setNavOpenMobile] = useState<boolean>(false);
  const [resultFilter, setResultFilter] = useState<ResultFilter>('all');
  const [confirmLeaveOpen, setConfirmLeaveOpen] = useState<boolean>(false);
  const [confirmUnansweredOpen, setConfirmUnansweredOpen] = useState<boolean>(false);
  const scoreRecordedRef = useRef<boolean>(false);

  const initAttempt = useCallback(() => {
    if (!assessment) return;
    const questions = assessment.shuffleQuestions
      ? shuffleArray(assessment.questions)
      : [...assessment.questions];
    setPhase('overview');
    setOrderedQuestions(questions);
    setCurrentIndex(0);
    setAnswers({});
    setCheckedIds({});
    setHintOpenIds({});
    setFlaggedIds(new Set());
    setGradedResult(null);
    setSecondsLeft(
      assessment.mode === 'exam' && assessment.timeLimitMinutes
        ? assessment.timeLimitMinutes * 60
        : null
    );
    setInstructionsOpen(false);
    setNavOpenMobile(false);
    setResultFilter('all');
    setConfirmLeaveOpen(false);
    setConfirmUnansweredOpen(false);
    scoreRecordedRef.current = false;
  }, [assessment]);

  useLayoutEffect(() => {
    if (!isOpen || !assessment) return;
    initAttempt();
  }, [isOpen, courseSlug, itemId, resource, assessment, initAttempt]);

  const handleRequestClose = useCallback(() => {
    if (phase === 'active' || phase === 'review') {
      setConfirmLeaveOpen(true);
      return;
    }
    onClose();
  }, [phase, onClose]);

  const finalizeSubmission = useCallback(() => {
    if (!assessment || scoreRecordedRef.current) return;
    scoreRecordedRef.current = true;
    const result = gradeAssessment(assessment, answers, orderedQuestions);
    setGradedResult(result);
    setPhase('results');
    setConfirmUnansweredOpen(false);
    setConfirmLeaveOpen(false);
    recordAssessmentScore(
      courseSlug,
      itemId,
      resource.title,
      result.scorePercent,
      result.passed
    );
  }, [assessment, answers, orderedQuestions, recordAssessmentScore, courseSlug, itemId, resource.title]);

  useEffect(() => {
    if (
      !isOpen ||
      !assessment ||
      assessment.mode !== 'exam' ||
      (phase !== 'active' && phase !== 'review') ||
      secondsLeft === null ||
      secondsLeft <= 0
    ) {
      return;
    }
    const timerId = window.setInterval(() => {
      setSecondsLeft((prev) => (prev !== null && prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(timerId);
  }, [isOpen, assessment, phase, secondsLeft]);

  useEffect(() => {
    if (
      isOpen &&
      assessment?.mode === 'exam' &&
      (phase === 'active' || phase === 'review') &&
      secondsLeft === 0
    ) {
      finalizeSubmission();
    }
  }, [isOpen, assessment, phase, secondsLeft, finalizeSubmission]);

  const totalPoints = useMemo(
    () => orderedQuestions.reduce((sum, q) => sum + (q.points ?? 1), 0),
    [orderedQuestions]
  );

  const answeredCount = useMemo(
    () => orderedQuestions.filter((q) => isQuestionAnswered(q, answers[q.id])).length,
    [orderedQuestions, answers]
  );

  const unansweredCount = orderedQuestions.length - answeredCount;
  const flaggedCount = flaggedIds.size;

  if (!isOpen || !assessment || orderedQuestions.length === 0) return null;

  const isExam = assessment.mode === 'exam';

  const handleToggleMultiSelectOption = (questionId: string, optionIdx: number) => {
    setAnswers((prev) => {
      const prevArr = Array.isArray(prev[questionId]) ? (prev[questionId] as number[]) : [];
      const nextArr = prevArr.includes(optionIdx)
        ? prevArr.filter((i) => i !== optionIdx)
        : [...prevArr, optionIdx].sort((a, b) => a - b);
      return { ...prev, [questionId]: nextArr };
    });
  };

  const handleToggleFlag = (questionId: string) => {
    setFlaggedIds((prev) => {
      const next = new Set(prev);
      if (next.has(questionId)) next.delete(questionId);
      else next.add(questionId);
      return next;
    });
  };

  const handleSubmitFromReview = () => {
    if (unansweredCount > 0) {
      setConfirmUnansweredOpen(true);
      return;
    }
    finalizeSubmission();
  };

  return (
    <>
      <ModalShell
        open={isOpen}
        onClose={handleRequestClose}
        ariaLabelledBy={titleId}
        maxWidthClass="max-w-5xl"
        backdropClassName="max-sm:p-2"
        panelClassName="flex h-[92dvh] sm:h-[min(90dvh,780px)] flex-col overflow-hidden !rounded-xl"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-subtle)] bg-[var(--surface-2)] px-4 py-3">
          <div className="flex min-w-0 items-center gap-2.5">
            <ResourceBadge kind={resource.kind} />
            <h2 id={titleId} className="truncate text-sm font-bold sm:text-base">
              {resource.title}
            </h2>
          </div>

          <div className="flex items-center gap-2.5">
            {isExam && secondsLeft !== null && (phase === 'active' || phase === 'review') && (
              <div
                aria-label="Time remaining"
                className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 font-mono text-xs font-semibold ${
                  secondsLeft <= 60
                    ? 'border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] text-[var(--status-danger-text)]'
                    : 'border-[var(--border-subtle)] bg-[var(--surface-inset)] text-[var(--text-primary)]'
                }`}
              >
                <Clock className="h-3.5 w-3.5" />
                {formatTimer(secondsLeft)}
              </div>
            )}

            <button
              type="button"
              onClick={handleRequestClose}
              aria-label="Close assessment"
              className={`${TOUCH_TARGET_44_CLASS} rounded-md p-1.5 text-[var(--text-secondary)] hover:bg-[var(--surface-hover)] hover:text-[var(--text-primary)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--border-focus)] focus-visible:ring-offset-2`}
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {phase === 'overview' && (
          <AssessmentOverviewPhase
            title={resource.title}
            assessment={assessment}
            questionCount={orderedQuestions.length}
            totalPoints={totalPoints}
            onCancel={onClose}
            onStart={() => setPhase('active')}
          />
        )}

        {phase === 'active' && (
          <AssessmentActivePhase
            assessment={assessment}
            orderedQuestions={orderedQuestions}
            currentIndex={currentIndex}
            answers={answers}
            checkedIds={checkedIds}
            hintOpenIds={hintOpenIds}
            flaggedIds={flaggedIds}
            instructionsOpen={instructionsOpen}
            navOpenMobile={navOpenMobile}
            answeredCount={answeredCount}
            unansweredCount={unansweredCount}
            flaggedCount={flaggedCount}
            onSelectIndex={setCurrentIndex}
            onToggleInstructions={() => setInstructionsOpen((v) => !v)}
            onToggleNavMobile={() => setNavOpenMobile((v) => !v)}
            onCloseNavMobile={() => setNavOpenMobile(false)}
            onToggleHint={(qId) => setHintOpenIds((prev) => ({ ...prev, [qId]: !prev[qId] }))}
            onSetAnswer={(qId, ans) => setAnswers((prev) => ({ ...prev, [qId]: ans }))}
            onToggleMultiSelectOption={handleToggleMultiSelectOption}
            onCheckAnswer={(qId) => setCheckedIds((prev) => ({ ...prev, [qId]: true }))}
            onToggleFlag={handleToggleFlag}
            onPrevious={() => setCurrentIndex((i) => Math.max(0, i - 1))}
            onNext={() => setCurrentIndex((i) => Math.min(orderedQuestions.length - 1, i + 1))}
            onGoToReview={() => setPhase('review')}
          />
        )}

        {phase === 'review' && (
          <AssessmentReviewPhase
            isExam={isExam}
            orderedQuestions={orderedQuestions}
            answers={answers}
            flaggedIds={flaggedIds}
            answeredCount={answeredCount}
            unansweredCount={unansweredCount}
            flaggedCount={flaggedCount}
            onJumpToQuestion={(idx) => {
              setCurrentIndex(idx);
              setPhase('active');
            }}
            onBackToQuestions={() => setPhase('active')}
            onSubmit={handleSubmitFromReview}
          />
        )}

        {phase === 'results' && gradedResult && (
          <AssessmentResultsPhase
            gradedResult={gradedResult}
            isExam={isExam}
            flaggedIds={flaggedIds}
            resultFilter={resultFilter}
            onResultFilterChange={setResultFilter}
            onRetake={initAttempt}
            onClose={onClose}
          />
        )}
      </ModalShell>

      <ConfirmDialog
        open={confirmUnansweredOpen}
        title="Submit with unanswered questions?"
        description={`You still have ${unansweredCount} unanswered ${unansweredCount === 1 ? 'question' : 'questions'}. Submit anyway?`}
        confirmLabel={isExam ? 'Submit Exam' : 'Submit Assignment'}
        onConfirm={finalizeSubmission}
        onCancel={() => setConfirmUnansweredOpen(false)}
      />

      <ConfirmDialog
        open={confirmLeaveOpen}
        title="Leave assessment?"
        description="Your in-progress answers will be lost if you close now."
        confirmLabel="Leave Assessment"
        onConfirm={() => {
          setConfirmLeaveOpen(false);
          onClose();
        }}
        onCancel={() => setConfirmLeaveOpen(false)}
      />
    </>
  );
}
