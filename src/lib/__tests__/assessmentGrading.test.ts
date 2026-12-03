import { describe, expect, it } from 'vitest';
import {
  formatCorrectAnswerLabel,
  formatPointsLabel,
  formatTimer,
  formatUserAnswerLabel,
  getTrueFalseOptions,
  gradeAssessment,
  gradeQuestion,
  isQuestionAnswered,
  shuffleArray,
} from '@/lib/assessmentGrading';
import type { AssessmentData, AssessmentQuestion } from '@/types/course';

const mcqQ: AssessmentQuestion = {
  id: 'q-mcq',
  type: 'mcq',
  header: { text: 'Pick B' },
  options: ['A', 'B', 'C'],
  correctIndices: [1],
  points: 2,
};

const tfQ: AssessmentQuestion = {
  id: 'q-tf',
  type: 'true-false',
  header: { text: 'Sky is blue' },
  correctIndices: [0],
};

const multiQ: AssessmentQuestion = {
  id: 'q-multi',
  type: 'multi-select',
  header: { text: 'Pick primes' },
  options: ['2', '4', '5', '9'],
  correctIndices: [0, 2],
  points: 3,
};

const shortInsensitiveQ: AssessmentQuestion = {
  id: 'q-short-ci',
  type: 'short-answer',
  header: { text: 'Capital of France?' },
  acceptedAnswers: ['Paris', 'Ville Lumiere'],
  caseSensitive: false,
  points: 2,
};

const shortSensitiveQ: AssessmentQuestion = {
  id: 'q-short-cs',
  type: 'short-answer',
  header: { text: 'Constant symbol?' },
  acceptedAnswers: ['Euler'],
  caseSensitive: true,
  points: 5,
};

