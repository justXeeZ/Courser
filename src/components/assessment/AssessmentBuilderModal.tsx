import { useId, useLayoutEffect, useRef, useState } from 'react';
import { Download, Upload, X } from 'lucide-react';
import { ModalShell } from '@/components/ModalShell';
import { ResourceBadge } from '@/components/ResourceBadge';
import { AssessmentSettingsBar } from '@/components/assessment/AssessmentSettingsBar';
import { QuestionEditorPane } from '@/components/assessment/QuestionEditorPane';
import { QuestionListSidebar } from '@/components/assessment/QuestionListSidebar';
import { Button } from '@/components/ui/Button';
import { TOUCH_TARGET_44_CLASS } from '@/components/ui/buttonStyles';
import { fieldInputClass } from '@/components/ui/formFieldStyles';
import {
  addQuestionToDraft,
  convertQuestionType,
  createInitialDraft,
  deleteQuestionFromDraft,
  duplicateQuestionInDraft,
  exportAssessmentJsonFile,
  formatZodIssuePath,
  moveQuestionInDraft,
  normalizeAssessmentDraft,
  readAssessmentImportFile,
  storeAssessmentHeaderImage,
} from '@/lib/assessmentBuilderUtils';
import { parseAssessmentImport } from '@/lib/assessmentExchange';
import {
  AssessmentSchema,
  type AssessmentData,
  type AssessmentQuestion,
  type AssessmentQuestionType,
} from '@/types/course';

export interface AssessmentBuilderSaveResult {
  assessment: AssessmentData;
  suggestedTitle?: string;
  suggestedKind?: 'exam' | 'assignment';
}

export interface AssessmentBuilderModalProps {
  isOpen: boolean;
  initialTitle?: string;
  initialKind?: 'exam' | 'assignment';
  initialAssessment?: AssessmentData;
  courseCode: string;
  onSave: (result: AssessmentBuilderSaveResult) => void;
  onClose: () => void;
}

