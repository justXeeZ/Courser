import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import {
  installBrowserMocks,
  renderApp,
  resetBrowserState,
  STORAGE_KEYS,
  type BrowserMocksHandle,
} from './helpers/appHarness';
import {
  buildPrototypeAttackCourseJson,
  buildPrototypeAttackProgressJson,
  buildValidCourseExportPayload,
} from './helpers/fixtures';

function expectProgressBadge(text: string | RegExp): void {
  expect(screen.getAllByText(text).length).toBeGreaterThanOrEqual(1);
}

function clickProgressFilter(label: 'All' | 'Todo' | 'Learning' | 'Done' | 'Skipped'): void {
  const buttons = screen.getAllByRole('button', { name: label });
  fireEvent.click(buttons[0]);
}

function hasMobileTouchTarget44(el: HTMLElement): boolean {
  const rect = el.getBoundingClientRect();
  if (rect.width >= 44 && rect.height >= 44) {
    return true;
  }

  const cls = el.getAttribute('class') ?? '';
  const hasHeightClass =
    /(?:^|\s)(?:max-sm:)?(?:min-h-\[44px\]|min-h-11|h-11)(?:\s|$)/.test(cls) ||
    /(?:after|before):[^\s]*(?:-inset-(?!x-|y-)|-inset-y-|min-h-\[44px\]|min-h-11|h-11|h-\[44px\])/.test(
      cls
    );
  const hasWidthClass =
    /(?:^|\s)(?:max-sm:)?(?:min-w-\[44px\]|min-w-11|w-11)(?:\s|$)/.test(cls) ||
    /(?:after|before):[^\s]*(?:-inset-(?!x-|y-)|-inset-x-|min-w-\[44px\]|min-w-11|w-11|w-\[44px\])/.test(
      cls
    );

  const inlineMinH = parseFloat(el.style.minHeight || '0');
  const inlineMinW = parseFloat(el.style.minWidth || '0');

  return (hasHeightClass && hasWidthClass) || (inlineMinH >= 44 && inlineMinW >= 44);
}

