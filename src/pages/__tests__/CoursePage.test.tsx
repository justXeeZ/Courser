import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within, act } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { BRAND } from '@/config/brand';
import { CoursePage } from '@/pages/CoursePage';
import { CourseProvider } from '@/store/CourseProvider';
import { ProgressProvider } from '@/store/ProgressProvider';
import { ThemeProvider } from '@/store/ThemeProvider';

const memoTracker = vi.hoisted(() => ({
  tracking: false,
  counts: {} as Record<string, number>,
}));

function resetMemoRenderCounts() {
  for (const key of Object.keys(memoTracker.counts)) {
    delete memoTracker.counts[key];
  }
}

vi.mock('react', async (importOriginal) => {
  const actual = await importOriginal<typeof import('react')>();
  return {
    ...actual,
    memo: ((
      Component: ((props: Record<string, unknown>) => unknown) & {
        displayName?: string;
        prototype?: { isReactComponent?: unknown };
      },
      areEqual?: (prevProps: Record<string, unknown>, nextProps: Record<string, unknown>) => boolean
    ) => {
      if (typeof Component !== 'function' || Component.prototype?.isReactComponent) {
        return areEqual
          ? actual.memo(Component as never, areEqual as never)
          : actual.memo(Component as never);
      }
      const rawName = Component.displayName || Component.name || 'Anonymous';
      const name = rawName.replace(/\d+$/, '');
      function TrackedComponent(props: Record<string, unknown>) {
        if (memoTracker.tracking) {
          memoTracker.counts[name] = (memoTracker.counts[name] ?? 0) + 1;
        }
        return Component(props);
      }
      TrackedComponent.displayName = name;
      return areEqual
        ? actual.memo(TrackedComponent as never, areEqual as never)
        : actual.memo(TrackedComponent as never);
    }) as typeof actual.memo,
  };
});

function mockMatchMedia(prefersDark = false) {
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    configurable: true,
    value: vi.fn().mockImplementation((query: string) => ({
      matches: query === '(prefers-color-scheme: dark)' ? prefersDark : false,
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    })),
  });
}

function renderCoursePage(initialEntry: string) {
  return render(
    <MemoryRouter initialEntries={[initialEntry]}>
      <ThemeProvider>
        <CourseProvider>
          <ProgressProvider>
            <Routes>
              <Route path="/course/:slug" element={<CoursePage />} />
              <Route path="/" element={<div data-testid="catalog-home">Catalog Home</div>} />
            </Routes>
          </ProgressProvider>
        </CourseProvider>
      </ThemeProvider>
    </MemoryRouter>
  );
}

