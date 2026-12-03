import {
  memo,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type MouseEvent,
  type RefObject,
  type SyntheticEvent,
  type TouchEvent,
} from 'react';
import { ZoomIn, ZoomOut, RotateCcw, Maximize2 } from 'lucide-react';
import { isLeafChapter, isSupplementTrackable } from '@/lib/courseItems';
import { ROADMAP_COLORS } from '@/lib/theme';
import {
  NODE_LINE_HEIGHT,
  type LayoutEdge,
  type PositionedChapterNode,
  type PositionedLessonNode,
  type PositionedSupplement,
  type TreeLayout,
} from '@/lib/layoutTree';
import type { Chapter, LessonStatus, SpineSupplement } from '@/types/course';
import { Button } from '@/components/ui/Button';
import {
  computeChapterStats,
  computeSpineSupplementStats,
  type ProgressStats,
} from '@/store/useProgressStore';

export type StatusFilter = 'all' | 'todo' | 'learning' | 'done' | 'skipped';

export interface NodeAnchorRect {
  left: number;
  top: number;
  width: number;
  height: number;
}

interface CourseTreeCanvasProps {
  layout: TreeLayout;
  statuses: Record<string, LessonStatus>;
  activeLessonId?: string | null;
  activeChapterId?: string | null;
  activeSupplementId?: string | null;
  statusFilter?: StatusFilter;
  framed?: boolean;
  svgRef?: RefObject<SVGSVGElement | null>;
  onSelectLesson: (lessonId: string) => void;
  onSelectChapter?: (chapter: Chapter) => void;
  onSelectSupplement?: (nodeId: string) => void;
  onQuickToggleDone: (lessonId: string) => void;
  onContextMenuLesson: (lessonId: string, anchor: NodeAnchorRect) => void;
  onHoverLesson?: (lessonId: string, anchor: NodeAnchorRect) => void;
  onLeaveLesson?: (lessonId: string) => void;
}

function getStatusClass(status: LessonStatus): string {
  if (status === 'done') return 'node-done';
  if (status === 'learning') return 'node-learning';
  if (status === 'skipped') return 'node-skipped';
  return '';
}

function renderStatusCornerBadge(status: LessonStatus, x: number, y: number) {
  if (status === 'todo') return null;

  if (status === 'done') {
    return (
      <g data-status-badge="done" transform={`translate(${x}, ${y})`}>
        <circle
          cx={8}
          cy={8}
          r={9}
          fill={ROADMAP_COLORS.statusDoneBadgeFill}
          stroke={ROADMAP_COLORS.badgeInk}
          strokeWidth={1.5}
        />
        <path
          d="M 4.5 8.2 L 7 10.6 L 11.6 5.6"
          fill="none"
          stroke={ROADMAP_COLORS.badgeInk}
          strokeWidth={2}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </g>
    );
  }

  if (status === 'learning') {
    return (
      <g data-status-badge="learning" transform={`translate(${x}, ${y})`}>
        <circle
          cx={8}
          cy={8}
          r={8}
          fill={ROADMAP_COLORS.statusLearningBadgeFill}
          stroke={ROADMAP_COLORS.badgeInk}
          strokeWidth={1.5}
        />
        <circle cx={8} cy={8} r={3} fill={ROADMAP_COLORS.badgeInk} />
      </g>
    );
  }

  return (
    <g data-status-badge="skipped" transform={`translate(${x}, ${y})`}>
      <circle
        cx={8}
        cy={8}
        r={8}
        fill={ROADMAP_COLORS.statusSkippedFill}
        stroke={ROADMAP_COLORS.badgeInk}
        strokeWidth={1.5}
      />
      <line
        x1={4.5}
        y1={8}
        x2={11.5}
        y2={8}
        stroke={ROADMAP_COLORS.badgeInk}
        strokeWidth={2}
        strokeLinecap="round"
      />
    </g>
  );
}

function renderContainerProgressBadge(
  stats: ProgressStats,
  nodeX: number,
  nodeY: number,
  nodeWidth: number
) {
  const allSkipped = stats.required === 0 && stats.skipped > 0;
  const allDone = !allSkipped && stats.required > 0 && stats.done === stats.required;
  const badgeText = `${stats.done}/${stats.required}`;
  const badgeFill = allSkipped
    ? ROADMAP_COLORS.statusSkippedFill
    : allDone
      ? ROADMAP_COLORS.statusDoneBadgeFill
      : ROADMAP_COLORS.statusDefaultBadgeFill;
  const badgeWidth = Math.max(36, badgeText.length * 8 + 14);

  return (
    <g transform={`translate(${nodeX + nodeWidth - badgeWidth + 8}, ${nodeY - 10})`}>
      <rect
        width={badgeWidth}
        height={20}
        rx={10}
        fill={badgeFill}
        stroke={ROADMAP_COLORS.badgeInk}
        strokeWidth={1.5}
      />
      <text
        x={badgeWidth / 2}
        y={14}
        textAnchor="middle"
        fill={ROADMAP_COLORS.badgeInk}
        fontSize={11}
        fontWeight={700}
        fontFamily="ui-sans-serif, system-ui, sans-serif"
      >
        {badgeText}
      </text>
    </g>
  );
}

const MOBILE_BREAKPOINT_PX = 640;
const MIN_ZOOM = 0.5;
const MAX_ZOOM = 2.5;

