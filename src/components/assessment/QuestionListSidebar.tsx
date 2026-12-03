import { Copy, Plus, Trash2 } from 'lucide-react';
import { ReorderButtons } from '@/components/editor/ReorderButtons';
import { Button } from '@/components/ui/Button';
import { DangerButton } from '@/components/ui/DangerButton';
import { QUESTION_TYPE_LABELS } from '@/lib/assessmentBuilderUtils';
import type { AssessmentQuestion } from '@/types/course';

export interface QuestionListSidebarProps {
  questions: AssessmentQuestion[];
  activeIndex: number;
  onSelectQuestion: (idx: number) => void;
  onAddQuestion: () => void;
  onMoveQuestion: (idx: number, direction: -1 | 1) => void;
  onDuplicateQuestion: (idx: number) => void;
  onDeleteQuestion: (idx: number) => void;
}

export function QuestionListSidebar({
  questions,
  activeIndex,
  onSelectQuestion,
  onAddQuestion,
  onMoveQuestion,
  onDuplicateQuestion,
  onDeleteQuestion,
}: QuestionListSidebarProps) {
  return (
    <aside className="flex min-h-0 flex-col border-b border-[var(--border-subtle)] bg-[var(--surface-2)] p-3 md:border-b-0 md:border-r">
      <Button
        variant="solid"
        size="sm"
        onClick={onAddQuestion}
        className="mb-3 w-full py-2 font-semibold"
      >
        <Plus className="h-3.5 w-3.5" />
        Add Question
      </Button>

      <div className="flex-1 space-y-2 overflow-y-auto pr-0.5">
        {questions.map((q, idx) => {
          const isSelected = idx === activeIndex;
          const preview =
            q.header.text?.trim() ||
            (q.header.imageFile || q.header.imageUrl
              ? '[Image question]'
              : 'Untitled question');
          return (
            <div
              key={q.id}
              className={`rounded-lg border p-2.5 text-left transition-colors ${
                isSelected
                  ? 'border-[var(--recommended-border)] bg-[var(--surface-1)] shadow-xs'
                  : 'border-[var(--border-subtle)] bg-[var(--surface-1)]/70 hover:bg-[var(--surface-1)]'
              }`}
            >
              <button
                type="button"
                onClick={() => onSelectQuestion(idx)}
                aria-current={isSelected ? 'true' : undefined}
                className="w-full rounded text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--border-focus)]"
              >
                <div className="flex items-center justify-between gap-1.5">
                  <div className="flex items-center gap-1.5">
                    <span className="font-mono text-xs font-bold text-[var(--text-secondary)]">
                      #{idx + 1}
                    </span>
                    <span className="rounded bg-[var(--surface-2)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--text-secondary)]">
                      {QUESTION_TYPE_LABELS[q.type]}
                    </span>
                  </div>
                  <span className="font-mono text-[11px] text-[var(--text-muted)]">
                    {q.points ?? 1} pt
                  </span>
                </div>

                <p className="mt-1 truncate text-xs text-[var(--text-primary)]">
                  {preview}
                </p>
              </button>

              <div className="mt-2 flex items-center justify-end gap-1 max-sm:gap-1.5">
                <ReorderButtons
                  canMoveUp={idx > 0}
                  canMoveDown={idx < questions.length - 1}
                  onMove={(dir) => onMoveQuestion(idx, dir)}
                  upLabel={`Move question ${idx + 1} up`}
                  downLabel={`Move question ${idx + 1} down`}
                />
                <button
                  type="button"
                  aria-label={`Duplicate question ${idx + 1}`}
                  onClick={() => onDuplicateQuestion(idx)}
                  className="rounded p-1 text-[var(--text-muted)] hover:bg-[var(--surface-hover)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--border-focus)]"
                >
                  <Copy className="h-3.5 w-3.5" />
                </button>
                <DangerButton
                  size="xs"
                  aria-label={`Delete question ${idx + 1}`}
                  disabled={questions.length <= 1}
                  onClick={() => onDeleteQuestion(idx)}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </DangerButton>
              </div>
            </div>
          );
        })}
      </div>

      {questions.length === 1 && (
        <p className="mt-2 text-[11px] text-[var(--text-muted)]">
          At least 1 question is required.
        </p>
      )}
    </aside>
  );
}
