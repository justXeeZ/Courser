import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import {
  installBrowserMocks,
  renderApp,
  resetBrowserState,
  STORAGE_KEYS,
  type BrowserMocksHandle,
} from './helpers/appHarness';

function expectMobileHitTargetAtLeast44Px(element: HTMLElement): void {
  const rect = element.getBoundingClientRect();
  const hasComputedBox = rect.width >= 44 && rect.height >= 44;
  const cls = element.getAttribute('class') ?? '';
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
  const inlineMinH = parseFloat(element.style.minHeight || '0');
  const inlineMinW = parseFloat(element.style.minWidth || '0');
  const hasHitAreaUtility =
    (hasHeightClass && hasWidthClass) || (inlineMinH >= 44 && inlineMinW >= 44);
  expect(
    hasComputedBox || hasHitAreaUtility,
    `Expected >= 44x44 mobile hit target on "${element.getAttribute('aria-label') ?? element.textContent ?? element.tagName}", got rect=${Math.round(rect.width)}x${Math.round(rect.height)} className="${cls}"`
  ).toBe(true);
}

describe('Area A1 - Tier 1: Catalog, Navigation, Search & Theme Core Flows', () => {
  let mocks: BrowserMocksHandle;

  beforeEach(async () => {
    await resetBrowserState();
    mocks = installBrowserMocks({ innerWidth: 1280, matchMediaDark: false });
  });

  afterEach(async () => {
    mocks.restore();
    await resetBrowserState();
  });

  it('loads catalog hero, All Courses / Bookmarked / In Progress tabs, and renders Preparatory (GUIDE101) before Computer Science (DEMO201)', () => {
    renderApp('/');

    const main = screen.getByRole('main');
    const heroHeading = within(main).getByRole('heading', { level: 1, name: 'Courser' });
    expect(heroHeading).toBeInTheDocument();

    const tablist = within(main).getByRole('tablist');
    const allCoursesTab = within(tablist).getByRole('tab', { name: 'All Courses' });
    const bookmarkedTab = within(tablist).getByRole('tab', { name: 'Bookmarked' });
    const inProgressTab = within(tablist).getByRole('tab', { name: 'In Progress' });

    expect(allCoursesTab).toHaveAttribute('aria-selected', 'true');
    expect(bookmarkedTab).toHaveAttribute('aria-selected', 'false');
    expect(inProgressTab).toHaveAttribute('aria-selected', 'false');

    const deptHeadings = within(main).getAllByRole('heading', { level: 2 });
    expect(deptHeadings.map((heading) => heading.textContent)).toEqual([
      'Preparatory',
      'Computer Science',
    ]);

    const guideCode = within(main).getByText('GUIDE101');
    const demoCode = within(main).getByText('DEMO201');
    expect(
      Boolean(guideCode.compareDocumentPosition(demoCode) & Node.DOCUMENT_POSITION_FOLLOWING)
    ).toBe(true);

    expect(within(main).getByRole('link', { name: /Data formats/i })).toHaveAttribute(
      'href',
      '/docs/data-formats'
    );
  });

  it('bookmarks GUIDE101, updates Navbar badge, filters Bookmarked tab, and shows empty state on unbookmark', () => {
    renderApp('/');

    const header = screen.getByRole('banner');
    const bookmarkedNavLink = within(header).getByRole('link', { name: 'Bookmarked (0)' });
    expect(within(bookmarkedNavLink).queryByText('1')).not.toBeInTheDocument();

    fireEvent.click(
      screen.getByRole('button', { name: 'Bookmark Quick Start: Using Course Trees' })
    );

    expect(within(header).getByRole('link', { name: 'Bookmarked (1)' })).toBeInTheDocument();
    expect(within(bookmarkedNavLink).getByText('1')).toBeInTheDocument();

    const storedAfterBookmark = JSON.parse(
      window.localStorage.getItem(STORAGE_KEYS.progress) ?? '{}'
    ) as { bookmarks?: string[] };
    expect(storedAfterBookmark.bookmarks).toContain('guide101-quick-start');

    fireEvent.click(screen.getByRole('tab', { name: 'Bookmarked' }));
    expect(screen.getByRole('tab', { name: 'Bookmarked' })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByText('GUIDE101')).toBeInTheDocument();
    expect(screen.queryByText('DEMO201')).not.toBeInTheDocument();

    fireEvent.click(
      screen.getByRole('button', { name: 'Remove Quick Start: Using Course Trees bookmark' })
    );

    expect(within(header).getByRole('link', { name: 'Bookmarked (0)' })).toBeInTheDocument();
    expect(within(bookmarkedNavLink).queryByText('1')).not.toBeInTheDocument();
    expect(screen.queryByText('GUIDE101')).not.toBeInTheDocument();
    expect(screen.getByText('No bookmarked courses yet.')).toBeInTheDocument();
  });

  it('surfaces DEMO201 under In Progress after marking a lesson learning and shows non-bookmark empty guidance', async () => {
    renderApp('/');

    fireEvent.click(screen.getByRole('link', { name: 'Feature Showcase: Sample Course' }));

    const checklistTab = await screen.findByRole(
      'tab',
      { name: 'Syllabus Checklist' },
      { timeout: 5000 }
    );
    fireEvent.click(checklistTab);

    const lessonRowBtn = screen
      .getAllByRole('button', { name: /Course Overview & Tree Structure/i })
      .find((btn) => !btn.getAttribute('aria-label')?.startsWith('Toggle done'));
    expect(lessonRowBtn).toBeDefined();
    fireEvent.click(lessonRowBtn as HTMLElement);

    const drawer = await screen.findByRole('dialog', {
      name: 'Course Overview & Tree Structure',
    });
    const learningBtn = within(drawer).getByRole('button', { name: /^Learning$/i });
    fireEvent.click(learningBtn);
    expect(learningBtn).toHaveAttribute('aria-pressed', 'true');

    fireEvent.click(within(drawer).getByRole('button', { name: 'Close lesson drawer' }));
    fireEvent.click(screen.getByRole('link', { name: 'Courses' }));

    const inProgressTab = await screen.findByRole('tab', { name: 'In Progress' });
    fireEvent.click(inProgressTab);
    expect(inProgressTab).toHaveAttribute('aria-selected', 'true');

    const demoTitle = screen.getByText('Feature Showcase: Sample Course');
    const demoCard = demoTitle.closest('.group') as HTMLElement;
    expect(demoCard).not.toBeNull();
    expect(within(demoCard).getByText('DEMO201')).toBeInTheDocument();
    expect(within(demoCard).getByText('0%')).toBeInTheDocument();
    expect(screen.queryByText('GUIDE101')).not.toBeInTheDocument();

    // Verify clean empty In Progress tab uses non-bookmark guidance copy ([DES-008])
    await resetBrowserState();
    renderApp('/?tab=in-progress');

    expect(screen.getByRole('tab', { name: 'In Progress' })).toHaveAttribute(
      'aria-selected',
      'true'
    );
    const emptyHeading = screen.getByText('No courses in progress yet.');
    const emptyCard = emptyHeading.parentElement as HTMLElement;
    expect(emptyCard.textContent).not.toMatch(/bookmark/i);
    expect(emptyCard.textContent).toMatch(/start tracking|track/i);
  });

  it('opens SearchModal via Ctrl+K and /, queries Master Theorem / Midterm Checkpoint / Computer Science, announces status, and navigates via ArrowDown + Enter', async () => {
    renderApp('/');

    // Open via Ctrl+K
    fireEvent.keyDown(window, { key: 'k', ctrlKey: true });
    const searchDialog = screen.getByRole('dialog', {
      name: /Search courses, chapters, and lessons/i,
    });
    const searchInput = within(searchDialog).getByPlaceholderText(
      /Search courses, departments, chapters, or lessons/i
    );
    const statusRegion = within(searchDialog).getByRole('status');
    expect(statusRegion).toHaveTextContent(/2 results available\./i);

    // Search "Master Theorem" -> announces no matching results cleanly via role="status"
    fireEvent.change(searchInput, { target: { value: 'Master Theorem' } });
    expect(statusRegion).toHaveTextContent(/No matching courses, chapters, or lessons found\./i);

    // Search "Midterm Checkpoint" -> surfaces spine supplement result
    fireEvent.change(searchInput, { target: { value: 'Midterm Checkpoint' } });
    const midtermHit = within(searchDialog)
      .getAllByRole('button', { name: /Midterm Checkpoint/i })
      .find((btn) => within(btn).queryByText('DEMO201 · Supplement'));
    expect(midtermHit).toBeDefined();
    expect(statusRegion).toHaveTextContent(/results? available\./i);

    // Close via Escape, then reopen via /
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(
      screen.queryByRole('dialog', { name: /Search courses, chapters, and lessons/i })
    ).not.toBeInTheDocument();

    fireEvent.keyDown(window, { key: '/' });
    const reopenedDialog = screen.getByRole('dialog', {
      name: /Search courses, chapters, and lessons/i,
    });
    const reopenedInput = within(reopenedDialog).getByPlaceholderText(
      /Search courses, departments, chapters, or lessons/i
    );

    // Search "Computer Science" and navigate into chapter drawer via ArrowDown + Enter
    fireEvent.change(reopenedInput, { target: { value: 'Computer Science' } });
    expect(
      within(reopenedDialog).getByRole('button', {
        name: /DEMO201: Feature Showcase: Sample Course/i,
      })
    ).toBeInTheDocument();

    const chapterHit = within(reopenedDialog)
      .getAllByRole('button', { name: /1\. Foundations & Core Layouts/i })
      .find((btn) => within(btn).queryByText('chapter'));
    expect(chapterHit).toBeDefined();
    fireEvent.keyDown(reopenedInput, { key: 'ArrowDown' });
    expect(chapterHit).toHaveAttribute('data-active', 'true');

    fireEvent.keyDown(reopenedInput, { key: 'Enter' });
    expect(
      screen.queryByRole('dialog', { name: /Search courses, chapters, and lessons/i })
    ).not.toBeInTheDocument();

    const targetDrawer = await screen.findByRole(
      'dialog',
      {
        name: '1. Foundations & Core Layouts',
      },
      { timeout: 5000 }
    );
    expect(
      within(targetDrawer).getByRole('heading', { name: '1. Foundations & Core Layouts' })
    ).toBeInTheDocument();
  });

  it('cycles Navbar theme Light -> Dark -> System, toggles html.dark, and persists to localStorage', async () => {
    const firstRender = renderApp('/');

    expect(document.documentElement.classList.contains('dark')).toBe(false);
    fireEvent.click(screen.getByRole('button', { name: /Theme: System/i }));

    // Light
    expect(screen.getByRole('button', { name: /Theme: Light/i })).toBeInTheDocument();
    expect(window.localStorage.getItem(STORAGE_KEYS.theme)).toBe('light');
    expect(document.documentElement.classList.contains('dark')).toBe(false);

    // Light -> Dark
    fireEvent.click(screen.getByRole('button', { name: /Theme: Light/i }));
    expect(screen.getByRole('button', { name: /Theme: Dark/i })).toBeInTheDocument();
    expect(window.localStorage.getItem(STORAGE_KEYS.theme)).toBe('dark');
    expect(document.documentElement.classList.contains('dark')).toBe(true);

    // Dark -> System
    fireEvent.click(screen.getByRole('button', { name: /Theme: Dark/i }));
    expect(screen.getByRole('button', { name: /Theme: System/i })).toBeInTheDocument();
    expect(window.localStorage.getItem(STORAGE_KEYS.theme)).toBe('system');
    expect(document.documentElement.classList.contains('dark')).toBe(false);

    // Cycle back to Dark and verify persistence across remount
    fireEvent.click(screen.getByRole('button', { name: /Theme: System/i }));
    fireEvent.click(screen.getByRole('button', { name: /Theme: Light/i }));
    expect(window.localStorage.getItem(STORAGE_KEYS.theme)).toBe('dark');
    expect(document.documentElement.classList.contains('dark')).toBe(true);

    firstRender.unmount();
    document.documentElement.classList.remove('dark');

    renderApp('/');
    await waitFor(() => {
      expect(document.documentElement.classList.contains('dark')).toBe(true);
    });
    expect(screen.getByRole('button', { name: /Theme: Dark/i })).toBeInTheDocument();
  });
});