function computeWrapperWidthForZoom(layoutWidth: number, targetZoom: number, cw: number): number {
  const minW = Math.round(Math.min(layoutWidth, MOBILE_BREAKPOINT_PX) * targetZoom);
  const maxW = Math.round(layoutWidth * targetZoom);
  const pctW = Math.round(cw * targetZoom);
  return Math.max(minW, Math.min(maxW, pctW));
}

function computeCenteredPanX(layoutWidth: number, targetZoom: number, cw: number): number {
  const sw = computeWrapperWidthForZoom(layoutWidth, targetZoom, cw);
  if (cw > 0 && sw > cw) {
    return -Math.round((sw - cw) / 2);
  }
  return 0;
}

function computeFitZoom(layoutWidth: number, cw: number): number {
  if (cw > 0 && cw < layoutWidth) {
    return Math.max(MIN_ZOOM, Math.min(1, Number(((cw - 16) / layoutWidth).toFixed(2))));
  }
  return 1;
}

function getAnchorFromElement(el: SVGGElement): NodeAnchorRect {
  const rect = el.getBoundingClientRect();
  return {
    left: rect.left,
    top: rect.top,
    width: rect.width,
    height: rect.height,
  };
}

const EdgesLayer = memo(function EdgesLayer({ edges }: { edges: LayoutEdge[] }) {
  return (
    <g fill="none">
      {edges.map((edge) => (
        <path
          key={edge.id}
          d={edge.d}
          stroke="var(--svg-edge-color)"
          strokeWidth={3.5}
          strokeDasharray={edge.kind === 'branch' ? '0.8 8' : undefined}
          strokeLinecap="round"
        />
      ))}
    </g>
  );
});

interface ChapterNodeProps {
  node: PositionedChapterNode;
  isLeaf: boolean;
  stats: ProgressStats;
  chapterStatus: LessonStatus;
  isSelected: boolean;
  isPrereqHighlighted: boolean;
  isDimmed: boolean;
  onSelectChapter: (chapter: Chapter) => void;
  onQuickToggleDone: (lessonId: string) => void;
  onContextMenuLesson: (lessonId: string, anchor: NodeAnchorRect) => void;
  onHoverStart: (id: string) => void;
  onHoverEnd: (id: string) => void;
}

const ChapterNode = memo(function ChapterNode({
  node,
  isLeaf,
  stats,
  chapterStatus,
  isSelected,
  isPrereqHighlighted,
  isDimmed,
  onSelectChapter,
  onQuickToggleDone,
  onContextMenuLesson,
  onHoverStart,
  onHoverEnd,
}: ChapterNodeProps) {
  const statusClass = isLeaf ? getStatusClass(chapterStatus) : '';

  const openContextMenu = (e: SyntheticEvent<SVGGElement>) => {
    e.preventDefault();
    onContextMenuLesson(node.id, getAnchorFromElement(e.currentTarget));
  };

  return (
    <g
      data-node-id={node.id}
      data-node-kind="chapter"
      data-leaf-chapter={isLeaf ? 'true' : undefined}
      data-status={isLeaf ? chapterStatus : undefined}
      className={[
        statusClass,
        isSelected || isPrereqHighlighted ? 'node-highlighted' : '',
      ]
        .filter(Boolean)
        .join(' ')}
      style={{ opacity: isDimmed ? 0.3 : 1 }}
      role="button"
      tabIndex={0}
      aria-label={
        isLeaf
          ? `Chapter ${node.chapter.title}, status ${chapterStatus}`
          : `Chapter ${node.chapter.title}, ${stats.done} of ${stats.required} required lessons done`
      }
      onClick={(e) => {
        if (isLeaf && e.shiftKey) {
          e.preventDefault();
          onQuickToggleDone(node.chapter.id);
          return;
        }
        onSelectChapter(node.chapter);
      }}
      onContextMenu={(e) => {
        if (isLeaf) {
          openContextMenu(e);
        }
      }}
      onMouseEnter={() => onHoverStart(node.id)}
      onMouseLeave={() => onHoverEnd(node.id)}
      onKeyDown={(e) => {
        if (isLeaf && e.shiftKey && (e.key === 'Enter' || e.key === ' ')) {
          e.preventDefault();
          onQuickToggleDone(node.id);
        } else if (
          isLeaf &&
          (e.key === 'm' || e.key === 'M' || (e.shiftKey && e.key === 'F10'))
        ) {
          openContextMenu(e);
        } else if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onSelectChapter(node.chapter);
        }
      }}
    >
      <rect
        className="node-rect transition-colors duration-100"
        x={node.x}
        y={node.y}
        width={node.width}
        height={node.height}
        rx={5}
        fill="var(--svg-chapter-fill)"
        stroke="var(--svg-node-stroke)"
        strokeWidth={2.7}
      />
      <text
        className="node-label"
        x={node.x + node.width / 2}
        y={
          node.y +
          node.height / 2 +
          6 -
          ((node.lines.length - 1) * NODE_LINE_HEIGHT) / 2
        }
        textAnchor="middle"
        fill={ROADMAP_COLORS.nodeText}
        fontSize={17}
        fontWeight={700}
      >
        {node.lines.map((line, idx) => (
          <tspan
            key={idx}
            x={node.x + node.width / 2}
            dy={idx === 0 ? 0 : NODE_LINE_HEIGHT}
          >
            {line}
          </tspan>
        ))}
      </text>

      {isLeaf
        ? renderStatusCornerBadge(
            chapterStatus,
            node.x + node.width - 10,
            node.y - 8
          )
        : renderContainerProgressBadge(stats, node.x, node.y, node.width)}
    </g>
  );
});

