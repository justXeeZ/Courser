import { Plus, Trash2 } from 'lucide-react';
import { RichMathText } from '@/components/RichMathText';
import { Button } from '@/components/ui/Button';
import { DangerButton } from '@/components/ui/DangerButton';
import { fieldInputClass } from '@/components/ui/formFieldStyles';
import type { AssessmentQuestion } from '@/types/course';

export interface QuestionAnswerOptionsEditorProps {
  question: AssessmentQuestion;
  onUpdateQuestion: (updater: (prev: AssessmentQuestion) => AssessmentQuestion) => void;
}

export function QuestionAnswerOptionsEditor({
  question,
  onUpdateQuestion,
}: QuestionAnswerOptionsEditorProps) {
  if (question.type === 'mcq' || question.type === 'multi-select') {
    return (
      <div className="space-y-2.5 rounded-lg border border-[var(--border-subtle)] p-3">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold text-[var(--text-secondary)]">
            {question.type === 'mcq'
              ? 'Options (select 1 correct answer)'
              : 'Options (select all correct answers)'}
          </span>
          <Button
            variant="secondary"
            size="xs"
            onClick={() =>
              onUpdateQuestion((prev) => ({
                ...prev,
                options: [
                  ...(prev.options ?? []),
                  `Option ${(prev.options?.length ?? 0) + 1}`,
                ],
              }))
            }
            className="gap-1"
          >
            <Plus className="h-3 w-3" />
            Add Option
          </Button>
        </div>

        {(question.options ?? []).map((opt, optIdx) => {
          const isChecked = (question.correctIndices ?? []).includes(optIdx);
          const hasMath = /\$|\\\(|\\\[/.test(opt);
          return (
            <div key={optIdx} className="space-y-1">
              <div className="flex items-center gap-2">
                <input
                  type={question.type === 'mcq' ? 'radio' : 'checkbox'}
                  name={`correct-${question.id}`}
                  checked={isChecked}
                  aria-label={`Mark option ${optIdx + 1} as correct`}
                  onChange={() =>
                    onUpdateQuestion((prev) => {
                      if (prev.type === 'mcq') {
                        return { ...prev, correctIndices: [optIdx] };
                      }
                      const current = new Set(prev.correctIndices ?? []);
                      if (current.has(optIdx)) {
                        current.delete(optIdx);
                      } else {
                        current.add(optIdx);
                      }
                      return {
                        ...prev,
                        correctIndices: Array.from(current).sort((a, b) => a - b),
                      };
                    })
                  }
                  className="h-4 w-4 shrink-0 accent-[var(--cta-bg)]"
                />
                <input
                  type="text"
                  aria-label={`Option ${optIdx + 1}`}
                  value={opt}
                  onChange={(e) => {
                    const val = e.target.value;
                    onUpdateQuestion((prev) => ({
                      ...prev,
                      options: (prev.options ?? []).map((o, i) =>
                        i === optIdx ? val : o
                      ),
                    }));
                  }}
                  className={fieldInputClass()}
                />
                <DangerButton
                  size="xs"
                  aria-label={`Remove option ${optIdx + 1}`}
                  disabled={(question.options?.length ?? 0) <= 2}
                  onClick={() =>
                    onUpdateQuestion((prev) => {
                      const nextOpts = (prev.options ?? []).filter(
                        (_, i) => i !== optIdx
                      );
                      const nextIndices = (prev.correctIndices ?? [])
                        .filter((i) => i !== optIdx)
                        .map((i) => (i > optIdx ? i - 1 : i));
                      return {
                        ...prev,
                        options: nextOpts,
                        correctIndices:
                          prev.type === 'mcq' && nextIndices.length === 0
                            ? [0]
                            : nextIndices,
                      };
                    })
                  }
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </DangerButton>
              </div>
              {hasMath && (
                <div className="ml-6 rounded bg-[var(--surface-inset)] px-2 py-1 text-xs">
                  <RichMathText text={opt} />
                </div>
              )}
            </div>
          );
        })}
      </div>
    );
  }

  if (question.type === 'true-false') {
    return (
      <div className="space-y-2 rounded-lg border border-[var(--border-subtle)] p-3">
        <span className="block text-xs font-semibold text-[var(--text-secondary)]">
          True / False Answer
        </span>
        {[0, 1].map((idx) => {
          const label = question.options?.[idx] ?? (idx === 0 ? 'True' : 'False');
          const checked = (question.correctIndices?.[0] ?? 0) === idx;
          return (
            <div key={idx} className="flex items-center gap-2">
              <input
                type="radio"
                name={`tf-correct-${question.id}`}
                checked={checked}
                aria-label={`Mark option ${idx + 1} as correct`}
                onChange={() =>
                  onUpdateQuestion((prev) => ({
                    ...prev,
                    correctIndices: [idx],
                  }))
                }
                className="h-4 w-4 shrink-0 accent-[var(--cta-bg)]"
              />
              <input
                type="text"
                aria-label={`Option ${idx + 1}`}
                value={label}
                onChange={(e) => {
                  const val = e.target.value;
                  onUpdateQuestion((prev) => {
                    const current =
                      prev.options && prev.options.length === 2
                        ? [...prev.options]
                        : ['True', 'False'];
                    current[idx] = val;
                    return { ...prev, options: current };
                  });
                }}
                className={fieldInputClass()}
              />
            </div>
          );
        })}
      </div>
    );
  }

  return (
    <div className="space-y-2.5 rounded-lg border border-[var(--border-subtle)] p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-semibold text-[var(--text-secondary)]">
          Accepted Answers
        </span>
        <div className="flex items-center gap-3">
          <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs text-[var(--text-secondary)]">
            <input
              type="checkbox"
              aria-label="Case-sensitive"
              checked={Boolean(question.caseSensitive)}
              onChange={(e) =>
                onUpdateQuestion((prev) => ({
                  ...prev,
                  caseSensitive: e.target.checked,
                }))
              }
              className="h-3.5 w-3.5 rounded accent-[var(--cta-bg)]"
            />
            Case-sensitive
          </label>
          <Button
            variant="secondary"
            size="xs"
            onClick={() =>
              onUpdateQuestion((prev) => ({
                ...prev,
                acceptedAnswers: [...(prev.acceptedAnswers ?? []), ''],
              }))
            }
            className="gap-1"
          >
            <Plus className="h-3 w-3" />
            Add Accepted Answer
          </Button>
        </div>
      </div>

      {(question.acceptedAnswers ?? []).map((ans, ansIdx) => (
        <div key={ansIdx} className="flex items-center gap-2">
          <input
            type="text"
            aria-label={`Accepted answer ${ansIdx + 1}`}
            value={ans}
            placeholder="Accepted answer text"
            onChange={(e) => {
              const val = e.target.value;
              onUpdateQuestion((prev) => ({
                ...prev,
                acceptedAnswers: (prev.acceptedAnswers ?? []).map((a, i) =>
                  i === ansIdx ? val : a
                ),
              }));
            }}
            className={fieldInputClass()}
          />
          <DangerButton
            size="xs"
            aria-label={`Remove accepted answer ${ansIdx + 1}`}
            disabled={(question.acceptedAnswers?.length ?? 0) <= 1}
            onClick={() =>
              onUpdateQuestion((prev) => ({
                ...prev,
                acceptedAnswers: (prev.acceptedAnswers ?? []).filter(
                  (_, i) => i !== ansIdx
                ),
              }))
            }
          >
            <Trash2 className="h-3.5 w-3.5" />
          </DangerButton>
        </div>
      ))}
    </div>
  );
}
