import { useMemo } from 'react';
import { Image as ImageIcon, Trash2 } from 'lucide-react';
import { RichMathText } from '@/components/RichMathText';
import { QuestionAnswerOptionsEditor } from '@/components/assessment/QuestionAnswerOptionsEditor';
import { QuestionHeaderImage } from '@/components/assessment/QuestionHeaderImage';
import { DangerButton } from '@/components/ui/DangerButton';
import { FormField } from '@/components/ui/FormField';
import { fieldInputClass } from '@/components/ui/formFieldStyles';
import { formatBytes, isSafeHttpUrl } from '@/lib/materialValidation';
import type { AssessmentQuestion, AssessmentQuestionType } from '@/types/course';

export interface QuestionEditorPaneProps {
  question: AssessmentQuestion;
  questionTypeFieldId: string;
  pointsFieldId: string;
  promptFieldId: string;
  imageUrlFieldId: string;
  hintFieldId: string;
  explanationFieldId: string;
  imageError: string | null;
  onClearImageError: () => void;
  onTypeChange: (nextType: AssessmentQuestionType) => void;
  onUploadImage: (file: File | undefined) => void;
  onUpdateQuestion: (updater: (prev: AssessmentQuestion) => AssessmentQuestion) => void;
}

export function QuestionEditorPane({
  question,
  questionTypeFieldId,
  pointsFieldId,
  promptFieldId,
  imageUrlFieldId,
  hintFieldId,
  explanationFieldId,
  imageError,
  onClearImageError,
  onTypeChange,
  onUploadImage,
  onUpdateQuestion,
}: QuestionEditorPaneProps) {
  const inlineImageUrlError = useMemo(() => {
    const raw = question.header.imageUrl?.trim();
    if (!raw) return null;
    return isSafeHttpUrl(raw) ? null : 'Image URL must use http:// or https://';
  }, [question.header.imageUrl]);

  return (
    <div className="min-h-0 space-y-4 overflow-y-auto bg-[var(--surface-1)] p-4 sm:p-5">
      {/* Row 1: Type, Points, ID */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <FormField label="Question Type" htmlFor={questionTypeFieldId}>
          <select
            id={questionTypeFieldId}
            aria-label="Question type"
            value={question.type}
            onChange={(e) =>
              onTypeChange(e.target.value as AssessmentQuestionType)
            }
            className={fieldInputClass()}
          >
            <option value="mcq">Multiple Choice (MCQ)</option>
            <option value="multi-select">Multi-Select</option>
            <option value="true-false">True / False</option>
            <option value="short-answer">Short Answer</option>
          </select>
        </FormField>

        <FormField label="Points" htmlFor={pointsFieldId}>
          <input
            id={pointsFieldId}
            type="number"
            min={0.5}
            step={0.5}
            aria-label="Question points"
            placeholder="1"
            value={question.points ?? ''}
            onChange={(e) => {
              const raw = e.target.value;
              onUpdateQuestion((prev) => ({
                ...prev,
                points: raw === '' ? undefined : Number(raw),
              }));
            }}
            className={fieldInputClass()}
          />
        </FormField>

        <div className="flex flex-col justify-end">
          <span className="text-xs font-medium text-[var(--text-secondary)]">
            Question ID
          </span>
          <span className="mt-1 inline-flex items-center rounded-md border border-[var(--border-subtle)] bg-[var(--surface-2)] px-2.5 py-1.5 font-mono text-xs text-[var(--text-secondary)]">
            {question.id}
          </span>
        </div>
      </div>

      {/* Question Header Text + Live KaTeX Preview */}
      <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
        <FormField label="Prompt Text (LaTeX supported)" htmlFor={promptFieldId}>
          <textarea
            id={promptFieldId}
            rows={3}
            aria-label="Question text"
            value={question.header.text ?? ''}
            onChange={(e) => {
              const text = e.target.value;
              onUpdateQuestion((prev) => ({
                ...prev,
                header: { ...prev.header, text },
              }));
            }}
            placeholder="Enter question prompt (e.g. Solve $x^2 - 4 = 0$)"
            className={fieldInputClass()}
          />
        </FormField>

        <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--surface-inset)] p-2.5 text-sm">
          <div className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-[var(--text-muted)]">
            Prompt Preview
          </div>
          {question.header.text?.trim() ? (
            <RichMathText text={question.header.text} as="div" />
          ) : (
            <span className="text-xs text-[var(--text-muted)]">
              LaTeX math and text preview appears here.
            </span>
          )}
        </div>
      </div>

      {/* Header Image */}
      <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-2)] p-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--text-secondary)]">
            <ImageIcon className="h-3.5 w-3.5" />
            Header Image (optional)
          </div>

          {(question.header.imageFile || question.header.imageUrl) && (
            <DangerButton
              size="xs"
              onClick={() => {
                onClearImageError();
                onUpdateQuestion((prev) => ({
                  ...prev,
                  header: {
                    ...(prev.header.text !== undefined ? { text: prev.header.text } : {}),
                  },
                }));
              }}
              className="gap-1 px-2 py-0.5"
            >
              <Trash2 className="h-3 w-3" />
              Remove Image
            </DangerButton>
          )}
        </div>

        <div className="mt-2.5 grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-medium text-[var(--text-secondary)]">
              Upload Raster Image
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp,image/gif,image/bmp,image/avif"
                aria-label="Upload question image"
                onChange={(e) => {
                  onUploadImage(e.target.files?.[0]);
                  e.target.value = '';
                }}
                className="mt-1 block w-full text-xs text-[var(--text-secondary)] file:mr-2 file:rounded-md file:border file:border-[var(--border-strong)] file:bg-[var(--surface-1)] file:px-2.5 file:py-1 file:text-xs file:font-medium file:text-[var(--text-primary)] hover:file:bg-[var(--surface-hover)]"
              />
            </label>
            {question.header.imageFile && (
              <p className="mt-1 text-[11px] text-[var(--text-muted)]">
                Stored: {question.header.imageFile.name} (
                {formatBytes(question.header.imageFile.sizeBytes)})
              </p>
            )}
          </div>

          <label
            htmlFor={imageUrlFieldId}
            className="block text-xs font-medium text-[var(--text-secondary)]"
          >
            Or Image URL (http(s)://)
            <input
              id={imageUrlFieldId}
              type="url"
              aria-label="Question image URL"
              placeholder="https://example.com/diagram.png"
              value={question.header.imageUrl ?? ''}
              onChange={(e) => {
                const nextUrl = e.target.value;
                onClearImageError();
                onUpdateQuestion((prev) => ({
                  ...prev,
                  header: {
                    ...(prev.header.text !== undefined ? { text: prev.header.text } : {}),
                    ...(nextUrl ? { imageUrl: nextUrl } : {}),
                  },
                }));
              }}
              className={fieldInputClass({
                hasError: Boolean(inlineImageUrlError),
                className: 'mt-1',
              })}
            />
          </label>
        </div>

        {(imageError || inlineImageUrlError) && (
          <p
            role="alert"
            className="mt-2 rounded-md border border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] px-2.5 py-1 text-xs text-[var(--status-danger-text)]"
          >
            {imageError ?? inlineImageUrlError}
          </p>
        )}

        {question.header.imageUrl &&
          isSafeHttpUrl(question.header.imageUrl) &&
          /^http:\/\//i.test(question.header.imageUrl.trim()) && (
            <p
              role="status"
              className="mt-2 rounded-md border border-[var(--status-warning-border)] bg-[var(--status-warning-bg)] px-2.5 py-1 text-xs text-[var(--status-warning-text)]"
            >
              This image uses insecure http:// and may be blocked by browsers on HTTPS pages. Prefer https:// when possible.
            </p>
          )}

        {(question.header.imageFile ||
          (question.header.imageUrl && isSafeHttpUrl(question.header.imageUrl))) && (
          <div className="mt-3">
            <QuestionHeaderImage
              imageFile={question.header.imageFile}
              imageUrl={question.header.imageUrl}
              maxHeightClass="max-h-48"
              altFallback="Question header"
              loadingText="Loading image preview..."
            />
          </div>
        )}
      </div>

      {/* Answer Editor */}
      <QuestionAnswerOptionsEditor
        question={question}
        onUpdateQuestion={onUpdateQuestion}
      />

      {/* Hint & Explanation */}
      <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
        <div>
          <FormField label="Hint (optional)" htmlFor={hintFieldId}>
            <input
              id={hintFieldId}
              type="text"
              aria-label="Hint"
              value={question.hint ?? ''}
              placeholder="Optional hint shown on request in Assignment mode"
              onChange={(e) =>
                onUpdateQuestion((prev) => ({
                  ...prev,
                  hint: e.target.value,
                }))
              }
              className={fieldInputClass()}
            />
          </FormField>
          {question.hint?.trim() && (
            <div className="mt-1.5 rounded border border-[var(--border-subtle)] bg-[var(--surface-inset)] px-2.5 py-1.5 text-xs">
              <RichMathText text={question.hint} />
            </div>
          )}
        </div>

        <div>
          <FormField label="Explanation (optional)" htmlFor={explanationFieldId}>
            <textarea
              id={explanationFieldId}
              rows={2}
              aria-label="Explanation"
              value={question.explanation ?? ''}
              placeholder="Shown after checking or submitting"
              onChange={(e) =>
                onUpdateQuestion((prev) => ({
                  ...prev,
                  explanation: e.target.value,
                }))
              }
              className={fieldInputClass()}
            />
          </FormField>
          {question.explanation?.trim() && (
            <div className="mt-1.5 rounded border border-[var(--border-subtle)] bg-[var(--surface-inset)] px-2.5 py-1.5 text-xs">
              <RichMathText text={question.explanation} />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
