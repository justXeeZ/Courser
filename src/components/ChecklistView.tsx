import { useState } from 'react';
import { Info } from 'lucide-react';
import {
  getOrderedSpineEntries,
  isLeafChapter,
  isSupplementTrackable,
} from '@/lib/courseItems';
import type { Chapter, CourseTree, LessonStatus, Supplement } from '@/types/course';
import { computeChapterStats, computeSpineSupplementStats } from '@/store/useProgressStore';
import type { StatusFilter } from '@/components/CourseTreeCanvas';
import { ChecklistSpineCard } from '@/components/ChecklistSpineCard';
import { ItemStatusBadge, ItemStatusIcon } from '@/components/ItemStatusBadge';
import { TOUCH_TARGET_44_CLASS } from '@/components/ui/buttonStyles';

interface ChecklistViewProps {
  course: CourseTree;
  statuses: Record<string, LessonStatus>;
  statusFilter: StatusFilter;
  onSelectLesson: (lessonId: string) => void;
  onSelectChapter?: (chapter: Chapter) => void;
  onSelectSupplement?: (nodeId: string) => void;
  onToggleDone: (itemId: string) => void;
}

function formatMaterialCount(count: number): string {
  return `${count} ${count === 1 ? 'Material' : 'Materials'}`;
}