describe('CoursePage integration', () => {
  beforeEach(() => {
    localStorage.clear();
    mockMatchMedia(false);
  });

  afterEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
  });

  it('opens MaterialViewerModal for YouTube resource and guards drawer Escape/shortcuts while modal is open', async () => {
    renderCoursePage(
      '/course/demo201-feature-showcase?lesson=demo201-ch1-l1-course-overview-tree-structure'
    );

    const drawer = screen.getByRole('dialog', { name: 'Course Overview & Tree Structure' });
    expect(drawer).toBeInTheDocument();
    expect(screen.getByText('0 of 14 Required Items Done')).toBeInTheDocument();

    // Recommended video is pinned at top and opens MaterialViewerModal
    fireEvent.click(within(drawer).getByRole('button', { name: /Course Intro Walkthrough Video/i }));

    const viewer = await screen.findByRole(
      'dialog',
      { name: /Course Intro Walkthrough Video/i },
      { timeout: 5000 }
    );
    expect(viewer).toBeInTheDocument();
    const iframe = viewer.querySelector('iframe');
    expect(iframe).not.toBeNull();
    expect(iframe!.getAttribute('src')).toContain('youtube-nocookie.com/embed/ZA-tUyM_y7s');

    // While MaterialViewerModal is open, drawer keyboard shortcuts (L/D/S, ArrowRight) must not fire
    fireEvent.keyDown(window, { key: 'ArrowRight' });
    expect(
      screen.getByRole('dialog', { name: 'Course Overview & Tree Structure' })
    ).toBeInTheDocument();

    fireEvent.keyDown(window, { key: 'd' });
    expect(screen.getByText('0 of 14 Required Items Done')).toBeInTheDocument();

    // Pressing Escape closes MaterialViewerModal ONLY — LessonDrawer stays open!
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(
      screen.queryByRole('dialog', { name: /Course Intro Walkthrough Video/i })
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole('dialog', { name: 'Course Overview & Tree Structure' })
    ).toBeInTheDocument();

    // Pressing Escape a second time (now with no modal open) closes LessonDrawer
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(
      screen.queryByRole('dialog', { name: 'Course Overview & Tree Structure' })
    ).not.toBeInTheDocument();
  }, 10_000);

  it('opens AssessmentRunnerModal for DEMO201 LaTeX exam, records Best score badge, and guards Escape', async () => {
    renderCoursePage(
      '/course/demo201-feature-showcase?lesson=demo201-ch2-l1-asymptotic-notation-recurrences'
    );

    const drawer = screen.getByRole('dialog', { name: 'Asymptotic Notation & Recurrences' });
    fireEvent.click(
      within(drawer).getByRole('button', {
        name: /Interactive Quiz: Asymptotics & Master Theorem/i,
      })
    );

    const runner = await screen.findByRole(
      'dialog',
      {
        name: /Interactive Quiz: Asymptotics & Master Theorem/i,
      },
      { timeout: 5000 }
    );
    expect(runner).toBeInTheDocument();
    // KaTeX math is rendered inside the runner after starting
    fireEvent.click(within(runner).getByRole('button', { name: 'Start Exam' }));
    expect(runner.querySelector('.katex')).not.toBeNull();

    // Select 2nd radio option ($\Theta(n \log n)$)
    const radios = within(runner).getAllByRole('radio');
    expect(radios).toHaveLength(4);
    fireEvent.click(radios[1]);

    // Pressing Escape while runner is active opens Leave assessment ConfirmDialog
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.getByText('Leave assessment?')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Leave Assessment' }));
    expect(
      screen.queryByRole('dialog', { name: /Interactive Quiz: Asymptotics & Master Theorem/i })
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole('dialog', { name: 'Asymptotic Notation & Recurrences' })
    ).toBeInTheDocument();

    // Re-open, start, answer Q1 & submit exam via Review & Submit -> confirm unanswered
    fireEvent.click(
      within(drawer).getByRole('button', {
        name: /Interactive Quiz: Asymptotics & Master Theorem/i,
      })
    );
    const reopenedRunner = await screen.findByRole(
      'dialog',
      {
        name: /Interactive Quiz: Asymptotics & Master Theorem/i,
      },
      { timeout: 5000 }
    );
    fireEvent.click(within(reopenedRunner).getByRole('button', { name: 'Start Exam' }));
    const reopenedRadios = within(reopenedRunner).getAllByRole('radio');
    fireEvent.click(reopenedRadios[1]);

    // Jump to last question to access Review & Submit
    fireEvent.click(within(reopenedRunner).getByRole('button', { name: /Question 4/i }));
    fireEvent.click(within(reopenedRunner).getByRole('button', { name: 'Review & Submit' }));
    fireEvent.click(within(reopenedRunner).getByRole('button', { name: 'Submit Exam' }));
    const confirmSubmitBtns = screen.getAllByRole('button', { name: 'Submit Exam' });
    fireEvent.click(confirmSubmitBtns[confirmSubmitBtns.length - 1]);
    expect(within(reopenedRunner).getByText(/Score: 2 \/ 6 pts/i)).toBeInTheDocument();

    fireEvent.click(within(reopenedRunner).getByRole('button', { name: 'Close' }));

    const examResourceButton = within(drawer).getByRole('button', {
      name: /Interactive Quiz: Asymptotics & Master Theorem/i,
    });
    expect(within(examResourceButton).getByText('Best: 33%')).toBeInTheDocument();
  }, 10_000);

  it('uses BRAND.progressBackupFilename for Backup Progress download and closes on Escape', async () => {
    if (!URL.createObjectURL) {
      URL.createObjectURL = vi.fn(() => 'blob:progress-url');
    }
    if (!URL.revokeObjectURL) {
      URL.revokeObjectURL = vi.fn();
    }
    const createObjectUrlSpy = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:progress-url');
    const revokeObjectUrlSpy = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
    const clickSpy = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});

    let capturedDownload = '';
    const originalCreateElement = document.createElement.bind(document);
    vi.spyOn(document, 'createElement').mockImplementation(((tagName: string) => {
      const el = originalCreateElement(tagName);
      if (tagName.toLowerCase() === 'a') {
        Object.defineProperty(el, 'download', {
          configurable: true,
          get: () => capturedDownload,
          set: (val: string) => {
            capturedDownload = val;
          },
        });
      }
      return el;
    }) as typeof document.createElement);

    renderCoursePage('/course/demo201-feature-showcase');

    const backupBtn = screen.getAllByRole('button', { name: 'Backup Progress' })[0];
    fireEvent.click(backupBtn);

    const backupDialog = screen.getByRole('dialog', { name: 'Backup & Restore Progress' });
    expect(backupDialog).toBeInTheDocument();
    expect(backupDialog.className).toContain('bg-[var(--surface-1)]');

    // Switch to All Courses tab to download full backup
    fireEvent.click(within(backupDialog).getByRole('tab', { name: 'All Courses' }));
    expect(within(backupDialog).getByText(BRAND.progressBackupFilename)).toBeInTheDocument();
    fireEvent.click(within(backupDialog).getByRole('button', { name: /^Download Progress$/i }));
    await waitFor(() => {
      expect(createObjectUrlSpy).toHaveBeenCalledTimes(1);
    });
    expect(capturedDownload).toBe(BRAND.progressBackupFilename);
    expect(clickSpy).toHaveBeenCalledTimes(1);
    await waitFor(
      () => {
        expect(revokeObjectUrlSpy).toHaveBeenCalledWith('blob:progress-url');
      },
      { timeout: 2000 }
    );

    // Escape closes the Backup modal
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(
      screen.queryByRole('dialog', { name: 'Backup & Restore Progress' })
    ).not.toBeInTheDocument();
  });

  it('renders Course Not Found with 4-tier Light/Dark palette for unknown slugs', () => {
    const { container } = renderCoursePage('/course/non-existent-course');
    expect(screen.getByRole('heading', { name: 'Course Not Found' })).toBeInTheDocument();
    expect(container.querySelector('main')?.className).toContain('bg-[var(--surface-canvas)]');
  });

  it('shows QuickStatusPill on sublesson hover with grace delay, stays open while hovering pill, and keeps right-click working', () => {
    vi.useFakeTimers();
    try {
      renderCoursePage('/course/demo201-feature-showcase');

      const lessonNode = document.querySelector(
        'g[data-node-id="demo201-ch1-l1-course-overview-tree-structure"]'
      ) as SVGGElement;
      expect(lessonNode).not.toBeNull();

      // Hovering sublesson opens centered floating QuickStatusPill
      fireEvent.mouseEnter(lessonNode);
      const pill = screen.getByLabelText('Quick status menu');
      expect(pill).toBeInTheDocument();
      expect(pill).toHaveClass('rounded-md');
      expect(within(pill).queryByRole('menuitem', { name: /Reset to Todo/i })).not.toBeInTheDocument();

      // Clicking Done keeps toolbar open and reveals Reset to Todo button
      fireEvent.click(within(pill).getByRole('menuitem', { name: 'Done' }));
      expect(screen.getByLabelText('Quick status menu')).toBeInTheDocument();
      expect(within(pill).getByRole('menuitem', { name: /Reset to Todo/i })).toBeInTheDocument();

      // Leaving node and entering pill within grace delay keeps it open
      fireEvent.mouseLeave(lessonNode);
      act(() => {
        vi.advanceTimersByTime(100);
      });
      fireEvent.mouseEnter(pill.parentElement!.parentElement!);
      act(() => {
        vi.advanceTimersByTime(300);
      });
      expect(screen.getByLabelText('Quick status menu')).toBeInTheDocument();

      // Leaving pill closes it after grace delay
      fireEvent.mouseLeave(pill.parentElement!.parentElement!);
      act(() => {
        vi.advanceTimersByTime(250);
      });
      expect(screen.queryByLabelText('Quick status menu')).not.toBeInTheDocument();

      // Right-click still opens QuickStatusPill, centers it via translateX(-50%), and hovering another node does not replace or close it
      fireEvent.contextMenu(lessonNode);
      const otherLessonNode = document.querySelector(
        'g[data-node-id="demo201-ch1-l2-left-branch-placement-example"]'
      ) as SVGGElement;
      fireEvent.mouseEnter(otherLessonNode);
      fireEvent.mouseLeave(otherLessonNode);
      act(() => {
        vi.advanceTimersByTime(500);
      });
      const rcPill = screen.getByLabelText('Quick status menu');
      expect(rcPill).toBeInTheDocument();
      expect(screen.getByTestId('quick-status-pill').style.transform).toBe('translateX(-50%)');
      // Reset to Todo is still present because toolbar stayed locked on the first node (which is Done)
      expect(within(rcPill).getByRole('menuitem', { name: /Reset to Todo/i })).toBeInTheDocument();
    } finally {
      vi.useRealTimers();
    }
  });

  it('opens SupplementDrawer via ?supplement= with typed custom fields, prerequisites, and materials/notes tabs', () => {
    renderCoursePage('/course/demo201-feature-showcase?supplement=demo201-s1-midterm-checkpoint');

    const dialog = screen.getByRole('dialog', { name: 'Midterm Checkpoint' });
    expect(within(dialog).getByRole('heading', { name: 'Midterm Checkpoint' })).toBeInTheDocument();
    expect(within(dialog).getByTestId('supplement-position-tag')).toHaveTextContent('S1');
    expect(within(dialog).queryByText('Supplement')).not.toBeInTheDocument();
    expect(within(dialog).getByText('30/11/2026')).toBeInTheDocument();
    expect(within(dialog).getByText('25% of Grade')).toBeInTheDocument();
    expect(within(dialog).getByText('Hall B-204')).toBeInTheDocument();
    expect(within(dialog).getByRole('button', { name: /Formula Sheet/i })).toBeInTheDocument();

    fireEvent.click(within(dialog).getByRole('tab', { name: 'Notes' }));
    expect(within(dialog).getByText(/Click this Teal spine supplement/i)).toBeInTheDocument();
  });

  it('uses Info icon in Informational pill for non-trackable supplements and omits Supplement pill', () => {
    renderCoursePage('/course/demo201-feature-showcase?supplement=demo201-ch1-s1-syllabus-reference-card');

    const dialog = screen.getByRole('dialog', { name: 'Syllabus Reference Card' });
    expect(within(dialog).queryByText('Supplement')).not.toBeInTheDocument();
    const infoPill = within(dialog).getByText('Informational').closest('span')!;
    expect(infoPill.querySelector('svg.lucide-info')).not.toBeNull();
    expect(infoPill.querySelector('svg.lucide-sparkles')).toBeNull();

    // Informational supplement connects last lesson of Ch1 to Ch2 overview
    expect(
      within(dialog).getByRole('button', { name: 'Auto-Balanced Placement Example' })
    ).toBeInTheDocument();
    fireEvent.click(within(dialog).getByRole('button', { name: '2. Six-Lesson Deep Dive' }));
    expect(
      screen.getByRole('dialog', { name: '2. Six-Lesson Deep Dive' })
    ).toBeInTheDocument();
  });

  it('navigates from spine parent supplement to its child supplement and previous lesson', () => {
    renderCoursePage('/course/demo201-feature-showcase?supplement=demo201-s1-midterm-checkpoint');

    const dialog = screen.getByRole('dialog', { name: 'Midterm Checkpoint' });
    expect(
      within(dialog).getByRole('button', { name: 'Midterm Practice & Synthesis' })
    ).toBeInTheDocument();

    fireEvent.click(within(dialog).getByRole('button', { name: 'Office Hours Prep' }));
    expect(screen.getByRole('dialog', { name: 'Office Hours Prep' })).toBeInTheDocument();
  });

  it('exports theme-aware SVG with width/height and scoped text.node-label font rules, and retains ProgressBackupDialog importNotice after restore', async () => {
    localStorage.setItem('college_course_trees_theme', 'dark');
    const createdBlobs: Blob[] = [];
    const origCreateObjectURL = URL.createObjectURL;
    const origRevokeObjectURL = URL.revokeObjectURL;
    Object.defineProperty(URL, 'createObjectURL', {
      configurable: true,
      writable: true,
      value: vi.fn((blob: Blob) => {
        createdBlobs.push(blob);
        return 'blob:svg-export-1';
      }),
    });
    Object.defineProperty(URL, 'revokeObjectURL', {
      configurable: true,
      writable: true,
      value: vi.fn(),
    });
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});

    try {
      renderCoursePage('/course/guide101-quick-start');

      // 1. Dark-mode SVG export includes width/height, scoped text.node-label font, and dark palette
      fireEvent.click(screen.getByRole('button', { name: /Download SVG/i }));
      expect(createdBlobs).toHaveLength(1);
      const svgText = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result ?? ''));
        reader.onerror = () => reject(reader.error ?? new Error('Failed to read SVG blob'));
        reader.readAsText(createdBlobs[0]);
      });
      expect(svgText).toContain('width="');
      expect(svgText).toContain('height="');
      expect(svgText).toContain('text.node-label { font-family:');
      expect(svgText).not.toContain('text { font-family:');
      expect(svgText).toContain('--svg-chapter-fill: #f5cf6b');

      // 2. ProgressBackupDialog retains importNotice after single-course progress restore
      fireEvent.click(screen.getByRole('button', { name: /Backup Progress/i }));
      const backupDialog = screen.getByRole('dialog', { name: /Backup & Restore Progress/i });
      const payload = JSON.stringify({
        version: 1,
        statuses: {
          'guide101-quick-start': {
            'guide101-ch1-l1-how-to-read-the-tree': 'done',
          },
        },
        bookmarks: ['guide101-quick-start'],
      });
      fireEvent.change(within(backupDialog).getByLabelText(/Restore from JSON/i), {
        target: { value: payload },
      });
      fireEvent.click(within(backupDialog).getByRole('button', { name: /Restore GUIDE101 Progress/i }));
      const confirmDlg = screen.getByRole('dialog', {
        name: 'Restore GUIDE101 progress from JSON?',
      });
      fireEvent.click(within(confirmDlg).getByRole('button', { name: 'Restore Progress' }));

      expect(await within(backupDialog).findByRole('status')).toHaveTextContent(
        /Progress restored for GUIDE101/i
      );
    } finally {
      document.documentElement.classList.remove('dark');
      Object.defineProperty(URL, 'createObjectURL', {
        configurable: true,
        writable: true,
        value: origCreateObjectURL,
      });
      Object.defineProperty(URL, 'revokeObjectURL', {
        configurable: true,
        writable: true,
        value: origRevokeObjectURL,
      });
    }
  });

  it('defers mounting MaterialViewerModal and AssessmentRunnerModal until opened and keeps SVG node identity when QuickStatusPill opens/closes on hover', async () => {
    vi.useFakeTimers();
    try {
      renderCoursePage(
        '/course/demo201-feature-showcase?lesson=demo201-ch2-l1-asymptotic-notation-recurrences'
      );

      // Drawer is open, but neither lazy modal is mounted initially
      const drawer = screen.getByRole('dialog', { name: 'Asymptotic Notation & Recurrences' });
      expect(drawer).toBeInTheDocument();
      expect(screen.queryByRole('dialog', { name: /Interactive Quiz/i })).not.toBeInTheDocument();
      expect(screen.queryByLabelText('Loading')).not.toBeInTheDocument();

      // Hovering a lesson node opens QuickStatusPill (re-rendering CoursePage with new callback refs),
      // while MemoizedTreeSvg preserves exact SVG and node DOM elements
      const svgBefore = document.querySelector('svg[role="img"]');
      const lessonNodeBefore = document.querySelector(
        'g[data-node-id="demo201-ch1-l1-course-overview-tree-structure"]'
      ) as SVGGElement;
      const chapterNodeBefore = document.querySelector(
        'g[data-node-id="demo201-ch1-layout-branch-showcase"]'
      ) as SVGGElement;

      fireEvent.mouseEnter(lessonNodeBefore);
      expect(screen.getByLabelText('Quick status menu')).toBeInTheDocument();
      expect(document.querySelector('svg[role="img"]')).toBe(svgBefore);
      expect(
        document.querySelector(
          'g[data-node-id="demo201-ch1-l1-course-overview-tree-structure"]'
        )
      ).toBe(lessonNodeBefore);
      expect(
        document.querySelector('g[data-node-id="demo201-ch1-layout-branch-showcase"]')
      ).toBe(chapterNodeBefore);

      fireEvent.mouseLeave(lessonNodeBefore);
      act(() => {
        vi.advanceTimersByTime(250);
      });
      expect(screen.queryByLabelText('Quick status menu')).not.toBeInTheDocument();
      expect(document.querySelector('svg[role="img"]')).toBe(svgBefore);
      expect(
        document.querySelector(
          'g[data-node-id="demo201-ch1-l1-course-overview-tree-structure"]'
        )
      ).toBe(lessonNodeBefore);
    } finally {
      vi.useRealTimers();
    }
  });

  it('triggers zero memoized SVG/node renders on fresh-course QuickStatusPill hover open/close and minimal prereq highlight renders', () => {
    vi.useFakeTimers();
    try {
      renderCoursePage('/course/demo201-feature-showcase');

      const lessonNodeWithoutPrereqs = document.querySelector(
        'g[data-node-id="demo201-ch1-l1-course-overview-tree-structure"]'
      ) as SVGGElement;
      const lessonNodeWithOnePrereq = document.querySelector(
        'g[data-node-id="demo201-ch1-l2-left-branch-placement-example"]'
      ) as SVGGElement;
      expect(lessonNodeWithoutPrereqs).not.toBeNull();
      expect(lessonNodeWithOnePrereq).not.toBeNull();

      resetMemoRenderCounts();
      memoTracker.tracking = true;

      fireEvent.mouseEnter(lessonNodeWithoutPrereqs);
      expect(screen.getByLabelText('Quick status menu')).toBeInTheDocument();

      fireEvent.mouseLeave(lessonNodeWithoutPrereqs);
      act(() => {
        vi.advanceTimersByTime(250);
      });
      expect(screen.queryByLabelText('Quick status menu')).not.toBeInTheDocument();

      expect(memoTracker.counts.CourseTreeSvg ?? 0).toBe(0);
      expect(memoTracker.counts.ChapterNode ?? 0).toBe(0);
      expect(memoTracker.counts.SupplementNode ?? 0).toBe(0);
      expect(memoTracker.counts.LessonNode ?? 0).toBe(0);
      expect(memoTracker.counts.EdgesLayer ?? 0).toBe(0);

      // Hovering a lesson with 1 prerequisite renders only CourseTreeSvg (1) + the 1 highlighted LessonNode (1)
      resetMemoRenderCounts();
      fireEvent.mouseEnter(lessonNodeWithOnePrereq);
      expect(screen.getByLabelText('Quick status menu')).toBeInTheDocument();

      expect(memoTracker.counts.CourseTreeSvg ?? 0).toBe(1);
      expect(memoTracker.counts.LessonNode ?? 0).toBe(1);
      expect(memoTracker.counts.ChapterNode ?? 0).toBe(0);
      expect(memoTracker.counts.SupplementNode ?? 0).toBe(0);
      expect(memoTracker.counts.EdgesLayer ?? 0).toBe(0);
    } finally {
      memoTracker.tracking = false;
      resetMemoRenderCounts();
      vi.useRealTimers();
    }
  });
});
