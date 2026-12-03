import { useId, type CSSProperties } from 'react';
import { Plus } from 'lucide-react';
import { EditorCardHeader } from '@/components/editor/EditorCardHeader';
import { PrerequisitePicker } from '@/components/editor/PrerequisitePicker';
import { MaterialsEditor } from '@/components/editor/MaterialsEditor';
import { SupplementEditorCard } from '@/components/editor/SupplementEditorCard';
import { FormField } from '@/components/ui/FormField';
import { fieldInputClass } from '@/components/ui/formFieldStyles';
import { useMeasuredHeight } from '@/hooks/useMeasuredHeight';
import { useStickyHeader } from '@/hooks/useStickyHeader';
import {
  deriveLessonSupplementId,
  formatLessonPositionTag,
  formatLessonSupplementTag,
} from '@/lib/courseIds';
import type { Chapter, SpineSupplement, SubLesson, Supplement } from '@/types/course';

interface LessonEditorCardProps {
  lesson: SubLesson;
  lessonIndex: number;
  totalLessons: number;
  chapterOrder: number;
  chapterId: string;
  derivedLessonId: string;
  derivedSupplementIds?: string[];
  courseCode: string;
  allChapters: Chapter[];
  allSpineSupplements?: SpineSupplement[];
  isExpanded: boolean;
  expandedSupplements?: Record<string, boolean>;
  errorPrefix?: string;
  fieldErrors?: Record<string, string>;
  onToggleExpand: () => void;
  onToggleSupplementExpand?: (nodeId: string) => void;
  onUpdate: (updater: (lesson: SubLesson) => SubLesson) => void;
  onMove: (direction: -1 | 1) => void;
  onRemove: () => void;
  onTogglePrerequisite: (prereqId: string) => void;
  onAddSupplement?: () => void;
  onUpdateSupplement?: (supIdx: number, updater: (sup: Supplement) => Supplement) => void;
  onRemoveSupplement?: (supIdx: number) => void;
}

