import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { LLM_AUTHORING_PROMPT, LLM_EXAM_PROMPT } from '@/data/dataFormatsContent';
import { DataFormatsPage } from '@/pages/DataFormatsPage';
import { RESOURCE_BADGE_STYLES } from '@/lib/theme';

describe('DataFormatsPage', () => {
  let clipboardWriteSpy: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    clipboardWriteSpy = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText: clipboardWriteSpy },
    });
  });

  afterEach(() => {
    cleanup();
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('uses sticky top-20 TOC, avoids nested <header> inside <main>, and migrates surfaces to CSS variable tokens while preserving RESOURCE_BADGE_STYLES', () => {
    const { container } = render(
      <MemoryRouter>
        <DataFormatsPage />
      </MemoryRouter>
    );

    const main = container.querySelector('main');
    expect(main).not.toBeNull();
    expect(main?.querySelector('header')).toBeNull();

    const desktopToc = screen.getByRole('navigation', { name: 'Table of contents' });
    expect(desktopToc.className).toContain('sticky');
    expect(desktopToc.className).toContain('top-20');
    expect(desktopToc.parentElement?.parentElement?.className).not.toContain('lg:items-start');

    const breadcrumbBar = screen.getByRole('navigation', { name: 'Page location' });
    expect(breadcrumbBar.className).toContain('sticky');
    expect(breadcrumbBar.className).toContain('top-16');
    expect(breadcrumbBar.className).toContain('z-30');
    expect(breadcrumbBar.className).toContain('lg:hidden');
    expect(within(breadcrumbBar).getByText('1. Overview')).toBeInTheDocument();

    // Surfaces use CSS variables
    expect(desktopToc.className).toContain('bg-[var(--surface-1)]');
    expect(desktopToc.className).toContain('border-[var(--border-subtle)]');

    // All ResourceBadge styles from RESOURCE_BADGE_STYLES remain intact (rendered via <ResourceBadge>)
    for (const style of Object.values(RESOURCE_BADGE_STYLES)) {
      const badge = screen.getByText(style.label);
      expect(badge.className).toContain(style.className);
      expect(badge.className).toContain('capitalize');
      expect(badge.className).toContain('dark:ring-1');
    }

    // Zero hardcoded slate-* or dark:bg-[#...] classes on non-badge elements
    const allElements = Array.from(container.querySelectorAll('*'));
    const badgeLabels = new Set<string>(Object.values(RESOURCE_BADGE_STYLES).map((s) => s.label));
    for (const el of allElements) {
      if (el.tagName === 'SPAN' && badgeLabels.has(el.textContent?.trim() ?? '')) {
        continue;
      }
      const cls = el.getAttribute('class') ?? '';
      expect(cls).not.toMatch(/\bslate-|\bdark:bg-\[#|\bbg-white\b/);
    }
  });

  it('syncs [DOC-016] Supplement fields, Notes tab naming, supplement ID rules, and Courser prompt branding', () => {
    render(
      <MemoryRouter>
        <DataFormatsPage />
      </MemoryRouter>
    );

    const supplementHeading = screen.getByRole('heading', { name: /Supplement & SpineSupplement/i });
    const supplementTable = supplementHeading.parentElement?.querySelector('table');
    expect(supplementTable).not.toBeNull();
    if (supplementTable) {
      const tableScope = within(supplementTable);
      expect(tableScope.getByText('notes')).toBeInTheDocument();
      expect(tableScope.getByText('weekRange')).toBeInTheDocument();
      expect(tableScope.getByText('prerequisites')).toBeInTheDocument();
      expect(tableScope.getByText('resources')).toBeInTheDocument();
    }

    expect(screen.getByText(/Optional detailed notes for the Notes tab\./i)).toBeInTheDocument();
    expect(screen.queryByText(/Study Notes tab/i)).not.toBeInTheDocument();
    expect(
      screen.getAllByText(/IDs of prerequisite chapters, lessons, or supplements in the same course\./i)
        .length
    ).toBeGreaterThanOrEqual(3);
    const idRulesHeading = screen.getByRole('heading', {
      name: /ID Prefix, Uniqueness & Re-keying Rules/i,
    });
    const idRulesSection = idRulesHeading.parentElement;
    expect(idRulesSection).not.toBeNull();
    if (idRulesSection) {
      const rulesScope = within(idRulesSection);
      expect(rulesScope.getByText(/All chapter, lesson, and supplement/i)).toBeInTheDocument();
      expect(
        rulesScope.getByText(/re-derives canonical chapter, lesson, and supplement IDs/i)
      ).toBeInTheDocument();
    }
    expect(screen.getByText(/or a trackable supplement ID\./i)).toBeInTheDocument();

    expect(LLM_AUTHORING_PROMPT).toContain('Courser ".course.json" export envelope');
    expect(LLM_AUTHORING_PROMPT).toContain('downloadable .course.json file');
    expect(LLM_AUTHORING_PROMPT).not.toContain('College Course Trees');
    expect(LLM_AUTHORING_PROMPT).toContain('7. LaTeX & Strict rules:');
    expect(LLM_AUTHORING_PROMPT).toContain(
      'All chapter, lesson, and supplement IDs share ONE uniqueness namespace and must start with "<prefix>-".'
    );
    expect(LLM_EXAM_PROMPT).toContain('downloadable .assessment.json file');
    expect(LLM_EXAM_PROMPT).toContain('college-assessment');
    expect(LLM_EXAM_PROMPT).not.toContain('estimatedMinutes');
  });

  it('renders syntax-highlighted JSON CodeBlocks using semantic --syntax-* tokens without hardcoded slate or hex leaks', () => {
    const { container } = render(
      <MemoryRouter>
        <DataFormatsPage />
      </MemoryRouter>
    );

    const keySpans = container.querySelectorAll('pre code span.text-\\[var\\(--syntax-key\\)\\]');
    const stringSpans = container.querySelectorAll('pre code span.text-\\[var\\(--syntax-string\\)\\]');
    expect(keySpans.length).toBeGreaterThan(0);
    expect(stringSpans.length).toBeGreaterThan(0);

    const codeElements = Array.from(container.querySelectorAll('pre, pre *'));
    for (const el of codeElements) {
      const cls = el.getAttribute('class') ?? '';
      expect(cls).not.toMatch(/\bslate-|\bbg-white\b|#(?:[0-9a-fA-F]{3,8})\b/);
    }
  });

  it('uses shared Button (with 44px mobile hit target) and useCopyToClipboard with 2000ms reset and execCommand fallback', async () => {
    vi.useFakeTimers();

    render(
      <MemoryRouter>
        <DataFormatsPage />
      </MemoryRouter>
    );

    const copyBtn = screen.getByRole('button', { name: 'Copy Course JSON' });
    expect(copyBtn.className).toContain('max-sm:after:h-[44px]');
    expect(copyBtn.className).toContain('focus-visible:ring-2');

    await act(async () => {
      fireEvent.click(copyBtn);
      await Promise.resolve();
    });

    expect(clipboardWriteSpy).toHaveBeenCalledTimes(1);
    expect(copyBtn).toHaveTextContent('Copied!');

    act(() => {
      vi.advanceTimersByTime(2000);
    });
    expect(copyBtn).toHaveTextContent('Copy Course JSON');

    // Fallback to document.execCommand('copy') when clipboard API fails
    clipboardWriteSpy.mockRejectedValueOnce(new Error('denied'));
    const execMock = vi.fn().mockReturnValue(true);
    Object.defineProperty(document, 'execCommand', {
      configurable: true,
      value: execMock,
    });

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Copy Exam JSON' }));
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(execMock).toHaveBeenCalledWith('copy');
    expect(screen.getByRole('button', { name: 'Copy Exam JSON' })).toHaveTextContent('Copied!');
  });

  it('styles angle-bracket ID placeholders with --syntax-string code chips and supports smooth TOC navigation + breadcrumb sync', () => {
    render(
      <MemoryRouter>
        <DataFormatsPage />
      </MemoryRouter>
    );

    const placeholderCode = screen.getByText('<prefix>-s<order>-<slug>');
    expect(placeholderCode.tagName).toBe('CODE');
    expect(placeholderCode).toHaveClass(
      'bg-[var(--surface-inset)]',
      'font-mono',
      'text-[var(--syntax-string)]'
    );

    const courseSection = document.getElementById('course-json') as HTMLElement;
    const scrollIntoViewMock = vi.fn();
    courseSection.scrollIntoView = scrollIntoViewMock;

    const desktopToc = screen.getByRole('navigation', { name: 'Table of contents' });
    const courseLink = within(desktopToc).getByRole('link', { name: '2. Course JSON Format' });
    fireEvent.click(courseLink);

    expect(scrollIntoViewMock).toHaveBeenCalledTimes(1);
    expect(courseLink).toHaveAttribute('aria-current', 'location');
    expect(courseLink).toHaveClass('text-[var(--text-primary)]', 'rounded-md');

    const slidingIndicator = within(desktopToc).getByTestId('toc-active-indicator');
    expect(slidingIndicator).toHaveClass(
      'rounded-md',
      'bg-[var(--surface-hover)]',
      'transition-[transform,height]'
    );

    const breadcrumbBar = screen.getByRole('navigation', { name: 'Page location' });
    expect(within(breadcrumbBar).getByText('2. Course JSON Format')).toBeInTheDocument();
  });
});