export function AssessmentBuilderModal({
  isOpen,
  initialTitle,
  initialKind,
  initialAssessment,
  courseCode,
  onSave,
  onClose,
}: AssessmentBuilderModalProps) {
  const titleId = useId();
  const [draft, setDraft] = useState<AssessmentData>(() =>
    createInitialDraft(initialAssessment, initialKind)
  );
  const [draftTitle, setDraftTitle] = useState<string>(initialTitle ?? '');
  const [importedKind, setImportedKind] = useState<'exam' | 'assignment' | undefined>(
    initialKind
  );
  const [selectedIndex, setSelectedIndex] = useState<number>(0);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [imageError, setImageError] = useState<string | null>(null);
  const [importOpen, setImportOpen] = useState<boolean>(false);
  const [importText, setImportText] = useState<string>('');
  const [importError, setImportError] = useState<string | null>(null);
  const [statusBanner, setStatusBanner] = useState<string | null>(null);

  const prevInitRef = useRef({
    isOpen,
    initialAssessment,
    initialTitle,
    initialKind,
  });

  useLayoutEffect(() => {
    const prev = prevInitRef.current;
    prevInitRef.current = { isOpen, initialAssessment, initialTitle, initialKind };
    if (!isOpen) return;
    if (
      prev.isOpen === isOpen &&
      prev.initialAssessment === initialAssessment &&
      prev.initialTitle === initialTitle &&
      prev.initialKind === initialKind
    ) {
      return;
    }
    setDraft(createInitialDraft(initialAssessment, initialKind));
    setDraftTitle(initialTitle ?? '');
    setImportedKind(initialKind);
    setSelectedIndex(0);
    setValidationError(null);
    setImageError(null);
    setImportOpen(false);
    setImportText('');
    setImportError(null);
    setStatusBanner(null);
  }, [isOpen, initialAssessment, initialTitle, initialKind]);

  const activeIndex = Math.min(selectedIndex, Math.max(0, draft.questions.length - 1));
  const activeQuestion = draft.questions[activeIndex];

  if (!isOpen || !activeQuestion) return null;

  const updateQuestionAt = (
    idx: number,
    updater: (prev: AssessmentQuestion) => AssessmentQuestion
  ) => {
    setValidationError(null);
    setDraft((prev) => ({
      ...prev,
      questions: prev.questions.map((q, i) => (i === idx ? updater(q) : q)),
    }));
  };

  const handleAddQuestion = () => {
    setValidationError(null);
    setImageError(null);
    setDraft((prev) => {
      const res = addQuestionToDraft(prev);
      setSelectedIndex(res.nextIndex);
      return res.draft;
    });
  };

  const handleDuplicateQuestion = (idx: number) => {
    setValidationError(null);
    setImageError(null);
    setDraft((prev) => {
      const res = duplicateQuestionInDraft(prev, idx);
      if (!res) return prev;
      setSelectedIndex(res.nextIndex);
      return res.draft;
    });
  };

  const handleMoveQuestion = (idx: number, direction: -1 | 1) => {
    const target = idx + direction;
    if (target < 0 || target >= draft.questions.length) return;
    setDraft((prev) => moveQuestionInDraft(prev, idx, direction));
    if (activeIndex === idx) setSelectedIndex(target);
    else if (activeIndex === target) setSelectedIndex(idx);
  };

  const handleDeleteQuestion = (idx: number) => {
    if (draft.questions.length <= 1) return;
    setValidationError(null);
    setImageError(null);
    setDraft((prev) => {
      const next = deleteQuestionFromDraft(prev, idx);
      setSelectedIndex((curr) => Math.min(curr, next.questions.length - 1));
      return next;
    });
  };

  const handleTypeChange = (nextType: AssessmentQuestionType) => {
    updateQuestionAt(activeIndex, (prev) => convertQuestionType(prev, nextType));
  };

  const handleUploadImage = async (file: File | undefined) => {
    if (!file) return;
    setImageError(null);
    const result = await storeAssessmentHeaderImage(file, courseCode);
    if (!result.ok) {
      setImageError(result.error);
      return;
    }
    updateQuestionAt(activeIndex, (prev) => ({
      ...prev,
      header: {
        ...(prev.header.text !== undefined ? { text: prev.header.text } : {}),
        imageFile: result.ref,
      },
    }));
  };

  const validateNormalized = (): AssessmentData | null => {
    const parsed = AssessmentSchema.safeParse(normalizeAssessmentDraft(draft));
    if (!parsed.success) {
      const issue = parsed.error.issues[0];
      if (issue?.path[0] === 'questions' && typeof issue.path[1] === 'number') {
        setSelectedIndex(issue.path[1]);
      }
      const label = formatZodIssuePath(issue?.path ?? []);
      setValidationError(`${label}: ${issue?.message ?? 'Invalid assessment data.'}`);
      return null;
    }
    setValidationError(null);
    return parsed.data;
  };

  const handleSave = () => {
    const valid = validateNormalized();
    if (!valid) return;
    onSave({
      assessment: valid,
      suggestedTitle: draftTitle.trim() || undefined,
      suggestedKind: importedKind ?? valid.mode,
    });
    onClose();
  };

  const handleExportJson = async () => {
    const valid = validateNormalized();
    if (!valid) return;
    const result = await exportAssessmentJsonFile(valid, draftTitle);
    if (!result.ok) {
      setStatusBanner(result.error);
      return;
    }
    if (result.warning) setStatusBanner(result.warning);
  };

  const handleApplyImport = async () => {
    setImportError(null);
    let result;
    try {
      result = await parseAssessmentImport(importText, courseCode);
    } catch {
      setImportError('Failed to import assessment data.');
      return;
    }
    if (!result.ok) {
      setImportError(result.error);
      return;
    }
    setDraft(createInitialDraft(result.assessment, result.kind));
    if (result.title) setDraftTitle(result.title);
    if (result.kind) setImportedKind(result.kind);
    setSelectedIndex(0);
    setValidationError(null);
    setImageError(null);
    setImportOpen(false);
    setImportText('');
    setStatusBanner(
      result.warnings.length > 0
        ? `Imported with warnings: ${result.warnings.join(' ')}`
        : 'Assessment JSON imported.'
    );
  };

  const handleImportFileChange = async (file: File | undefined) => {
    if (!file) return;
    setImportError(null);
    const result = await readAssessmentImportFile(file);
    if (!result.ok) {
      setImportError(result.error);
      return;
    }
    setImportText(result.content);
  };

  return (
    <ModalShell
      open={isOpen}
      onClose={onClose}
      onEscape={() => (importOpen ? setImportOpen(false) : onClose())}
      ariaLabelledBy={titleId}
      closeOnBackdropClick={false}
      maxWidthClass="max-w-5xl"
      backdropClassName="max-sm:p-2"
      panelClassName="flex h-[92dvh] sm:h-[min(90dvh,780px)] flex-col overflow-hidden !rounded-xl"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] bg-[var(--surface-2)] px-4 py-3">
        <div className="flex min-w-0 flex-1 items-center gap-2.5">
          <ResourceBadge kind={draft.mode} />
          <h2 id={titleId} className="shrink-0 text-sm font-bold sm:text-base">
            Assessment Builder
          </h2>
          <input
            type="text"
            aria-label="Assessment title"
            value={draftTitle}
            onChange={(e) => setDraftTitle(e.target.value)}
            placeholder="Optional title (e.g. Midterm 1)"
            className={fieldInputClass({ className: 'min-w-[140px] max-w-xs flex-1 !py-1' })}
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="secondary"
            size="sm"
            onClick={() => {
              setImportOpen((prev) => !prev);
              setImportError(null);
            }}
            className="px-2.5"
          >
            <Upload className="h-3.5 w-3.5" />
            Import JSON
          </Button>
          <Button variant="secondary" size="sm" onClick={handleExportJson} className="px-2.5">
            <Download className="h-3.5 w-3.5" />
            Export JSON
          </Button>
          <Button variant="secondary" size="sm" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="primary" size="sm" onClick={handleSave} className="px-3.5 font-semibold">
            Save
          </Button>
        </div>
      </div>

      <AssessmentSettingsBar
        modeFieldId={`${titleId}-mode`}
        timeLimitFieldId={`${titleId}-time`}
        passingScoreFieldId={`${titleId}-pass`}
        instructionsFieldId={`${titleId}-instructions`}
        draft={draft}
        importOpen={importOpen}
        importText={importText}
        importError={importError}
        onImportTextChange={setImportText}
        onImportFileChange={(file) => void handleImportFileChange(file)}
        onCloseImport={() => setImportOpen(false)}
        onApplyImport={() => void handleApplyImport()}
        onModeChange={(nextMode) => {
          setDraft((prev) => ({ ...prev, mode: nextMode }));
          setImportedKind(nextMode);
        }}
        onTimeLimitChange={(timeLimitMinutes) =>
          setDraft((prev) => ({ ...prev, timeLimitMinutes }))
        }
        onPassingScoreChange={(passingScorePercent) =>
          setDraft((prev) => ({ ...prev, passingScorePercent }))
        }
        onShuffleChange={(shuffleQuestions) =>
          setDraft((prev) => ({ ...prev, shuffleQuestions }))
        }
        onInstructionsChange={(instructions) =>
          setDraft((prev) => ({ ...prev, instructions }))
        }
      />

      {statusBanner && (
        <div className="flex items-center justify-between border-b border-[var(--status-warning-border)] bg-[var(--status-warning-bg)] px-4 py-2 text-xs text-[var(--status-warning-text)]">
          <span>{statusBanner}</span>
          <button
            type="button"
            onClick={() => setStatusBanner(null)}
            aria-label="Dismiss notice"
            className={`${TOUCH_TARGET_44_CLASS} ml-2 rounded p-0.5 hover:bg-[var(--surface-hover)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--border-focus)]`}
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {validationError && (
        <div
          role="alert"
          className="border-b border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] px-4 py-2 text-xs font-medium text-[var(--status-danger-text)]"
        >
          {validationError}
        </div>
      )}

      <div className="grid min-h-0 flex-1 grid-cols-1 overflow-hidden md:grid-cols-[260px_1fr]">
        <QuestionListSidebar
          questions={draft.questions}
          activeIndex={activeIndex}
          onSelectQuestion={setSelectedIndex}
          onAddQuestion={handleAddQuestion}
          onMoveQuestion={handleMoveQuestion}
          onDuplicateQuestion={handleDuplicateQuestion}
          onDeleteQuestion={handleDeleteQuestion}
        />

        <QuestionEditorPane
          question={activeQuestion}
          questionTypeFieldId={`${titleId}-qtype`}
          pointsFieldId={`${titleId}-points`}
          promptFieldId={`${titleId}-prompt`}
          imageUrlFieldId={`${titleId}-image-url`}
          hintFieldId={`${titleId}-hint`}
          explanationFieldId={`${titleId}-explanation`}
          imageError={imageError}
          onClearImageError={() => setImageError(null)}
          onTypeChange={handleTypeChange}
          onUploadImage={(file) => void handleUploadImage(file)}
          onUpdateQuestion={(updater) => updateQuestionAt(activeIndex, updater)}
        />
      </div>
    </ModalShell>
  );
}