export function LessonEditorCard({
  lesson,
  lessonIndex,
  totalLessons,
  chapterOrder,
  chapterId,
  derivedLessonId,
  derivedSupplementIds = [],
  courseCode,
  allChapters,
  allSpineSupplements = [],
  isExpanded,
  expandedSupplements = {},
  errorPrefix,
  fieldErrors,
  onToggleExpand,
  onToggleSupplementExpand,
  onUpdate,
  onMove,
  onRemove,
  onTogglePrerequisite,
  onAddSupplement,
  onUpdateSupplement,
  onRemoveSupplement,
}: LessonEditorCardProps) {
  const titleErrorKey = errorPrefix ? `${errorPrefix}.title` : undefined;
  const summaryErrorKey = errorPrefix ? `${errorPrefix}.summary` : undefined;
  const titleError = titleErrorKey ? fieldErrors?.[titleErrorKey] : undefined;
  const summaryError = summaryErrorKey ? fieldErrors?.[summaryErrorKey] : undefined;
  const { headerRef, isStuck } = useStickyHeader(isExpanded, 168);
  const lessonHeaderHeight = useMeasuredHeight(
    headerRef,
    [isExpanded, lesson.title, lesson.resources.length],
    42,
    { preferBoundingRect: true }
  );
  const titleId = useId();
  const sideId = useId();
  const summaryId = useId();
  const notesId = useId();

  return (
    <div
      data-edit-lesson={lesson.id}
      style={
        {
          '--editor-lesson-header-height': `${lessonHeaderHeight}px`,
          '--editor-lesson-supplement-sticky-top':
            'calc(var(--editor-lesson-sticky-top, 168px) + var(--editor-lesson-header-height, 42px))',
        } as CSSProperties
      }
      className="editor-entry-peach scroll-mt-[var(--editor-lesson-sticky-top,168px)]"
    >
      {/* Lesson Header Row — sticky below chapter header when expanded; identical colors in collapsed & expanded states */}
      <EditorCardHeader
        ref={headerRef}
        level="nested"
        accent="peach"
        dataStickyHeader="lesson"
        isExpanded={isExpanded}
        isStuck={isStuck}
        stickyClassName="top-[var(--editor-lesson-sticky-top,168px)] z-10"
        positionTag={formatLessonPositionTag(chapterOrder, lessonIndex + 1)}
        title={lesson.title || 'Untitled Lesson'}
        derivedId={derivedLessonId}
        ariaLabel={`${isExpanded ? 'Collapse' : 'Expand'} lesson ${formatLessonPositionTag(chapterOrder, lessonIndex + 1)} ${lesson.title || 'Untitled Lesson'}`}
        onToggleExpand={onToggleExpand}
        extraTags={
          <span
            data-testid="lesson-resource-count-tag"
            className="shrink-0 rounded border border-[var(--tag-peach-border)] bg-[var(--tag-peach-bg)] px-1.5 py-0.5 text-[11px] font-medium text-[var(--tag-peach-text)]"
          >
            {lesson.resources.length} {lesson.resources.length === 1 ? 'material' : 'materials'}
          </span>
        }
        reorderProps={{
          canMoveUp: lessonIndex > 0,
          canMoveDown: lessonIndex < totalLessons - 1,
          onMove,
          upLabel: 'Move lesson up',
          downLabel: 'Move lesson down',
        }}
        deleteProps={{
          onDelete: onRemove,
          title: 'Delete sub-lesson',
          ariaLabel: `Delete ${lesson.title}`,
        }}
      />

      {/* Expanded Lesson Body */}
      {isExpanded && (
        <div className="space-y-3 rounded-b-md border border-t-0 border-[var(--border-subtle)] bg-[var(--surface-1)] p-3.5">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <FormField
              label="Sub-Lesson Title *"
              htmlFor={titleId}
              error={titleError}
              className="sm:col-span-2"
            >
              <input
                id={titleId}
                type="text"
                value={lesson.title}
                onChange={(e) =>
                  onUpdate((l) => ({
                    ...l,
                    title: e.target.value,
                  }))
                }
                placeholder="e.g. Course Introduction"
                aria-label="Sub-Lesson Title"
                aria-invalid={Boolean(titleError)}
                data-error-key={titleErrorKey}
                data-field-error={titleError ? 'true' : undefined}
                className={fieldInputClass({
                  hasError: Boolean(titleError),
                  size: 'sm',
                })}
              />
            </FormField>

            <FormField label="Branch Side" htmlFor={sideId}>
              <select
                id={sideId}
                value={lesson.side ?? ''}
                onChange={(e) =>
                  onUpdate((l) => ({
                    ...l,
                    side:
                      e.target.value === 'left' || e.target.value === 'right'
                        ? e.target.value
                        : undefined,
                  }))
                }
                aria-label="Branch Side"
                className={fieldInputClass({ size: 'sm' })}
              >
                <option value="">Auto</option>
                <option value="left">Left</option>
                <option value="right">Right</option>
              </select>
            </FormField>
          </div>

          <FormField label="Summary *" htmlFor={summaryId} error={summaryError}>
            <textarea
              id={summaryId}
              rows={2}
              value={lesson.summary}
              onChange={(e) =>
                onUpdate((l) => ({
                  ...l,
                  summary: e.target.value,
                }))
              }
              placeholder="Brief summary of what students will learn..."
              aria-label="Lesson Summary"
              aria-invalid={Boolean(summaryError)}
              data-error-key={summaryErrorKey}
              data-field-error={summaryError ? 'true' : undefined}
              className={fieldInputClass({
                hasError: Boolean(summaryError),
                size: 'xs',
                className: 'rounded-md px-2.5 py-1.5',
              })}
            />
          </FormField>

          <FormField label="Study Notes (optional)" htmlFor={notesId}>
            <textarea
              id={notesId}
              rows={2}
              value={lesson.notes ?? ''}
              onChange={(e) =>
                onUpdate((l) => ({
                  ...l,
                  notes: e.target.value || undefined,
                }))
              }
              placeholder="Key takeaways, formulas, or exam tips..."
              aria-label="Lesson Notes"
              className={fieldInputClass({
                size: 'xs',
                className: 'rounded-md px-2.5 py-1.5',
              })}
            />
          </FormField>

          <PrerequisitePicker
            chapters={allChapters}
            spineSupplements={allSpineSupplements}
            currentId={lesson.id}
            currentKind="lesson"
            parentChapterId={chapterId}
            selectedIds={lesson.prerequisites ?? []}
            onToggle={onTogglePrerequisite}
          />

          <MaterialsEditor
            resources={lesson.resources}
            courseCode={courseCode}
            errorPrefix={errorPrefix ? `${errorPrefix}.resources` : undefined}
            fieldErrors={fieldErrors}
            onChange={(nextResources) =>
              onUpdate((l) => ({
                ...l,
                resources: nextResources,
              }))
            }
          />

          {/* Lesson Child Supplements */}
          {onAddSupplement && (
            <div className="border-t border-[var(--border-subtle)] pt-3">
              {(lesson.supplements?.length ?? 0) > 0 && (
                <div className="mb-2.5 space-y-2">
                  {(lesson.supplements ?? []).map((sup, supIdx) => {
                    const effectiveLessonSide =
                      lesson.side ?? (lessonIndex % 2 === 0 ? 'left' : 'right');
                    const disabledHorizontalSide =
                      effectiveLessonSide === 'left' ? 'right' : 'left';
                    return (
                      <SupplementEditorCard
                        key={sup.id}
                        node={sup}
                        placement="lesson"
                        positionTag={formatLessonSupplementTag(
                          chapterOrder,
                          lessonIndex + 1,
                          supIdx + 1
                        )}
                        derivedId={
                          derivedSupplementIds[supIdx] ??
                          deriveLessonSupplementId(
                            courseCode,
                            chapterOrder,
                            lessonIndex + 1,
                            supIdx + 1,
                            sup.title || `Child Supplement ${supIdx + 1}`
                          )
                        }
                        courseCode={courseCode}
                        allChapters={allChapters}
                        allSpineSupplements={allSpineSupplements}
                        isExpanded={Boolean(expandedSupplements[sup.id])}
                        allowUpDown={true}
                        disabledHorizontalSide={disabledHorizontalSide}
                        errorPrefix={
                          errorPrefix ? `${errorPrefix}.supplements.${supIdx}` : undefined
                        }
                        fieldErrors={fieldErrors}
                        onToggleExpand={() => onToggleSupplementExpand?.(sup.id)}
                        onUpdate={(updater) =>
                          onUpdateSupplement?.(supIdx, (prev) => updater(prev) as Supplement)
                        }
                        onRemove={() => onRemoveSupplement?.(supIdx)}
                      />
                    );
                  })}
                </div>
              )}

              <button
                type="button"
                onClick={onAddSupplement}
                className="dashed-box inline-flex items-center gap-1.5 rounded-md bg-[var(--surface-2)] px-2.5 py-1 text-xs font-medium text-[var(--tag-teal-text)] transition-colors hover:border-[var(--tag-teal-border)] hover:bg-[var(--tag-teal-bg)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--border-focus)] focus-visible:ring-offset-2"
              >
                <Plus className="h-3.5 w-3.5" />
                Add Child Supplement
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
