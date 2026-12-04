import { Link } from 'react-router-dom';
import { ArrowLeft, FileJson } from 'lucide-react';
import {
  AssessmentJsonSection,
  CourseJsonSection,
  ExamplesSection,
  LlmPromptsSection,
  OverviewSection,
  ProgressBackupSection,
} from '@/components/formats/DataFormatsSections';
import { TOC_ITEMS } from '@/data/dataFormatsContent';

export function DataFormatsPage() {
  return (
    <main
      id="main-content"
      className="min-h-[calc(100vh-64px)] bg-[var(--surface-canvas)] text-[var(--text-primary)]"
    >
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
              {TOC_ITEMS.map((item) => (
                <li key={item.href}>
                  <a
                    href={item.href}
                    className="block rounded-md px-2.5 py-1.5 font-medium text-[var(--text-secondary)] transition-colors hover:bg-[var(--surface-hover)] hover:text-[var(--text-primary)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--border-focus)]"
                  >
                    {item.label}
                  </a>
                </li>
              ))}
            </ol>
          </nav>
        </div>

        <div className="lg:flex lg:items-start lg:gap-8">
          {/* Desktop Sticky Sidebar Table of Contents */}
          <aside className="hidden lg:block lg:w-64 lg:shrink-0">
            <nav
              aria-label="Table of contents"
              className="sticky top-20 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-1)] p-4 shadow-xs"
            >
              <h2 className="mb-3 text-xs font-bold tracking-wider text-[var(--text-muted)] uppercase">
                Table of Contents
              </h2>
              <ol className="flex flex-col gap-1 text-xs">
                {TOC_ITEMS.map((item) => (
                  <li key={item.href}>
                    <a
                      href={item.href}
                      className="block rounded-md px-2.5 py-1.5 font-medium text-[var(--text-secondary)] transition-colors hover:bg-[var(--surface-hover)] hover:text-[var(--text-primary)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--border-focus)]"
                    >
                      {item.label}
                    </a>
                  </li>
                ))}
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
