import { useEffect, useId, useState } from 'react';
import { ArrowRight, Plus } from 'lucide-react';
import { EditorCardHeader } from '@/components/editor/EditorCardHeader';
import { LessonEditorCard } from '@/components/editor/LessonEditorCard';
import { MaterialsEditor } from '@/components/editor/MaterialsEditor';
import { PrerequisitePicker } from '@/components/editor/PrerequisitePicker';
import { SupplementEditorCard } from '@/components/editor/SupplementEditorCard';
import { FormField } from '@/components/ui/FormField';
import { fieldInputClass } from '@/components/ui/formFieldStyles';
import { useMeasuredHeight } from '@/hooks/useMeasuredHeight';
import { useStickyHeader } from '@/hooks/useStickyHeader';
import {
  deriveChapterSupplementId,
  formatChapterPositionTag,
  formatChapterSupplementTag,
} from '@/lib/courseIds';
import { formatWeekRangeBounds, parseWeekRangeBounds } from '@/lib/weekRange';
import type { Chapter, SpineSupplement, SubLesson, Supplement } from '@/types/course';

interface ChapterEditorCardProps {
  chapter: Chapter;
  chapterIndex: number;
  totalChapters: number;
  derivedChapterId: string;
  derivedLessonIds: string[];
  derivedSupplementIds?: string[];
  derivedLessonSupplementIds?: Record<string, string[]>;
  courseCode: string;
  allChapters: Chapter[];
  allSpineSupplements?: SpineSupplement[];
  isExpanded?: boolean;
  expandedLessons: Record<string, boolean>;
  expandedSupplements?: Record<string, boolean>;
  fieldErrors?: Record<string, string>;
  onToggleChapterExpand?: () => void;
  onToggleLessonExpand: (lessonId: string) => void;
  onToggleSupplementExpand?: (nodeId: string) => void;
  onUpdateChapter: (updater: (ch: Chapter) => Chapter) => void;
  onMoveChapter: (direction: -1 | 1) => void;
  onRemoveChapter: () => void;
  onToggleChapterPrerequisite: (prereqId: string) => void;
  onAddLesson: () => void;
  onUpdateLesson: (lessonIndex: number, updater: (lesson: SubLesson) => SubLesson) => void;
  onMoveLesson: (lessonIndex: number, direction: -1 | 1) => void;
  onRemoveLesson: (lessonIndex: number) => void;
  onToggleLessonPrerequisite: (lessonIndex: number, prereqId: string) => void;
  onAddChapterSupplement?: () => void;
  onUpdateChapterSupplement?: (supIdx: number, updater: (sup: Supplement) => Supplement) => void;
  onRemoveChapterSupplement?: (supIdx: number) => void;
  onAddLessonSupplement?: (lessonIdx: number) => void;
  onUpdateLessonSupplement?: (
    lessonIdx: number,
    supIdx: number,
    updater: (sup: Supplement) => Supplement
  ) => void;
  onRemoveLessonSupplement?: (lessonIdx: number, supIdx: number) => void;
}

