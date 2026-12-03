import { Suspense, lazy, useEffect, useRef, useState, type CSSProperties } from 'react';
import { Link, useParams } from 'react-router-dom';
import { AlertTriangle, ArrowLeft, FileEdit, GitFork, Save, Trash2, Upload, X } from 'lucide-react';
import { useCourseEditorDraft } from '@/hooks/useCourseEditorDraft';
import { useEditorNavigationGuards } from '@/hooks/useEditorNavigationGuards';
import { deriveCoursePrefix, formatSpineSupplementTag } from '@/lib/courseIds';
import { isChapterPopulated, isLessonPopulated } from '@/lib/courseValidation';
import { clearEditorLease, getEditorTabId, touchEditorLease } from '@/lib/fileStore';
import { CourseNotFoundView } from '@/components/CourseNotFoundView';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { ModalLoadingFallback } from '@/components/ModalLoadingFallback';
import { ChapterEditorCard } from '@/components/editor/ChapterEditorCard';
import { CourseMetadataSection } from '@/components/editor/CourseMetadataSection';
import { EditorPreviewPanel } from '@/components/editor/EditorPreviewPanel';
import { EditorStickyBar } from '@/components/editor/EditorStickyBar';
import { SupplementEditorCard } from '@/components/editor/SupplementEditorCard';
import { UnsavedChangesDialog } from '@/components/editor/UnsavedChangesDialog';
import { Button } from '@/components/ui/Button';
import { TOUCH_TARGET_44_CLASS } from '@/components/ui/buttonStyles';
import { DangerButton } from '@/components/ui/DangerButton';
import type { SpineSupplement } from '@/types/course';

const ImportCourseDialog = lazy(() =>
  import('@/components/editor/ImportCourseDialog').then((m) => ({ default: m.ImportCourseDialog }))
);

