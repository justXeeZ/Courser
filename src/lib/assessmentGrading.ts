import type { AssessmentData, AssessmentQuestion } from '@/types/course';

export type UserAnswer = number | number[] | string | null;

export interface QuestionGrade {
  question: AssessmentQuestion;
  answered: boolean;
  isCorrect: boolean;
  earnedPoints: number;
  maxPoints: number;
  userAnswer: UserAnswer;
}

export interface GradedAssessmentResult {
  earnedPoints: number;
  totalPoints: number;
  scorePercent: number;
  passThreshold: number;
  passed: boolean;
  questionGrades: QuestionGrade[];
}

export function getTrueFalseOptions(q: AssessmentQuestion): string[] {
  return q.options && q.options.length === 2 ? q.options : ['True', 'False'];
}

export function shuffleArray<T>(items: readonly T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function isQuestionAnswered(
  question: AssessmentQuestion,
  answer: UserAnswer | undefined
): boolean {
  if (question.type === 'mcq' || question.type === 'true-false') {
    return typeof answer === 'number';
  }
  if (question.type === 'multi-select') {
    return Array.isArray(answer) && answer.length > 0;
  }
  return typeof answer === 'string' && answer.trim().length > 0;
}

export function gradeQuestion(
  question: AssessmentQuestion,
  answer: UserAnswer | undefined
): QuestionGrade {
  const maxPoints = question.points ?? 1;
  const answered = isQuestionAnswered(question, answer);
  let isCorrect = false;

  if (question.type === 'mcq' || question.type === 'true-false') {
    isCorrect =
      typeof answer === 'number' &&
      question.correctIndices?.length === 1 &&
      answer === question.correctIndices[0];
  } else if (question.type === 'multi-select') {
    const expected = new Set(question.correctIndices ?? []);
    if (Array.isArray(answer) && expected.size > 0) {
      const actual = new Set(answer);
      isCorrect =
        actual.size === expected.size &&
        Array.from(expected).every((idx) => actual.has(idx));
    }
  } else if (question.type === 'short-answer') {
    if (typeof answer === 'string' && answer.trim().length > 0) {
      const normalized = question.caseSensitive
        ? answer.trim()
        : answer.trim().toLowerCase();
      isCorrect = (question.acceptedAnswers ?? []).some((accepted) => {
        const expected = question.caseSensitive
          ? accepted.trim()
          : accepted.trim().toLowerCase();
        return normalized === expected;
      });
    }
  }

  return {
    question,
    answered,
    isCorrect,
    earnedPoints: isCorrect ? maxPoints : 0,
    maxPoints,
    userAnswer: answer ?? null,
  };
}

export function gradeAssessment(
  assessment: AssessmentData,
  answers: Record<string, UserAnswer>,
  orderedQuestions: AssessmentQuestion[] = assessment.questions
): GradedAssessmentResult {
  const questionGrades = orderedQuestions.map((q) => gradeQuestion(q, answers[q.id]));
  const totalPoints = questionGrades.reduce((sum, g) => sum + g.maxPoints, 0);
  const earnedPoints = questionGrades.reduce((sum, g) => sum + g.earnedPoints, 0);
  const scorePercent =
    totalPoints > 0 ? Math.round((earnedPoints / totalPoints) * 100) : 0;
  const passThreshold = assessment.passingScorePercent ?? 70;
  const passed = scorePercent >= passThreshold;

  return {
    earnedPoints,
    totalPoints,
    scorePercent,
    passThreshold,
    passed,
    questionGrades,
  };
}

export function formatTimer(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  const mm = String(mins).padStart(2, '0');
  const ss = String(secs).padStart(2, '0');
  return hrs > 0 ? `${hrs}:${mm}:${ss}` : `${mm}:${ss}`;
}

export function formatPointsLabel(points: number): string {
  return points === 1 ? '1 pt' : `${points} pts`;
}

export function formatUserAnswerLabel(
  q: AssessmentQuestion,
  answer: UserAnswer
): string {
  if (!isQuestionAnswered(q, answer)) return 'Unanswered';
  if (q.type === 'mcq' || q.type === 'true-false') {
    const opts = q.type === 'true-false' ? getTrueFalseOptions(q) : (q.options ?? []);
    return typeof answer === 'number' && opts[answer] !== undefined
      ? opts[answer]
      : 'Unanswered';
  }
  if (q.type === 'multi-select') {
    const opts = q.options ?? [];
    const selected = Array.isArray(answer)
      ? [...answer].sort((a, b) => a - b).map((idx) => opts[idx] ?? String(idx))
      : [];
    return selected.length > 0 ? selected.join(', ') : 'Unanswered';
  }
  return typeof answer === 'string' ? answer.trim() : 'Unanswered';
}

export function formatCorrectAnswerLabel(q: AssessmentQuestion): string {
  if (q.type === 'mcq' || q.type === 'true-false') {
    const opts = q.type === 'true-false' ? getTrueFalseOptions(q) : (q.options ?? []);
    const idx = q.correctIndices?.[0];
    return idx !== undefined && opts[idx] !== undefined ? opts[idx] : '';
  }
  if (q.type === 'multi-select') {
    const opts = q.options ?? [];
    return [...(q.correctIndices ?? [])]
      .sort((a, b) => a - b)
      .map((idx) => opts[idx] ?? String(idx))
      .join(', ');
  }
  return (q.acceptedAnswers ?? []).join(' / ');
}