export function ChecklistView({
  course,
  statuses,
  statusFilter,
  onSelectLesson,
  onSelectChapter,
  onSelectSupplement,
  onToggleDone,
}: ChecklistViewProps) {
  const [collapsedIds, setCollapsedIds] = useState<Record<string, boolean>>({});
  const spineEntries = getOrderedSpineEntries(course);
  const openSupplement = onSelectSupplement ?? onSelectLesson;

  const matchesSupplement = (node: Supplement): boolean => {
    if (statusFilter === 'all') return true;
    if (!isSupplementTrackable(node)) return false;
    return (statuses[node.id] ?? 'todo') === statusFilter;
  };

  const anyCourseMatch =
    statusFilter === 'all' ||
    spineEntries.some((entry) => {
      if (entry.kind === 'supplement') {
        const children = entry.node.children ?? [];
        if (children.length === 0) {
          return matchesSupplement(entry.node);
        }
        return children.some(matchesSupplement);
      }
      const ch = entry.chapter;
      if (isLeafChapter(ch)) {
        return (statuses[ch.id] ?? 'todo') === statusFilter;
      }
      return (
        ch.lessons.some(
          (l) =>
            (statuses[l.id] ?? 'todo') === statusFilter ||
            (l.supplements ?? []).some(matchesSupplement)
        ) || (ch.supplements ?? []).some(matchesSupplement)
      );
    });

  const toggleCollapsed = (id: string) => {
    setCollapsedIds((prev) => ({
      ...prev,
      [id]: !prev[id],
    }));
  };

  const renderSupplementRow = (sup: Supplement, indented: boolean) => {
    const trackable = isSupplementTrackable(sup);
    const status: LessonStatus = trackable ? (statuses[sup.id] ?? 'todo') : 'todo';

    return (
      <li
        key={sup.id}
        className={`flex items-center justify-between gap-3 py-3 pr-4 transition-colors hover:bg-[var(--surface-hover)] ${
          indented ? 'bg-[var(--surface-2)]/50 pl-10' : 'pl-4'
        }`}
      >
        <div className="flex min-w-0 flex-1 items-center gap-3">
          {trackable ? (
            <button
              type="button"
              onClick={() => onToggleDone(sup.id)}
              aria-label={`Toggle done for ${sup.title}`}
              className={`${TOUCH_TARGET_44_CLASS} shrink-0 text-[var(--text-muted)] transition-colors hover:text-[var(--accent-done)]`}
            >
              <ItemStatusIcon status={status} size="md" />
            </button>
          ) : (
            <Info className="h-5 w-5 shrink-0 text-[var(--accent-teal)]" aria-hidden="true" />
          )}

          <button
            type="button"
            onClick={() => openSupplement(sup.id)}
            className="min-w-0 flex-1 text-left"
          >
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`break-words [overflow-wrap:anywhere] text-sm font-medium ${
                  trackable && (status === 'done' || status === 'skipped')
                    ? 'text-[var(--text-muted)] line-through'
                    : 'text-[var(--text-primary)]'
                }`}
              >
                {sup.title}
              </span>
              {trackable && status === 'learning' && <ItemStatusBadge status="learning" />}
              {trackable && status === 'skipped' && <ItemStatusBadge status="skipped" />}
            </div>
            <div className="truncate text-xs text-[var(--text-muted)]">{sup.summary}</div>
          </button>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <span className="hidden rounded border border-[var(--tag-teal-border)] bg-[var(--tag-teal-bg)] px-2 py-0.5 text-xs font-medium text-[var(--tag-teal-text)] sm:inline">
            {formatMaterialCount((sup.resources ?? []).length)}
          </span>
        </div>
      </li>
    );
  };

  return (
    <div className="w-full space-y-5 pb-12">
      {!anyCourseMatch && (
        <div
          role="status"
          className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-1)] px-4 py-3 text-center text-xs text-[var(--text-muted)]"
        >
          No chapters, lessons, or supplements match the selected status filter.
        </div>
      )}
      {spineEntries.map((entry) => {
        if (entry.kind === 'supplement') {
          const { node } = entry;
          const children = node.children ?? [];
          const isLeaf = children.length === 0;
          const isCollapsed = !isLeaf && Boolean(collapsedIds[node.id]);
          const trackable = isLeaf && isSupplementTrackable(node);
          const leafStatus: LessonStatus = trackable ? (statuses[node.id] ?? 'todo') : 'todo';
          const stats = !isLeaf ? computeSpineSupplementStats(node, statuses) : null;
          const isParentComplete =
            !isLeaf && stats !== null && stats.total > 0 && stats.done === stats.required;
          const visibleChildren = children.filter(matchesSupplement);
          const isFilteredOut =
            statusFilter !== 'all' &&
            (isLeaf ? !matchesSupplement(node) : visibleChildren.length === 0);

          return (
            <ChecklistSpineCard
              key={node.id}
              accent="teal"
              title={node.title}
              summary={node.summary}
              weekRange={node.weekRange}
              isLeaf={isLeaf}
              trackable={trackable}
              leafStatus={leafStatus}
              resourceCount={(node.resources ?? []).length}
              stats={stats}
              isParentComplete={isParentComplete}
              isCollapsed={isCollapsed}
              isFilteredOut={isFilteredOut}
              onOpen={() => openSupplement(node.id)}
              onToggleCollapse={() => toggleCollapsed(node.id)}
              onToggleDone={() => onToggleDone(node.id)}
            >
              {visibleChildren.length === 0 ? (
                <p className="px-4 py-3 text-xs text-[var(--text-muted)]">
                  No child supplements match the current filter.
                </p>
              ) : (
                <ul className="divide-y divide-[var(--border-subtle)]">
                  {visibleChildren.map((child) => renderSupplementRow(child, false))}
                </ul>
              )}
            </ChecklistSpineCard>
          );
        }

        const { chapter } = entry;
        const stats = computeChapterStats(chapter, statuses);
        const isLeaf = isLeafChapter(chapter);
        const isParentComplete = !isLeaf && stats.total > 0 && stats.done === stats.required;
        const isCollapsed = !isLeaf && Boolean(collapsedIds[chapter.id]);
        const leafStatus: LessonStatus = statuses[chapter.id] ?? 'todo';
        const leafMatchesFilter =
          statusFilter === 'all' || leafStatus === statusFilter;

        const visibleLessons = chapter.lessons.filter((lesson) => {
          const st = statuses[lesson.id] ?? 'todo';
          const lessonMatches = statusFilter === 'all' || st === statusFilter;
          const childMatches = (lesson.supplements ?? []).some(matchesSupplement);
          return lessonMatches || childMatches;
        });
        const visibleChapterSupplements = (chapter.supplements ?? []).filter(matchesSupplement);
        const isFilteredOut =
          statusFilter !== 'all' &&
          (isLeaf
            ? !leafMatchesFilter
            : visibleLessons.length === 0 && visibleChapterSupplements.length === 0);

        return (
          <ChecklistSpineCard
            key={chapter.id}
            accent="amber"
            title={chapter.title}
            summary={chapter.description}
            weekRange={chapter.weekRange}
            isLeaf={isLeaf}
            trackable={isLeaf}
            leafStatus={leafStatus}
            resourceCount={(chapter.resources ?? []).length}
            stats={stats}
            isParentComplete={isParentComplete}
            isCollapsed={isCollapsed}
            isFilteredOut={isFilteredOut}
            tagsTestId="checklist-chapter-tags"
            onOpen={onSelectChapter ? () => onSelectChapter(chapter) : undefined}
            onToggleCollapse={() => toggleCollapsed(chapter.id)}
            onToggleDone={() => onToggleDone(chapter.id)}
          >
            {visibleLessons.length === 0 && visibleChapterSupplements.length === 0 ? (
              <p className="px-4 py-3 text-xs text-[var(--text-muted)]">
                No lessons match the current filter in this chapter.
              </p>
            ) : (
              <ul className="divide-y divide-[var(--border-subtle)]">
                {visibleLessons.flatMap((lesson) => {
                  const status = statuses[lesson.id] ?? 'todo';
                  const visibleChildSupplements = (lesson.supplements ?? []).filter(
                    matchesSupplement
                  );
                  const lessonRow = (
                    <li
                      key={lesson.id}
                      className="flex items-center justify-between gap-3 px-4 py-3 transition-colors hover:bg-[var(--surface-hover)]"
                    >
                      <div className="flex min-w-0 flex-1 items-center gap-3">
                        <button
                          type="button"
                          onClick={() => onToggleDone(lesson.id)}
                          aria-label={`Toggle done for ${lesson.title}`}
                          className={`${TOUCH_TARGET_44_CLASS} shrink-0 text-[var(--text-muted)] transition-colors hover:text-[var(--accent-done)]`}
                        >
                          <ItemStatusIcon status={status} size="md" />
                        </button>

                        <button
                          type="button"
                          onClick={() => onSelectLesson(lesson.id)}
                          className="min-w-0 flex-1 text-left"
                        >
                          <div className="flex flex-wrap items-center gap-2">
                            <span
                              className={`break-words [overflow-wrap:anywhere] text-sm font-medium ${
                                status === 'done' || status === 'skipped'
                                  ? 'text-[var(--text-muted)] line-through'
                                  : 'text-[var(--text-primary)]'
                              }`}
                            >
                              {lesson.title}
                            </span>
                            {status === 'learning' && <ItemStatusBadge status="learning" />}
                            {status === 'skipped' && <ItemStatusBadge status="skipped" />}
                          </div>
                          <div className="truncate text-xs text-[var(--text-muted)]">
                            {lesson.summary}
                          </div>
                        </button>
                      </div>

                      <div className="flex shrink-0 items-center gap-2">
                        <span className="hidden rounded border border-[var(--tag-peach-border)] bg-[var(--tag-peach-bg)] px-2 py-0.5 text-xs font-medium text-[var(--tag-peach-text)] sm:inline">
                          {formatMaterialCount(lesson.resources.length)}
                        </span>
                      </div>
                    </li>
                  );
                  return [
                    lessonRow,
                    ...visibleChildSupplements.map((sup) => renderSupplementRow(sup, true)),
                  ];
                })}
                {visibleChapterSupplements.map((sup) => renderSupplementRow(sup, false))}
              </ul>
            )}
          </ChecklistSpineCard>
        );
      })}
    </div>
  );
}
