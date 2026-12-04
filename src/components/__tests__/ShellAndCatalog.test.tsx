import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import App from '@/App';
import { Navbar } from '@/components/Navbar';
import { SearchModal } from '@/components/SearchModal';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { ExportCourseDialog } from '@/components/ExportCourseDialog';
import { DrawerShell } from '@/components/DrawerShell';
import { ProgressStrip } from '@/components/ProgressStrip';
import { BRAND } from '@/config/brand';
import { COURSES } from '@/data/courses';
import { CatalogPage } from '@/pages/CatalogPage';
import { CourseProvider } from '@/store/CourseProvider';
import { ProgressProvider } from '@/store/ProgressProvider';
import { loadProgressState, saveProgressState } from '@/store/useProgressStore';
import { ThemeProvider } from '@/store/ThemeProvider';
import { THEME_STORAGE_KEY } from '@/store/useThemeStore';
import {
  EDITOR_LEASE_STORAGE_KEY,
  deleteFile,
  listFileIds,
  putFile,
  touchEditorLease,
} from '@/lib/fileStore';
import { COURSES_STORAGE_KEY } from '@/store/useCourseStore';

function mockMatchMedia(prefersDark: boolean) {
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

function LocationProbe() {
  const location = useLocation();
  return <div data-testid="location-probe">{`${location.pathname}${location.search}`}</div>;
}

describe('Navbar theme toggle and mobile layout', () => {
  beforeEach(() => {
    localStorage.clear();
    document.documentElement.classList.remove('dark');
    mockMatchMedia(false);
  });

  afterEach(() => {
    localStorage.clear();
    document.documentElement.classList.remove('dark');
    vi.restoreAllMocks();
  });

  it('cycles theme system -> light -> dark -> system, persists to localStorage, and toggles .dark', () => {
    mockMatchMedia(true);

    render(
      <MemoryRouter>
        <ThemeProvider>
          <Navbar bookmarkCount={2} onOpenSearch={vi.fn()} />
        </ThemeProvider>
      </MemoryRouter>
    );

    // Default is system (with OS dark = true)
    expect(document.documentElement.classList.contains('dark')).toBe(true);
    const toggleBtn = screen.getByRole('button', { name: /Theme: System/i });

    // system -> light
    fireEvent.click(toggleBtn);
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe('light');
    expect(document.documentElement.classList.contains('dark')).toBe(false);
    expect(screen.getByRole('button', { name: /Theme: Light/i })).toBeInTheDocument();

    // light -> dark
    fireEvent.click(screen.getByRole('button', { name: /Theme: Light/i }));
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe('dark');
    expect(document.documentElement.classList.contains('dark')).toBe(true);
    expect(screen.getByRole('button', { name: /Theme: Dark/i })).toBeInTheDocument();

    // dark -> system (OS dark = true)
    fireEvent.click(screen.getByRole('button', { name: /Theme: Dark/i }));
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe('system');
    expect(document.documentElement.classList.contains('dark')).toBe(true);
    expect(screen.getByRole('button', { name: /Theme: System/i })).toBeInTheDocument();
  });

  it('renders + New Course and Bookmarked as compact mobile controls (hiding Bookmarked text below sm while keeping icon, badge, and accessible name)', () => {
    render(
      <MemoryRouter>
        <ThemeProvider>
          <Navbar bookmarkCount={3} onOpenSearch={vi.fn()} />
        </ThemeProvider>
      </MemoryRouter>
    );

    const newCourseLink = screen.getByRole('link', { name: 'New Course' });
    expect(newCourseLink).toHaveAttribute('href', '/editor/new');
    expect(newCourseLink).toHaveClass('h-8', 'w-8', 'rounded-full', 'p-0', 'sm:w-auto', 'sm:px-3.5');

    const newCourseLabel = within(newCourseLink).getByText('New Course');
    expect(newCourseLabel).toHaveClass('hidden', 'sm:inline');

    const bookmarkedLink = screen.getByRole('link', { name: 'Bookmarked (3)' });
    expect(bookmarkedLink).toHaveAttribute('href', '/?tab=bookmarked');
    const bookmarkedIcon = bookmarkedLink.querySelector('svg');
    expect(bookmarkedIcon).not.toBeNull();
    expect(bookmarkedIcon).not.toHaveClass('hidden');

    const bookmarkedLabel = within(bookmarkedLink).getByText('Bookmarked');
    expect(bookmarkedLabel).toHaveClass('hidden', 'sm:inline');

    const bookmarkBadge = within(bookmarkedLink).getByText('3');
    expect(bookmarkBadge).toBeInTheDocument();
    expect(bookmarkBadge).not.toHaveClass('hidden');
  });

  it('keeps Navbar persistently dark in both Light and Dark modes and renders BRAND mark & shortName', () => {
    mockMatchMedia(false);
    render(
      <MemoryRouter>
        <ThemeProvider>
          <Navbar bookmarkCount={1} onOpenSearch={vi.fn()} />
        </ThemeProvider>
      </MemoryRouter>
    );

    const header = screen.getByRole('banner');
    expect(header).toHaveClass('bg-slate-900', 'text-white', 'border-slate-800/80');
    expect(within(header).getByText(BRAND.mark)).toBeInTheDocument();
    expect(within(header).getByText(BRAND.shortName)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Theme: System/i }));
    expect(document.documentElement.classList.contains('dark')).toBe(false);
    expect(header).toHaveClass('bg-slate-900', 'text-white');

    fireEvent.click(screen.getByRole('button', { name: /Theme: Light/i }));
    expect(document.documentElement.classList.contains('dark')).toBe(true);
    expect(header).toHaveClass('bg-slate-900', 'text-white');
  });
});