describe('Area A1 - Tier 2: Boundaries, 404 Routes, Responsive Layout & Docs', () => {
  let mocks: BrowserMocksHandle;

  beforeEach(async () => {
    await resetBrowserState();
    mocks = installBrowserMocks({ innerWidth: 1280, matchMediaDark: false });
  });

  afterEach(async () => {
    mocks.restore();
    await resetBrowserState();
  });

  it('renders dedicated NotFoundPage on unknown top-level route /this-route-does-not-exist-404 with Back to All Courses CTA', () => {
    renderApp('/this-route-does-not-exist-404');

    const main = screen.getByRole('main');
    expect(
      within(main).queryByRole('heading', { level: 1, name: 'Courser' })
    ).not.toBeInTheDocument();

    const notFoundHeading = within(main).getByRole('heading', { level: 1 });
    expect(notFoundHeading.textContent).toMatch(/404|Not Found/i);

    const backLink = within(main).getByRole('link', { name: 'Back to All Courses' });
    expect(backLink).toHaveAttribute('href', '/');

    fireEvent.click(backLink);
    expect(screen.getByRole('heading', { level: 1, name: 'Courser' })).toBeInTheDocument();
    expect(screen.getByText('GUIDE101')).toBeInTheDocument();
  });

  it('renders Course Not Found on unknown /course/:slug and /course/:slug/edit routes, and defaults invalid ?tab=bogus to All Courses', async () => {
    const viewRouteRender = renderApp('/course/does-not-exist-999');
    expect(
      await screen.findByRole('heading', { name: 'Course Not Found' }, { timeout: 5000 })
    ).toBeInTheDocument();
    expect(screen.getByText('does-not-exist-999')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Back to All Courses' })).toHaveAttribute('href', '/');
    viewRouteRender.unmount();

    const editRouteRender = renderApp('/course/does-not-exist-999/edit');
    expect(
      await screen.findByRole('heading', { name: 'Course Not Found' }, { timeout: 5000 })
    ).toBeInTheDocument();
    expect(screen.getByText('does-not-exist-999')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Back to All Courses' })).toHaveAttribute('href', '/');
    editRouteRender.unmount();

    renderApp('/?tab=bogus');
    expect(screen.getByRole('tab', { name: 'All Courses' })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('tab', { name: 'Bookmarked' })).toHaveAttribute('aria-selected', 'false');
    expect(screen.getByRole('tab', { name: 'In Progress' })).toHaveAttribute('aria-selected', 'false');
    expect(screen.getByText('GUIDE101')).toBeInTheDocument();
    expect(screen.getByText('DEMO201')).toBeInTheDocument();
  });

  it('hides Bookmarked label below sm on 375x812 Navbar while preserving icon, count badge, aria-label, and Search button', () => {
    mocks.setViewportWidth(375);
    window.localStorage.setItem(
      STORAGE_KEYS.progress,
      JSON.stringify({
        version: 1,
        statuses: {},
        bookmarks: ['guide101-quick-start'],
      })
    );

    renderApp('/');

    const header = screen.getByRole('banner');
    const bookmarkedLink = within(header).getByRole('link', { name: 'Bookmarked (1)' });
    expect(bookmarkedLink).toHaveAttribute('href', '/?tab=bookmarked');

    const bookmarkedText = within(bookmarkedLink).getByText('Bookmarked');
    expect(bookmarkedText).toHaveClass('hidden', 'sm:inline');

    const bookmarkIcon = bookmarkedLink.querySelector('svg');
    expect(bookmarkIcon).not.toBeNull();
    expect(bookmarkIcon).not.toHaveClass('hidden');

    const countBadge = within(bookmarkedLink).getByText('1');
    expect(countBadge).toBeInTheDocument();
    expect(countBadge).not.toHaveClass('hidden');

    const searchBtn = within(header).getByRole('button', { name: 'Search courses and lessons' });
    expect(searchBtn).toBeInTheDocument();
    expect(within(searchBtn).getByText('Search lessons...')).toHaveClass('hidden', 'md:inline');
  });

  it('provides >= 44x44px mobile hit targets on CourseCard actions and SearchModal close button at 375x812', () => {
    mocks.setViewportWidth(375);
    renderApp('/');

    const editLink = screen.getByRole('link', { name: 'Edit Quick Start: Using Course Trees' });
    const deleteBtn = screen.getByRole('button', { name: 'Delete Quick Start: Using Course Trees' });
    const bookmarkBtn = screen.getByRole('button', {
      name: 'Bookmark Quick Start: Using Course Trees',
    });

    expectMobileHitTargetAtLeast44Px(editLink);
    expectMobileHitTargetAtLeast44Px(deleteBtn);
    expectMobileHitTargetAtLeast44Px(bookmarkBtn);

    fireEvent.keyDown(window, { key: 'k', ctrlKey: true });
    const searchDialog = screen.getByRole('dialog', {
      name: /Search courses, chapters, and lessons/i,
    });
    const closeBtn = within(searchDialog).getByRole('button', { name: 'Close search' });
    expectMobileHitTargetAtLeast44Px(closeBtn);
  });

  it('lazy-loads /docs/data-formats with top-20 sticky TOC, no <header> in <main>, Courser branding, Supplement fields, and Copy JSON feedback', async () => {
    renderApp('/docs/data-formats');

    const heading = await screen.findByRole(
      'heading',
      {
        level: 1,
        name: /Course & Progress JSON Formats/i,
      },
      { timeout: 5000 }
    );
    expect(heading).toBeInTheDocument();

    const main = screen.getByRole('main');
    expect(main.querySelector('header')).toBeNull();

    const tocNav = within(main).getByRole('navigation', { name: 'Table of contents' });
    expect(tocNav).toHaveClass('sticky', 'top-20');

    expect(main.textContent).toContain('Courser');
    expect(main.textContent).not.toMatch(/College Course Trees/i);

    const supplementHeading = within(main).getByRole('heading', {
      level: 3,
      name: /Supplement & SpineSupplement/i,
    });
    const supplementTable = supplementHeading.parentElement?.querySelector('table');
    expect(supplementTable).not.toBeNull();
    const supplementTableEl = supplementTable as HTMLTableElement;
    expect(within(supplementTableEl).getByText('notes')).toBeInTheDocument();
    expect(within(supplementTableEl).getByText('weekRange')).toBeInTheDocument();
    expect(within(supplementTableEl).getByText('prerequisites')).toBeInTheDocument();
    expect(within(supplementTableEl).getByText('resources')).toBeInTheDocument();

    const copyCourseBtn = within(main).getByRole('button', { name: 'Copy Course JSON' });
    fireEvent.click(copyCourseBtn);

    await waitFor(() => {
      expect(mocks.clipboardWriteSpy).toHaveBeenCalledTimes(1);
    });
    const copiedArg = mocks.clipboardWriteSpy.mock.calls[0]?.[0];
    expect(typeof copiedArg).toBe('string');
    const parsedCopied = JSON.parse(String(copiedArg)) as { format?: string };
    expect(parsedCopied.format).toBe('college-course-tree');

    expect(await within(copyCourseBtn).findByText('Copied!')).toBeInTheDocument();
  });
});
