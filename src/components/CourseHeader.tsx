import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeft,
  Bookmark,
  ChevronLeft,
  Download,
  FileArchive,
  GitFork,
  ListChecks,
  Pencil,
  Save,
  Trash2,
} from 'lucide-react';
import { formatCourseTerm, type CourseTree } from '@/types/course';
import { Button } from '@/components/ui/Button';
import { buttonClass, TOUCH_TARGET_44_CLASS } from '@/components/ui/buttonStyles';
import { DangerButton } from '@/components/ui/DangerButton';

export type CourseViewTab = 'tree' | 'checklist';

interface CourseHeaderProps {
  course: CourseTree;
  bookmarked: boolean;
  activeTab: CourseViewTab;
  onToggleBookmark: () => void;
  onDownloadSvg: () => void;
  onOpenBackup: () => void;
  onOpenExport: () => void;
  onRequestDelete: () => void;
  onChangeTab: (tab: CourseViewTab) => void;
}

const REVEAL_LABEL_CLASS =
  'max-w-0 overflow-hidden whitespace-nowrap text-xs font-medium opacity-0 transition-all duration-300 ease-out group-hover/btn:ml-1.5 group-hover/btn:max-w-[9rem] group-hover/btn:opacity-100 group-focus-visible/btn:ml-1.5 group-focus-visible/btn:max-w-[9rem] group-focus-visible/btn:opacity-100 sm:text-sm';

const EXTRA_ACTION_BUTTON_CLASS = 'group/btn h-8 min-w-8 shrink-0 gap-0! px-2!';

