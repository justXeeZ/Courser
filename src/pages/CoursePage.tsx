import { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { downloadBlob } from '@/lib/browserDownload';
import { findCourseItem } from '@/lib/courseItems';
import { layoutCourseTree } from '@/lib/layoutTree';
import { DARK_ROADMAP_SVG_COLORS, ROADMAP_COLORS } from '@/lib/theme';
import { useCourses } from '@/store/useCourseStore';
import { useProgress } from '@/store/useProgressStore';
import { CourseHeader, type CourseViewTab } from '@/components/CourseHeader';
import { CourseNotFoundView } from '@/components/CourseNotFoundView';
import { ProgressStrip } from '@/components/ProgressStrip';
import {
  CourseTreeCanvas,
  type NodeAnchorRect,
  type StatusFilter,
} from '@/components/CourseTreeCanvas';
import { ChecklistView } from '@/components/ChecklistView';
import { QuickStatusPill } from '@/components/QuickStatusPill';
import { CourseItemDrawer } from '@/components/CourseItemDrawer';
import { ExportCourseDialog } from '@/components/ExportCourseDialog';
import { ProgressBackupDialog } from '@/components/ProgressBackupDialog';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { ModalLoadingFallback } from '@/components/ModalLoadingFallback';
import type { Chapter, LessonResource } from '@/types/course';

const MaterialViewerModal = lazy(() =>
  import('@/components/viewer/MaterialViewerModal').then((m) => ({
    default: m.MaterialViewerModal,
  }))
);

const AssessmentRunnerModal = lazy(() =>
  import('@/components/assessment/AssessmentRunnerModal').then((m) => ({
    default: m.AssessmentRunnerModal,
  }))
);

export function CoursePage() {
  const { slug = '' } = useParams();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { getCourseBySlug, deleteCourse } = useCourses();
  const course = getCourseBySlug(slug);

  const {
    getCourseStatuses,
    getLessonStatus,
    setLessonStatus,
    toggleDone,
    isBookmarked,
    toggleBookmark,
    forgetCourse,
    getCourseStats,
  } = useProgress();

  const [activeTab, setActiveTab] = useState<CourseViewTab>('tree');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [contextMenu, setContextMenu] = useState<{
    itemId: string;
    anchor: NodeAnchorRect;
    trigger: 'hover' | 'contextmenu';
  } | null>(null);
  const hoverCloseTimerRef = useRef<number | null>(null);

  const clearHoverCloseTimer = () => {
    if (hoverCloseTimerRef.current !== null) {
      window.clearTimeout(hoverCloseTimerRef.current);
      hoverCloseTimerRef.current = null;
    }
  };

  const scheduleHoverClose = (expectedItemId?: string) => {
    clearHoverCloseTimer();
    hoverCloseTimerRef.current = window.setTimeout(() => {
      setContextMenu((prev) => {
        if (!prev || prev.trigger !== 'hover') return prev;
        if (expectedItemId && prev.itemId !== expectedItemId) return prev;
        return null;
      });
      hoverCloseTimerRef.current = null;
    }, 220);
  };

  useEffect(() => {
    return () => clearHoverCloseTimer();
  }, []);
  const [backupModalOpen, setBackupModalOpen] = useState(false);
  const [exportModalOpen, setExportModalOpen] = useState(false);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [activeViewerMaterial, setActiveViewerMaterial] = useState<LessonResource | null>(null);
  const [activeAssessmentMaterial, setActiveAssessmentMaterial] = useState<{
    itemId: string;
    resource: LessonResource;
  } | null>(null);

  const svgRef = useRef<SVGSVGElement | null>(null);

  useEffect(() => {
    setActiveViewerMaterial(null);
    setActiveAssessmentMaterial(null);
    setBackupModalOpen(false);
    setExportModalOpen(false);
    setConfirmDeleteOpen(false);
    setContextMenu(null);
  }, [slug]);

  const hasSubModalOpen = Boolean(
    activeViewerMaterial ||
      activeAssessmentMaterial ||
      backupModalOpen ||
      exportModalOpen ||
      confirmDeleteOpen
  );

  const layout = useMemo(() => (course ? layoutCourseTree(course) : null), [course]);
  const courseSlug = course?.slug;
  const courseCode = course?.code;
  const courseTitle = course?.title;
  const backupCourse = useMemo(
    () =>
      courseSlug !== undefined && courseCode !== undefined && courseTitle !== undefined
        ? { slug: courseSlug, code: courseCode, title: courseTitle }
        : undefined,
    [courseSlug, courseCode, courseTitle]
  );

  if (!course || !layout) {
    return <CourseNotFoundView slug={slug} />;
  }

  const statuses = getCourseStatuses(course.slug);
  const stats = getCourseStats(course);
  const requestedLessonId = searchParams.get('lesson');
  const requestedChapterId = searchParams.get('chapter');
  const requestedSupplementId = searchParams.get('supplement');

  const resolvedItem = requestedLessonId
    ? findCourseItem(course, requestedLessonId)
    : requestedChapterId
      ? findCourseItem(course, requestedChapterId)
      : requestedSupplementId
        ? findCourseItem(course, requestedSupplementId)
        : undefined;

  const openItem = (itemId: string) => {
    if (hasSubModalOpen) return;
    setContextMenu(null);
    const item = findCourseItem(course, itemId);
    if (!item) return;
    if (item.kind === 'chapter') {
      setSearchParams({ chapter: item.id }, { replace: false });
    } else if (item.kind === 'supplement') {
      setSearchParams({ supplement: item.id }, { replace: false });
    } else {
      setSearchParams({ lesson: item.id }, { replace: false });
    }
  };

  const closeDrawer = () => {
    if (hasSubModalOpen) return;
    setSearchParams({}, { replace: true });
  };

  const handleSelectChapter = (chapter: Chapter) => {
    if (hasSubModalOpen) return;
    setContextMenu(null);
    setSearchParams({ chapter: chapter.id }, { replace: false });
  };

  const handleDownloadSvg = () => {
    const svgEl = svgRef.current;
    if (!svgEl) return;
    const isDark =
      typeof document !== 'undefined' && document.documentElement.classList.contains('dark');
    const svgPalette = isDark ? DARK_ROADMAP_SVG_COLORS : ROADMAP_COLORS;
    const clone = svgEl.cloneNode(true) as SVGSVGElement;
    clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
    clone.setAttribute('width', String(layout.width));
    clone.setAttribute('height', String(layout.height));
    clone.style.backgroundColor = isDark ? DARK_ROADMAP_SVG_COLORS.surfaceBg : '#fdfcfa';
    const styleTag = document.createElementNS('http://www.w3.org/2000/svg', 'style');
    styleTag.textContent = `
      :root {
        --svg-chapter-fill: ${svgPalette.chapterFill};
        --svg-lesson-fill: ${svgPalette.lessonFill};
        --svg-supplement-fill: ${svgPalette.supplementFill};
        --svg-node-stroke: ${svgPalette.nodeStroke};
        --svg-edge-color: ${svgPalette.edgeBlue};
        --svg-node-text: ${ROADMAP_COLORS.nodeText};
        --svg-done-fill: ${ROADMAP_COLORS.statusDoneFill};
        --svg-learning-fill: ${ROADMAP_COLORS.statusLearningFill};
        --svg-skipped-fill: ${ROADMAP_COLORS.statusSkippedFill};
        --svg-skipped-text: ${ROADMAP_COLORS.statusSkippedText};
      }
      text.node-label { font-family: "Balsamiq Sans", ui-sans-serif, system-ui, sans-serif; }
      g.node-done > rect.node-rect { fill: ${ROADMAP_COLORS.statusDoneFill}; }
      g.node-done > text.node-label { fill: ${ROADMAP_COLORS.nodeText}; text-decoration: line-through; }
      g.node-learning > rect.node-rect { fill: ${ROADMAP_COLORS.statusLearningFill}; }
      g.node-learning > text.node-label { fill: ${ROADMAP_COLORS.nodeText}; text-decoration: underline; }
      g.node-skipped > rect.node-rect { fill: ${ROADMAP_COLORS.statusSkippedFill}; }
      g.node-skipped > text.node-label { fill: ${ROADMAP_COLORS.statusSkippedText}; text-decoration: line-through; }
      g.node-highlighted > rect.node-rect { stroke: ${svgPalette.edgeBlue}; stroke-width: 3.4; }
    `;
    clone.prepend(styleTag);

    const blob = new Blob([new XMLSerializer().serializeToString(clone)], {
      type: 'image/svg+xml;charset=utf-8',
    });
    downloadBlob(blob, `${course.slug}-tree.svg`);
  };

  return (
    <main id="main-content" className="min-h-[calc(100vh-64px)] bg-[var(--surface-canvas)] text-[var(--text-primary)]">
      <CourseHeader
        course={course}
        bookmarked={isBookmarked(course.slug)}
        activeTab={activeTab}
        onToggleBookmark={() => toggleBookmark(course.slug)}
        onDownloadSvg={handleDownloadSvg}
        onOpenExport={() => setExportModalOpen(true)}
        onOpenBackup={() => setBackupModalOpen(true)}
        onRequestDelete={() => setConfirmDeleteOpen(true)}
        onChangeTab={setActiveTab}
      />

      <div className="mx-auto max-w-5xl px-4 py-5 sm:px-6">
        <ProgressStrip
          stats={stats}
          statusFilter={statusFilter}
          onChangeFilter={setStatusFilter}
        />

        {activeTab === 'tree' ? (
          <CourseTreeCanvas
            layout={layout}
            statuses={statuses}
            activeLessonId={resolvedItem?.kind === 'lesson' ? resolvedItem.lesson.id : null}
            activeChapterId={resolvedItem?.kind === 'chapter' ? resolvedItem.chapter.id : null}
            activeSupplementId={resolvedItem?.kind === 'supplement' ? resolvedItem.id : null}
            statusFilter={statusFilter}
            svgRef={svgRef}
            onSelectLesson={openItem}
            onSelectChapter={handleSelectChapter}
            onSelectSupplement={openItem}
            onQuickToggleDone={(itemId) => toggleDone(course.slug, itemId)}
            onContextMenuLesson={(itemId, anchor) => {
              clearHoverCloseTimer();
              setContextMenu({ itemId, anchor, trigger: 'contextmenu' });
            }}
            onHoverLesson={(itemId, anchor) => {
              setContextMenu((prev) => {
                if (prev?.trigger === 'contextmenu') {
                  return prev;
                }
                clearHoverCloseTimer();
                return { itemId, anchor, trigger: 'hover' };
              });
            }}
            onLeaveLesson={(itemId) => {
              scheduleHoverClose(itemId);
            }}
          />
        ) : (
          <ChecklistView
            course={course}
            statuses={statuses}
            statusFilter={statusFilter}
            onSelectLesson={openItem}
            onSelectChapter={handleSelectChapter}
            onSelectSupplement={openItem}
            onToggleDone={(itemId) => toggleDone(course.slug, itemId)}
          />
        )}
      </div>

      {/* Right-click / Hover Quick Status Pill */}
      {contextMenu && (
        <QuickStatusPill
          itemId={contextMenu.itemId}
          anchor={contextMenu.anchor}
          currentStatus={getLessonStatus(course.slug, contextMenu.itemId)}
          onSelectStatus={(next) => setLessonStatus(course.slug, contextMenu.itemId, next)}
          onMouseEnter={clearHoverCloseTimer}
          onMouseLeave={() => {
            if (contextMenu.trigger === 'hover') {
              scheduleHoverClose(contextMenu.itemId);
            }
          }}
          onClose={() => {
            clearHoverCloseTimer();
            setContextMenu(null);
          }}
        />
      )}

      {/* 600px Slide-Over Item Overview Drawer */}
      {resolvedItem && (
        <CourseItemDrawer
          course={course}
          item={resolvedItem}
          status={getLessonStatus(course.slug, resolvedItem.id)}
          statuses={statuses}
          courseSlug={course.slug}
          onChangeStatus={(next) => {
            if (!hasSubModalOpen) {
              setLessonStatus(course.slug, resolvedItem.id, next);
            }
          }}
          onSelectItem={openItem}
          onToggleItemDone={(itemId) => toggleDone(course.slug, itemId)}
          onOpenMaterialViewer={(resource) => setActiveViewerMaterial(resource)}
          onOpenAssessment={(resource) =>
            setActiveAssessmentMaterial({
              itemId: resolvedItem.id,
              resource,
            })
          }
          onClose={closeDrawer}
        />
      )}

      {/* Native In-App Material Viewer Modal */}
      {activeViewerMaterial && (
        <Suspense fallback={<ModalLoadingFallback />}>
          <MaterialViewerModal
            isOpen={true}
            resource={activeViewerMaterial}
            onClose={() => setActiveViewerMaterial(null)}
          />
        </Suspense>
      )}

      {/* Interactive Exam / Assignment Runner Modal */}
      {activeAssessmentMaterial && (
        <Suspense fallback={<ModalLoadingFallback />}>
          <AssessmentRunnerModal
            isOpen={true}
            courseSlug={course.slug}
            itemId={activeAssessmentMaterial.itemId}
            resource={activeAssessmentMaterial.resource}
            onClose={() => setActiveAssessmentMaterial(null)}
          />
        </Suspense>
      )}

      {/* Export Course (.course.json) Dialog */}
      <ExportCourseDialog
        open={exportModalOpen}
        course={course}
        onClose={() => setExportModalOpen(false)}
      />

      {/* Export / Import Progress Modal */}
      <ProgressBackupDialog
        open={backupModalOpen}
        onClose={() => setBackupModalOpen(false)}
        course={backupCourse}
      />

      <ConfirmDialog
        open={confirmDeleteOpen}
        title={`Delete ${course.code}: ${course.title}?`}
        description="This removes the course and all its chapters and sub-lessons from your local catalog."
        confirmLabel="Delete Course"
        onConfirm={() => {
          forgetCourse(course.slug);
          deleteCourse(course.slug);
          setConfirmDeleteOpen(false);
          navigate('/');
        }}
        onCancel={() => setConfirmDeleteOpen(false)}
      />
    </main>
  );
}