describe('CatalogPage & CourseCard', () => {
  beforeEach(() => {
    localStorage.clear();
    document.documentElement.classList.remove('dark');
    mockMatchMedia(false);
  });

  it('groups courses by Department, displays semester on CourseCard, and renders the docs footer link', () => {
    render(
      <MemoryRouter>
        <CourseProvider>
          <ProgressProvider>
            <CatalogPage />
          </ProgressProvider>
        </CourseProvider>
      </MemoryRouter>
    );

    const headings = screen.getAllByRole('heading', { level: 2 });
    const headingTexts = headings.map((h) => h.textContent);
    expect(headingTexts).toEqual(['Preparatory', 'Computer Science']);

    expect(screen.getByText('GUIDE101')).toBeInTheDocument();
    expect(screen.getByText('Quick Start: Using Course Trees')).toBeInTheDocument();
    expect(screen.getByText('Year 1 · 1st Semester')).toBeInTheDocument();

    expect(screen.getByText('DEMO201')).toBeInTheDocument();
    expect(screen.getByText('Feature Showcase: Sample Course')).toBeInTheDocument();
    expect(screen.getByText('Year 2 · 1st Semester')).toBeInTheDocument();

    const footerLink = screen.getByRole('link', {
      name: /Data formats/i,
    });
    expect(footerLink).toHaveAttribute('href', '/docs/data-formats');

    const mainEl = screen.getByRole('main');
    expect(mainEl).toHaveClass('bg-[var(--surface-canvas)]', 'text-[var(--text-primary)]');

    const heroHeading = screen.getByRole('heading', { level: 1, name: BRAND.name });
    expect(heroHeading).toHaveClass(
      'bg-gradient-to-b',
      'from-stone-900',
      'to-violet-700',
      'bg-clip-text',
      'text-transparent',
      'dark:from-amber-50',
      'dark:to-purple-400'
    );
    expect(screen.getByText(BRAND.heroDescription)).toBeInTheDocument();
    expect(screen.getByText(BRAND.footerNote)).toBeInTheDocument();
  });

  it('renders readable Light & Dark contrast classes on CourseCard with progress', () => {
    saveProgressState({
      version: 1,
      statuses: {
        'guide101-quick-start': {
          'guide101-ch1-l1-browsing-bookmarks': 'done',
        },
      },
      bookmarks: [],
    });

    render(
      <MemoryRouter>
        <CourseProvider>
          <ProgressProvider>
            <CatalogPage />
          </ProgressProvider>
        </CourseProvider>
      </MemoryRouter>
    );

    const codeBadge = screen.getByText('GUIDE101');
    expect(codeBadge).toHaveClass(
      'shrink-0',
      'bg-[var(--solid-bg)]',
      'text-[var(--solid-text)]'
    );

    const guideCardContainer = codeBadge.closest('.group') as HTMLElement;
    expect(guideCardContainer).toHaveClass(
      'bg-[var(--surface-1)]',
      'border-[var(--border-subtle)]'
    );
    expect(within(guideCardContainer).getByText('Year 1 · 1st Semester')).toHaveClass(
      'whitespace-nowrap'
    );
    const editBtn = within(guideCardContainer).getByRole('link', { name: /Edit Quick Start/i });
    const deleteBtn = within(guideCardContainer).getByRole('button', { name: /Delete Quick Start/i });
    const bookmarkBtn = within(guideCardContainer).getByRole('button', { name: /Bookmark Quick Start/i });

    for (const btn of [editBtn, deleteBtn, bookmarkBtn]) {
      expect(btn).toHaveClass('max-sm:after:h-[44px]', 'max-sm:after:w-[44px]', 'cursor-pointer');
    }
    expect(deleteBtn.className).toContain('hover:text-[var(--status-danger-text)]');
    expect(deleteBtn.className).not.toContain('hover:bg-[var(--status-danger-bg)]');
    expect(deleteBtn.className).not.toContain('focus-visible:bg-[var(--status-danger-bg)]');
    const pctText = within(guideCardContainer).getByText(/%$/);
    expect(pctText).toHaveClass('text-[var(--accent-purple-text)]');
  });

  it('uses All Courses first tab label and separates Bookmarked vs In Progress empty-state copy', () => {
    render(
      <MemoryRouter initialEntries={['/']}>
        <CourseProvider>
          <ProgressProvider>
            <CatalogPage />
          </ProgressProvider>
        </CourseProvider>
      </MemoryRouter>
    );

    const tabs = screen.getAllByRole('tab');
    expect(tabs[0]).toHaveTextContent('All Courses');

    fireEvent.click(screen.getByRole('tab', { name: 'Bookmarked' }));
    expect(screen.getByText('No bookmarked courses yet.')).toBeInTheDocument();
    expect(screen.getByText(/bookmark icon/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('tab', { name: 'In Progress' }));
    expect(screen.getByText('No courses in progress yet.')).toBeInTheDocument();
    const inProgressSubtext = screen.getByText(/start tracking lessons/i);
    expect(inProgressSubtext.textContent).not.toMatch(/bookmark/i);
  });

  it('clears saved progress and bookmarks (and Navbar badge) when deleting a course from CatalogPage', () => {
    saveProgressState({
      version: 1,
      statuses: {
        'guide101-quick-start': {
          'guide101-browsing-bookmarks': 'done',
        },
      },
      bookmarks: ['guide101-quick-start'],
    });

    render(
      <MemoryRouter initialEntries={['/']}>
        <Routes>
          <Route path="*" element={<App />} />
        </Routes>
      </MemoryRouter>
    );

    // Navbar bookmark badge initially shows 1
    const bookmarkedLink = screen.getByRole('link', { name: /Bookmarked/i });
    expect(within(bookmarkedLink).getByText('1')).toBeInTheDocument();

    // Delete GUIDE101 from CatalogPage card trash button
    fireEvent.click(
      screen.getByRole('button', { name: 'Delete Quick Start: Using Course Trees' })
    );
    const confirmDialog = screen.getByRole('dialog');
    fireEvent.click(within(confirmDialog).getByRole('button', { name: /^Delete Course$/i }));

    // Course removed, Navbar badge cleared, and progress/bookmark state cleaned up
    expect(screen.queryByText('Quick Start: Using Course Trees')).not.toBeInTheDocument();
    expect(within(bookmarkedLink).queryByText('1')).not.toBeInTheDocument();

    const progress = loadProgressState();
    expect(progress.bookmarks).toEqual([]);
    expect(progress.statuses['guide101-quick-start']).toBeUndefined();
  });
});

describe('SearchModal', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('searches by Department and navigates to chapter (?chapter=) and lesson (?lesson=) results', () => {
    const onClose = vi.fn();

    render(
      <MemoryRouter initialEntries={['/']}>
        <CourseProvider>
          <SearchModal open={true} onClose={onClose} />
          <LocationProbe />
        </CourseProvider>
      </MemoryRouter>
    );

    const input = screen.getByPlaceholderText(/Search courses, departments, chapters, or lessons/i);

    // Search by Department
    fireEvent.change(input, { target: { value: 'Computer Science' } });
    const demoCourseBtn = screen.getByRole('button', {
      name: /DEMO201: Feature Showcase: Sample Course/i,
    });
    expect(within(demoCourseBtn).getByText(/Computer Science/)).toBeInTheDocument();

    // Search for a chapter and click it -> ?chapter=
    fireEvent.change(input, { target: { value: 'Six-Lesson' } });
    const chapterBtns = screen.getAllByRole('button', {
      name: /2\. Six-Lesson Deep Dive/i,
    });
    const chapterBtn = chapterBtns.find((btn) => within(btn).queryByText('chapter'));
    expect(chapterBtn).toBeDefined();
    expect(within(chapterBtn!).getByText(/DEMO201 · Computer Science/)).toBeInTheDocument();
    fireEvent.click(chapterBtn!);
    expect(screen.getByTestId('location-probe')).toHaveTextContent(
      '/course/demo201-feature-showcase?chapter=demo201-ch2-six-lesson-deep-dive'
    );
    expect(onClose).toHaveBeenCalledTimes(1);

    // Search for a lesson and click it -> ?lesson=
    fireEvent.change(input, { target: { value: 'Searching with Ctrl+K' } });
    const lessonBtn = screen.getByRole('button', {
      name: /Searching with Ctrl\+K/i,
    });
    expect(within(lessonBtn).getByText('lesson')).toBeInTheDocument();
    fireEvent.click(lessonBtn);
    expect(screen.getByTestId('location-probe')).toHaveTextContent(
      '/course/guide101-quick-start?lesson=guide101-ch1-l2-searching-with-ctrl-k'
    );
  });

  it('uses Info icon (not Sparkles) for supplement hits and 44x44 mobile hit area on close X', () => {
    render(
      <MemoryRouter initialEntries={['/']}>
        <CourseProvider>
          <SearchModal open={true} onClose={vi.fn()} />
        </CourseProvider>
      </MemoryRouter>
    );

    const closeBtn = screen.getByRole('button', { name: 'Close search' });
    expect(closeBtn).toHaveClass('max-sm:after:h-[44px]', 'max-sm:after:w-[44px]');

    const input = screen.getByPlaceholderText(/Search courses, departments, chapters, or lessons/i);
    fireEvent.change(input, { target: { value: 'Office Hours Prep' } });
    const supBtn = screen.getByRole('button', { name: /Office Hours Prep/i });
    expect(supBtn.querySelector('svg.lucide-info')).not.toBeNull();
    expect(supBtn.querySelector('svg.lucide-sparkles')).toBeNull();
  });
});