interface LessonNodeProps {
  node: PositionedLessonNode;
  status: LessonStatus;
  isSelected: boolean;
  isPrereqHighlighted: boolean;
  isDimmed: boolean;
  isDragActive: () => boolean;
  onSelectLesson: (lessonId: string) => void;
  onQuickToggleDone: (lessonId: string) => void;
  onContextMenuLesson: (lessonId: string, anchor: NodeAnchorRect) => void;
  onHoverLesson: (lessonId: string, anchor: NodeAnchorRect) => void;
  onLeaveLesson: (lessonId: string) => void;
  onHoverStart: (id: string) => void;
  onHoverEnd: (id: string) => void;
}

const LessonNode = memo(function LessonNode({
  node,
  status,
  isSelected,
  isPrereqHighlighted,
  isDimmed,
  isDragActive,
  onSelectLesson,
  onQuickToggleDone,
  onContextMenuLesson,
  onHoverLesson,
  onLeaveLesson,
  onHoverStart,
  onHoverEnd,
}: LessonNodeProps) {
  const statusClass = getStatusClass(status);

  const openContextMenu = (e: SyntheticEvent<SVGGElement>) => {
    e.preventDefault();
    onContextMenuLesson(node.id, getAnchorFromElement(e.currentTarget));
  };

  return (
    <g
      data-node-id={node.id}
      data-node-kind="lesson"
      data-status={status}
      className={[
        statusClass,
        isSelected || isPrereqHighlighted ? 'node-highlighted' : '',
      ]
        .filter(Boolean)
        .join(' ')}
      style={{ opacity: isDimmed ? 0.3 : 1 }}
      role="button"
      tabIndex={0}
      aria-label={`${node.lesson.title}, status ${status}`}
      onClick={(e) => {
        if (e.shiftKey) {
          e.preventDefault();
          onQuickToggleDone(node.id);
          return;
        }
        onSelectLesson(node.id);
      }}
      onContextMenu={openContextMenu}
      onMouseEnter={(e) => {
        onHoverStart(node.id);
        if (!isDragActive()) {
          onHoverLesson(node.id, getAnchorFromElement(e.currentTarget));
        }
      }}
      onMouseLeave={() => {
        onHoverEnd(node.id);
        onLeaveLesson(node.id);
      }}
      onKeyDown={(e) => {
        if (e.shiftKey && (e.key === 'Enter' || e.key === ' ')) {
          e.preventDefault();
          onQuickToggleDone(node.id);
        } else if (
          e.key === 'm' ||
          e.key === 'M' ||
          (e.shiftKey && e.key === 'F10')
        ) {
          openContextMenu(e);
        } else if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onSelectLesson(node.id);
        }
      }}
    >
      <rect
        className="node-rect transition-colors duration-100"
        x={node.x}
        y={node.y}
        width={node.width}
        height={node.height}
        rx={5}
        fill="var(--svg-lesson-fill)"
        stroke="var(--svg-node-stroke)"
        strokeWidth={2.7}
      />
      <text
        className="node-label"
        x={node.x + node.width / 2}
        y={
          node.y +
          node.height / 2 +
          6 -
          ((node.lines.length - 1) * NODE_LINE_HEIGHT) / 2
        }
        textAnchor="middle"
        fill={ROADMAP_COLORS.nodeText}
        fontSize={16.5}
        fontWeight={400}
      >
        {node.lines.map((line, idx) => (
          <tspan
            key={idx}
            x={node.x + node.width / 2}
            dy={idx === 0 ? 0 : NODE_LINE_HEIGHT}
          >
            {line}
          </tspan>
        ))}
      </text>

      {renderStatusCornerBadge(status, node.x + node.width - 10, node.y - 8)}
    </g>
  );
});

interface SupplementNodeProps {
  node: PositionedSupplement;
  isSpineParent: boolean;
  trackable: boolean;
  isLeafTrackable: boolean;
  status: LessonStatus;
  spineStats: ProgressStats | null;
  isSelected: boolean;
  isPrereqHighlighted: boolean;
  isDimmed: boolean;
  isDragActive: () => boolean;
  onSelectSupplement: (nodeId: string) => void;
  onQuickToggleDone: (lessonId: string) => void;
  onContextMenuLesson: (lessonId: string, anchor: NodeAnchorRect) => void;
  onHoverLesson: (lessonId: string, anchor: NodeAnchorRect) => void;
  onLeaveLesson: (lessonId: string) => void;
  onHoverStart: (id: string) => void;
  onHoverEnd: (id: string) => void;
}