export function CourseEditorPage() {
  const { slug } = useParams();
  const editor = useCourseEditorDraft(slug);
  const {
    isEditing, existingCourse, courses, draft, baselineDraft, setBaselineDraft,
    activeTab, setActiveTab, collapsedChapters, expandedLessons, expandedSupplements,
    displayErrorMsg, fieldErrors, importBanner, normalizedPreviewCourse, updateFocusContextFromTarget,
  } = editor;

  const { pendingNavPath, setPendingNavPath, handleGuardedLinkClick, navigateAway } =
    useEditorNavigationGuards({ draft, baselineDraft, setBaselineDraft, slug });

  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [pendingDeleteChapterIdx, setPendingDeleteChapterIdx] = useState<number | null>(null);
  const [pendingDeleteLesson, setPendingDeleteLesson] = useState<{ chapterIdx: number; lessonIdx: number } | null>(null);
  const [importOpen, setImportOpen] = useState(false);
  const [stickyBarHeight, setStickyBarHeight] = useState<number>(56);

  const editorRegionRef = useRef<HTMLDivElement | null>(null);
  const prevSlugRef = useRef<string | undefined>(slug);

  useEffect(() => {
    if (prevSlugRef.current === slug) return;
    prevSlugRef.current = slug;
    setConfirmDeleteOpen(false);
    setPendingDeleteChapterIdx(null);
    setPendingDeleteLesson(null);
    setImportOpen(false);
  }, [slug]);

  useEffect(() => {
    const node = editorRegionRef.current;
    if (!node) return;
    const handleFocusIn = (e: FocusEvent) => updateFocusContextFromTarget(e.target);
    node.addEventListener('focusin', handleFocusIn);
    return () => node.removeEventListener('focusin', handleFocusIn);
  }, [updateFocusContextFromTarget]);

  useEffect(() => {
    const tabId = getEditorTabId();
    touchEditorLease(tabId);
    const id = window.setInterval(() => touchEditorLease(tabId), 20_000);
    return () => {
      window.clearInterval(id);
      clearEditorLease(tabId);
    };
  }, []);

  if (isEditing && !existingCourse) {
    return (
      <CourseNotFoundView
        slug={slug}
        description={<>Could not find course <code className="font-mono">{slug}</code> to edit.</>}
      />
    );
  }

  const coursePrefix = deriveCoursePrefix(draft.code);
  const existingSlugs = courses.map((c) => c.slug);

  const removeChapter = (chapterIdx: number) => {
    if (draft.chapters.length <= 1) {
      editor.setErrorMsg('A course must have at least one chapter.');
      return;
    }
    const target = draft.chapters[chapterIdx];
    if (!target) return;
    if (isChapterPopulated(target)) setPendingDeleteChapterIdx(chapterIdx);
    else editor.performRemoveChapter(chapterIdx);
  };

  const removeLesson = (chapterIdx: number, lessonIdx: number) => {
    const target = draft.chapters[chapterIdx]?.lessons[lessonIdx];
    if (!target) return;
    if (isLessonPopulated(target)) setPendingDeleteLesson({ chapterIdx, lessonIdx });
    else editor.performRemoveLesson(chapterIdx, lessonIdx);
  };

  const hasExpandedItems =
    Object.values(expandedLessons).some(Boolean) ||
    Object.values(expandedSupplements).some(Boolean) ||
    draft.chapters.some((ch) => !collapsedChapters[ch.id]);
  const effectiveStickyBarHeight = stickyBarHeight > 56 ? stickyBarHeight : displayErrorMsg ? 92 : 56;
  const backTarget = isEditing ? `/course/${slug}` : '/';

  return (
    <main
      id="main-content"
      style={{
        '--editor-sticky-bar-height': `${effectiveStickyBarHeight}px`,
        '--editor-chapter-sticky-top': `calc(64px + ${effectiveStickyBarHeight}px)`,
      } as CSSProperties}
      className="min-h-[calc(100vh-64px)] bg-[var(--surface-canvas)] pb-16 text-[var(--text-primary)]"
    >
      <section className="border-b border-[var(--border-subtle)] bg-[var(--surface-1)]">
        <div className="mx-auto max-w-5xl px-4 pt-5 sm:px-6 sm:pt-7">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <Link
              to={backTarget}
              onClick={(e) => handleGuardedLinkClick(e, backTarget)}
              className="link-dotted inline-flex items-center gap-1.5 rounded text-sm font-medium text-[var(--text-secondary)] transition-colors hover:text-[var(--text-primary)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--border-focus)]"
            >
              <ArrowLeft className="h-4 w-4" />
              {isEditing ? `Back to ${existingCourse?.code}` : 'All Courses'}
            </Link>

            <div className="flex flex-wrap items-center gap-2">
              {!isEditing && (
                <Button variant="secondary" size="sm" onClick={() => setImportOpen(true)} className="h-8 px-3 sm:text-sm">
                  <Upload className="h-3.5 w-3.5" />
                  Import Course
                </Button>
              )}
              {isEditing && (
                <DangerButton size="sm" onClick={() => setConfirmDeleteOpen(true)} className="h-8 rounded-md px-3 sm:text-sm">
                  <Trash2 className="h-3.5 w-3.5" />
                  Delete Course
                </DangerButton>
              )}
              <Button variant="primary" size="sm" onClick={() => editor.handleSave()} className="h-8 px-3.5 font-semibold sm:text-sm">
                <Save className="h-3.5 w-3.5" />
                Save Course
              </Button>
            </div>
          </div>

          <div className="mb-5">
            <div className="mb-1.5 flex flex-wrap items-center gap-2 text-xs">
              <span className="rounded bg-[var(--solid-bg)] px-2 py-0.5 font-mono font-semibold text-[var(--solid-text)]">
                {isEditing ? 'EDIT COURSE' : 'NEW COURSE'}
              </span>
              <span className="rounded bg-[var(--surface-2)] px-2 py-0.5 font-mono text-[var(--text-secondary)]">
                ID Prefix: {coursePrefix}-*
              </span>
              <span className="rounded bg-[var(--surface-2)] px-2 py-0.5 font-mono text-[var(--text-secondary)]">
                /course/{draft.slug || '...'}
              </span>
            </div>
            <h1 className="text-2xl font-bold tracking-tight text-[var(--text-primary)] sm:text-4xl">
              {draft.title || 'Untitled Course'}
            </h1>
          </div>

          <div className="flex items-center gap-4 sm:gap-6" role="tablist">
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'editor'}
              onClick={() => setActiveTab('editor')}
              className={`inline-flex min-w-0 items-center justify-center gap-1.5 border-b-2 pb-3 text-center text-xs font-medium transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--border-focus)] sm:text-sm ${
                activeTab === 'editor'
                  ? 'border-[var(--accent-purple)] text-[var(--text-primary)]'
                  : 'border-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              <FileEdit className="h-4 w-4 shrink-0" />
              Course &amp; Content Editor
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'preview'}
              onClick={() => setActiveTab('preview')}
              className={`inline-flex min-w-0 items-center justify-center gap-1.5 border-b-2 pb-3 text-center text-xs font-medium transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--border-focus)] sm:text-sm ${
                activeTab === 'preview'
                  ? 'border-[var(--accent-purple)] text-[var(--text-primary)]'
                  : 'border-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              <GitFork className="h-4 w-4 shrink-0" />
              Live Tree Preview
            </button>
          </div>
        </div>
      </section>

      {activeTab === 'editor' && (
        <EditorStickyBar
          courseCode={draft.code}
          breadcrumbs={editor.editorBreadcrumbs}
          hasExpandedLessons={hasExpandedItems}
          errorMsg={displayErrorMsg}
          onDismissError={() => {
            editor.setErrorMsg(null);
            editor.setStoreErrorMsg(null);
          }}
          onHeightChange={setStickyBarHeight}
          onAddChapter={editor.addChapter}
          onAddSpineSupplement={editor.addSpineSupplement}
          onCollapseAll={editor.collapseAll}
          onSave={() => editor.handleSave()}
        />
      )}

      <div
        ref={editorRegionRef}
        onFocusCapture={(e) => updateFocusContextFromTarget(e.target)}
        onClickCapture={(e) => updateFocusContextFromTarget(e.target)}
        className="mx-auto max-w-5xl px-4 py-6 sm:px-6"
      >
        {importBanner && (
          <div
            role="status"
            className="mb-5 rounded-md border border-[var(--status-warning-border)] bg-[var(--status-warning-bg)] px-4 py-3 text-sm text-[var(--status-warning-text)]"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-start gap-2">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                <div>
                  <p className="font-semibold">Imported — review and click Save</p>
                  {importBanner.warnings.length > 0 && (
                    <ul className="mt-1 list-disc space-y-0.5 pl-4 text-xs">
                      {importBanner.warnings.map((w, idx) => <li key={idx}>{w}</li>)}
                    </ul>
                  )}
                </div>
              </div>
              <button
                type="button"
                onClick={() => editor.setImportBanner(null)}
                aria-label="Dismiss import notice"
                className={`${TOUCH_TARGET_44_CLASS} rounded p-1 hover:bg-[var(--status-warning-border)]/20 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--border-focus)]`}
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        )}

        {activeTab === 'preview' && normalizedPreviewCourse ? (
          <EditorPreviewPanel
            coursePrefix={coursePrefix}
            normalizedPreviewCourse={normalizedPreviewCourse}
            previewLayout={editor.previewLayout}
            onSelectChapter={editor.handlePreviewSelectChapter}
            onSelectLesson={editor.handlePreviewSelectLesson}
            onSelectSupplement={editor.handlePreviewSelectSupplement}
          />
        ) : (
          <div className="space-y-6">
            <CourseMetadataSection
              draft={draft}
              yearInput={editor.yearInput}
              yearError={editor.yearError}
              fieldErrors={fieldErrors}
              onUpdateMeta={editor.updateMeta}
              onYearChange={editor.handleYearInputChange}
              onSlugTouched={() => editor.setSlugTouched(true)}
            />

            <section className="space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold tracking-wide text-[var(--text-secondary)] uppercase">
                  Chapters &amp; Sub-Lessons ({draft.chapters.length}{' '}
                  {draft.chapters.length === 1 ? 'chapter' : 'chapters'})
                </h2>
              </div>

              {draft.chapters.map((chapter, cIdx) => {
                const derivedChapter = normalizedPreviewCourse?.chapters[cIdx];
                const derivedLessonSupplementIds = Object.fromEntries(
                  chapter.lessons.map((l, lIdx) => [
                    l.id,
                    derivedChapter?.lessons[lIdx]?.supplements?.map((sup) => sup.id) ??
                      l.supplements?.map((sup) => sup.id) ?? [],
                  ])
                );
                return (
                  <ChapterEditorCard
                    key={chapter.id}
                    chapter={chapter}
                    chapterIndex={cIdx}
                    totalChapters={draft.chapters.length}
                    derivedChapterId={derivedChapter?.id ?? chapter.id}
                    derivedLessonIds={derivedChapter?.lessons.map((l) => l.id) ?? chapter.lessons.map((l) => l.id)}
                    derivedSupplementIds={derivedChapter?.supplements?.map((sup) => sup.id) ?? chapter.supplements?.map((sup) => sup.id) ?? []}
                    derivedLessonSupplementIds={derivedLessonSupplementIds}
                    courseCode={draft.code}
                    allChapters={draft.chapters}
                    allSpineSupplements={draft.supplements ?? []}
                    isExpanded={!collapsedChapters[chapter.id]}
                    expandedLessons={expandedLessons}
                    expandedSupplements={expandedSupplements}
                    fieldErrors={fieldErrors}
                    onToggleChapterExpand={() => editor.toggleChapterExpand(chapter.id)}
                    onToggleLessonExpand={editor.toggleLessonExpand}
                    onToggleSupplementExpand={editor.toggleSupplementExpand}
                    onUpdateChapter={(updater) => editor.updateChapter(cIdx, updater)}
                    onMoveChapter={(dir) => editor.moveChapter(cIdx, dir)}
                    onRemoveChapter={() => removeChapter(cIdx)}
                    onToggleChapterPrerequisite={(prereqId) => editor.toggleChapterPrerequisite(cIdx, prereqId)}
                    onAddLesson={() => editor.addLesson(cIdx)}
                    onUpdateLesson={(lIdx, updater) => editor.updateLesson(cIdx, lIdx, updater)}
                    onMoveLesson={(lIdx, dir) => editor.moveLesson(cIdx, lIdx, dir)}
                    onRemoveLesson={(lIdx) => removeLesson(cIdx, lIdx)}
                    onToggleLessonPrerequisite={(lIdx, prereqId) => editor.toggleLessonPrerequisite(cIdx, lIdx, prereqId)}
                    onAddChapterSupplement={() => editor.addChapterSupplement(cIdx)}
                    onUpdateChapterSupplement={(supIdx, updater) => editor.updateChapterSupplement(cIdx, supIdx, updater)}
                    onRemoveChapterSupplement={(supIdx) => editor.removeChapterSupplement(cIdx, supIdx)}
                    onAddLessonSupplement={(lIdx) => editor.addLessonSupplement(cIdx, lIdx)}
                    onUpdateLessonSupplement={(lIdx, supIdx, updater) => editor.updateLessonSupplement(cIdx, lIdx, supIdx, updater)}
                    onRemoveLessonSupplement={(lIdx, supIdx) => editor.removeLessonSupplement(cIdx, lIdx, supIdx)}
                  />
                );
              })}
            </section>

            <section className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-sm font-bold tracking-wide text-[var(--text-secondary)] uppercase">
                  Supplements ({(draft.supplements ?? []).length})
                </h2>
              </div>
              {(draft.supplements ?? []).length > 0 && (
                <div className="space-y-3">
                  {(draft.supplements ?? []).map((spineSup, supIdx) => {
                    const derivedSpine = normalizedPreviewCourse?.supplements?.[supIdx];
                    return (
                      <SupplementEditorCard
                        key={spineSup.id}
                        node={spineSup}
                        placement="spine"
                        positionTag={formatSpineSupplementTag(supIdx + 1)}
                        derivedId={derivedSpine?.id ?? spineSup.id}
                        courseCode={draft.code}
                        allChapters={draft.chapters}
                        allSpineSupplements={draft.supplements ?? []}
                        isExpanded={Boolean(expandedSupplements[spineSup.id])}
                        spineOrder={supIdx + 1}
                        derivedChildIds={derivedSpine?.children?.map((c) => c.id) ?? spineSup.children?.map((c) => c.id) ?? []}
                        expandedChildIds={expandedSupplements}
                        onToggleChildExpand={editor.toggleSupplementExpand}
                        errorPrefix={`supplements.${supIdx}`}
                        fieldErrors={fieldErrors}
                        canMoveUp={supIdx > 0}
                        canMoveDown={supIdx < (draft.supplements?.length ?? 0) - 1}
                        onToggleExpand={() => editor.toggleSupplementExpand(spineSup.id)}
                        onUpdate={(updater) => editor.updateSpineSupplement(supIdx, (prev) => updater(prev) as SpineSupplement)}
                        onMove={(dir) => editor.moveSpineSupplement(supIdx, dir)}
                        onRemove={() => editor.removeSpineSupplement(supIdx)}
                        onAddChild={() => editor.addSpineChildSupplement(supIdx)}
                        onUpdateChild={(cIdx, updater) => editor.updateSpineChildSupplement(supIdx, cIdx, updater)}
                        onMoveChild={(cIdx, dir) => editor.moveSpineChildSupplement(supIdx, cIdx, dir)}
                        onRemoveChild={(cIdx) => editor.removeSpineChildSupplement(supIdx, cIdx)}
                      />
                    );
                  })}
                </div>
              )}
            </section>
          </div>
        )}
      </div>

      {importOpen && (
        <Suspense fallback={<ModalLoadingFallback />}>
          <ImportCourseDialog
            open={true}
            existingSlugs={existingSlugs}
            onImported={editor.handleCourseImported}
            onClose={() => setImportOpen(false)}
          />
        </Suspense>
      )}

      <ConfirmDialog
        open={confirmDeleteOpen}
        title={`Delete ${draft.code}: ${draft.title}?`}
        description="This removes the course and all its chapters and sub-lessons from your catalog. You can restore the default sample courses anytime from the catalog page."
        confirmLabel="Delete Course"
        onConfirm={() => {
          setConfirmDeleteOpen(false);
          editor.handleConfirmDelete();
        }}
        onCancel={() => setConfirmDeleteOpen(false)}
      />

      <ConfirmDialog
        open={pendingDeleteChapterIdx !== null}
        title="Delete populated chapter?"
        description="This chapter contains sub-lessons, supplements, materials, or notes. Deleting it will permanently remove them from this draft."
        confirmLabel="Delete Chapter"
        onConfirm={() => {
          if (pendingDeleteChapterIdx !== null) editor.performRemoveChapter(pendingDeleteChapterIdx);
          setPendingDeleteChapterIdx(null);
        }}
        onCancel={() => setPendingDeleteChapterIdx(null)}
      />

      <ConfirmDialog
        open={pendingDeleteLesson !== null}
        title="Delete populated sub-lesson?"
        description="This sub-lesson contains supplements, materials, or notes. Deleting it will permanently remove them from this draft."
        confirmLabel="Delete Sub-Lesson"
        onConfirm={() => {
          if (pendingDeleteLesson) editor.performRemoveLesson(pendingDeleteLesson.chapterIdx, pendingDeleteLesson.lessonIdx);
          setPendingDeleteLesson(null);
        }}
        onCancel={() => setPendingDeleteLesson(null)}
      />

      <UnsavedChangesDialog
        open={Boolean(pendingNavPath)}
        courseCode={draft.code}
        onKeepEditing={() => setPendingNavPath(null)}
        onDiscardEdits={() => {
          const target = pendingNavPath;
          setPendingNavPath(null);
          if (target) navigateAway(target);
        }}
        onSaveAndLeave={() => {
          const target = pendingNavPath;
          setPendingNavPath(null);
          if (target) editor.handleSave(target, navigateAway);
        }}
      />
    </main>
  );
}