describe('ConfirmDialog dark mode and keyboard handling', () => {
  it('renders dark variant classes and invokes onCancel on Escape', () => {
    const onConfirm = vi.fn();
    const onCancel = vi.fn();

    render(
      <ConfirmDialog
        open={true}
        title="Delete Course?"
        description="This action cannot be undone."
        onConfirm={onConfirm}
        onCancel={onCancel}
      />
    );

    const dialog = screen.getByRole('dialog', { name: 'Delete Course?' });
    expect(dialog).toHaveClass('bg-[var(--surface-1)]', 'border-[var(--border-subtle)]', 'text-[var(--text-primary)]');
    expect(document.activeElement).toBe(dialog);
    const closeBtn = within(dialog).getAllByRole('button', { name: 'Cancel' })[0];
    expect(closeBtn).toHaveClass('max-sm:after:h-[44px]', 'max-sm:after:w-[44px]');
    const deleteBtn = within(dialog).getByRole('button', { name: 'Delete' });
    expect(deleteBtn).toHaveClass('text-[var(--danger-solid-text)]');
    expect(deleteBtn.className).not.toContain('text-white');

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(onCancel).toHaveBeenCalledTimes(1);
  });

  it('renders non-destructive external link ConfirmDialog variant with targetUrl, warning badge, CTA button, and Close aria-label on X', () => {
    const onConfirm = vi.fn();
    const onCancel = vi.fn();

    render(
      <ConfirmDialog
        open={true}
        variant="external"
        title="Leaving Courser?"
        description='You are about to open "Syllabus" outside Courser.'
        targetUrl="https://example.edu/syllabus"
        onConfirm={onConfirm}
        onCancel={onCancel}
      />
    );

    const dialog = screen.getByRole('dialog', { name: 'Leaving Courser?' });
    expect(dialog.querySelector('.rounded-full.bg-\\[var\\(--status-warning-bg\\)\\]')).not.toBeNull();
    expect(within(dialog).getByText('example.edu')).toBeInTheDocument();
    expect(within(dialog).getByText('https://example.edu/syllabus')).toBeInTheDocument();
    expect(within(dialog).getByRole('button', { name: 'Close' })).toBeInTheDocument();
    expect(within(dialog).getAllByRole('button', { name: 'Cancel' })).toHaveLength(1);

    const openBtn = within(dialog).getByRole('button', { name: 'Open in new tab' });
    expect(openBtn).toHaveClass('bg-[var(--cta-bg)]');
    fireEvent.click(openBtn);
    expect(onConfirm).toHaveBeenCalledTimes(1);
  });
});