export function ChapterEditorCard({
  chapter,
  chapterIndex,
  totalChapters,
  derivedChapterId,
  derivedLessonIds,
  derivedSupplementIds = [],
  derivedLessonSupplementIds = {},
  courseCode,
  allChapters,
  allSpineSupplements = [],
  isExpanded = true,
  expandedLessons,
  expandedSupplements = {},
  fieldErrors,
  onToggleChapterExpand,
  onToggleLessonExpand,
  onToggleSupplementExpand,
  onUpdateChapter,
  onMoveChapter,
  onRemoveChapter,
  onToggleChapterPrerequisite,
  onAddLesson,
  onUpdateLesson,
  onMoveLesson,
  onRemoveLesson,
  onToggleLessonPrerequisite,
  onAddChapterSupplement,
  onUpdateChapterSupplement,
  onRemoveChapterSupplement,
  onAddLessonSupplement,
  onUpdateLessonSupplement,
  onRemoveLessonSupplement,
}: ChapterEditorCardProps) {
  const isLeafChapter =
    chapter.lessons.length === 0 && (chapter.supplements?.length ?? 0) === 0;
  const chapterResourceCount = chapter.resources?.length ?? 0;
  const chapterOrder = chapterIndex + 1;
  const chapterPrefix = `chapters.${chapterIndex}`;
  const titleErrorKey = `${chapterPrefix}.title`;
  const descriptionErrorKey = `${chapterPrefix}.description`;
  const titleError = fieldErrors?.[titleErrorKey];
  const descriptionError = fieldErrors?.[descriptionErrorKey];

  const [{ from: weekFrom, to: weekTo }, setWeekBounds] = useState<{
    from: string;
    to: string;
  }>(() => parseWeekRangeBounds(chapter.weekRange));
  const { headerRef, isStuck } = useStickyHeader(isExpanded, 120);
  const chapterHeaderHeight = useMeasuredHeight(
    headerRef,
    [isExpanded, chapter.title, chapterResourceCount, chapter.lessons.length],
    48
  );
  const titleId = useId();
  const descriptionId = useId();
  const notesId = useId();

  useEffect(() => {
    const parsed = parseWeekRangeBounds(chapter.weekRange);
    setWeekBounds((prev) => {
      const currentFormatted = formatWeekRangeBounds(prev.from, prev.to);
      if (currentFormatted === chapter.weekRange) return prev;
      return parsed;
    });
  }, [chapter.id, chapter.weekRange]);

  return (
    <div
      data-edit-chapter={chapter.id}
      style={
        {
          '--editor-chapter-header-height': `${chapterHeaderHeight}px`,
          '--editor-lesson-sticky-top':
            'calc(var(--editor-chapter-sticky-top, 120px) + var(--editor-chapter-header-height, 48px))',
        } as React.CSSProperties
      }
      className="editor-entry-amber scroll-mt-[var(--editor-chapter-sticky-top,120px)] rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-1)] shadow-xs"
    >
      {/* Compact Sticky Chapter Header Row (NO overflow-hidden on outer container!) */}
      <EditorCardHeader
        ref={headerRef}
        level="primary"
        accent="amber"
        dataStickyHeader="chapter"
        isExpanded={isExpanded}
        isStuck={isStuck}
        stickyClassName="top-[var(--editor-chapter-sticky-top,120px)] z-20"
        positionTag={formatChapterPositionTag(chapterOrder)}
        title={chapter.title || 'Untitled Chapter'}
        derivedId={derivedChapterId}
        derivedIdTitle="Auto-derived chapter ID"
        ariaLabel={
          isExpanded
            ? `Collapse Chapter ${chapterOrder}`
            : `Expand Chapter ${chapterOrder}`
        }
        onToggleExpand={() => onToggleChapterExpand?.()}
        extraTags={
          <>
            <span className="hidden shrink-0 rounded border border-[var(--tag-amber-border)] bg-[var(--tag-amber-bg)] px-1.5 py-0.5 text-[11px] font-medium text-[var(--tag-amber-text)] md:inline">
              {isLeafChapter
                ? '0 lessons'
                : `${chapter.lessons.length} ${chapter.lessons.length === 1 ? 'lesson' : 'lessons'}`}
            </span>
            {chapterResourceCount > 0 && (
              <span
                data-testid="chapter-resource-count-tag"
                className="shrink-0 rounded border border-[var(--tag-amber-border)] bg-[var(--tag-amber-bg)] px-1.5 py-0.5 text-[11px] font-medium text-[var(--tag-amber-text)]"
              >
                {chapterResourceCount} {chapterResourceCount === 1 ? 'material' : 'materials'}
              </span>
            )}
          </>
        }
        reorderProps={{
          canMoveUp: chapterIndex > 0,
          canMoveDown: chapterIndex < totalChapters - 1,
          onMove: onMoveChapter,
          upLabel: 'Move chapter up',
          downLabel: 'Move chapter down',
        }}
        deleteProps={{
          onDelete: onRemoveChapter,
          disabled: totalChapters <= 1,
          title: totalChapters <= 1 ? 'A course must have at least one chapter' : 'Delete chapter',
          ariaLabel: 'Delete chapter',
        }}
      />

      {/* Chapter Details & Content */}
      {isExpanded && (
      <div className="space-y-4 rounded-b-lg p-4">
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
          <FormField
            label="Chapter Title *"
            htmlFor={titleId}
            error={titleError}
            className="sm:col-span-2"
          >
            <input
              id={titleId}
              type="text"
              value={chapter.title}
              onChange={(e) =>
                onUpdateChapter((ch) => ({ ...ch, title: e.target.value }))
              }
              placeholder="Chapter Title"
              aria-label={`Chapter ${chapterOrder} title`}
              aria-invalid={Boolean(titleError)}
              data-error-key={titleErrorKey}
              data-field-error={titleError ? 'true' : undefined}
              className={fieldInputClass({
                hasError: Boolean(titleError),
                size: 'sm',
                className: 'font-semibold',
              })}
            />
          </FormField>

          <div>
            <span className="mb-1 block text-xs font-medium text-[var(--text-secondary)]">
              Week Range (optional)
            </span>
            <div className="flex items-center gap-1.5">
              <div className="min-w-0 flex-1">
                <input
                  type="number"
                  min={1}
                  step={1}
                  inputMode="numeric"
                  value={weekFrom}
                  onChange={(e) => {
                    const raw = e.target.value.trim();
                    if (raw !== '' && !/^[1-9]\d*$/.test(raw)) {
                      return;
                    }
                    if (raw === '') {
                      setWeekBounds({ from: '', to: '' });
                      onUpdateChapter((ch) => ({
                        ...ch,
                        weekRange: undefined,
                      }));
                    } else {
                      setWeekBounds((prev) => ({ ...prev, from: raw }));
                      onUpdateChapter((ch) => ({
                        ...ch,
                        weekRange: formatWeekRangeBounds(raw, weekTo),
                      }));
                    }
                  }}
                  placeholder="From"
                  aria-label={`Chapter ${chapterOrder} week from`}
                  className={fieldInputClass({
                    size: 'xs',
                    className: 'rounded-md px-2.5 py-1.5',
                  })}
                />
              </div>
              <ArrowRight
                aria-hidden="true"
                className="h-3.5 w-3.5 shrink-0 text-[var(--text-muted)]"
              />
              <div className="min-w-0 flex-1">
                <input
                  type="number"
                  min={weekFrom ? Number(weekFrom) : 1}
                  step={1}
                  inputMode="numeric"
                  value={weekTo}
                  disabled={weekFrom === ''}
                  onChange={(e) => {
                    if (weekFrom === '') return;
                    const raw = e.target.value.trim();
                    if (raw !== '' && !/^[1-9]\d*$/.test(raw)) {
                      return;
                    }
                    setWeekBounds((prev) => ({ ...prev, to: raw }));
                    onUpdateChapter((ch) => ({
                      ...ch,
                      weekRange: formatWeekRangeBounds(weekFrom, raw),
                    }));
                  }}
                  placeholder="To"
                  aria-label={`Chapter ${chapterOrder} week to`}
                  aria-invalid={Boolean(
                    weekFrom !== '' && weekTo !== '' && Number(weekTo) < Number(weekFrom)
                  )}
                  className={fieldInputClass({
                    size: 'xs',
                    className: 'rounded-md px-2.5 py-1.5',
                  })}
                />
              </div>
            </div>
            {weekFrom !== '' && weekTo !== '' && Number(weekTo) < Number(weekFrom) && (
              <p role="alert" className="mt-1 text-[11px] text-[var(--status-danger-text)]">
                To week must be greater than or equal to From week.
              </p>
            )}
          </div>

          <FormField
            label="Description *"
            htmlFor={descriptionId}
            error={descriptionError}
            className="sm:col-span-3"
          >
            <input
              id={descriptionId}
              type="text"
              value={chapter.description}
              onChange={(e) =>
                onUpdateChapter((ch) => ({ ...ch, description: e.target.value }))
              }
              placeholder="Chapter description"
              aria-label={`Chapter ${chapterOrder} description`}
              aria-invalid={Boolean(descriptionError)}
              data-error-key={descriptionErrorKey}
              data-field-error={descriptionError ? 'true' : undefined}
              className={fieldInputClass({
                hasError: Boolean(descriptionError),
                size: 'xs',
                className: 'rounded-md px-2.5 py-1.5',
              })}
            />
          </FormField>

          <FormField
            label="Chapter Notes (optional)"
            htmlFor={notesId}
            className="sm:col-span-3"
          >
            <textarea
              id={notesId}
              rows={2}
              value={chapter.notes ?? ''}
              onChange={(e) =>
                onUpdateChapter((ch) => ({
                  ...ch,
                  notes: e.target.value || undefined,
                }))
              }
              placeholder="Overview notes, study guidance, or milestone instructions..."
              aria-label={`Chapter ${chapterOrder} notes`}
              className={fieldInputClass({
                size: 'xs',
                className: 'rounded-md px-2.5 py-1.5',
              })}
            />
          </FormField>
        </div>

        <PrerequisitePicker
          chapters={allChapters}
          spineSupplements={allSpineSupplements}
          currentId={chapter.id}
          currentKind="chapter"
          selectedIds={chapter.prerequisites ?? []}
          onToggle={onToggleChapterPrerequisite}
        />

        <MaterialsEditor
          resources={chapter.resources ?? []}
          courseCode={courseCode}
          titleLabel="Chapter Materials"
          errorPrefix={`${chapterPrefix}.resources`}
          fieldErrors={fieldErrors}
          onChange={(nextResources) =>
            onUpdateChapter((ch) => ({
              ...ch,
              resources: nextResources.length > 0 ? nextResources : undefined,
            }))
          }
        />

        {/* Sub-Lessons List */}
        <div className="border-t border-[var(--border-subtle)] pt-3">
          {isLeafChapter ? (
            <div className="rounded-md border border-[var(--status-warning-border)] bg-[var(--status-warning-bg)] px-3 py-2.5 text-xs text-[var(--status-warning-text)]">
              No sub-lessons added yet — chapters with 0 sub-lessons appear as direct milestones on the course tree.
            </div>
          ) : (
            <div className="space-y-2.5">
              {chapter.lessons.map((lesson, lIdx) => (
                <LessonEditorCard
                  key={lesson.id}
                  lesson={lesson}
                  lessonIndex={lIdx}
                  totalLessons={chapter.lessons.length}
                  chapterOrder={chapterOrder}
                  chapterId={chapter.id}
                  derivedLessonId={derivedLessonIds[lIdx] ?? lesson.id}
                  derivedSupplementIds={derivedLessonSupplementIds[lesson.id] ?? []}
                  courseCode={courseCode}
                  allChapters={allChapters}
                  allSpineSupplements={allSpineSupplements}
                  isExpanded={Boolean(expandedLessons[lesson.id])}
                  expandedSupplements={expandedSupplements}
                  errorPrefix={`${chapterPrefix}.lessons.${lIdx}`}
                  fieldErrors={fieldErrors}
                  onToggleExpand={() => onToggleLessonExpand(lesson.id)}
                  onToggleSupplementExpand={onToggleSupplementExpand}
                  onUpdate={(updater) => onUpdateLesson(lIdx, updater)}
                  onMove={(dir) => onMoveLesson(lIdx, dir)}
                  onRemove={() => onRemoveLesson(lIdx)}
                  onTogglePrerequisite={(prereqId) =>
                    onToggleLessonPrerequisite(lIdx, prereqId)
                  }
                  onAddSupplement={
                    onAddLessonSupplement ? () => onAddLessonSupplement(lIdx) : undefined
                  }
                  onUpdateSupplement={
                    onUpdateLessonSupplement
                      ? (supIdx, updater) => onUpdateLessonSupplement(lIdx, supIdx, updater)
                      : undefined
                  }
                  onRemoveSupplement={
                    onRemoveLessonSupplement
                      ? (supIdx) => onRemoveLessonSupplement(lIdx, supIdx)
                      : undefined
                  }
                />
              ))}
            </div>
          )}

          {(chapter.supplements?.length ?? 0) > 0 && (
            <div className="mt-3 space-y-2.5">
              {(chapter.supplements ?? []).map((sup, supIdx) => (
                <SupplementEditorCard
                  key={sup.id}
                  node={sup}
                  placement="chapter"
                  positionTag={formatChapterSupplementTag(chapterOrder, supIdx + 1)}
                  derivedId={
                    derivedSupplementIds[supIdx] ??
                    deriveChapterSupplementId(
                      courseCode,
                      chapterOrder,
                      supIdx + 1,
                      sup.title || `Child Supplement ${supIdx + 1}`
                    )
                  }
                  courseCode={courseCode}
                  allChapters={allChapters}
                  allSpineSupplements={allSpineSupplements}
                  isExpanded={Boolean(expandedSupplements[sup.id])}
                  errorPrefix={`${chapterPrefix}.supplements.${supIdx}`}
                  fieldErrors={fieldErrors}
                  onToggleExpand={() => onToggleSupplementExpand?.(sup.id)}
                  onUpdate={(updater) =>
                    onUpdateChapterSupplement?.(supIdx, (prev) => updater(prev) as Supplement)
                  }
                  onRemove={() => onRemoveChapterSupplement?.(supIdx)}
                />
              ))}
            </div>
          )}

          <div className="flex flex-wrap items-center gap-2 pt-3">
            <button
              type="button"
              onClick={onAddLesson}
              className="dashed-box inline-flex items-center gap-1.5 rounded-md bg-[var(--surface-2)] px-3 py-1.5 text-xs font-medium text-[var(--tag-peach-text)] transition-colors hover:border-[var(--tag-peach-border)] hover:bg-[var(--tag-peach-bg)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--border-focus)] focus-visible:ring-offset-2"
            >
              <Plus className="h-3.5 w-3.5" />
              Add Sub-Lesson to Chapter {chapterOrder}
            </button>
            {onAddChapterSupplement && (
              <button
                type="button"
                onClick={onAddChapterSupplement}
                className="dashed-box inline-flex items-center gap-1.5 rounded-md bg-[var(--surface-2)] px-3 py-1.5 text-xs font-medium text-[var(--tag-teal-text)] transition-colors hover:border-[var(--tag-teal-border)] hover:bg-[var(--tag-teal-bg)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--border-focus)] focus-visible:ring-offset-2"
              >
                <Plus className="h-3.5 w-3.5" />
                Add Child Supplement to Chapter {chapterOrder}
              </button>
            )}
          </div>
        </div>
      </div>
      )}
    </div>
  );
}