describe('Area A2: Course Tree, Checklist, Progress & Corrupt Recovery', () => {
  let mocks: BrowserMocksHandle;

  beforeEach(async () => {
    await resetBrowserState();
    mocks = installBrowserMocks({ innerWidth: 1280 });
  });

  afterEach(async () => {
    mocks.restore();
    await resetBrowserState();
  });

  // =========================================================================
  // Tier 1 — Feature Coverage
  // =========================================================================

  it('T1.1 renders DEMO201 tree with chapters, lessons, and teal supplements, opens drawer on click, and honors deep-link URLs', async () => {
    renderApp('/course/demo201-feature-showcase');

    expect(
      await screen.findByRole(
        'heading',
        { level: 1, name: 'Feature Showcase: Sample Course' },
        { timeout: 5000 }
      )
    ).toBeInTheDocument();

    const treeSvg = await screen.findByRole('img', { name: 'Interactive course tree' });
    expect(treeSvg).toBeInTheDocument();

    const ch1Node = treeSvg.querySelector(
      'g[data-node-id="demo201-ch1-foundations-core-layouts"]'
    ) as SVGGElement;
    const l1Node = treeSvg.querySelector(
      'g[data-node-id="demo201-ch1-l1-course-overview-tree-structure"]'
    ) as SVGGElement;
    const midtermNode = treeSvg.querySelector(
      'g[data-node-id="demo201-s1-midterm-checkpoint"]'
    ) as SVGGElement;
    const cheatSheetNode = treeSvg.querySelector(
      'g[data-node-id="demo201-ch2-l1-s1-recurrence-cheat-sheet"]'
    ) as SVGGElement;

    expect(ch1Node).not.toBeNull();
    expect(ch1Node).toHaveAttribute('data-node-kind', 'chapter');
    expect(l1Node).not.toBeNull();
    expect(l1Node).toHaveAttribute('data-node-kind', 'lesson');
    expect(midtermNode).not.toBeNull();
    expect(midtermNode).toHaveAttribute('data-node-kind', 'supplement');
    expect(midtermNode.querySelector('rect.node-rect')).toHaveAttribute(
      'fill',
      'var(--svg-supplement-fill)'
    );
    expect(cheatSheetNode).not.toBeNull();
    expect(cheatSheetNode).toHaveAttribute('data-node-kind', 'supplement');

    // Clicking chapter opens chapter drawer
    fireEvent.click(ch1Node);
    const chDialog = await screen.findByRole('dialog', {
      name: '1. Foundations & Core Layouts',
    });
    expect(within(chDialog).getByTestId('chapter-position-tag')).toHaveTextContent('Ch1');
    fireEvent.keyDown(window, { key: 'Escape' });
    await waitFor(() => {
      expect(
        screen.queryByRole('dialog', { name: '1. Foundations & Core Layouts' })
      ).not.toBeInTheDocument();
    });

    // Clicking lesson opens lesson drawer
    fireEvent.click(l1Node);
    const l1Dialog = await screen.findByRole('dialog', {
      name: 'Course Overview & Tree Structure',
    });
    expect(within(l1Dialog).getByTestId('lesson-position-tag')).toHaveTextContent('Ch1 / L1');
    fireEvent.keyDown(window, { key: 'Escape' });
    await waitFor(() => {
      expect(
        screen.queryByRole('dialog', { name: 'Course Overview & Tree Structure' })
      ).not.toBeInTheDocument();
    });

    // Clicking teal spine supplement opens supplement drawer
    fireEvent.click(midtermNode);
    const supDialog = await screen.findByRole('dialog', { name: 'Midterm Checkpoint' });
    expect(within(supDialog).getByTestId('supplement-position-tag')).toHaveTextContent('S1');

    // Deep-link ?lesson=
    await resetBrowserState();
    renderApp(
      '/course/demo201-feature-showcase?lesson=demo201-ch2-l1-asymptotic-notation-recurrences'
    );
    const deepLesson = await screen.findByRole('dialog', {
      name: 'Asymptotic Notation & Recurrences',
    });
    expect(within(deepLesson).getByTestId('lesson-position-tag')).toHaveTextContent('Ch2 / L1');

    // Deep-link ?chapter=
    await resetBrowserState();
    renderApp('/course/demo201-feature-showcase?chapter=demo201-ch3-capstone-lab-milestone');
    const deepChapter = await screen.findByRole('dialog', {
      name: '3. Capstone Lab Milestone',
    });
    expect(within(deepChapter).getByTestId('chapter-position-tag')).toHaveTextContent('Ch3');

    // Deep-link ?supplement=
    await resetBrowserState();
    renderApp('/course/demo201-feature-showcase?supplement=demo201-s1-midterm-checkpoint');
    const deepSupplement = await screen.findByRole('dialog', { name: 'Midterm Checkpoint' });
    expect(within(deepSupplement).getByTestId('supplement-position-tag')).toHaveTextContent('S1');

    // Unknown item query param fails closed without crashing
    await resetBrowserState();
    renderApp('/course/demo201-feature-showcase?lesson=non-existent-lesson-id');
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Feature Showcase: Sample Course' })
    ).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('T1.2 toggles chapter collapse/expand in Syllabus Checklist, updates inline checkmarks, and syncs ProgressStrip counts', async () => {
    renderApp('/course/demo201-feature-showcase');

    expect(
      await screen.findByRole(
        'heading',
        { level: 1, name: 'Feature Showcase: Sample Course' },
        { timeout: 5000 }
      )
    ).toBeInTheDocument();

    expectProgressBadge('0% Done');
    expect(screen.getByText('0 of 14 Required Items Done')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('tab', { name: /Syllabus Checklist/i }));

    // Sub-lesson is initially visible
    expect(
      screen.getByRole('button', { name: /^Course Overview & Tree Structure/i })
    ).toBeInTheDocument();

    // Collapse Chapter 1
    const collapseBtn = screen.getByRole('button', {
      name: 'Collapse 1. Foundations & Core Layouts',
    });
    expect(collapseBtn).toHaveAttribute('aria-expanded', 'true');
    fireEvent.click(collapseBtn);

    const expandBtn = screen.getByRole('button', {
      name: 'Expand 1. Foundations & Core Layouts',
    });
    expect(expandBtn).toHaveAttribute('aria-expanded', 'false');
    expect(
      screen.queryByRole('button', { name: /^Course Overview & Tree Structure/i })
    ).not.toBeInTheDocument();

    // Expand Chapter 1
    fireEvent.click(expandBtn);
    expect(
      screen.getByRole('button', { name: /^Course Overview & Tree Structure/i })
    ).toBeInTheDocument();

    // Toggle inline Done checkmark for L1
    const toggleBtn = screen.getByRole('button', {
      name: 'Toggle done for Course Overview & Tree Structure',
    });
    fireEvent.click(toggleBtn);

    expect(screen.getByText('1/4')).toBeInTheDocument();
    expectProgressBadge('7% Done');
    expect(screen.getByText('1 of 14 Required Items Done')).toBeInTheDocument();

    const stored = JSON.parse(localStorage.getItem(STORAGE_KEYS.progress) ?? '{}') as {
      statuses?: Record<string, Record<string, string>>;
    };
    expect(
      stored.statuses?.['demo201-feature-showcase']?.[
        'demo201-ch1-l1-course-overview-tree-structure'
      ]
    ).toBe('done');

    // Toggle back to Todo
    fireEvent.click(toggleBtn);
    expect(screen.getByText('0/4')).toBeInTheDocument();
    expectProgressBadge('0% Done');
    expect(screen.getByText('0 of 14 Required Items Done')).toBeInTheDocument();
  });

  it('T1.3 standardizes drawer tabs to Materials/Overview and Notes (never Study Notes, hidden when empty), supports L/D/S/Arrow/Esc shortcuts, and shows DrawerNavFooter', async () => {
    renderApp(
      '/course/demo201-feature-showcase?lesson=demo201-ch1-l1-course-overview-tree-structure'
    );

    const drawer = await screen.findByRole(
      'dialog',
      {
        name: 'Course Overview & Tree Structure',
      },
      { timeout: 5000 }
    );

    // Standardized tab labels ([DES-007]): "Materials" and "Notes", never "Study Notes"
    expect(within(drawer).getByRole('tab', { name: 'Materials' })).toBeInTheDocument();
    expect(within(drawer).getByRole('tab', { name: 'Notes' })).toBeInTheDocument();
    expect(within(drawer).queryByRole('tab', { name: 'Study Notes' })).not.toBeInTheDocument();

    fireEvent.click(within(drawer).getByRole('tab', { name: 'Notes' }));
    expect(
      within(drawer).getByText(/About 1\. Foundations & Core Layouts/i)
    ).toBeInTheDocument();
    fireEvent.click(within(drawer).getByRole('tab', { name: 'Materials' }));

    // DrawerNavFooter present with prev/next and shortcut legend
    const footer = within(drawer).getByTestId('drawer-nav-footer');
    expect(footer).toBeInTheDocument();
    expect(
      within(footer).getByRole('button', { name: /1\. Foundations & Core Layouts/i })
    ).toBeInTheDocument();
    expect(
      within(footer).getByRole('button', { name: /Left Branch Placement Example/i })
    ).toBeInTheDocument();

    // L / D / S shortcuts
    fireEvent.keyDown(window, { key: 'l' });
    expect(within(drawer).getByRole('button', { name: /Learning/i })).toHaveAttribute(
      'aria-pressed',
      'true'
    );
    expectProgressBadge('1 Learning');

    fireEvent.keyDown(window, { key: 'd' });
    expect(within(drawer).getByRole('button', { name: /Done/i })).toHaveAttribute(
      'aria-pressed',
      'true'
    );
    expect(screen.getByText('1 of 14 Required Items Done')).toBeInTheDocument();

    fireEvent.keyDown(window, { key: 's' });
    expect(within(drawer).getByRole('button', { name: /Skip/i })).toHaveAttribute(
      'aria-pressed',
      'true'
    );
    expectProgressBadge('1 Skipped');
    expect(screen.getByText('0 of 13 Required Items Done')).toBeInTheDocument();

    // ArrowRight / ArrowLeft navigation
    fireEvent.keyDown(window, { key: 'ArrowRight' });
    const nextDrawer = await screen.findByRole('dialog', {
      name: 'Left Branch Placement Example',
    });
    expect(within(nextDrawer).getByTestId('lesson-position-tag')).toHaveTextContent('Ch1 / L2');

    fireEvent.keyDown(window, { key: 'ArrowLeft' });
    expect(
      await screen.findByRole('dialog', { name: 'Course Overview & Tree Structure' })
    ).toBeInTheDocument();

    // Esc closes drawer
    fireEvent.keyDown(window, { key: 'Escape' });
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });

    // Empty resources + empty notes multi-lesson chapter shows "Overview" and hides "Notes"
    await resetBrowserState();
    const emptyNotesCourse = buildValidCourseExportPayload({
      code: 'TAB101',
      slug: 'tab101-drawer-tabs',
      chapters: [
        {
          id: 'tab101-ch1-intro',
          order: 1,
          title: '1. Intro Chapter',
          description: 'Multi-lesson chapter with no materials and no notes.',
          lessons: [
            {
              id: 'tab101-ch1-l1-topic',
              title: 'Topic Without Notes',
              summary: 'Has no notes.',
              resources: [],
            },
          ],
        },
      ],
      supplements: [],
    }).course;
    localStorage.setItem(
      STORAGE_KEYS.catalog,
      JSON.stringify({ version: 2, courses: [emptyNotesCourse] })
    );

    renderApp('/course/tab101-drawer-tabs?chapter=tab101-ch1-intro');
    const chEmptyDialog = await screen.findByRole('dialog', { name: '1. Intro Chapter' });
    expect(within(chEmptyDialog).getByRole('tab', { name: 'Overview' })).toBeInTheDocument();
    expect(within(chEmptyDialog).queryByRole('tab', { name: 'Notes' })).not.toBeInTheDocument();
    expect(
      within(chEmptyDialog).queryByRole('tab', { name: 'Study Notes' })
    ).not.toBeInTheDocument();

    // Navigate to lesson without notes: "Materials" present, "Notes" hidden
    fireEvent.keyDown(window, { key: 'ArrowRight' });
    const lessonEmptyDialog = await screen.findByRole('dialog', {
      name: 'Topic Without Notes',
    });
    expect(
      within(lessonEmptyDialog).getByRole('tab', { name: 'Materials' })
    ).toBeInTheDocument();
    expect(
      within(lessonEmptyDialog).queryByRole('tab', { name: 'Notes' })
    ).not.toBeInTheDocument();
    expect(
      within(lessonEmptyDialog).queryByRole('tab', { name: 'Study Notes' })
    ).not.toBeInTheDocument();
  });

  it('T1.4 supports Shift+Click quick-cycle and right-click / M / Shift+F10 QuickStatusPill on CourseTreeCanvas', async () => {
    renderApp('/course/demo201-feature-showcase');

    const treeSvg = await screen.findByRole(
      'img',
      { name: 'Interactive course tree' },
      { timeout: 5000 }
    );
    expect(screen.getByText('0 of 14 Required Items Done')).toBeInTheDocument();

    const l1Node = treeSvg.querySelector(
      'g[data-node-id="demo201-ch1-l1-course-overview-tree-structure"]'
    ) as SVGGElement;
    const l2Node = treeSvg.querySelector(
      'g[data-node-id="demo201-ch1-l2-left-branch-placement-example"]'
    ) as SVGGElement;
    const l3Node = treeSvg.querySelector(
      'g[data-node-id="demo201-ch1-l3-right-branch-placement-example"]'
    ) as SVGGElement;
    const ch3Leaf = treeSvg.querySelector(
      'g[data-node-id="demo201-ch3-capstone-lab-milestone"]'
    ) as SVGGElement;
    const ch4Leaf = treeSvg.querySelector(
      'g[data-node-id="demo201-ch4-final-exam-course-retrospective"]'
    ) as SVGGElement;

    // Shift+Click toggles Done on lesson and back
    fireEvent.click(l1Node, { shiftKey: true });
    expect(l1Node).toHaveAttribute('data-status', 'done');
    expect(screen.getByText('1 of 14 Required Items Done')).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    fireEvent.click(l1Node, { shiftKey: true });
    expect(l1Node).toHaveAttribute('data-status', 'todo');
    expect(screen.getByText('0 of 14 Required Items Done')).toBeInTheDocument();

    // Shift+Click on leaf chapter
    fireEvent.click(ch3Leaf, { shiftKey: true });
    expect(ch3Leaf).toHaveAttribute('data-status', 'done');
    expect(screen.getByText('1 of 14 Required Items Done')).toBeInTheDocument();

    // Right-click opens QuickStatusPill
    fireEvent.contextMenu(l2Node);
    const rcPill = screen.getByLabelText('Quick status menu');
    fireEvent.click(within(rcPill).getByRole('menuitem', { name: 'Learning' }));
    expect(l2Node).toHaveAttribute('data-status', 'learning');
    expectProgressBadge('1 Learning');

    fireEvent.click(within(rcPill).getByRole('menuitem', { name: /Reset to Todo/i }));
    expect(l2Node).toHaveAttribute('data-status', 'todo');
    expect(screen.queryByText('1 Learning')).not.toBeInTheDocument();

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByLabelText('Quick status menu')).not.toBeInTheDocument();

    // Keyboard M opens QuickStatusPill
    l3Node.focus();
    fireEvent.keyDown(l3Node, { key: 'm' });
    const mPill = screen.getByLabelText('Quick status menu');
    fireEvent.click(within(mPill).getByRole('menuitem', { name: 'Skip' }));
    expect(l3Node).toHaveAttribute('data-status', 'skipped');
    expectProgressBadge('1 Skipped');
    expect(screen.getByText('1 of 13 Required Items Done')).toBeInTheDocument();
    fireEvent.keyDown(window, { key: 'Escape' });

    // Keyboard Shift+F10 opens QuickStatusPill on leaf chapter
    ch4Leaf.focus();
    fireEvent.keyDown(ch4Leaf, { key: 'F10', shiftKey: true });
    const f10Pill = screen.getByLabelText('Quick status menu');
    fireEvent.click(within(f10Pill).getByRole('menuitem', { name: 'Done' }));
    expect(ch4Leaf).toHaveAttribute('data-status', 'done');
    expect(screen.getByText('2 of 13 Required Items Done')).toBeInTheDocument();
  });

  it('T1.5 renders RecommendedPrerequisites chips with accent tint AND position tag, green check when done, and navigates on click', async () => {
    const mixedCourse = buildValidCourseExportPayload({
      code: 'PRE101',
      slug: 'pre101-mixed-prereqs',
      chapters: [
        {
          id: 'pre101-ch1-basics',
          order: 1,
          title: '1. Basics',
          description: 'Chapter 1',
          lessons: [
            {
              id: 'pre101-ch1-l1-first',
              title: 'First Lesson',
              summary: 'Done prereq lesson',
              resources: [],
            },
            {
              id: 'pre101-ch1-l2-second',
              title: 'Second Lesson',
              summary: 'Neutral prereq lesson',
              resources: [],
            },
          ],
        },
        {
          id: 'pre101-ch2-target',
          order: 2,
          title: '2. Target Milestone',
          description: 'Depends on Ch1, Ch1/L1 (done), Ch1/L2 (todo), and S1 (todo)',
          prerequisites: [
            'pre101-ch1-basics',
            'pre101-ch1-l1-first',
            'pre101-ch1-l2-second',
            'pre101-s1-appendix',
          ],
          lessons: [],
        },
      ],
      supplements: [
        {
          id: 'pre101-s1-appendix',
          title: 'Formula Appendix',
          summary: 'Teal supplement prereq',
          afterChapterOrder: 1,
          resources: [],
        },
      ],
    }).course;

    localStorage.setItem(
      STORAGE_KEYS.catalog,
      JSON.stringify({ version: 2, courses: [mixedCourse] })
    );
    localStorage.setItem(
      STORAGE_KEYS.progress,
      JSON.stringify({
        version: 1,
        statuses: {
          'pre101-mixed-prereqs': {
            'pre101-ch1-l1-first': 'done',
          },
        },
        bookmarks: [],
      })
    );

    renderApp('/course/pre101-mixed-prereqs?chapter=pre101-ch2-target');

    const dialog = await screen.findByRole(
      'dialog',
      { name: '2. Target Milestone' },
      { timeout: 5000 }
    );
    const prereqBox = within(dialog).getByText(/Recommended Prerequisites/i).parentElement!;

    const chChip = within(prereqBox).getByRole('button', { name: /1\. Basics/i });
    const doneLessonChip = within(prereqBox).getByRole('button', { name: /First Lesson/i });
    const neutralLessonChip = within(prereqBox).getByRole('button', {
      name: /Second Lesson/i,
    });
    const supChip = within(prereqBox).getByRole('button', { name: /Formula Appendix/i });

    // Neutral chips must show BOTH position tag AND subtle accent background tint ([DES-005] / R4 #6)
    expect(chChip).toHaveTextContent(/\bCh1\b/);
    expect(chChip.className).toMatch(/--tag-amber-bg|--accent-amber/);
    expect(chChip.className).not.toMatch(/(?:^|\s)bg-\[var\(--surface-1\)\](?:\s|$)/);

    expect(neutralLessonChip).toHaveTextContent(/Ch1\s*[·/]\s*L2/);
    expect(neutralLessonChip.className).toMatch(/--tag-peach-bg|--accent-peach/);
    expect(neutralLessonChip.className).not.toMatch(/(?:^|\s)bg-\[var\(--surface-1\)\](?:\s|$)/);

    expect(supChip).toHaveTextContent(/\bS1\b/);
    expect(supChip.className).toMatch(/--tag-teal-bg|--accent-teal/);
    expect(supChip.className).not.toMatch(/(?:^|\s)bg-\[var\(--surface-1\)\](?:\s|$)/);

    // Done prerequisite chip shows green completion indicator + position tag
    expect(doneLessonChip).toHaveTextContent(/Ch1\s*[·/]\s*L1/);
    expect(doneLessonChip.className).toContain('--status-done-bg');
    expect(doneLessonChip.querySelector('svg.lucide-circle-check')).not.toBeNull();

    // Clicking a prerequisite chip navigates to that item's drawer
    fireEvent.click(chChip);
    expect(await screen.findByRole('dialog', { name: '1. Basics' })).toBeInTheDocument();
  });

  // =========================================================================
  // Tier 2 — Boundary & Corner Cases
  // =========================================================================

  it('T2.1 computes skip math correctly when all lessons in a chapter or course are skipped (0/0 badge, required=0, 100% done)', async () => {
    const skipCourse = buildValidCourseExportPayload({
      code: 'SKP101',
      slug: 'skp101-skip-math',
      chapters: [
        {
          id: 'skp101-ch1-all-skipped',
          order: 1,
          title: '1. Optional Module',
          description: 'All lessons will be skipped.',
          lessons: [
            { id: 'skp101-ch1-l1-a', title: 'Optional A', summary: 'A', resources: [] },
            { id: 'skp101-ch1-l2-b', title: 'Optional B', summary: 'B', resources: [] },
            { id: 'skp101-ch1-l3-c', title: 'Optional C', summary: 'C', resources: [] },
          ],
        },
      ],
      supplements: [],
    }).course;

    localStorage.setItem(
      STORAGE_KEYS.catalog,
      JSON.stringify({ version: 2, courses: [skipCourse] })
    );
    localStorage.setItem(
      STORAGE_KEYS.progress,
      JSON.stringify({
        version: 1,
        statuses: {
          'skp101-skip-math': {
            'skp101-ch1-l1-a': 'skipped',
            'skp101-ch1-l2-b': 'skipped',
          },
        },
        bookmarks: [],
      })
    );

    renderApp('/course/skp101-skip-math');
    const treeSvg = await screen.findByRole(
      'img',
      { name: 'Interactive course tree' },
      { timeout: 5000 }
    );

    expect(screen.getByText('0 of 1 Required Items Done')).toBeInTheDocument();
    expectProgressBadge('0% Done');

    // Skip the final remaining lesson via QuickStatusPill
    const lastLessonNode = treeSvg.querySelector(
      'g[data-node-id="skp101-ch1-l3-c"]'
    ) as SVGGElement;
    fireEvent.contextMenu(lastLessonNode);
    const pill = screen.getByLabelText('Quick status menu');
    fireEvent.click(within(pill).getByRole('menuitem', { name: 'Skip' }));
    fireEvent.keyDown(window, { key: 'Escape' });

    // Chapter badge renders 0/0 with slate skipped fill (#64748b), course required=0 & 100% Done
    const ch1Node = treeSvg.querySelector(
      'g[data-node-id="skp101-ch1-all-skipped"]'
    ) as SVGGElement;
    expect(ch1Node.textContent).toContain('0/0');
    const ch1PillRect = ch1Node.querySelector('rect[rx="10"]');
    expect(ch1PillRect).toHaveAttribute('fill', '#64748b');

    expect(screen.getByText('0 of 0 Required Items Done')).toBeInTheDocument();
    expectProgressBadge('3 Skipped');
    expectProgressBadge('100% Done');

    // Verify ChecklistView shows 0/0 and 3 skipped too
    fireEvent.click(screen.getByRole('tab', { name: /Syllabus Checklist/i }));
    const chTags = screen.getByTestId('checklist-chapter-tags');
    expect(within(chTags).getByText('0/0')).toBeInTheDocument();
    expect(within(chTags).getByText('3 skipped')).toBeInTheDocument();
  });

  it('T2.2 handles non-trackable supplements (GUIDE101 Ch4 S1 & DEMO201 Ch1 S1): dashed border, Informational Info badge, excluded totals, dimmed under filter', async () => {
    // 1) GUIDE101 Ch4 S1
    renderApp('/course/guide101-quick-start');
    const guideTree = await screen.findByRole(
      'img',
      { name: 'Interactive course tree' },
      { timeout: 5000 }
    );
    expect(screen.getByText('0 of 14 Required Items Done')).toBeInTheDocument();

    const guideInfoNode = guideTree.querySelector(
      'g[data-node-id="guide101-ch4-s1-supplements-overview"]'
    ) as SVGGElement;
    expect(guideInfoNode).toHaveAttribute('data-status', 'info');
    expect(guideInfoNode.querySelector('rect.node-rect')).toHaveAttribute(
      'stroke-dasharray',
      '6 3'
    );

    // Shift+Click does not alter totals
    fireEvent.click(guideInfoNode, { shiftKey: true });
    expect(screen.getByText('0 of 14 Required Items Done')).toBeInTheDocument();

    // Click opens drawer with Informational + Info icon (never Sparkles) and no status buttons
    const guideDrawer = await screen.findByRole('dialog', { name: 'Supplements Overview' });
    const infoPill = within(guideDrawer).getByText('Informational').closest('span')!;
    expect(infoPill.querySelector('svg.lucide-info')).not.toBeNull();
    expect(infoPill.querySelector('svg.lucide-sparkles')).toBeNull();
    expect(within(guideDrawer).queryByRole('button', { name: /^Done$/i })).not.toBeInTheDocument();
    fireEvent.keyDown(window, { key: 'Escape' });

    // Filter by Done -> non-trackable supplement dims to opacity 0.3 ([DES-015])
    clickProgressFilter('Done');
    expect(guideInfoNode.style.opacity).toBe('0.3');

    // 2) DEMO201 Ch1 S1
    await resetBrowserState();
    renderApp('/course/demo201-feature-showcase');
    const demoTree = await screen.findByRole('img', { name: 'Interactive course tree' });
    expect(screen.getByText('0 of 14 Required Items Done')).toBeInTheDocument();

    const demoInfoNode = demoTree.querySelector(
      'g[data-node-id="demo201-ch1-s1-syllabus-reference-card"]'
    ) as SVGGElement;
    expect(demoInfoNode).toHaveAttribute('data-status', 'info');
    expect(demoInfoNode.querySelector('rect.node-rect')).toHaveAttribute('stroke-dasharray', '6 3');

    fireEvent.click(demoInfoNode);
    const demoDrawer = await screen.findByRole('dialog', { name: 'Syllabus Reference Card' });
    const demoInfoPill = within(demoDrawer).getByText('Informational').closest('span')!;
    expect(demoInfoPill.querySelector('svg.lucide-info')).not.toBeNull();
    expect(demoInfoPill.querySelector('svg.lucide-sparkles')).toBeNull();
    fireEvent.keyDown(window, { key: 'Escape' });

    clickProgressFilter('Done');
    expect(demoInfoNode.style.opacity).toBe('0.3');
  });

  it('T2.3 keeps multi-lesson chapters un-dimmed when only a child supplement matches Done filter and renders spine supplement pill with done/required + skipped fill', async () => {
    const supFilterCourse = buildValidCourseExportPayload({
      code: 'SUP301',
      slug: 'sup301-chapter-dim-and-spine',
      chapters: [
        {
          id: 'sup301-ch1-with-ch-sup',
          order: 1,
          title: '1. Chapter With Done Chapter Supplement',
          description: 'Lesson is todo, chapter supplement is done.',
          lessons: [
            {
              id: 'sup301-ch1-l1-todo',
              title: 'Todo Lesson One',
              summary: 'Todo',
              resources: [],
            },
          ],
          supplements: [
            {
              id: 'sup301-ch1-s1-done',
              title: 'Done Chapter Supplement',
              summary: 'Trackable done',
              side: 'right',
              resources: [],
            },
          ],
        },
        {
          id: 'sup301-ch2-with-lesson-sup',
          order: 2,
          title: '2. Chapter With Done Lesson Supplement',
          description: 'Lesson is todo, lesson supplement is done.',
          lessons: [
            {
              id: 'sup301-ch2-l1-todo',
              title: 'Todo Lesson Two',
              summary: 'Todo',
              resources: [],
              supplements: [
                {
                  id: 'sup301-ch2-l1-s1-done',
                  title: 'Done Lesson Supplement',
                  summary: 'Trackable done',
                  side: 'down',
                  resources: [],
                },
              ],
            },
          ],
        },
        {
          id: 'sup301-ch3-all-todo',
          order: 3,
          title: '3. Chapter All Todo',
          description: 'No matching done items.',
          lessons: [
            {
              id: 'sup301-ch3-l1-todo',
              title: 'Todo Lesson Three',
              summary: 'Todo',
              resources: [],
            },
          ],
        },
      ],
      supplements: [
        {
          id: 'sup301-s1-spine-mixed',
          title: 'Spine Mixed Supplement',
          summary: '1 done + 1 skipped',
          afterChapterOrder: 1,
          resources: [],
          children: [
            {
              id: 'sup301-s1-s1-child-done',
              title: 'Spine Child Done',
              summary: 'Done child',
              side: 'left',
              resources: [],
            },
            {
              id: 'sup301-s1-s2-child-skip',
              title: 'Spine Child Skipped',
              summary: 'Skipped child',
              side: 'right',
              resources: [],
            },
          ],
        },
        {
          id: 'sup301-s2-spine-todo',
          title: 'Spine Todo Supplement',
          summary: '0 done / 1 required',
          afterChapterOrder: 2,
          resources: [],
          children: [
            {
              id: 'sup301-s2-s1-child-todo',
              title: 'Spine Child Todo',
              summary: 'Todo child',
              side: 'left',
              resources: [],
            },
          ],
        },
        {
          id: 'sup301-s3-spine-all-skip',
          title: 'Spine Skipped Supplement',
          summary: 'All skipped -> 0/0',
          afterChapterOrder: 3,
          resources: [],
          children: [
            {
              id: 'sup301-s3-s1-child-skip',
              title: 'Spine Child All Skip',
              summary: 'Skipped child',
              side: 'right',
              resources: [],
            },
          ],
        },
      ],
    }).course;

    localStorage.setItem(
      STORAGE_KEYS.catalog,
      JSON.stringify({ version: 2, courses: [supFilterCourse] })
    );
    localStorage.setItem(
      STORAGE_KEYS.progress,
      JSON.stringify({
        version: 1,
        statuses: {
          'sup301-chapter-dim-and-spine': {
            'sup301-ch1-s1-done': 'done',
            'sup301-ch2-l1-s1-done': 'done',
            'sup301-s1-s1-child-done': 'done',
            'sup301-s1-s2-child-skip': 'skipped',
            'sup301-s3-s1-child-skip': 'skipped',
          },
        },
        bookmarks: [],
      })
    );

    renderApp('/course/sup301-chapter-dim-and-spine');
    const treeSvg = await screen.findByRole(
      'img',
      { name: 'Interactive course tree' },
      { timeout: 5000 }
    );

    // Spine parent supplement pills render done/required with matching semantic fills ([CODE-003] / [DES-016])
    const s1Node = treeSvg.querySelector('g[data-node-id="sup301-s1-spine-mixed"]') as SVGGElement;
    expect(s1Node.textContent).toContain('1/1');
    expect(s1Node.querySelector('rect[rx="10"]')).toHaveAttribute('fill', '#15803d');

    const s2Node = treeSvg.querySelector('g[data-node-id="sup301-s2-spine-todo"]') as SVGGElement;
    expect(s2Node.textContent).toContain('0/1');
    expect(s2Node.querySelector('rect[rx="10"]')).not.toHaveAttribute('fill', '#000000');

    const s3Node = treeSvg.querySelector(
      'g[data-node-id="sup301-s3-spine-all-skip"]'
    ) as SVGGElement;
    expect(s3Node.textContent).toContain('0/0');
    expect(s3Node.querySelector('rect[rx="10"]')).toHaveAttribute('fill', '#64748b');

    // Filter by Done -> chapters with done child/lesson supplements stay opacity: 1
    clickProgressFilter('Done');

    const ch1Node = treeSvg.querySelector(
      'g[data-node-id="sup301-ch1-with-ch-sup"]'
    ) as SVGGElement;
    const ch2Node = treeSvg.querySelector(
      'g[data-node-id="sup301-ch2-with-lesson-sup"]'
    ) as SVGGElement;
    const ch3Node = treeSvg.querySelector('g[data-node-id="sup301-ch3-all-todo"]') as SVGGElement;

    expect(ch1Node.style.opacity).toBe('1');
    expect(ch2Node.style.opacity).toBe('1');
    expect(ch3Node.style.opacity).toBe('0.3');
  });

  it('T2.4 initializes mobile 375x812 CourseTreeCanvas fit-to-width (<100%) with centered pan, working zoom controls, and >=44x44px mobile touch targets', async () => {
    mocks.restore();
    mocks = installBrowserMocks({ innerWidth: 375 });

    renderApp('/course/demo201-feature-showcase');

    const treeSvg = await screen.findByRole(
      'img',
      { name: 'Interactive course tree' },
      { timeout: 5000 }
    );
    const zoomWrapper = treeSvg.parentElement as HTMLElement;
    const resetZoomBtn = screen.getByRole('button', { name: 'Reset zoom' });

    const initialMatch = /(\d+)%/.exec(resetZoomBtn.textContent ?? '');
    expect(initialMatch).not.toBeNull();
    const initialPct = Number(initialMatch![1]);
    expect(initialPct).toBeGreaterThanOrEqual(50);
    expect(initialPct).toBeLessThan(100);
    expect(zoomWrapper.style.width).toBe(`${initialPct}%`);
    expect(zoomWrapper.style.transform).toMatch(/^translate\(-?\d+px, 0px\)$/);

    // Zoom controls work on mobile
    const zoomInBtn = screen.getByRole('button', { name: 'Zoom in' });
    const zoomOutBtn = screen.getByRole('button', { name: 'Zoom out' });
    const fitBtn = screen.getByRole('button', { name: 'Fit tree to screen' });

    fireEvent.click(zoomInBtn);
    expect(resetZoomBtn).toHaveTextContent(`${initialPct + 10}%`);

    fireEvent.click(zoomOutBtn);
    expect(resetZoomBtn).toHaveTextContent(`${initialPct}%`);

    fireEvent.click(resetZoomBtn);
    expect(resetZoomBtn).toHaveTextContent('100%');

    Object.defineProperty(screen.getByTestId('tree-scroll-container'), 'clientWidth', {
      configurable: true,
      value: 359,
    });
    fireEvent.click(fitBtn);
    expect(resetZoomBtn).toHaveTextContent(`${initialPct}%`);

    // < sm interactive buttons on ProgressStrip, CourseHeader, and CourseTreeCanvas must meet >= 44x44px hit-target sizing ([DES-019] / R4 #8)
    const mobileButtonsToCheck: HTMLElement[] = [
      zoomOutBtn,
      fitBtn,
      resetZoomBtn,
      zoomInBtn,
      screen.getByRole('button', { name: 'Expand course actions' }),
      screen.getByRole('button', { name: 'Bookmark course' }),
      ...screen.getAllByRole('button', { name: /^(All|Todo|Learning|Done|Skipped)$/ }),
    ];

    for (const btn of mobileButtonsToCheck) {
      expect(
        hasMobileTouchTarget44(btn),
        `Expected mobile control "${btn.getAttribute('aria-label') ?? btn.textContent}" (class="${btn.className}") to satisfy >=44x44px touch target sizing`
      ).toBe(true);
    }
  });

  it('T2.5 recovers corrupt catalog and progress localStorage safely with *_corrupt_backup, role="alert" banners, and no initial-mount overwrite', async () => {
    // 1) Clean/empty initial mount must NOT write catalog or progress back to localStorage ([SEC-007] / [PERF-004])
    renderApp('/');
    expect(
      await screen.findByText('Quick Start: Using Course Trees')
    ).toBeInTheDocument();
    expect(localStorage.getItem(STORAGE_KEYS.catalog)).toBeNull();
    expect(localStorage.getItem(STORAGE_KEYS.progress)).toBeNull();

    // 2) Corrupt progress JSON -> preserved in *_corrupt_backup, role="alert" banner rendered, raw key not overwritten ([SEC-001] / [PERF-004])
    await resetBrowserState();
    const rawCorruptProgress = '{corrupt-progress-payload!!!';
    localStorage.setItem(STORAGE_KEYS.progress, rawCorruptProgress);

    renderApp('/');
    expect(
      await screen.findByText('Quick Start: Using Course Trees')
    ).toBeInTheDocument();

    expect(localStorage.getItem(STORAGE_KEYS.progressCorruptBackup)).toBe(rawCorruptProgress);
    expect(localStorage.getItem(STORAGE_KEYS.progress)).toBe(rawCorruptProgress);

    const progressAlert = screen.getByRole('alert');
    expect(progressAlert).toHaveTextContent(/progress/i);
    fireEvent.click(within(progressAlert).getByRole('button', { name: 'Dismiss storage alert' }));
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();

    // 3) Corrupt catalog JSON -> preserved in *_corrupt_backup, role="alert" banner rendered, raw key not overwritten ([SEC-007] / [PERF-004])
    await resetBrowserState();
    const rawCorruptCatalog = '{corrupt-catalog-payload!!!';
    localStorage.setItem(STORAGE_KEYS.catalog, rawCorruptCatalog);

    renderApp('/');
    expect(
      await screen.findByText('Quick Start: Using Course Trees')
    ).toBeInTheDocument();

    expect(localStorage.getItem(STORAGE_KEYS.catalogCorruptBackup)).toBe(rawCorruptCatalog);
    expect(localStorage.getItem(STORAGE_KEYS.catalog)).toBe(rawCorruptCatalog);

    const catalogAlert = screen.getByRole('alert');
    expect(catalogAlert).toHaveTextContent(/catalog/i);
  });

  it('T2.6 hardens against prototype-key collisions (constructor, __proto__, prototype) in progress storage, catalog storage, and /course/constructor route', async () => {
    // 1) Navigating to /course/constructor must show Course Not Found cleanly without crashing or leaking Object.prototype
    renderApp('/course/constructor');
    expect(
      await screen.findByRole('heading', { name: 'Course Not Found' }, { timeout: 5000 })
    ).toBeInTheDocument();

    // 2) Seeding __proto__, constructor, and prototype keys in progress JSON must be rejected safely ([SEC-005])
    for (const protoKey of ['__proto__', 'constructor', 'prototype'] as const) {
      await resetBrowserState();
      const attackJson = buildPrototypeAttackProgressJson(protoKey);
      localStorage.setItem(STORAGE_KEYS.progress, attackJson);

      renderApp('/course/demo201-feature-showcase');
      expect(
        await screen.findByRole('heading', { level: 1, name: 'Feature Showcase: Sample Course' })
      ).toBeInTheDocument();
      expect(screen.getByText('0 of 14 Required Items Done')).toBeInTheDocument();
      expect(({} as Record<string, unknown>).polluted).toBeUndefined();

      expect(localStorage.getItem(STORAGE_KEYS.progressCorruptBackup)).toBe(attackJson);
      expect(screen.getByRole('alert')).toHaveTextContent(/progress/i);
    }

    // 3) Seeding a catalog course with slug "constructor" or "prototype" must be rejected and backed up ([SEC-005])
    for (const reservedSlug of ['constructor', 'prototype'] as const) {
      await resetBrowserState();
      const attackCourseEnvelope = JSON.parse(buildPrototypeAttackCourseJson(reservedSlug)) as {
        course: unknown;
      };
      const rawCatalog = JSON.stringify({
        version: 2,
        courses: [attackCourseEnvelope.course],
      });
      localStorage.setItem(STORAGE_KEYS.catalog, rawCatalog);

      renderApp(`/course/${reservedSlug}`);
      expect(await screen.findByRole('heading', { name: 'Course Not Found' })).toBeInTheDocument();
      expect(localStorage.getItem(STORAGE_KEYS.catalogCorruptBackup)).toBe(rawCatalog);
      expect(screen.getByRole('alert')).toHaveTextContent(/catalog/i);
    }
  });
});