describe('SearchModal, ExportCourseDialog, DrawerShell, and ProgressStrip Light/Dark surfaces', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('renders Light/Dark 4-tier neutral classes on SearchModal, ExportCourseDialog, DrawerShell, and ProgressStrip', () => {
    const { rerender } = render(
      <MemoryRouter>
        <CourseProvider>
          <SearchModal open={true} onClose={vi.fn()} />
        </CourseProvider>
      </MemoryRouter>
    );

    const searchDialog = screen.getByRole('dialog', {
      name: /Search courses, chapters, and lessons/i,
    });
    expect(searchDialog).toHaveClass('bg-[var(--surface-1)]', 'text-[var(--text-primary)]');
    expect(screen.getAllByText(/Year 1 · 1st Semester/).length).toBeGreaterThanOrEqual(1);

    rerender(
      <ExportCourseDialog open={true} course={COURSES[0]} onClose={vi.fn()} />
    );
    const exportDialog = screen.getByRole('dialog', { name: 'Export Course' });
    expect(exportDialog).toHaveClass('bg-[var(--surface-1)]', 'border-[var(--border-subtle)]');
    expect(exportDialog.querySelector('.rounded-full.bg-\\[var\\(--accent-purple-soft-bg\\)\\]')).not.toBeNull();
    expect(within(exportDialog).getByRole('button', { name: 'Close export dialog' })).toHaveClass(
      'max-sm:after:h-[44px]',
      'max-sm:after:w-[44px]'
    );

    rerender(
      <DrawerShell title="Sample Drawer" onClose={vi.fn()}>
        <p>Body</p>
      </DrawerShell>
    );
    const drawerDialog = screen.getByRole('dialog', { name: 'Sample Drawer' });
    expect(drawerDialog).toHaveClass('h-dvh', 'z-[45]', 'bg-[var(--surface-1)]', 'border-[var(--border-subtle)]');
    expect(drawerDialog.previousElementSibling).toHaveClass('z-40');
    expect(document.activeElement).toBe(drawerDialog);
    expect(within(drawerDialog).getByRole('button', { name: 'Close drawer' })).toHaveClass(
      'max-sm:after:h-[44px]',
      'max-sm:after:w-[44px]'
    );

    const { container } = render(
      <ProgressStrip
        stats={{ todo: 2, done: 1, learning: 1, skipped: 1, required: 4, total: 5, percentDone: 25 }}
        statusFilter="all"
        onChangeFilter={vi.fn()}
      />
    );
    const stripEl = container.firstElementChild as HTMLElement;
    expect(stripEl).toHaveClass('bg-[var(--surface-1)]', 'border-[var(--border-subtle)]');
    expect(stripEl.className).not.toContain('yellow-950/30');
    expect(within(stripEl).getAllByText('1 Learning').length).toBeGreaterThanOrEqual(1);
    expect(within(stripEl).getAllByText('1 Skipped').length).toBeGreaterThanOrEqual(1);
    for (const pill of within(stripEl).getAllByRole('button', { pressed: false })) {
      expect(pill).toHaveClass('max-sm:after:h-[44px]', 'max-sm:after:w-[44px]');
    }
  });

  it('hides the Include uploaded files checkbox and exports .course.json when a course has no uploads', () => {
    render(<ExportCourseDialog open={true} course={COURSES[0]} onClose={vi.fn()} />);

    const dialog = screen.getByRole('dialog', { name: 'Export Course' });
    expect(within(dialog).queryByLabelText('Include uploaded files')).not.toBeInTheDocument();
    expect(within(dialog).getByText(`${COURSES[0].slug}.course.json`)).toBeInTheDocument();
  });
});