export function CourseHeader({
  course,
  bookmarked,
  activeTab,
  onToggleBookmark,
  onDownloadSvg,
  onOpenBackup,
  onOpenExport,
  onRequestDelete,
  onChangeTab,
}: CourseHeaderProps) {
  const [actionsExpanded, setActionsExpanded] = useState(false);
  const termLabel = formatCourseTerm(course);

  return (
    <section className="overflow-x-clip border-b border-[var(--border-subtle)] bg-[var(--surface-1)]">
      <div className="mx-auto max-w-5xl px-4 pt-5 sm:px-6 sm:pt-7">
        {/* Top Row: Back link + Action buttons */}
        <div className="mb-4 flex flex-nowrap items-center justify-between gap-1 sm:gap-2">
          <Link
            to="/"
            className="link-dotted inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap text-sm font-medium text-[var(--text-secondary)] transition-colors hover:text-[var(--text-primary)]"
          >
            <ArrowLeft className="h-4 w-4" />
            All Courses
          </Link>

          <div className="flex shrink-0 items-center justify-end gap-1 sm:gap-1.5">
            {/* Extra action controls: horizontally reveal to the left of mobile toggle */}
            <div
              id="course-header-extra-actions"
              className={`flex items-center justify-end gap-1 transition-all duration-300 ease-out max-sm:py-1.5 max-sm:-my-1.5 sm:pointer-events-auto sm:visible sm:max-w-none sm:gap-1.5 sm:overflow-visible sm:opacity-100 ${
                actionsExpanded
                  ? 'pointer-events-auto visible max-w-48 overflow-x-clip opacity-100'
                  : 'pointer-events-none invisible max-w-0 overflow-x-clip opacity-0'
              }`}
            >
              <Link
                to={`/course/${course.slug}/edit`}
                title="Edit Course"
                aria-label="Edit Course"
                className={buttonClass({
                  variant: 'secondary',
                  size: 'xs',
                  touchTargetCompact: true,
                  className: EXTRA_ACTION_BUTTON_CLASS,
                })}
              >
                <Pencil className="h-3.5 w-3.5 shrink-0" />
                <span className={`hidden sm:inline ${REVEAL_LABEL_CLASS}`}>Edit Course</span>
              </Link>

              <Button
                variant="secondary"
                size="xs"
                touchTargetCompact
                onClick={onOpenExport}
                title="Export Course"
                aria-label="Export Course"
                className={EXTRA_ACTION_BUTTON_CLASS}
              >
                <FileArchive className="h-3.5 w-3.5 shrink-0" />
                <span className={`hidden sm:inline ${REVEAL_LABEL_CLASS}`}>Export Course</span>
              </Button>

              <Button
                variant="secondary"
                size="xs"
                touchTargetCompact
                onClick={onOpenBackup}
                title="Backup Progress"
                aria-label="Backup Progress"
                className={EXTRA_ACTION_BUTTON_CLASS}
              >
                <Save className="h-3.5 w-3.5 shrink-0" />
                <span className={`hidden sm:inline ${REVEAL_LABEL_CLASS}`}>Backup Progress</span>
              </Button>

              <Button
                variant="primary"
                size="xs"
                touchTargetCompact
                onClick={onDownloadSvg}
                title="Download SVG"
                aria-label="Download SVG"
                className={EXTRA_ACTION_BUTTON_CLASS}
              >
                <Download className="h-3.5 w-3.5 shrink-0" />
                <span className={`hidden sm:inline ${REVEAL_LABEL_CLASS}`}>Download SVG</span>
              </Button>

              <DangerButton
                size="xs"
                touchTargetCompact
                onClick={onRequestDelete}
                title="Delete Course"
                aria-label="Delete Course"
                className={`${EXTRA_ACTION_BUTTON_CLASS} rounded-md`}
              >
                <Trash2 className="h-3.5 w-3.5 shrink-0" />
                <span className={`hidden sm:inline ${REVEAL_LABEL_CLASS}`}>Delete Course</span>
              </DangerButton>
            </div>

            {/* Mobile / tight layout collapse/expand toggle */}
            <Button
              variant="secondary"
              size="xs"
              touchTarget44
              onClick={() => setActionsExpanded((prev) => !prev)}
              aria-expanded={actionsExpanded}
              aria-controls="course-header-extra-actions"
              aria-label={actionsExpanded ? 'Collapse course actions' : 'Expand course actions'}
              title={actionsExpanded ? 'Collapse course actions' : 'Expand course actions'}
              className="h-8 w-8 shrink-0 px-0! py-0! sm:hidden"
            >
              <ChevronLeft
                className={`h-4 w-4 transition-transform duration-300 ease-out ${
                  actionsExpanded ? 'rotate-180' : ''
                }`}
              />
            </Button>

            {/* Bookmark icon button (always visible on desktop; slides away when mobile tray expands) */}
            <div
              inert={actionsExpanded || undefined}
              aria-hidden={actionsExpanded || undefined}
              className={`shrink-0 transition-all duration-300 ease-out max-sm:overflow-x-clip sm:w-8 sm:opacity-100 sm:visible sm:pointer-events-auto sm:ml-0 ${
                actionsExpanded
                  ? 'max-sm:w-0 max-sm:-ml-1 max-sm:opacity-0 max-sm:pointer-events-none max-sm:invisible'
                  : 'max-sm:w-8 max-sm:opacity-100'
              }`}
            >
              <button
                type="button"
                onClick={onToggleBookmark}
                title={bookmarked ? 'Remove from bookmarks' : 'Bookmark course'}
                aria-label={bookmarked ? 'Remove from bookmarks' : 'Bookmark course'}
                className={`${TOUCH_TARGET_44_CLASS} inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md border transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--border-focus)] focus-visible:ring-offset-2 ${
                  bookmarked
                    ? 'border-[var(--recommended-border)] bg-[var(--accent-purple-soft-bg)] text-[var(--accent-purple)]'
                    : 'border-[var(--border-strong)] bg-[var(--surface-2)] text-[var(--text-secondary)] hover:bg-[var(--surface-hover)] hover:text-[var(--text-primary)]'
                }`}
              >
                <Bookmark className="h-4 w-4" fill={bookmarked ? 'currentColor' : 'none'} />
              </button>
            </div>
          </div>
        </div>

        {/* Course Title & Metadata */}
        <div className="mb-5">
          <div className="mb-1.5 flex flex-wrap items-center gap-2 text-xs font-medium text-[var(--text-muted)]">
            <span className="rounded bg-[var(--solid-bg)] px-2 py-0.5 font-mono font-semibold text-[var(--solid-text)]">
              {course.code}
            </span>
            <span className="rounded bg-[var(--surface-warm-muted)] px-2 py-0.5 text-[var(--text-secondary)]">
              {course.department}
            </span>
            {termLabel && (
              <>
                <span>·</span>
                <span>{termLabel}</span>
              </>
            )}
            {course.credits && (
              <>
                <span>·</span>
                <span>
                  {course.credits} {course.credits === 1 ? 'Credit' : 'Credits'}
                </span>
              </>
            )}
          </div>
          <h1 className="mb-1.5 text-2xl font-bold tracking-tight text-[var(--text-primary)] sm:text-5xl">
            {course.title}
          </h1>
          <p className="max-w-3xl text-sm text-[var(--text-secondary)] sm:text-base">
            {course.description}
          </p>
        </div>

        {/* Sub-navigation Tabs */}
        <div className="flex items-center gap-6" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'tree'}
            onClick={() => onChangeTab('tree')}
            className={`inline-flex items-center gap-1.5 border-b-2 pb-3 text-sm font-medium transition-colors ${
              activeTab === 'tree'
                ? 'border-[var(--accent-purple)] text-[var(--text-primary)]'
                : 'border-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            <GitFork className="h-4 w-4" />
            Course Tree
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'checklist'}
            onClick={() => onChangeTab('checklist')}
            className={`inline-flex items-center gap-1.5 border-b-2 pb-3 text-sm font-medium transition-colors ${
              activeTab === 'checklist'
                ? 'border-[var(--accent-purple)] text-[var(--text-primary)]'
                : 'border-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            <ListChecks className="h-4 w-4" />
            Syllabus Checklist
          </button>
        </div>
      </div>
    </section>
  );
}
