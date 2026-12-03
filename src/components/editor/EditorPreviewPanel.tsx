import { CourseTreeCanvas } from '@/components/CourseTreeCanvas';
import type { TreeLayout } from '@/lib/layoutTree';
import type { Chapter, CourseTree, LessonStatus } from '@/types/course';

const EMPTY_PREVIEW_STATUSES: Record<string, LessonStatus> = Object.freeze({});

interface EditorPreviewPanelProps {
  coursePrefix: string;
  normalizedPreviewCourse: CourseTree;
  previewLayout: TreeLayout | null;
  onSelectChapter: (chapter: Chapter) => void;
  onSelectLesson: (lessonId: string) => void;
  onSelectSupplement: (supplementId: string) => void;
}

export function EditorPreviewPanel({
  coursePrefix,
  normalizedPreviewCourse,
  previewLayout,
  onSelectChapter,
  onSelectLesson,
  onSelectSupplement,
}: EditorPreviewPanelProps) {
  const supCount =
    (normalizedPreviewCourse.supplements?.length ?? 0) +
    (normalizedPreviewCourse.supplements?.reduce(
      (sum, node) => sum + (node.children?.length ?? 0),
      0
    ) ?? 0) +
    normalizedPreviewCourse.chapters.reduce(
      (sum, ch) =>
        sum +
        (ch.supplements?.length ?? 0) +
        ch.lessons.reduce((ls, l) => ls + (l.supplements?.length ?? 0), 0),
      0
    );

  return (
    <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-1)] p-4 shadow-xs">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] pb-2 text-xs text-[var(--text-muted)]">
        <span>
          Live SVG layout preview — all chapter and lesson IDs auto-derived with prefix{' '}
          <code className="rounded bg-[var(--surface-2)] px-1 font-mono text-[var(--text-primary)]">
            {coursePrefix}-
          </code>
        </span>
        <span>
          {normalizedPreviewCourse.chapters.length} chapters ·{' '}
          {normalizedPreviewCourse.chapters.reduce((s, c) => s + c.lessons.length, 0)} lessons
          {supCount > 0 ? ` · ${supCount} ${supCount === 1 ? 'supplement' : 'supplements'}` : ''}
        </span>
      </div>
      {previewLayout && (
        <CourseTreeCanvas
          layout={previewLayout}
          statuses={EMPTY_PREVIEW_STATUSES}
          framed={false}
          onSelectLesson={onSelectLesson}
          onSelectChapter={onSelectChapter}
          onSelectSupplement={onSelectSupplement}
          onQuickToggleDone={() => {}}
          onContextMenuLesson={() => {}}
        />
      )}
    </div>
  );
}