describe('App routing & startup IndexedDB garbage collection', () => {
  beforeEach(() => {
    localStorage.clear();
    mockMatchMedia(false);
  });

  afterEach(async () => {
    const ids = await listFileIds();
    for (const id of ids) {
      await deleteFile(id);
    }
  });

  it('routes /docs/data-formats to DataFormatsPage', async () => {
    render(
      <MemoryRouter initialEntries={['/docs/data-formats']}>
        <Routes>
          <Route path="*" element={<App />} />
        </Routes>
      </MemoryRouter>
    );

    expect(
      await screen.findByRole('heading', { name: /Course & Progress JSON Formats/i }, { timeout: 4000 })
    ).toBeInTheDocument();
  });

  it('skips startup GC on editor routes and runs GC once on non-editor routes', async () => {
    const orphanId = 'demo201-file-deadbeef';
    await putFile(orphanId, new Blob(['orphan'], { type: 'text/plain' }), 'orphan.txt', 'text/plain');
    expect(await listFileIds()).toContain(orphanId);

    // Mount on /editor/new -> should NOT garbage collect
    const { unmount } = render(
      <MemoryRouter initialEntries={['/editor/new']}>
        <App />
      </MemoryRouter>
    );

    await waitFor(
      () => {
        expect(screen.getByText('NEW COURSE')).toBeInTheDocument();
      },
      { timeout: 4000 }
    );
    await new Promise((resolve) => setTimeout(resolve, 25));
    expect(await listFileIds()).toContain(orphanId);
    unmount();

    // Mount on / -> SHOULD garbage collect unreferenced file
    render(
      <MemoryRouter initialEntries={['/']}>
        <App />
      </MemoryRouter>
    );

    await waitFor(async () => {
      const remaining = await listFileIds();
      expect(remaining).not.toContain(orphanId);
    });
  });

  it('skips startup GC on / when an active per-tab editor lease exists', async () => {
    const orphanId = 'demo201-file-leased01';
    await putFile(orphanId, new Blob(['orphan'], { type: 'text/plain' }), 'orphan.txt', 'text/plain');
    touchEditorLease('other-editor-tab');
    expect(localStorage.getItem(EDITOR_LEASE_STORAGE_KEY)).toContain('other-editor-tab');

    render(
      <MemoryRouter initialEntries={['/']}>
        <App />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByText('GUIDE101')).toBeInTheDocument();
    });
    await new Promise((resolve) => setTimeout(resolve, 25));
    expect(await listFileIds()).toContain(orphanId);
  });

  it('displays corrupt progress recovery alert and prioritizes catalogRecovery ahead of progressRecovery', () => {
    localStorage.setItem(COURSES_STORAGE_KEY, '{corrupt-catalog');
    localStorage.setItem('college_course_trees_progress_v1', '{corrupt-progress');

    render(
      <MemoryRouter initialEntries={['/']}>
        <Routes>
          <Route path="*" element={<App />} />
        </Routes>
      </MemoryRouter>
    );

    const alert = screen.getByRole('alert');
    expect(alert).toHaveTextContent(/Stored course catalog could not be parsed/i);

    fireEvent.click(screen.getByRole('button', { name: 'Dismiss storage alert' }));

    const progressAlert = screen.getByRole('alert');
    expect(progressAlert).toHaveTextContent(
      /Stored progress data could not be parsed and was reset to empty\./i
    );
    expect(progressAlert).toHaveTextContent(/A backup of the raw data was saved/i);

    fireEvent.click(screen.getByRole('button', { name: 'Dismiss storage alert' }));
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('renders NotFoundPage on unknown routes, skips / shortcut inside SELECT, and adds 44x44 touch targets on Navbar and alert dismiss buttons', () => {
    localStorage.setItem('college_course_trees_progress_v1', '{corrupt-progress');

    render(
      <MemoryRouter initialEntries={['/nonexistent-route-404']}>
        <App />
      </MemoryRouter>
    );

    const main = screen.getByRole('main');
    expect(within(main).getByRole('heading', { level: 1 })).toHaveTextContent(/404|Not Found/i);
    expect(within(main).getByRole('link', { name: 'Back to All Courses' })).toHaveAttribute(
      'href',
      '/'
    );

    const dismissBtn = screen.getByRole('button', { name: 'Dismiss storage alert' });
    expect(dismissBtn).toHaveClass('max-sm:after:h-[44px]', 'max-sm:after:w-[44px]');

    const searchBtn = screen.getByRole('button', { name: 'Search courses and lessons' });
    const themeBtn = screen.getByRole('button', { name: /Theme:/i });
    const newCourseLink = screen.getByRole('link', { name: 'New Course' });
    for (const control of [searchBtn, themeBtn, newCourseLink]) {
      expect(control).toHaveClass('max-sm:after:h-[44px]', 'max-sm:after:w-[44px]');
    }

    const select = document.createElement('select');
    document.body.appendChild(select);
    fireEvent.keyDown(select, { key: '/' });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    select.remove();
  });
});
