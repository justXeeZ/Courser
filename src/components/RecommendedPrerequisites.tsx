import { Ban, CheckCircle2, GitBranch } from 'lucide-react';
import {
  getCourseItemTitle,
  isLeafChapter,
  isSupplementTrackable,
  type CourseItem,
} from '@/lib/courseItems';
import { computeChapterStats, computeSpineSupplementStats } from '@/store/useProgressStore';
import type { LessonStatus } from '@/types/course';

export type PrerequisiteHeaderAccent = 'amber' | 'peach' | 'teal';

const HEADER_ICON_ACCENTS: Record<PrerequisiteHeaderAccent, string> = {
  amber: 'text-[var(--accent-amber)]',
  peach: 'text-[var(--accent-peach)]',
  teal: 'text-[var(--accent-teal)]',
};

const PREREQ_KIND_CLASSES: Record<CourseItem['kind'], string> = {
  chapter:
    'border-[var(--tag-amber-border)] bg-[var(--tag-amber-bg)]/45 text-[var(--text-primary)] hover:bg-[var(--tag-amber-bg)] hover:text-[var(--tag-amber-text)]',
  lesson:
    'border-[var(--tag-peach-border)] bg-[var(--tag-peach-bg)]/45 text-[var(--text-primary)] hover:bg-[var(--tag-peach-bg)] hover:text-[var(--tag-peach-text)]',
  supplement:
    'border-[var(--tag-teal-border)] bg-[var(--tag-teal-bg)]/45 text-[var(--text-primary)] hover:bg-[var(--tag-teal-bg)] hover:text-[var(--tag-teal-text)]',
};

function getPrereqPositionTag(item: CourseItem): string {
  if (item.kind === 'chapter') return `Ch${item.chapter.order}`;
  if (item.kind === 'lesson') {
    const idx = item.chapter.lessons.findIndex((l) => l.id === item.lesson.id);
    const lessonOrder = idx >= 0 ? idx + 1 : 1;
    return `Ch${item.chapter.order} · L${lessonOrder}`;
  }
  return item.positionTag.replaceAll(' / ', ' · ');
}

interface RecommendedPrerequisitesProps {
  items: CourseItem[];
  statuses: Record<string, LessonStatus>;
  headerAccent: PrerequisiteHeaderAccent;
  onSelectItem?: (itemId: string) => void;
}

/**
 * Shared Recommended Prerequisites box used across Chapter, Lesson, and
 * Supplement drawers. Neutral chips take the prerequisite item's own kind
 * accent border and fill on hover, while done/skipped chips keep status tokens.
 */
export function RecommendedPrerequisites({
  items,
  statuses,
  headerAccent,
  onSelectItem,
}: RecommendedPrerequisitesProps) {
  if (items.length === 0) return null;

  return (
    <div className="mb-6 rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-2)] p-3">
      <div className="mb-2 flex items-center gap-1.5 text-xs font-semibold tracking-wide text-[var(--text-secondary)] uppercase">
        <GitBranch className={`h-3.5 w-3.5 ${HEADER_ICON_ACCENTS[headerAccent]}`} />
        Recommended Prerequisites
      </div>
      <div className="flex flex-wrap gap-1.5">
        {items.map((item) => {
          const title = getCourseItemTitle(item);
          const isLeafChapterItem = item.kind === 'chapter' && isLeafChapter(item.chapter);
          const isSpineParentSupplement =
            item.kind === 'supplement' &&
            item.placement === 'spine' &&
            'children' in item.node &&
            (item.node.children?.length ?? 0) > 0;
          const isTrackableSupplement =
            item.kind === 'supplement' &&
            isSupplementTrackable(item.node) &&
            !isSpineParentSupplement;

          const containerStats =
            item.kind === 'chapter' && !isLeafChapterItem
              ? computeChapterStats(item.chapter, statuses)
              : isSpineParentSupplement && 'children' in item.node
                ? computeSpineSupplementStats(item.node, statuses)
                : null;

          const isSkipped =
            item.kind === 'lesson' || isLeafChapterItem || isTrackableSupplement
              ? statuses[item.id] === 'skipped'
              : Boolean(
                  containerStats &&
                    containerStats.total > 0 &&
                    containerStats.skipped === containerStats.total
                );
          const isDone =
            item.kind === 'lesson' || isLeafChapterItem || isTrackableSupplement
              ? statuses[item.id] === 'done'
              : Boolean(
                  containerStats &&
                    containerStats.required > 0 &&
                    containerStats.percentDone === 100
                );

          const chipStateClass = isDone
            ? 'border-[var(--status-done-border)] bg-[var(--status-done-bg)] text-[var(--status-done-text)] hover:opacity-90'
            : isSkipped
              ? 'border-[var(--status-skipped-border)] bg-[var(--status-skipped-bg)] text-[var(--status-skipped-text)] hover:opacity-90'
              : PREREQ_KIND_CLASSES[item.kind];

          const positionTag = getPrereqPositionTag(item);

          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectItem?.(item.id)}
              className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-medium transition-colors ${chipStateClass}`}
            >
              {isDone && <CheckCircle2 className="h-3 w-3 text-[var(--accent-done)]" />}
              {isSkipped && <Ban className="h-3 w-3 text-[var(--status-skipped-text)]" />}
              <span className="font-mono text-[10px] font-semibold opacity-75">
                {positionTag}
              </span>{' '}
              <span>{title}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
