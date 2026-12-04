import { useEffect, useLayoutEffect, useRef, useState, type MouseEvent } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, ChevronRight, FileJson } from 'lucide-react';
import {
  AssessmentJsonSection,
  CourseJsonSection,
  ExamplesSection,
  LlmPromptsSection,
  OverviewSection,
  ProgressBackupSection,
} from '@/components/formats/DataFormatsSections';
import { TOC_ITEMS } from '@/data/dataFormatsContent';

function prefersReducedMotion(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

export function DataFormatsPage() {
  const [activeHref, setActiveHref] = useState<string>(TOC_ITEMS[0].href);
  const desktopLinkRefs = useRef<Record<string, HTMLAnchorElement | null>>({});
  const [indicator, setIndicator] = useState<{ top: number; height: number } | null>(null);
  const isProgrammaticScrollRef = useRef(false);
  const scrollLockTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (scrollLockTimerRef.current !== null) {
        window.clearTimeout(scrollLockTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined') return;
    const sectionIds = TOC_ITEMS.map((item) => item.href.replace(/^#/, ''));
    const elements = sectionIds
      .map((id) => document.getElementById(id))
      .filter((el): el is HTMLElement => el !== null);

    if (elements.length === 0) return;

    const visibleRatios = new Map<string, number>();
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          visibleRatios.set(entry.target.id, entry.isIntersecting ? entry.intersectionRatio : 0);
        }
        if (isProgrammaticScrollRef.current) return;
        const topVisible = sectionIds.find((id) => (visibleRatios.get(id) ?? 0) > 0);
        if (topVisible) {
          setActiveHref(`#${topVisible}`);
        }
      },
      { rootMargin: '-96px 0px -55% 0px', threshold: [0, 0.1, 0.5] }
    );

    for (const el of elements) {
      observer.observe(el);
    }

    return () => observer.disconnect();
  }, []);

  useLayoutEffect(() => {
    const updateIndicator = () => {
      const el = desktopLinkRefs.current[activeHref];
      if (!el) return;
      setIndicator({ top: el.offsetTop, height: el.offsetHeight });
    };

    updateIndicator();
    window.addEventListener('resize', updateIndicator);
    return () => window.removeEventListener('resize', updateIndicator);
  }, [activeHref]);

  const lockScrollSpyForSmoothScroll = () => {
    if (scrollLockTimerRef.current !== null) {
      window.clearTimeout(scrollLockTimerRef.current);
    }
    isProgrammaticScrollRef.current = true;
    const unlock = () => {
      isProgrammaticScrollRef.current = false;
      if (scrollLockTimerRef.current !== null) {
        window.clearTimeout(scrollLockTimerRef.current);
        scrollLockTimerRef.current = null;
      }
      window.removeEventListener('scrollend', unlock);
    };
    window.addEventListener('scrollend', unlock, { once: true });
    scrollLockTimerRef.current = window.setTimeout(unlock, 900);
  };

  const handleTocClick = (e: MouseEvent<HTMLAnchorElement>, href: string) => {
    const id = href.replace(/^#/, '');
    const target = document.getElementById(id);
    if (!target) return;
    e.preventDefault();
    setActiveHref(href);

    const reduced = prefersReducedMotion();
    if (!reduced) {
      lockScrollSpyForSmoothScroll();
    }
    target.scrollIntoView({
      behavior: reduced ? 'auto' : 'smooth',
      block: 'start',
    });

    if (typeof window !== 'undefined' && window.history?.replaceState) {
      window.history.replaceState(null, '', href);
    }
  };

  const handleScrollToTop = () => {
    setActiveHref(TOC_ITEMS[0].href);
    if (typeof window !== 'undefined' && typeof window.scrollTo === 'function') {
      const reduced = prefersReducedMotion();
      if (!reduced) {
        lockScrollSpyForSmoothScroll();
      }
      window.scrollTo({
        top: 0,
        behavior: reduced ? 'auto' : 'smooth',
      });
    }
  };

  const activeItem = TOC_ITEMS.find((item) => item.href === activeHref) ?? TOC_ITEMS[0];

  const mobileTocLinkClass = (isActive: boolean) =>
    `block rounded-md px-2.5 py-1.5 font-medium transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--border-focus)] ${
      isActive
        ? 'bg-[var(--surface-hover)] font-semibold text-[var(--text-primary)]'
        : 'text-[var(--text-secondary)] hover:bg-[var(--surface-hover)] hover:text-[var(--text-primary)]'
    }`;

  const desktopTocLinkClass = (isActive: boolean) =>
    `relative z-10 block rounded-md px-2.5 py-1.5 font-medium transition-colors duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--border-focus)] ${
      isActive
        ? 'font-semibold text-[var(--text-primary)]'
        : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
    }`;

  return (
    <main
      id="main-content"
      className="min-h-[calc(100vh-64px)] bg-[var(--surface-canvas)] text-[var(--text-primary)]"
    >
      {/* Mobile / Tablet Sticky Current-Section Breadcrumb Bar */}
      <nav
        aria-label="Page location"
        className="sticky top-16 z-30 border-b border-[var(--border-subtle)] bg-[var(--surface-1)]/95 backdrop-blur-xs lg:hidden"
      >
        <div className="mx-auto flex max-w-6xl items-center gap-1.5 px-4 py-2 text-xs sm:px-6">
          <button
            type="button"
            onClick={handleScrollToTop}
            className="shrink-0 font-semibold text-[var(--text-secondary)] transition-colors hover:text-[var(--text-primary)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--border-focus)]"
          >
            Data Formats
          </button>
          <ChevronRight className="h-3.5 w-3.5 shrink-0 text-[var(--text-muted)]" aria-hidden="true" />
          <span aria-current="location" className="truncate font-medium text-[var(--accent-purple-text)]">
            {activeItem.label}
          </span>
        </div>
      </nav>

      <div className="mx-auto max-w-6xl space-y-8 px-4 py-8 sm:px-6 sm:py-10">
        {/* Top Back Navigation & Page Intro */}
        <div className="space-y-4 border-b border-[var(--border-subtle)] pb-6">
          <Link
            to="/"
            className="link-dotted inline-flex items-center gap-1.5 rounded-md text-sm font-medium text-[var(--text-secondary)] transition-colors hover:text-[var(--text-primary)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--border-focus)]"
          >
            <ArrowLeft className="h-4 w-4 shrink-0" />
            Back to Catalog
          </Link>

          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="space-y-2">
              <div className="inline-flex items-center gap-2 rounded-full border border-[var(--recommended-border)] bg-[var(--accent-purple-soft-bg)] px-3 py-1 text-xs font-medium text-[var(--accent-purple-text)]">
                <FileJson className="h-3.5 w-3.5" />
                Data Formats &amp; Authoring Guide
              </div>
              <h1 className="text-2xl font-bold tracking-tight text-[var(--text-primary)] sm:text-3xl">
                Course &amp; Progress JSON Formats
              </h1>
              <p className="max-w-3xl text-sm text-[var(--text-secondary)]">
                Reference specification for importing and exporting{' '}
                <code className="font-mono text-xs">.course.json</code> course trees,{' '}
                <code className="font-mono text-xs">.assessment.json</code> interactive exams and
                assignments with KaTeX LaTeX, backing up personal study progress, and prompting an
                LLM.
              </p>
            </div>
          </div>

          {/* Mobile / Tablet Vertical TOC Card */}
          <nav
            aria-label="On this page"
            className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-1)] p-4 shadow-xs lg:hidden"
          >
            <h2 className="mb-2 text-xs font-bold tracking-wider text-[var(--text-muted)] uppercase">
              On this page
            </h2>
            <ol className="flex flex-col gap-1 text-sm">
              {TOC_ITEMS.map((item) => {
                const isActive = activeHref === item.href;
                return (
                  <li key={item.href}>
                    <a
                      href={item.href}
                      aria-current={isActive ? 'location' : undefined}
                      onClick={(e) => handleTocClick(e, item.href)}
                      className={mobileTocLinkClass(isActive)}
                    >
                      {item.label}
                    </a>
                  </li>
                );
              })}
            </ol>
          </nav>
        </div>

        <div className="lg:flex lg:gap-8">
          {/* Desktop Sticky Sidebar Table of Contents */}
          <aside className="hidden lg:block lg:w-56 lg:shrink-0">
            <nav
              aria-label="Table of contents"
              className="sticky top-20 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-1)] p-4 shadow-xs"
            >
              <h2 className="mb-3 text-xs font-bold tracking-wider text-[var(--text-muted)] uppercase">
                Table of Contents
              </h2>
              <ol className="relative flex flex-col gap-1 text-xs">
                {indicator && (
                  <div
                    aria-hidden="true"
                    data-testid="toc-active-indicator"
                    style={{
                      transform: `translateY(${indicator.top}px)`,
                      height: `${indicator.height}px`,
                    }}
                    className="pointer-events-none absolute inset-x-0 top-0 rounded-md bg-[var(--surface-hover)] transition-[transform,height] duration-200 ease-out motion-reduce:transition-none"
                  />
                )}
                {TOC_ITEMS.map((item) => {
                  const isActive = activeHref === item.href;
                  return (
                    <li key={item.href}>
                      <a
                        ref={(el) => {
                          desktopLinkRefs.current[item.href] = el;
                        }}
                        href={item.href}
                        aria-current={isActive ? 'location' : undefined}
                        onClick={(e) => handleTocClick(e, item.href)}
                        className={desktopTocLinkClass(isActive)}
                      >
                        {item.label}
                      </a>
                    </li>
                  );
                })}
              </ol>
            </nav>
          </aside>

          <div className="min-w-0 flex-1 space-y-8">
            <OverviewSection />
            <CourseJsonSection />
            <AssessmentJsonSection />
            <ProgressBackupSection />
            <ExamplesSection />
            <LlmPromptsSection />
          </div>
        </div>
      </div>
    </main>
  );
}