const SupplementNode = memo(function SupplementNode({
  node,
  isSpineParent,
  trackable,
  isLeafTrackable,
  status,
  spineStats,
  isSelected,
  isPrereqHighlighted,
  isDimmed,
  isDragActive,
  onSelectSupplement,
  onQuickToggleDone,
  onContextMenuLesson,
  onHoverLesson,
  onLeaveLesson,
  onHoverStart,
  onHoverEnd,
}: SupplementNodeProps) {
  const statusClass = isLeafTrackable ? getStatusClass(status) : '';

  const openContextMenu = (e: SyntheticEvent<SVGGElement>) => {
    e.preventDefault();
    onContextMenuLesson(node.id, getAnchorFromElement(e.currentTarget));
  };

  return (
    <g
      data-node-id={node.id}
      data-node-kind="supplement"
      data-node-placement={node.placement}
      data-status={isLeafTrackable ? status : 'info'}
      className={[
        statusClass,
        isSelected || isPrereqHighlighted ? 'node-highlighted' : '',
      ]
        .filter(Boolean)
        .join(' ')}
      style={{ opacity: isDimmed ? 0.3 : 1 }}
      role="button"
      tabIndex={0}
      aria-label={
        isLeafTrackable
          ? `${node.node.title}, supplement, status ${status}`
          : `${node.node.title}, supplement`
      }
      onClick={(e) => {
        if (isLeafTrackable && e.shiftKey) {
          e.preventDefault();
          onQuickToggleDone(node.id);
          return;
        }
        onSelectSupplement(node.id);
      }}
      onContextMenu={(e) => {
        if (!isLeafTrackable) return;
        openContextMenu(e);
      }}
      onMouseEnter={(e) => {
        onHoverStart(node.id);
        if (isLeafTrackable && !isDragActive()) {
          onHoverLesson(node.id, getAnchorFromElement(e.currentTarget));
        }
      }}
      onMouseLeave={() => {
        onHoverEnd(node.id);
        if (isLeafTrackable) {
          onLeaveLesson(node.id);
        }
      }}
      onKeyDown={(e) => {
        if (isLeafTrackable && e.shiftKey && (e.key === 'Enter' || e.key === ' ')) {
          e.preventDefault();
          onQuickToggleDone(node.id);
        } else if (
          isLeafTrackable &&
          (e.key === 'm' || e.key === 'M' || (e.shiftKey && e.key === 'F10'))
        ) {
          openContextMenu(e);
        } else if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onSelectSupplement(node.id);
        }
      }}
    >
      <rect
        className="node-rect transition-colors duration-100"
        x={node.x}
        y={node.y}
        width={node.width}
        height={node.height}
        rx={5}
        fill="var(--svg-supplement-fill)"
        stroke="var(--svg-node-stroke)"
        strokeWidth={2.7}
        strokeDasharray={trackable ? undefined : '6 3'}
      />
      <text
        className="node-label"
        x={node.x + node.width / 2}
        y={
          node.y +
          node.height / 2 +
          6 -
          ((node.lines.length - 1) * NODE_LINE_HEIGHT) / 2
        }
        textAnchor="middle"
        fill={ROADMAP_COLORS.nodeText}
        fontSize={node.placement === 'spine' ? 17 : 16.5}
        fontWeight={node.placement === 'spine' ? 700 : 500}
      >
        {node.lines.map((line, idx) => (
          <tspan
            key={idx}
            x={node.x + node.width / 2}
            dy={idx === 0 ? 0 : NODE_LINE_HEIGHT}
          >
            {line}
          </tspan>
        ))}
      </text>

      {isLeafTrackable &&
        renderStatusCornerBadge(status, node.x + node.width - 10, node.y - 8)}

      {isSpineParent &&
        spineStats &&
        spineStats.total > 0 &&
        renderContainerProgressBadge(spineStats, node.x, node.y, node.width)}
    </g>
  );
});

interface CourseTreeSvgProps {
  layout: TreeLayout;
  statuses: Record<string, LessonStatus>;
  activeLessonId?: string | null;
  activeChapterId?: string | null;
  activeSupplementId?: string | null;
  statusFilter: StatusFilter;
  svgRef?: RefObject<SVGSVGElement | null>;
  chapterStatsMap: Map<string, ProgressStats>;
  spineStatsMap: Map<string, ProgressStats>;
  prereqsByItemId: Map<string, ReadonlySet<string>>;
  isDragActive: () => boolean;
  onSelectLesson: (lessonId: string) => void;
  onSelectChapter: (chapter: Chapter) => void;
  onSelectSupplement: (nodeId: string) => void;
  onQuickToggleDone: (lessonId: string) => void;
  onContextMenuLesson: (lessonId: string, anchor: NodeAnchorRect) => void;
  onHoverLesson: (lessonId: string, anchor: NodeAnchorRect) => void;
  onLeaveLesson: (lessonId: string) => void;
}

const EMPTY_STATS: ProgressStats = {
  total: 0,
  required: 0,
  done: 0,
  learning: 0,
  skipped: 0,
  todo: 0,
  percentDone: 0,
};

