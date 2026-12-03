import { Suspense, lazy } from 'react';
import { Link2, Plus } from 'lucide-react';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { ModalLoadingFallback } from '@/components/ModalLoadingFallback';
import { RecommendedGroupBox } from '@/components/RecommendedGroupBox';
import { MaterialRow } from '@/components/editor/MaterialRow';
import { Button } from '@/components/ui/Button';
import { useMaterialsEditorState } from '@/hooks/useMaterialsEditorState';
import type { LessonResource } from '@/types/course';

const AssessmentBuilderModal = lazy(() =>
  import('@/components/assessment/AssessmentBuilderModal').then((m) => ({
    default: m.AssessmentBuilderModal,
  }))
);

interface MaterialsEditorProps {
  resources: LessonResource[];
  courseCode: string;
  onChange: (nextResources: LessonResource[]) => void;
  titleLabel?: string;
  errorPrefix?: string;
  fieldErrors?: Record<string, string>;
}

export function MaterialsEditor({
  resources,
  courseCode,
  onChange,
  titleLabel = 'Course Materials',
  errorPrefix,
  fieldErrors,
}: MaterialsEditorProps) {
  const {
    resolvedRowKeys,
    feedbackByRow,
    draggingKey,
    setDraggingKey,
    builderRowIndex,
    setBuilderRowIndex,
    importOpenByRow,
    importTextByRow,
    importErrorByRow,
    pendingModeSwitch,
    getMode,
    handleAddMaterial,
    handleRemoveMaterial,
    updateRow,
    handleSwapMaterials,
    handleSwitchMode,
    handleKindChange,
    processFileUpload,
    handleDrop,
    handleImportFileChange,
    handleApplyAssessmentImport,
    handleExportAssessment,
    handleRemoveFile,
    handleUseSuggestedKind,
    handleToggleImportOpen,
    handleCloseImport,
    handleImportTextChange,
    handleBuilderSave,
    confirmPendingModeSwitch,
    cancelPendingModeSwitch,
  } = useMaterialsEditorState({ resources, courseCode, onChange });

  const activeBuilderRes = builderRowIndex !== null ? resources[builderRowIndex] : undefined;

  const pinnedEntries = resources
    .map((res, rIdx) => ({ res, rIdx }))
    .filter(({ res }) => Boolean(res.recommended));
  const regularEntries = resources
    .map((res, rIdx) => ({ res, rIdx }))
    .filter(({ res }) => !res.recommended);

  const renderMaterialRow = (
    res: LessonResource,
    rIdx: number,
    groupEntries: Array<{ res: LessonResource; rIdx: number }>,
    posInGroup: number
  ) => {
    const rowKey = resolvedRowKeys[rIdx] ?? `row-fallback-${rIdx}`;
    const prevEntry = posInGroup > 0 ? groupEntries[posInGroup - 1] : undefined;
    const nextEntry =
      posInGroup < groupEntries.length - 1 ? groupEntries[posInGroup + 1] : undefined;
    const errorKey = errorPrefix ? `${errorPrefix}.${rIdx}` : undefined;
    const rowValidationError = errorKey ? fieldErrors?.[errorKey] : undefined;

    return (
      <MaterialRow
        key={rowKey}
        res={res}
        rowKey={rowKey}
        mode={getMode(rowKey, res)}
        feedback={feedbackByRow[rowKey] ?? {}}
        isDragging={draggingKey === rowKey}
        importOpen={Boolean(importOpenByRow[rowKey])}
        importText={importTextByRow[rowKey] ?? ''}
        importError={importErrorByRow[rowKey] ?? null}
        errorKey={errorKey}
        rowValidationError={rowValidationError}
        canMoveUp={Boolean(prevEntry)}
        canMoveDown={Boolean(nextEntry)}
        onMove={(dir) => {
          const target = dir === -1 ? prevEntry : nextEntry;
          if (target) handleSwapMaterials(rIdx, target.rIdx);
        }}
        onRemove={() => handleRemoveMaterial(rIdx)}
        onUpdate={(patch) => updateRow(rIdx, patch)}
        onKindChange={(nextKind) => handleKindChange(rIdx, rowKey, nextKind)}
        onSwitchMode={(nextMode) => handleSwitchMode(rIdx, rowKey, nextMode)}
        onDragStartOver={() => setDraggingKey(rowKey)}
        onDragLeave={() => setDraggingKey(null)}
        onDrop={(e) => handleDrop(e, rIdx, rowKey)}
        onFileInputChange={(file) => void processFileUpload(rIdx, rowKey, file)}
        onRemoveFile={() => handleRemoveFile(rIdx, rowKey)}
        onUseSuggestedKind={(nextKind) => handleUseSuggestedKind(rIdx, rowKey, nextKind)}
        onOpenBuilder={() => setBuilderRowIndex(rIdx)}
        onToggleImportOpen={() => handleToggleImportOpen(rowKey)}
        onCloseImport={() => handleCloseImport(rowKey)}
        onImportFileChange={(file) => void handleImportFileChange(rowKey, file)}
        onImportTextChange={(value) => handleImportTextChange(rowKey, value)}
        onApplyAssessmentImport={() => void handleApplyAssessmentImport(rIdx, rowKey)}
        onExportAssessment={() => void handleExportAssessment(rIdx, rowKey)}
      />
    );
  };

  return (
    <div className="border-t border-[var(--border-subtle)] pt-2.5">
      <div className="mb-2 flex items-center justify-between gap-2">
        <h3 className="inline-flex items-center gap-1 text-xs font-medium text-[var(--text-secondary)]">
          <Link2 className="h-3.5 w-3.5" />
          {titleLabel} ({resources.length})
        </h3>
        <Button
          variant="secondary"
          size="xs"
          touchTarget44
          onClick={handleAddMaterial}
          className="gap-1 rounded py-0.5"
        >
          <Plus className="h-3 w-3" />
          Add Material
        </Button>
      </div>

      {resources.length > 0 && (
        <div
          data-testid="editor-materials-container"
          className="overflow-hidden rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-1)]"
        >
          {pinnedEntries.length > 0 && (
            <RecommendedGroupBox
              testId="editor-recommended-group"
              headerPaddingClass="px-2.5 py-1.5"
            >
              <div className="divide-y divide-[var(--border-subtle)]">
                {pinnedEntries.map(({ res, rIdx }, pos) =>
                  renderMaterialRow(res, rIdx, pinnedEntries, pos)
                )}
              </div>
            </RecommendedGroupBox>
          )}
          {regularEntries.length > 0 && (
            <div
              className={`divide-y divide-[var(--border-subtle)] ${
                pinnedEntries.length > 0 ? 'border-t border-[var(--border-subtle)]' : ''
              }`}
            >
              {regularEntries.map(({ res, rIdx }, pos) =>
                renderMaterialRow(res, rIdx, regularEntries, pos)
              )}
            </div>
          )}
        </div>
      )}

      {builderRowIndex !== null && activeBuilderRes && (
        <Suspense fallback={<ModalLoadingFallback />}>
          <AssessmentBuilderModal
            isOpen={true}
            initialTitle={activeBuilderRes.title}
            initialKind={
              activeBuilderRes.kind === 'assignment' || activeBuilderRes.kind === 'exam'
                ? activeBuilderRes.kind
                : activeBuilderRes.assessment?.mode
            }
            initialAssessment={activeBuilderRes.assessment}
            courseCode={courseCode}
            onSave={handleBuilderSave}
            onClose={() => setBuilderRowIndex(null)}
          />
        </Suspense>
      )}

      <ConfirmDialog
        open={pendingModeSwitch !== null}
        title="Discard current material payload?"
        description={
          pendingModeSwitch
            ? `Switching mode will remove the ${pendingModeSwitch.what} from this material row.`
            : ''
        }
        confirmLabel="Switch Mode"
        onConfirm={confirmPendingModeSwitch}
        onCancel={cancelPendingModeSwitch}
      />
    </div>
  );
}
