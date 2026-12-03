import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { COURSES } from '@/data/courses';
import { findCourseItem } from '@/lib/courseItems';
import { putFile } from '@/lib/fileStore';
import { CourseItemDrawer } from '@/components/CourseItemDrawer';
import { ProgressProvider } from '@/store/ProgressProvider';
import { saveProgressState } from '@/store/useProgressStore';
import type { CourseTree } from '@/types/course';

describe('CourseItemDrawer', () => {
  const guideCourse = COURSES[0]; // GUIDE101
  const demoCourse = COURSES[1]; // DEMO201
  const ch1 = demoCourse.chapters[0]; // multi-lesson parent chapter
  const leafCh3 = demoCourse.chapters[2]; // leaf chapter

  beforeEach(() => {
    vi.restoreAllMocks();
  });

  // --- Chapters (Parent & Leaf) ---

  it('renders parent chapter details, progress fraction, tabs, and unified Sub-Lessons & Child Supplements lists', () => {
    const onSelectItem = vi.fn();
    const onToggleItemDone = vi.fn();
    const skippedLessonId = ch1.lessons[0].id;

    render(
      <CourseItemDrawer
        course={demoCourse}
        item={findCourseItem(demoCourse, ch1.id)!}
        status="todo"
        statuses={{ [skippedLessonId]: 'skipped' }}
        onChangeStatus={vi.fn()}
        onSelectItem={onSelectItem}
        onToggleItemDone={onToggleItemDone}
        onClose={vi.fn()}
      />
    );

    expect(screen.getByRole('dialog', { name: ch1.title })).toBeInTheDocument();
    const chapterTag = screen.getByTestId('chapter-position-tag');
    expect(chapterTag).toHaveTextContent('Ch1');
    expect(chapterTag).toHaveClass(
      'ml-auto',
      'border-[var(--tag-amber-border)]',
      'bg-[var(--tag-amber-bg)]',
      'text-[var(--tag-amber-text)]'
    );
    expect(screen.getByText('Week 1-3')).toBeInTheDocument();
    expect(screen.getByText(ch1.description)).toBeInTheDocument();
    expect(screen.getByText('0/3')).toBeInTheDocument();
    expect(screen.getByText('1 skipped')).toBeInTheDocument();

    // Parent chapters do not show a status segmented control
    expect(screen.queryByRole('button', { name: /^Learning$/i })).not.toBeInTheDocument();

    expect(screen.getByText('MIT OCW Algorithms Course Homepage')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('tab', { name: 'Notes' }));
    expect(screen.getByText(ch1.notes!)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('tab', { name: 'Materials' }));

    // Sub-lessons and Child Supplements share ChecklistView card & hover tokens
    const subLessonsList = screen.getByRole('heading', { name: /Sub-Lessons \(4\)/i })
      .nextElementSibling as HTMLElement;
    expect(subLessonsList).toHaveClass(
      'divide-[var(--border-subtle)]',
      'border-[var(--border-subtle)]',
      'bg-[var(--surface-1)]'
    );
    expect(subLessonsList.querySelector('li')).toHaveClass('hover:bg-[var(--surface-hover)]');

    const childSupHeading = screen.getByRole('heading', { name: /Child Supplements \(1\)/i });
    expect(childSupHeading.querySelector('svg.lucide-layers')).not.toBeNull();
    expect(childSupHeading.querySelector('svg.lucide-sparkles')).toBeNull();
    const childSupList = childSupHeading.nextElementSibling as HTMLElement;
    expect(childSupList).toHaveClass(
      'divide-[var(--border-subtle)]',
      'border-[var(--border-subtle)]',
      'bg-[var(--surface-1)]'
    );
    const infoSupRow = childSupList.querySelector('li')!;
    expect(infoSupRow).toHaveClass('hover:bg-[var(--surface-hover)]');
    expect(infoSupRow.querySelector('svg.lucide-info')).not.toBeNull();
    expect(infoSupRow.querySelector('svg.lucide-sparkles')).toBeNull();

    // Independent checkmark toggle does not trigger navigation and exposes 44x44 mobile hit target
    const toggleBtn = screen.getByRole('button', {
      name: new RegExp(`Toggle done for ${ch1.lessons[1].title}`, 'i'),
    });
    expect(toggleBtn).toHaveClass('max-sm:after:h-[44px]', 'max-sm:after:w-[44px]');
    fireEvent.click(toggleBtn);
    expect(onToggleItemDone).toHaveBeenCalledWith(ch1.lessons[1].id);
    expect(onSelectItem).not.toHaveBeenCalled();

    fireEvent.click(
      within(subLessonsList).getByRole('button', {
        name: new RegExp(`^${ch1.lessons[1].title}`, 'i'),
      })
    );
    expect(onSelectItem).toHaveBeenCalledWith(ch1.lessons[1].id);
  });

  it('renders status controls, prerequisites, and supports L/D/S/Arrow/Esc shortcuts for leaf chapters', () => {
    const onChangeStatus = vi.fn();
    const onSelectItem = vi.fn();
    const onClose = vi.fn();

    render(
      <CourseItemDrawer
        course={demoCourse}
        item={findCourseItem(demoCourse, leafCh3.id)!}
        status="todo"
        statuses={{}}
        onChangeStatus={onChangeStatus}
        onSelectItem={onSelectItem}
        onClose={onClose}
      />
    );

    expect(screen.getByText('0/1')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^Learning/i })).toBeInTheDocument();

    fireEvent.keyDown(window, { key: 'l' });
    expect(onChangeStatus).toHaveBeenCalledWith('learning');

    fireEvent.keyDown(window, { key: 'd' });
    expect(onChangeStatus).toHaveBeenCalledWith('done');

    fireEvent.keyDown(window, { key: 's' });
    expect(onChangeStatus).toHaveBeenCalledWith('skipped');

    fireEvent.keyDown(window, { key: 'ArrowLeft' });
    expect(onSelectItem).toHaveBeenLastCalledWith('demo201-s1-s1-office-hours-prep');

    fireEvent.keyDown(window, { key: 'ArrowRight' });
    expect(onSelectItem).toHaveBeenLastCalledWith('demo201-ch4-final-exam-course-retrospective');

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(onClose).toHaveBeenCalled();
  });

  it('styles neutral prerequisite chips by referenced item accent and skipped chips with Ban icon', () => {
    const courseWithMixedPrereqs: CourseTree = {
      slug: 'test105-mixed-prereqs',
      code: 'TEST105',
      title: 'Mixed Prereqs',
      department: 'Preparatory',
      description: 'Test course',
      chapters: [
        {
          id: 'test105-ch1',
          order: 1,
          title: '1. Chapter Prereq',
          description: 'Chapter desc',
          lessons: [
            {
              id: 'test105-ch1-l1',
              title: 'Lesson Prereq',
              summary: 'Lesson summary',
              resources: [],
            },
            {
              id: 'test105-ch1-l2',
              title: 'Lesson Neutral Keepalive',
              summary: 'Keeps parent chapter todo',
              resources: [],
            },
          ],
        },
        {
          id: 'test105-ch2',
          order: 2,
          title: '2. Target Chapter',
          description: 'Target desc',
          prerequisites: ['test105-ch1', 'test105-ch1-l1', 'test105-s1'],
          lessons: [],
        },
      ],
      supplements: [
        {
          id: 'test105-s1',
          title: 'Supplement Prereq',
          summary: 'Sup summary',
          afterChapterOrder: 1,
          resources: [],
        },
      ],
    };

    render(
      <CourseItemDrawer
        course={courseWithMixedPrereqs}
        item={findCourseItem(courseWithMixedPrereqs, 'test105-ch2')!}
        status="todo"
        statuses={{ 'test105-ch1-l1': 'skipped' }}
        onChangeStatus={vi.fn()}
        onSelectItem={vi.fn()}
        onClose={vi.fn()}
      />
    );

    const prereqSection = screen.getByText(/Recommended Prerequisites/i).parentElement!;
    const chChip = within(prereqSection).getByRole('button', { name: /1\. Chapter Prereq/i });
    const lessonChip = within(prereqSection).getByRole('button', { name: /Lesson Prereq/i });
    const supChip = within(prereqSection).getByRole('button', { name: /Supplement Prereq/i });

    expect(chChip).toHaveClass(
      'border-[var(--tag-amber-border)]',
      'bg-[var(--tag-amber-bg)]/45',
      'hover:bg-[var(--tag-amber-bg)]',
      'hover:text-[var(--tag-amber-text)]'
    );
    expect(chChip).toHaveTextContent(/\bCh1\b/);
    expect(lessonChip).toHaveClass(
      'border-[var(--status-skipped-border)]',
      'bg-[var(--status-skipped-bg)]',
      'text-[var(--status-skipped-text)]'
    );
    expect(lessonChip).toHaveTextContent('Ch1 · L1');
    expect(lessonChip.querySelector('svg')).toHaveClass('lucide-ban');
    expect(supChip).toHaveClass(
      'border-[var(--tag-teal-border)]',
      'bg-[var(--tag-teal-bg)]/45',
      'hover:bg-[var(--tag-teal-bg)]',
      'hover:text-[var(--tag-teal-text)]'
    );
    expect(supChip).toHaveTextContent(/\bS1\b/);
  });

  it('hides Chapter Materials on multi-lesson chapters with empty resources and shows Overview tab label', () => {
    const customCourse: CourseTree = {
      slug: 'test104-empty-mat',
      code: 'TEST104',
      title: 'Empty Chapter Materials',
      department: 'Preparatory',
      description: 'Test course',
      chapters: [
        {
          id: 'test104-ch1-multi',
          order: 1,
          title: '1. Multi-Lesson Chapter',
          description: 'Has sub-lessons, no chapter materials, no notes',
          weekRange: 'Week 1',
          lessons: [
            {
              id: 'test104-ch1-l1',
              title: 'Lesson 1',
              summary: 'Sub lesson',
              resources: [],
            },
          ],
        },
        {
          id: 'test104-ch2-leaf',
          order: 2,
          title: '2. Leaf Milestone Chapter',
          description: 'Leaf milestone',
          lessons: [],
        },
      ],
    };

    const { rerender } = render(
      <CourseItemDrawer
        course={customCourse}
        item={findCourseItem(customCourse, 'test104-ch1-multi')!}
        status="todo"
        statuses={{}}
        onChangeStatus={vi.fn()}
        onSelectItem={vi.fn()}
        onClose={vi.fn()}
      />
    );

    expect(screen.getByRole('tab', { name: 'Overview' })).toBeInTheDocument();
    expect(screen.queryByRole('tab', { name: 'Notes' })).not.toBeInTheDocument();
    expect(screen.getByText('Week 1')).toBeInTheDocument();
    expect(screen.queryByText('Chapter Materials & Resources')).not.toBeInTheDocument();

    rerender(
      <CourseItemDrawer
        course={customCourse}
        item={findCourseItem(customCourse, 'test104-ch2-leaf')!}
        status="todo"
        statuses={{}}
        onChangeStatus={vi.fn()}
        onSelectItem={vi.fn()}
        onClose={vi.fn()}
      />
    );

    expect(screen.getByRole('tab', { name: 'Materials' })).toBeInTheDocument();
    expect(screen.getByText('No materials attached to this chapter yet.')).toBeInTheDocument();
  });

  // --- Sub-Lessons ---

  it('renders sub-lesson details, breadcrumbs, Notes tab with context card, and L/D/S/Esc shortcuts', () => {
    const onChangeStatus = vi.fn();
    const onSelectItem = vi.fn();
    const onClose = vi.fn();
    const lessonId = guideCourse.chapters[0].lessons[1].id;

    render(
      <CourseItemDrawer
        course={guideCourse}
        item={findCourseItem(guideCourse, lessonId)!}
        status="todo"
        statuses={{}}
        onChangeStatus={onChangeStatus}
        onSelectItem={onSelectItem}
        onClose={onClose}
      />
    );

    const lessonTag = screen.getByTestId('lesson-position-tag');
    expect(lessonTag).toHaveTextContent('Ch1 / L2');
    expect(lessonTag).toHaveClass(
      'ml-auto',
      'border-[var(--tag-peach-border)]',
      'bg-[var(--tag-peach-bg)]',
      'text-[var(--tag-peach-text)]'
    );

    const notesTab = screen.getByRole('tab', { name: 'Notes' });
    expect(notesTab).toBeInTheDocument();
    fireEvent.click(notesTab);
    expect(screen.getByText('Key Study Notes')).toBeInTheDocument();
    expect(screen.getByText(`About ${guideCourse.chapters[0].title}`)).toBeInTheDocument();

    const chapterBreadcrumbBtn = screen.getByRole('button', {
      name: guideCourse.chapters[0].title,
    });
    expect(chapterBreadcrumbBtn).toHaveClass('hover:text-[var(--accent-peach)]');

    fireEvent.click(screen.getAllByRole('button', { name: /Browsing & Bookmarks/i })[0]);
    expect(onSelectItem).toHaveBeenCalledWith('guide101-ch1-l1-browsing-bookmarks');

    fireEvent.keyDown(window, { key: 'l' });
    expect(onChangeStatus).toHaveBeenCalledWith('learning');
    fireEvent.keyDown(window, { key: 'd' });
    expect(onChangeStatus).toHaveBeenCalledWith('done');
    fireEvent.keyDown(window, { key: 's' });
    expect(onChangeStatus).toHaveBeenCalledWith('skipped');
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(onClose).toHaveBeenCalled();
  });

  it('renders uploaded file materials safely, shows Best score, and forwards material/assessment callbacks', async () => {
    localStorage.clear();
    const fileId = 'test101-file-abcd1234';
    await putFile(
      fileId,
      new Blob(['hello pdf'], { type: 'application/pdf' }),
      'lecture-notes.pdf',
      'application/pdf'
    );

    const openSpy = vi.spyOn(window, 'open').mockImplementation(() => null);
    if (!URL.createObjectURL) {
      URL.createObjectURL = vi.fn(() => 'blob:mock');
    } else {
      vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:mock');
    }
    if (!URL.revokeObjectURL) {
      URL.revokeObjectURL = vi.fn();
    }

    const onOpenMaterialViewer = vi.fn();
    const onOpenAssessment = vi.fn();

    const customCourse: CourseTree = {
      slug: 'test106-lesson-callbacks',
      code: 'TEST106',
      title: 'Lesson Callbacks',
      department: 'Preparatory',
      description: 'Test',
      chapters: [
        {
          id: 'test106-ch1-core',
          order: 1,
          title: '1. Core',
          description: 'Core desc',
          lessons: [
            {
              id: 'test106-rich-lesson',
              title: 'Rich Lesson',
              summary: 'Has files, video & assignment',
              resources: [
                {
                  title: 'Lecture Notes PDF',
                  kind: 'slides',
                  file: {
                    id: fileId,
                    name: 'lecture-notes.pdf',
                    mimeType: 'application/pdf',
                    sizeBytes: 2048,
                  },
                },
                {
                  title: 'Missing File',
                  kind: 'document',
                  file: {
                    id: 'test106-file-missing0',
                    name: 'missing.pdf',
                    mimeType: 'application/pdf',
                    sizeBytes: 512,
                  },
                },
                {
                  title: 'Homework 1',
                  kind: 'assignment',
                  assessment: {
                    mode: 'assignment',
                    questions: [
                      {
                        id: 'q1',
                        type: 'short-answer',
                        header: { text: '2+2?' },
                        acceptedAnswers: ['4'],
                      },
                    ],
                  },
                },
              ],
              supplements: [
                {
                  id: 'test106-ch1-l1-s1',
                  title: 'Informational Handout',
                  summary: 'Reference only',
                  trackable: false,
                  resources: [],
                },
              ],
            },
          ],
        },
      ],
    };

    saveProgressState({
      version: 1,
      statuses: {},
      bookmarks: [],
      assessmentScores: {
        'test106-lesson-callbacks': {
          'test106-rich-lesson::Homework 1': {
            bestScorePercent: 88,
            latestScorePercent: 88,
            attempts: 1,
            passed: true,
            updatedAt: '2026-11-22T00:00:00.000Z',
          },
        },
      },
    });

    const { rerender } = render(
      <ProgressProvider>
        <CourseItemDrawer
          course={customCourse}
          item={findCourseItem(customCourse, 'test106-rich-lesson')!}
          status="skipped"
          statuses={{ 'test106-rich-lesson': 'skipped' }}
          onChangeStatus={vi.fn()}
          onSelectItem={vi.fn()}
          onOpenAssessment={onOpenAssessment}
          onClose={vi.fn()}
        />
      </ProgressProvider>
    );

    const skipButton = screen.getByRole('button', { name: /Skip/i });
    expect(skipButton.className).toContain('bg-[var(--status-skipped-bg)]');
    expect(skipButton.className).not.toContain('teal');

    fireEvent.click(screen.getByRole('button', { name: /Lecture Notes PDF/i }));
    await waitFor(() => {
      expect(openSpy).toHaveBeenCalled();
    });

    fireEvent.click(screen.getByRole('button', { name: /Missing File/i }));
    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent(/missing\.pdf/i);
    });

    rerender(
      <ProgressProvider>
        <CourseItemDrawer
          course={customCourse}
          item={findCourseItem(customCourse, 'test106-rich-lesson')!}
          status="skipped"
          statuses={{ 'test106-rich-lesson': 'skipped' }}
          onChangeStatus={vi.fn()}
          onSelectItem={vi.fn()}
          onOpenMaterialViewer={onOpenMaterialViewer}
          onOpenAssessment={onOpenAssessment}
          onClose={vi.fn()}
        />
      </ProgressProvider>
    );

    fireEvent.click(screen.getByRole('button', { name: /Lecture Notes PDF/i }));
    expect(onOpenMaterialViewer).toHaveBeenCalledTimes(1);

    const hwBtn = screen.getByRole('button', { name: /Homework 1/i });
    expect(within(hwBtn).getByText('Best: 88%')).toBeInTheDocument();
    fireEvent.click(hwBtn);
    expect(onOpenAssessment).toHaveBeenCalledTimes(1);

    // Non-trackable lesson child supplement uses Info icon and unified card surface
    const childSupList = screen.getByRole('heading', { name: /Child Supplements \(1\)/i })
      .nextElementSibling as HTMLElement;
    expect(childSupList).toHaveClass('bg-[var(--surface-1)]', 'border-[var(--border-subtle)]');
    const row = childSupList.querySelector('li')!;
    expect(row).toHaveClass('hover:bg-[var(--surface-hover)]');
    expect(row.querySelector('svg.lucide-info')).not.toBeNull();
    expect(row.querySelector('svg.lucide-sparkles')).toBeNull();
  });

  // --- Parent & Child Supplements + Full Spine Prev/Next Navigation ---

  it('renders parent supplements with Section Progress, Custom Fields, and Child Supplements checklist toggles', async () => {
    const onSelectItem = vi.fn();
    const onToggleItemDone = vi.fn();

    render(
      <CourseItemDrawer
        course={demoCourse}
        item={findCourseItem(demoCourse, 'demo201-s1-midterm-checkpoint')!}
        status="todo"
        statuses={{}}
        onChangeStatus={vi.fn()}
        onSelectItem={onSelectItem}
        onToggleItemDone={onToggleItemDone}
        onClose={vi.fn()}
      />
    );

    expect(screen.getByTestId('supplement-position-tag')).toHaveTextContent('S1');
    expect(screen.getByText('Section Progress')).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: /Custom Fields/i })).not.toBeInTheDocument();
    const examDateEl = screen.getByText('30/11/2026');
    expect(examDateEl).toBeInTheDocument();
    const customList = examDateEl.closest('ul')!;
    expect(customList.querySelector('svg.lucide-calendar')).not.toBeNull();
    expect(customList.querySelector('svg.lucide-external-link')).not.toBeNull();
    expect(customList.querySelector('div.border, a.border')).toBeNull();

    const openSpy = vi.spyOn(window, 'open').mockImplementation(() => null);
    const customLink = within(customList).getByRole('button', { name: /Formula Sheet/i });
    expect(customLink).toHaveClass('group', 'cursor-pointer');
    expect(customLink).not.toHaveClass('border', 'hover:underline');
    const linkTitleSpan = within(customLink).getByText('Formula Sheet');
    const linkUrlSpan = within(customLink).getByText(/ocw\.mit\.edu/i);
    expect(linkTitleSpan).not.toHaveClass('group-hover:underline', 'group-hover:decoration-dotted');
    expect(linkUrlSpan).toHaveClass('group-hover:underline', 'group-hover:decoration-dotted');

    fireEvent.click(customLink);
    const leavingDialog = await screen.findByRole('dialog', { name: /Leaving/i });
    fireEvent.click(within(leavingDialog).getByRole('button', { name: 'Open in new tab' }));
    expect(openSpy).toHaveBeenCalledWith(
      'https://ocw.mit.edu/courses/6-006-introduction-to-algorithms-spring-2020/',
      '_blank',
      'noopener,noreferrer'
    );

    expect(screen.queryByText('Informational')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Learning/i })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Toggle done for Office Hours Prep/i }));
    expect(onToggleItemDone).toHaveBeenCalledWith('demo201-s1-s1-office-hours-prep');

    const footer = screen.getByTestId('drawer-nav-footer');
    for (const navBtn of within(footer).getAllByRole('button')) {
      expect(navBtn).toHaveClass('bg-[var(--surface-1)]', 'border-[var(--border-strong)]');
      expect(navBtn.className).not.toMatch(/(?:slate-|#1b2436)/);
    }
    expect(footer.nextElementSibling).toHaveClass('text-[var(--text-muted)]');
    expect(footer.nextElementSibling?.className ?? '').not.toMatch(/slate-/);
    fireEvent.click(within(footer).getByRole('button', { name: /Midterm Practice & Synthesis/i }));
    expect(onSelectItem).toHaveBeenLastCalledWith('demo201-ch2-l6-midterm-practice-synthesis');

    fireEvent.click(within(footer).getByRole('button', { name: /Office Hours Prep/i }));
    expect(onSelectItem).toHaveBeenLastCalledWith('demo201-s1-s1-office-hours-prep');
  });

  it('renders child supplements with parent breadcrumbs, Informational Info badge, and full spine Prev/Next navigation across all roles', () => {
    const onSelectItem = vi.fn();

    const { rerender } = render(
      <CourseItemDrawer
        course={demoCourse}
        item={findCourseItem(demoCourse, ch1.id)!}
        status="todo"
        statuses={{}}
        onChangeStatus={vi.fn()}
        onSelectItem={onSelectItem}
        onClose={vi.fn()}
      />
    );

    // Ch1 (parent chapter) -> Next = L1
    expect(
      within(screen.getByTestId('drawer-nav-footer')).getByRole('button', { name: /Start of course/i })
    ).toBeDisabled();
    fireEvent.click(
      within(screen.getByTestId('drawer-nav-footer')).getByRole('button', {
        name: /Course Overview & Tree Structure/i,
      })
    );
    expect(onSelectItem).toHaveBeenLastCalledWith('demo201-ch1-l1-course-overview-tree-structure');

    // Ch1 last lesson -> Next = non-trackable chapter child supplement (Syllabus Reference Card)
    rerender(
      <CourseItemDrawer
        course={demoCourse}
        item={findCourseItem(demoCourse, 'demo201-ch1-l4-auto-balanced-placement-example')!}
        status="todo"
        statuses={{}}
        onChangeStatus={vi.fn()}
        onSelectItem={onSelectItem}
        onClose={vi.fn()}
      />
    );
    fireEvent.click(
      within(screen.getByTestId('drawer-nav-footer')).getByRole('button', {
        name: /Syllabus Reference Card/i,
      })
    );
    expect(onSelectItem).toHaveBeenLastCalledWith('demo201-ch1-s1-syllabus-reference-card');

    // Non-trackable chapter child supplement -> Info badge, Ch1 breadcrumb, Next = Ch2 parent chapter overview
    rerender(
      <CourseItemDrawer
        course={demoCourse}
        item={findCourseItem(demoCourse, 'demo201-ch1-s1-syllabus-reference-card')!}
        status="todo"
        statuses={{}}
        onChangeStatus={vi.fn()}
        onSelectItem={onSelectItem}
        onClose={vi.fn()}
      />
    );
    const infoPill = screen.getByText('Informational').closest('span')!;
    expect(infoPill.querySelector('svg.lucide-info')).not.toBeNull();
    expect(infoPill.querySelector('svg.lucide-sparkles')).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: ch1.title }));
    expect(onSelectItem).toHaveBeenLastCalledWith(ch1.id);

    fireEvent.click(
      within(screen.getByTestId('drawer-nav-footer')).getByRole('button', {
        name: /2\. Six-Lesson Deep Dive/i,
      })
    );
    expect(onSelectItem).toHaveBeenLastCalledWith('demo201-ch2-six-lesson-deep-dive');
  });
});