describe('assessmentGrading', () => {
  describe('isQuestionAnswered', () => {
    it('detects answered vs unanswered across all 4 question types', () => {
      expect(isQuestionAnswered(mcqQ, 0)).toBe(true);
      expect(isQuestionAnswered(mcqQ, undefined)).toBe(false);
      expect(isQuestionAnswered(mcqQ, null)).toBe(false);

      expect(isQuestionAnswered(tfQ, 1)).toBe(true);
      expect(isQuestionAnswered(tfQ, null)).toBe(false);

      expect(isQuestionAnswered(multiQ, [0])).toBe(true);
      expect(isQuestionAnswered(multiQ, [])).toBe(false);
      expect(isQuestionAnswered(multiQ, undefined)).toBe(false);

      expect(isQuestionAnswered(shortInsensitiveQ, ' Paris ')).toBe(true);
      expect(isQuestionAnswered(shortInsensitiveQ, '')).toBe(false);
      expect(isQuestionAnswered(shortInsensitiveQ, '   \t\n ')).toBe(false);
      expect(isQuestionAnswered(shortInsensitiveQ, null)).toBe(false);
    });
  });

  describe('gradeQuestion', () => {
    it('grades mcq questions with custom points and unanswered state', () => {
      expect(gradeQuestion(mcqQ, 1)).toMatchObject({
        answered: true,
        isCorrect: true,
        earnedPoints: 2,
        maxPoints: 2,
        userAnswer: 1,
      });

      expect(gradeQuestion(mcqQ, 0)).toMatchObject({
        answered: true,
        isCorrect: false,
        earnedPoints: 0,
        maxPoints: 2,
        userAnswer: 0,
      });

      expect(gradeQuestion(mcqQ, undefined)).toMatchObject({
        answered: false,
        isCorrect: false,
        earnedPoints: 0,
        maxPoints: 2,
        userAnswer: null,
      });
    });

    it('grades true-false questions using default 1 point', () => {
      expect(gradeQuestion(tfQ, 0)).toMatchObject({
        answered: true,
        isCorrect: true,
        earnedPoints: 1,
        maxPoints: 1,
      });
      expect(gradeQuestion(tfQ, 1)).toMatchObject({
        answered: true,
        isCorrect: false,
        earnedPoints: 0,
        maxPoints: 1,
      });
    });

    it('grades multi-select questions with exact-set semantics regardless of order', () => {
      expect(gradeQuestion(multiQ, [2, 0])).toMatchObject({
        answered: true,
        isCorrect: true,
        earnedPoints: 3,
        maxPoints: 3,
      });

      // Partial selection earns 0
      expect(gradeQuestion(multiQ, [0])).toMatchObject({
        answered: true,
        isCorrect: false,
        earnedPoints: 0,
        maxPoints: 3,
      });

      // Superset selection earns 0
      expect(gradeQuestion(multiQ, [0, 1, 2])).toMatchObject({
        answered: true,
        isCorrect: false,
        earnedPoints: 0,
        maxPoints: 3,
      });

      // Empty array is unanswered
      expect(gradeQuestion(multiQ, [])).toMatchObject({
        answered: false,
        isCorrect: false,
        earnedPoints: 0,
        maxPoints: 3,
      });
    });

    it('grades short-answer questions for both case-insensitive and case-sensitive modes', () => {
      expect(gradeQuestion(shortInsensitiveQ, '  paris  ')).toMatchObject({
        answered: true,
        isCorrect: true,
        earnedPoints: 2,
      });
      expect(gradeQuestion(shortInsensitiveQ, 'ville lumiere')).toMatchObject({
        answered: true,
        isCorrect: true,
        earnedPoints: 2,
      });
      expect(gradeQuestion(shortInsensitiveQ, 'Lyon')).toMatchObject({
        answered: true,
        isCorrect: false,
        earnedPoints: 0,
      });

      expect(gradeQuestion(shortSensitiveQ, '  Euler ')).toMatchObject({
        answered: true,
        isCorrect: true,
        earnedPoints: 5,
      });
      expect(gradeQuestion(shortSensitiveQ, 'euler')).toMatchObject({
        answered: true,
        isCorrect: false,
        earnedPoints: 0,
      });
      expect(gradeQuestion(shortSensitiveQ, '   ')).toMatchObject({
        answered: false,
        isCorrect: false,
        earnedPoints: 0,
      });
    });
  });

  describe('gradeAssessment', () => {
    const assessment: AssessmentData = {
      mode: 'exam',
      passingScorePercent: 75,
      questions: [mcqQ, tfQ, multiQ, shortSensitiveQ],
    };
    // Total points: 2 + 1 + 3 + 5 = 11

    it('computes weighted total points, scorePercent, and custom passingScorePercent', () => {
      // Earn 2 (mcq) + 1 (tf) + 0 (multi) + 5 (short) = 8 / 11 = 73% (< 75%)
      const failResult = gradeAssessment(assessment, {
        [mcqQ.id]: 1,
        [tfQ.id]: 0,
        [multiQ.id]: [0],
        [shortSensitiveQ.id]: 'Euler',
      });
      expect(failResult).toMatchObject({
        earnedPoints: 8,
        totalPoints: 11,
        scorePercent: 73,
        passThreshold: 75,
        passed: false,
      });
      expect(failResult.questionGrades).toHaveLength(4);

      // Earn 2 + 1 + 3 + 5 = 11 / 11 = 100% (>= 75%)
      const passResult = gradeAssessment(assessment, {
        [mcqQ.id]: 1,
        [tfQ.id]: 0,
        [multiQ.id]: [0, 2],
        [shortSensitiveQ.id]: 'Euler',
      });
      expect(passResult).toMatchObject({
        earnedPoints: 11,
        totalPoints: 11,
        scorePercent: 100,
        passThreshold: 75,
        passed: true,
      });
    });

    it('defaults passThreshold to 70 and handles completely unanswered submissions', () => {
      const defaultThresholdAssessment: AssessmentData = {
        mode: 'assignment',
        questions: [mcqQ, tfQ],
      };

      const emptyResult = gradeAssessment(defaultThresholdAssessment, {});
      expect(emptyResult).toMatchObject({
        earnedPoints: 0,
        totalPoints: 3,
        scorePercent: 0,
        passThreshold: 70,
        passed: false,
      });
      expect(emptyResult.questionGrades.every((g) => !g.answered)).toBe(true);
    });

    it('handles empty question list and orderedQuestions override cleanly', () => {
      const emptyAssessment: AssessmentData = {
        mode: 'exam',
        questions: [],
      };
      expect(gradeAssessment(emptyAssessment, {})).toEqual({
        earnedPoints: 0,
        totalPoints: 0,
        scorePercent: 0,
        passThreshold: 70,
        passed: false,
        questionGrades: [],
      });

      const reordered = gradeAssessment(
        assessment,
        { [tfQ.id]: 0, [mcqQ.id]: 1 },
        [tfQ, mcqQ]
      );
      expect(reordered.questionGrades.map((g) => g.question.id)).toEqual([
        tfQ.id,
        mcqQ.id,
      ]);
      expect(reordered.earnedPoints).toBe(3);
      expect(reordered.totalPoints).toBe(3);
      expect(reordered.scorePercent).toBe(100);
    });
  });

  describe('formatting and helper utilities', () => {
    it('formats timers, points labels, true/false defaults, and answer labels', () => {
      expect(formatTimer(0)).toBe('00:00');
      expect(formatTimer(-5)).toBe('00:00');
      expect(formatTimer(65)).toBe('01:05');
      expect(formatTimer(3661)).toBe('1:01:01');

      expect(formatPointsLabel(1)).toBe('1 pt');
      expect(formatPointsLabel(2)).toBe('2 pts');
      expect(formatPointsLabel(0.5)).toBe('0.5 pts');

      expect(getTrueFalseOptions(tfQ)).toEqual(['True', 'False']);
      expect(
        getTrueFalseOptions({ ...tfQ, options: ['Yes', 'No'] })
      ).toEqual(['Yes', 'No']);

      expect(formatUserAnswerLabel(mcqQ, null)).toBe('Unanswered');
      expect(formatUserAnswerLabel(mcqQ, 1)).toBe('B');
      expect(formatUserAnswerLabel(tfQ, 1)).toBe('False');
      expect(formatUserAnswerLabel(multiQ, [2, 0])).toBe('2, 5');
      expect(formatUserAnswerLabel(shortSensitiveQ, '  Euler ')).toBe('Euler');

      expect(formatCorrectAnswerLabel(mcqQ)).toBe('B');
      expect(formatCorrectAnswerLabel(tfQ)).toBe('True');
      expect(formatCorrectAnswerLabel(multiQ)).toBe('2, 5');
      expect(formatCorrectAnswerLabel(shortInsensitiveQ)).toBe('Paris / Ville Lumiere');
    });

    it('shuffles without mutating original array or losing items', () => {
      const original = [1, 2, 3, 4, 5];
      const shuffled = shuffleArray(original);
      expect(original).toEqual([1, 2, 3, 4, 5]);
      expect(shuffled).toHaveLength(5);
      expect([...shuffled].sort((a, b) => a - b)).toEqual(original);
    });
  });
});