const MemoizedTreeSvg = memo(function CourseTreeSvg({
  layout,
  statuses,
  activeLessonId,
  activeChapterId,
  activeSupplementId,
  statusFilter,
  svgRef,
  chapterStatsMap,
  spineStatsMap,
  prereqsByItemId,
  isDragActive,
  onSelectLesson,
  onSelectChapter,
  onSelectSupplement,
  onQuickToggleDone,
  onContextMenuLesson,
  onHoverLesson,
  onLeaveLesson,
}: CourseTreeSvgProps) {
  const [hoveredPrereqSourceId, setHoveredPrereqSourceId] = useState<string | null>(null);

  const hoveredPrereqs = useMemo(
    () => (hoveredPrereqSourceId ? prereqsByItemId.get(hoveredPrereqSourceId) : undefined),
    [hoveredPrereqSourceId, prereqsByItemId]
  );

  const handlePrereqHoverStart = useCallback(
    (id: string) => {
      if (prereqsByItemId.has(id)) {
        setHoveredPrereqSourceId(id);
      }
    },
    [prereqsByItemId]
  );

  const handlePrereqHoverEnd = useCallback((id: string) => {
    setHoveredPrereqSourceId((prev) => (prev === id ? null : prev));
  }, []);

  return (
    <svg
      ref={svgRef}
      viewBox={layout.viewBox}
      className="roadmap-svg font-roadmap block h-auto w-full select-none"
      role="img"
      aria-label="Interactive course tree"
    >
      {/* Edges: solid blue spine + dotted blue curved branches */}
      <EdgesLayer edges={layout.edges} />

      {/* Primary Spine Chapter Nodes (#fdff00) */}
      <g>
        {layout.chapterNodes.map((node) => {
          const isLeaf = isLeafChapter(node.chapter);
          const stats = chapterStatsMap.get(node.id) ?? EMPTY_STATS;
          const chapterStatus: LessonStatus = isLeaf
            ? (statuses[node.id] ?? 'todo')
            : 'todo';
          const isSelected = activeChapterId === node.id;
          const isPrereqHighlighted = hoveredPrereqs?.has(node.id) ?? false;
          const matchesSupplement = (s: { id: string; trackable?: boolean }) =>
            isSupplementTrackable(s) && (statuses[s.id] ?? 'todo') === statusFilter;
          const hasMatchingChild =
            node.chapter.lessons.some(
              (lesson) =>
                (statuses[lesson.id] ?? 'todo') === statusFilter ||
                (lesson.supplements ?? []).some(matchesSupplement)
            ) || (node.chapter.supplements ?? []).some(matchesSupplement);
          const isDimmed =
            statusFilter !== 'all' &&
            (isLeaf ? chapterStatus !== statusFilter : !hasMatchingChild);

          return (
            <ChapterNode
              key={node.id}
              node={node}
              isLeaf={isLeaf}
              stats={stats}
              chapterStatus={chapterStatus}
              isSelected={isSelected}
              isPrereqHighlighted={isPrereqHighlighted}
              isDimmed={isDimmed}
              onSelectChapter={onSelectChapter}
              onQuickToggleDone={onQuickToggleDone}
              onContextMenuLesson={onContextMenuLesson}
              onHoverStart={handlePrereqHoverStart}
              onHoverEnd={handlePrereqHoverEnd}
            />
          );
        })}
      </g>

      {/* Secondary Branch Sub-Lesson Nodes (#ffe599) */}
      <g>
        {layout.lessonNodes.map((node) => {
          const status: LessonStatus = statuses[node.id] ?? 'todo';
          const isSelected = activeLessonId === node.id;
          const isPrereqHighlighted = hoveredPrereqs?.has(node.id) ?? false;
          const isDimmed = statusFilter !== 'all' && status !== statusFilter;

          return (
            <LessonNode
              key={node.id}
              node={node}
              status={status}
              isSelected={isSelected}
              isPrereqHighlighted={isPrereqHighlighted}
              isDimmed={isDimmed}
              isDragActive={isDragActive}
              onSelectLesson={onSelectLesson}
              onQuickToggleDone={onQuickToggleDone}
              onContextMenuLesson={onContextMenuLesson}
              onHoverLesson={onHoverLesson}
              onLeaveLesson={onLeaveLesson}
              onHoverStart={handlePrereqHoverStart}
              onHoverEnd={handlePrereqHoverEnd}
            />
          );
        })}
      </g>

      {/* Supplements (--svg-supplement-fill teal) */}
      <g>
        {layout.supplementNodes.map((node) => {
          const isSpineParent =
            node.placement === 'spine' &&
            'children' in node.node &&
            (node.node.children?.length ?? 0) > 0;
          const trackable = isSupplementTrackable(node.node);
          const isLeafTrackable = !isSpineParent && trackable;
          const status: LessonStatus = isLeafTrackable
            ? (statuses[node.id] ?? 'todo')
            : 'todo';
          const isSelected = activeSupplementId === node.id;
          const isPrereqHighlighted = hoveredPrereqs?.has(node.id) ?? false;
          const isDimmed =
            statusFilter !== 'all' &&
            (isSpineParent
              ? !(
                  (node.node as SpineSupplement).children?.some(
                    (child) =>
                      isSupplementTrackable(child) &&
                      (statuses[child.id] ?? 'todo') === statusFilter
                  ) ?? false
                )
              : !isLeafTrackable || status !== statusFilter);
          const spineStats = isSpineParent ? (spineStatsMap.get(node.id) ?? null) : null;

          return (
            <SupplementNode
              key={node.id}
              node={node}
              isSpineParent={isSpineParent}
              trackable={trackable}
              isLeafTrackable={isLeafTrackable}
              status={status}
              spineStats={spineStats}
              isSelected={isSelected}
              isPrereqHighlighted={isPrereqHighlighted}
              isDimmed={isDimmed}
              isDragActive={isDragActive}
              onSelectSupplement={onSelectSupplement}
              onQuickToggleDone={onQuickToggleDone}
              onContextMenuLesson={onContextMenuLesson}
              onHoverLesson={onHoverLesson}
              onLeaveLesson={onLeaveLesson}
              onHoverStart={handlePrereqHoverStart}
              onHoverEnd={handlePrereqHoverEnd}
            />
          );
        })}
      </g>
    </svg>
  );
});

export function CourseTreeCanvas({
  layout,
  statuses,
  activeLessonId,
  activeChapterId,
  activeSupplementId,
  statusFilter = 'all',
  framed = true,
  svgRef,
  onSelectLesson,
  onSelectChapter,
  onSelectSupplement,
  onQuickToggleDone,
  onContextMenuLesson,
  onHoverLesson,
  onLeaveLesson,
}: CourseTreeCanvasProps) {
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const [isPinching, setIsPinching] = useState(false);
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const zoomWrapperRef = useRef<HTMLDivElement | null>(null);
  const dragResetTimerRef = useRef<number | null>(null);
  const pinchStateRef = useRef<{
    active: boolean;
    startDist: number;
    startZoom: number;
  }>({
    active: false,
    startDist: 0,
    startZoom: 1,
  });

  const clearDragResetTimer = useCallback(() => {
    if (dragResetTimerRef.current !== null) {
      window.clearTimeout(dragResetTimerRef.current);
      dragResetTimerRef.current = null;
    }
  }, []);

  useEffect(() => () => clearDragResetTimer(), [clearDragResetTimer]);

  const chapterStatsMap = useMemo(
    () =>
      new Map<string, ProgressStats>(
        layout.chapterNodes.map((n) => [n.id, computeChapterStats(n.chapter, statuses)])
      ),
    [layout.chapterNodes, statuses]
  );

  const spineStatsMap = useMemo(() => {
    const map = new Map<string, ProgressStats>();
    for (const node of layout.supplementNodes) {
      if (
        node.placement === 'spine' &&
        'children' in node.node &&
        (node.node.children?.length ?? 0) > 0
      ) {
        map.set(node.id, computeSpineSupplementStats(node.node as SpineSupplement, statuses));
      }
    }
    return map;
  }, [layout.supplementNodes, statuses]);

  const prereqsByItemId = useMemo(() => {
    const map = new Map<string, ReadonlySet<string>>();
    for (const n of layout.lessonNodes) {
      if (n.lesson.prerequisites?.length) {
        map.set(n.id, new Set(n.lesson.prerequisites));
      }
    }
    for (const n of layout.chapterNodes) {
      if (n.chapter.prerequisites?.length) {
        map.set(n.id, new Set(n.chapter.prerequisites));
      }
    }
    for (const n of layout.supplementNodes) {
      if (n.node.prerequisites?.length) {
        map.set(n.id, new Set(n.node.prerequisites));
      }
    }
    return map;
  }, [layout]);

  const callbacksRef = useRef({
    onSelectLesson,
    onSelectChapter,
    onSelectSupplement,
    onQuickToggleDone,
    onContextMenuLesson,
    onHoverLesson,
    onLeaveLesson,
  });
  useLayoutEffect(() => {
    callbacksRef.current = {
      onSelectLesson,
      onSelectChapter,
      onSelectSupplement,
      onQuickToggleDone,
      onContextMenuLesson,
      onHoverLesson,
      onLeaveLesson,
    };
  });

  const stableOnSelectLesson = useCallback((lessonId: string) => {
    callbacksRef.current.onSelectLesson(lessonId);
  }, []);
  const stableOnSelectChapter = useCallback((chapter: Chapter) => {
    callbacksRef.current.onSelectChapter?.(chapter);
  }, []);
  const stableOnSelectSupplement = useCallback((nodeId: string) => {
    callbacksRef.current.onSelectSupplement?.(nodeId);
  }, []);
  const stableOnQuickToggleDone = useCallback((lessonId: string) => {
    callbacksRef.current.onQuickToggleDone(lessonId);
  }, []);
  const stableOnContextMenuLesson = useCallback((lessonId: string, anchor: NodeAnchorRect) => {
    callbacksRef.current.onContextMenuLesson(lessonId, anchor);
  }, []);
  const stableOnHoverLesson = useCallback((lessonId: string, anchor: NodeAnchorRect) => {
    callbacksRef.current.onHoverLesson?.(lessonId, anchor);
  }, []);
  const stableOnLeaveLesson = useCallback((lessonId: string) => {
    callbacksRef.current.onLeaveLesson?.(lessonId);
  }, []);

  const getWrapperWidthForZoom = (targetZoom: number, cw: number) =>
    computeWrapperWidthForZoom(layout.width, targetZoom, cw);

  const getCenteredPanX = (targetZoom = 1) =>
    computeCenteredPanX(layout.width, targetZoom, scrollContainerRef.current?.clientWidth ?? 0);

  const getFitZoom = () =>
    computeFitZoom(layout.width, scrollContainerRef.current?.clientWidth ?? 0);

  const handleFit = () => {
    const fit = getFitZoom();
    setZoom(fit);
    setPan({ x: getCenteredPanX(fit), y: 0 });
  };

  useEffect(() => {
    const cw = scrollContainerRef.current?.clientWidth ?? 0;
    const isMobile = typeof window !== 'undefined' && window.innerWidth < MOBILE_BREAKPOINT_PX;
    if (isMobile) {
      const effectiveCw = cw > 0 ? cw : window.innerWidth;
      const fit = computeFitZoom(layout.width, effectiveCw);
      setZoom(fit);
      setPan({ x: computeCenteredPanX(layout.width, fit, cw), y: 0 });
    } else {
      setZoom(1);
      setPan({ x: computeCenteredPanX(layout.width, 1, cw), y: 0 });
    }
  }, [layout.width]);

  const clampPan = (rawX: number, rawY: number, targetZoom = zoom) => {
    const container = scrollContainerRef.current;
    const content = zoomWrapperRef.current;
    const cw = container?.clientWidth ?? 0;
    const ch = container?.clientHeight ?? 0;

    if (cw <= 0 || ch <= 0) {
      const boundX = Math.round(layout.width * targetZoom);
      const boundY = Math.round(layout.height * targetZoom);
      return {
        x: Math.max(-boundX, Math.min(boundX, rawX)),
        y: Math.max(-boundY, Math.min(boundY, rawY)),
      };
    }

    const sw = content?.offsetWidth || getWrapperWidthForZoom(targetZoom, cw);
    const sh = content?.offsetHeight || Math.round(layout.height * targetZoom);
    const slack = 64;

    const minX = sw > cw ? -(sw - cw) - slack : -Math.round((cw - sw) / 2) - slack;
    const maxX = sw > cw ? slack : Math.round((cw - sw) / 2) + slack;

    const minY = sh > ch ? -(sh - ch) - slack : -slack;
    const maxY = sh > ch ? slack : (ch - sh) + slack;

    return {
      x: Math.max(minX, Math.min(maxX, rawX)),
      y: Math.max(minY, Math.min(maxY, rawY)),
    };
  };

  const applyZoom = (nextZoom: number) => {
    const cw = scrollContainerRef.current?.clientWidth ?? 0;
    const oldSw = getWrapperWidthForZoom(zoom, cw);
    const newSw = getWrapperWidthForZoom(nextZoom, cw);
    const oldCenter = getCenteredPanX(zoom);
    const newCenter = getCenteredPanX(nextZoom);

    setZoom(nextZoom);
    setPan((prev) => {
      const offsetFromCenter = prev.x - oldCenter;
      const scaledOffset = oldSw > 0 ? Math.round(offsetFromCenter * (newSw / oldSw)) : 0;
      return clampPan(newCenter + scaledOffset, prev.y, nextZoom);
    });
  };
  const dragStateRef = useRef<{
    active: boolean;
    startX: number;
    startY: number;
    startPanX: number;
    startPanY: number;
    currentPanX: number;
    currentPanY: number;
    moved: boolean;
  }>({
    active: false,
    startX: 0,
    startY: 0,
    startPanX: 0,
    startPanY: 0,
    currentPanX: 0,
    currentPanY: 0,
    moved: false,
  });

  const isDragActive = useCallback(() => dragStateRef.current.active, []);

  useLayoutEffect(() => {
    if (dragStateRef.current.active && dragStateRef.current.moved && zoomWrapperRef.current) {
      zoomWrapperRef.current.style.transform = `translate(${dragStateRef.current.currentPanX}px, ${dragStateRef.current.currentPanY}px)`;
    }
  });

  const startPanDrag = (clientX: number, clientY: number) => {
    clearDragResetTimer();
    dragStateRef.current = {
      active: true,
      startX: clientX,
      startY: clientY,
      startPanX: pan.x,
      startPanY: pan.y,
      currentPanX: pan.x,
      currentPanY: pan.y,
      moved: false,
    };
    setIsDragging(true);
  };

  const movePanDrag = (clientX: number, clientY: number, preventDefault?: () => void) => {
    const state = dragStateRef.current;
    if (!state.active) return;
    const dx = clientX - state.startX;
    const dy = clientY - state.startY;
    if (!state.moved && Math.hypot(dx, dy) > 5) {
      state.moved = true;
    }
    if (state.moved) {
      preventDefault?.();
      const clamped = clampPan(state.startPanX + dx, state.startPanY + dy);
      state.currentPanX = clamped.x;
      state.currentPanY = clamped.y;
      if (zoomWrapperRef.current) {
        zoomWrapperRef.current.style.transform = `translate(${clamped.x}px, ${clamped.y}px)`;
      }
    }
  };

  const endContainerDrag = () => {
    const state = dragStateRef.current;
    if (!state.active) return;
    const hadMoved = state.moved;
    const finalPanX = state.currentPanX;
    const finalPanY = state.currentPanY;
    state.active = false;
    setIsDragging(false);
    if (hadMoved) {
      setPan({ x: finalPanX, y: finalPanY });
      clearDragResetTimer();
      dragResetTimerRef.current = window.setTimeout(() => {
        dragStateRef.current.moved = false;
        dragResetTimerRef.current = null;
      }, 50);
    }
  };

  const handleContainerMouseDown = (e: MouseEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    startPanDrag(e.clientX, e.clientY);
  };

  const handleContainerMouseMove = (e: MouseEvent<HTMLDivElement>) => {
    movePanDrag(e.clientX, e.clientY, () => e.preventDefault());
  };

  const handleContainerTouchStart = (e: TouchEvent<HTMLDivElement>) => {
    if (e.touches.length === 2) {
      if (dragStateRef.current.active) {
        const hadMoved = dragStateRef.current.moved;
        const committedX = dragStateRef.current.currentPanX;
        const committedY = dragStateRef.current.currentPanY;
        dragStateRef.current.active = false;
        dragStateRef.current.moved = false;
        setIsDragging(false);
        clearDragResetTimer();
        if (hadMoved) {
          setPan({ x: committedX, y: committedY });
        }
      }
      const t1 = e.touches[0];
      const t2 = e.touches[1];
      const dist = Math.hypot(t2.clientX - t1.clientX, t2.clientY - t1.clientY);
      if (dist > 0) {
        pinchStateRef.current = {
          active: true,
          startDist: dist,
          startZoom: zoom,
        };
        setIsPinching(true);
      }
      return;
    }
    if (e.touches.length !== 1) return;
    pinchStateRef.current.active = false;
    const touch = e.touches[0];
    startPanDrag(touch.clientX, touch.clientY);
  };

  const handleContainerTouchMove = (e: TouchEvent<HTMLDivElement>) => {
    if (e.touches.length === 2 && pinchStateRef.current.active) {
      const t1 = e.touches[0];
      const t2 = e.touches[1];
      const dist = Math.hypot(t2.clientX - t1.clientX, t2.clientY - t1.clientY);
      if (pinchStateRef.current.startDist > 0 && dist > 0) {
        const ratio = dist / pinchStateRef.current.startDist;
        const nextZoom = Math.max(
          MIN_ZOOM,
          Math.min(MAX_ZOOM, Number((pinchStateRef.current.startZoom * ratio).toFixed(2)))
        );
        applyZoom(nextZoom);
      }
      return;
    }
    if (e.touches.length !== 1) return;
    const touch = e.touches[0];
    movePanDrag(touch.clientX, touch.clientY);
  };

  const handleContainerTouchEnd = (e: TouchEvent<HTMLDivElement>) => {
    if (e.touches.length < 2) {
      pinchStateRef.current.active = false;
      setIsPinching(false);
    }
    if (e.touches.length === 0) {
      endContainerDrag();
    }
  };

  const handleContainerClickCapture = (e: MouseEvent<HTMLDivElement>) => {
    if (dragStateRef.current.moved) {
      clearDragResetTimer();
      dragStateRef.current.moved = false;
      e.stopPropagation();
      e.preventDefault();
    }
  };

  return (
    <div className="relative w-full">
      {/* Top toolbar: interaction hint on left (lg+) + zoom controls on right */}
      <div className="mb-2 flex items-center justify-between gap-2">
        <span className="hidden text-xs text-[var(--text-muted)] lg:inline">
          Click to study · Right-click or{' '}
          <kbd className="rounded border border-[var(--border-subtle)] bg-[var(--surface-warm-muted)] px-1 text-[var(--text-secondary)]">
            Shift+Click
          </kbd>{' '}
          to mark
        </span>
        <div className="ml-auto flex items-center gap-1 max-sm:gap-2">
          <Button
            variant="secondary"
            size="xs"
            touchTarget44
            disabled={zoom <= MIN_ZOOM}
            onClick={() => applyZoom(Math.max(MIN_ZOOM, Number((zoom - 0.1).toFixed(2))))}
            className="h-7 w-7 px-0! py-0! disabled:opacity-40!"
            title="Zoom out"
            aria-label="Zoom out"
          >
            <ZoomOut className="h-3.5 w-3.5" />
          </Button>
          <Button
            variant="secondary"
            size="xs"
            touchTarget44
            onClick={handleFit}
            className="h-7 gap-1 px-2 py-0! sm:hidden"
            title="Fit tree to screen"
            aria-label="Fit tree to screen"
          >
            <Maximize2 className="h-3 w-3" />
            Fit
          </Button>
          <Button
            variant="secondary"
            size="xs"
            touchTarget44
            onClick={() => {
              setZoom(1);
              setPan({ x: getCenteredPanX(1), y: 0 });
            }}
            className="h-7 gap-1 px-2 py-0!"
            title="Reset zoom"
            aria-label="Reset zoom"
          >
            <RotateCcw className="h-3 w-3" />
            {Math.round(zoom * 100)}%
          </Button>
          <Button
            variant="secondary"
            size="xs"
            touchTarget44
            disabled={zoom >= MAX_ZOOM}
            onClick={() => applyZoom(Math.min(MAX_ZOOM, Number((zoom + 0.1).toFixed(2))))}
            className="h-7 w-7 px-0! py-0! disabled:opacity-40!"
            title="Zoom in"
            aria-label="Zoom in"
          >
            <ZoomIn className="h-3.5 w-3.5" />
          </Button>
        </div>
      </div>

      <div
        ref={scrollContainerRef}
        data-testid="tree-scroll-container"
        onMouseDown={handleContainerMouseDown}
        onMouseMove={handleContainerMouseMove}
        onMouseUp={endContainerDrag}
        onMouseLeave={endContainerDrag}
        onTouchStart={handleContainerTouchStart}
        onTouchMove={handleContainerTouchMove}
        onTouchEnd={handleContainerTouchEnd}
        onTouchCancel={handleContainerTouchEnd}
        onClickCapture={handleContainerClickCapture}
        className={`w-full touch-none overflow-hidden pb-8 ${
          isDragging ? 'cursor-grabbing select-none' : 'cursor-grab'
        } ${framed ? 'roadmap-canvas-frame p-2 sm:p-4' : ''}`}
      >
        <div
          ref={zoomWrapperRef}
          className={`mx-auto ${isPinching || isDragging ? '' : 'transition-[width,max-width,min-width,transform] duration-200 ease-out'}`}
          style={{
            width: `${Math.round(zoom * 100)}%`,
            minWidth: `${Math.round(Math.min(layout.width, MOBILE_BREAKPOINT_PX) * zoom)}px`,
            maxWidth: `${Math.round(layout.width * zoom)}px`,
            transform: `translate(${pan.x}px, ${pan.y}px)`,
          }}
        >
          <MemoizedTreeSvg
            layout={layout}
            statuses={statuses}
            activeLessonId={activeLessonId}
            activeChapterId={activeChapterId}
            activeSupplementId={activeSupplementId}
            statusFilter={statusFilter}
            svgRef={svgRef}
            chapterStatsMap={chapterStatsMap}
            spineStatsMap={spineStatsMap}
            prereqsByItemId={prereqsByItemId}
            isDragActive={isDragActive}
            onSelectLesson={stableOnSelectLesson}
            onSelectChapter={stableOnSelectChapter}
            onSelectSupplement={stableOnSelectSupplement}
            onQuickToggleDone={stableOnQuickToggleDone}
            onContextMenuLesson={stableOnContextMenuLesson}
            onHoverLesson={stableOnHoverLesson}
            onLeaveLesson={stableOnLeaveLesson}
          />
        </div>
      </div>
    </div>
  );
}
