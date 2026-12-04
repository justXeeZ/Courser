import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import {
  STORAGE_KEYS,
  installBrowserMocks,
  makeSyntheticFile,
  readIdbFileRecords,
  renderApp,
  resetBrowserState,
  withIsolatedTabSession,
  type BrowserMocksHandle,
} from './helpers/appHarness';
import { buildValidCourseExportPayload } from './helpers/fixtures';

interface SvgBox {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
}

function getSvgNodeBox(gEl: SVGGElement): SvgBox | null {
  const rect = gEl.querySelector<SVGRectElement>('rect.node-rect') ?? gEl.querySelector('rect');
  if (!rect) return null;

  let tx = 0;
  let ty = 0;
  const transform = gEl.getAttribute('transform');
  if (transform) {
    const match = /translate\(\s*([+-]?\d+(?:\.\d+)?)(?:[\s,]+([+-]?\d+(?:\.\d+)?))?\s*\)/i.exec(
      transform
    );
    if (match) {
      tx = Number(match[1]) || 0;
      ty = Number(match[2] ?? 0) || 0;
    }
  }

  const x = (Number(rect.getAttribute('x')) || 0) + tx;
  const y = (Number(rect.getAttribute('y')) || 0) + ty;
  const width = Number(rect.getAttribute('width')) || 0;
  const height = Number(rect.getAttribute('height')) || 0;

  return {
    id: gEl.getAttribute('data-node-id') ?? '',
    x,
    y,
    width,
    height,
  };
}

function boxesOverlap(a: SvgBox, b: SvgBox): boolean {
  return (
    a.x < b.x + b.width &&
    a.x + a.width > b.x &&
    a.y < b.y + b.height &&
    a.y + a.height > b.y
  );
}

function getChapterCard(index: number): HTMLElement {
  const cards = document.querySelectorAll<HTMLElement>('[data-edit-chapter]');
  const card = cards[index];
  if (!card) {
    throw new Error(`Expected chapter card at index ${index}`);
  }
  return card;
}

function getSpineSupplementCards(): HTMLElement[] {
  return Array.from(document.querySelectorAll<HTMLElement>('[data-edit-supplement]')).filter(
    (el) => !el.closest('[data-edit-chapter]') && !el.parentElement?.closest('[data-edit-supplement]')
  );
}

function selectPrereqInContainer(container: HTMLElement, optionPattern: RegExp): void {
  const ownerId =
    container.getAttribute('data-edit-chapter') ??
    container.getAttribute('data-edit-lesson') ??
    container.getAttribute('data-edit-supplement');
  const picker = ownerId
    ? container.querySelector<HTMLElement>(`[data-prereq-for="${ownerId}"]`)
    : container.querySelector<HTMLElement>('[data-prereq-for]');
  if (!picker) {
    throw new Error(`Expected PrerequisitePicker inside ${ownerId ?? 'container'}`);
  }
  const pickerScope = within(picker);
  const toggleBtn = pickerScope.getByRole('button', {
    name: /Prerequisites \(click to toggle\)/i,
  });
  if (toggleBtn.getAttribute('aria-expanded') !== 'true') {
    fireEvent.click(toggleBtn);
  }
  const optionBtn = pickerScope.getByRole('button', { name: optionPattern });
  fireEvent.click(optionBtn);
}

describe('Area A4: Course Editor, Multi-Tab Leases, Delete Integrity & Tree Layout (E2E)', () => {
  let mocks: BrowserMocksHandle | null = null;

  beforeEach(async () => {
    await resetBrowserState();
    mocks = installBrowserMocks({ innerWidth: 1280 });
  });

  afterEach(async () => {
    mocks?.restore();
    mocks = null;
    await resetBrowserState();
  });

  // =========================================================================
  // Tier 1: Core Happy-Path Coverage
  // =========================================================================

  it(
    'T1-1: creates a new course with metadata, Week 2-4, left/right lessons, and spine/chapter/lesson supplements with DD/MM/YYYY date, then renders in Tree & Checklist',
    async () => {
      renderApp('/editor/new');
      const stickyBar = await screen.findByTestId('editor-sticky-bar', {}, { timeout: 5000 });

    // Fill course metadata
    fireEvent.change(screen.getByLabelText(/Course Code/i), { target: { value: 'CS250' } });
    fireEvent.change(screen.getByLabelText(/Course Title/i), {
      target: { value: 'Systems Design' },
    });
    fireEvent.change(screen.getByLabelText(/Department/i), {
      target: { value: 'Engineering' },
    });
    fireEvent.change(screen.getByLabelText(/^Year$/i), { target: { value: '2' } });
    const semGroup = screen.getByRole('radiogroup', { name: /Semester/i });
    fireEvent.click(within(semGroup).getByRole('radio', { name: '2nd' }));
    fireEvent.change(screen.getByLabelText(/Credits/i), { target: { value: '4' } });
    fireEvent.change(screen.getByLabelText(/Course Description/i), {
      target: { value: 'Full semester systems architecture course.' },
    });

    expect((screen.getByLabelText(/URL Slug/i) as HTMLInputElement).value).toBe(
      'cs250-systems-design'
    );

    // Chapter 1 metadata & Week 2-4
    const ch1Card = getChapterCard(0);
    const ch1Scope = within(ch1Card);
    fireEvent.change(ch1Scope.getByLabelText('Chapter 1 title'), {
      target: { value: '1. System Models' },
    });
    fireEvent.change(ch1Scope.getByLabelText('Chapter 1 week from'), {
      target: { value: '2' },
    });
    fireEvent.change(ch1Scope.getByLabelText('Chapter 1 week to'), {
      target: { value: '4' },
    });
    fireEvent.change(ch1Scope.getByLabelText('Chapter 1 description'), {
      target: { value: 'Modeling distributed and concurrent systems.' },
    });

    // Lesson 1 (left)
    const lesson1Card = ch1Card.querySelector<HTMLElement>('[data-edit-lesson]')!;
    const lesson1Scope = within(lesson1Card);
    fireEvent.change(lesson1Scope.getByLabelText('Sub-Lesson Title'), {
      target: { value: 'Architecture Basics' },
    });
    fireEvent.change(lesson1Scope.getByLabelText('Lesson Summary'), {
      target: { value: 'Foundations of system design.' },
    });
    fireEvent.change(lesson1Scope.getByLabelText('Branch Side'), {
      target: { value: 'left' },
    });

    // Lesson 1 child supplement (down) with DD/MM/YYYY custom field
    fireEvent.click(lesson1Scope.getByRole('button', { name: /Add Child Supplement$/i }));
    const lessonSupCard = lesson1Card.querySelector<HTMLElement>('[data-edit-supplement]')!;
    const lessonSupScope = within(lessonSupCard);
    fireEvent.change(lessonSupScope.getByLabelText('Supplement Title'), {
      target: { value: 'Lesson Tip Sheet' },
    });
    fireEvent.change(lessonSupScope.getByLabelText('Supplement Summary'), {
      target: { value: 'Quick architectural heuristics.' },
    });
    fireEvent.change(lessonSupScope.getByLabelText('Branch Side'), {
      target: { value: 'down' },
    });
    fireEvent.click(lessonSupScope.getByRole('button', { name: /Add Field/i }));
    fireEvent.change(lessonSupScope.getByLabelText('Custom field 1 type'), {
      target: { value: 'date' },
    });
    fireEvent.change(lessonSupScope.getByLabelText('Custom field 1 label'), {
      target: { value: 'Target Date' },
    });
    fireEvent.change(lessonSupScope.getByLabelText('Custom field 1 day'), {
      target: { value: '15' },
    });
    fireEvent.change(lessonSupScope.getByLabelText('Custom field 1 month'), {
      target: { value: '03' },
    });
    fireEvent.change(lessonSupScope.getByLabelText('Custom field 1 year'), {
      target: { value: '2026' },
    });

    // Lesson 2 (right)
    fireEvent.click(ch1Scope.getByRole('button', { name: /Add Sub-Lesson to Chapter 1/i }));
    const lesson2Card = ch1Card.querySelectorAll<HTMLElement>('[data-edit-lesson]')[1];
    const lesson2Scope = within(lesson2Card);
    fireEvent.change(lesson2Scope.getByLabelText('Sub-Lesson Title'), {
      target: { value: 'Concurrency Patterns' },
    });
    fireEvent.change(lesson2Scope.getByLabelText('Lesson Summary'), {
      target: { value: 'Threads, locks, and message passing.' },
    });
    fireEvent.change(lesson2Scope.getByLabelText('Branch Side'), {
      target: { value: 'right' },
    });

    // Chapter 1 child supplement
    fireEvent.click(
      ch1Scope.getByRole('button', { name: /Add Child Supplement to Chapter 1/i })
    );
    const chSupCards = Array.from(
      ch1Card.querySelectorAll<HTMLElement>('[data-edit-supplement]')
    ).filter((el) => !el.closest('[data-edit-lesson]'));
    const chSupScope = within(chSupCards[0]);
    fireEvent.change(chSupScope.getByLabelText('Supplement Title'), {
      target: { value: 'Chapter Reference' },
    });
    fireEvent.change(chSupScope.getByLabelText('Supplement Summary'), {
      target: { value: 'Chapter reference summary.' },
    });

    // Spine supplement with DD/MM/YYYY date custom field
    fireEvent.click(within(stickyBar).getByRole('button', { name: /^Add$/i }));
    fireEvent.click(screen.getByRole('menuitem', { name: /Add Supplement/i }));
    const spineSupCard = getSpineSupplementCards()[0];
    const spineSupScope = within(spineSupCard);
    fireEvent.change(spineSupScope.getByLabelText('Supplement Title'), {
      target: { value: 'Midterm Checkpoint' },
    });
    fireEvent.change(spineSupScope.getByLabelText('Supplement Summary'), {
      target: { value: 'Midterm exam logistics.' },
    });
    fireEvent.click(spineSupScope.getByRole('button', { name: /Add Field/i }));
    fireEvent.change(spineSupScope.getByLabelText('Custom field 1 type'), {
      target: { value: 'date' },
    });
    fireEvent.change(spineSupScope.getByLabelText('Custom field 1 label'), {
      target: { value: 'Exam Date' },
    });
    fireEvent.change(spineSupScope.getByLabelText('Custom field 1 day'), {
      target: { value: '20' },
    });
    fireEvent.change(spineSupScope.getByLabelText('Custom field 1 month'), {
      target: { value: '04' },
    });
    fireEvent.change(spineSupScope.getByLabelText('Custom field 1 year'), {
      target: { value: '2026' },
    });

    // Save Course -> navigates to /course/cs250-systems-design
    fireEvent.click(screen.getByRole('button', { name: /Save Course/i }));

    expect(
      await screen.findByRole('tab', { name: /Course Tree/i }, { timeout: 5000 })
    ).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Systems Design' })).toBeInTheDocument();
    expect(screen.getByText('CS250')).toBeInTheDocument();
    expect(screen.getByText('Engineering')).toBeInTheDocument();
    expect(screen.getByText(/Year 2 · 2nd Semester/i)).toBeInTheDocument();
    expect(screen.getByText('4 Credits')).toBeInTheDocument();

    // Verify Tree SVG renders all items
    const svg = document.querySelector('svg.roadmap-svg');
    expect(svg).not.toBeNull();
    expect(within(svg as unknown as HTMLElement).getByText('1. System Models')).toBeInTheDocument();
    expect(
      within(svg as unknown as HTMLElement).getByText('Architecture Basics')
    ).toBeInTheDocument();
    expect(
      within(svg as unknown as HTMLElement).getByText('Concurrency Patterns')
    ).toBeInTheDocument();
    expect(
      within(svg as unknown as HTMLElement).getByText('Lesson Tip Sheet')
    ).toBeInTheDocument();
    expect(
      within(svg as unknown as HTMLElement).getByText('Chapter Reference')
    ).toBeInTheDocument();
    expect(
      within(svg as unknown as HTMLElement).getByText('Midterm Checkpoint')
    ).toBeInTheDocument();

    // Switch to Syllabus Checklist and verify items + week range
    fireEvent.click(screen.getByRole('tab', { name: /Syllabus Checklist/i }));
    expect(screen.getByText('Week 2-4')).toBeInTheDocument();
    expect(screen.getByText('Architecture Basics')).toBeInTheDocument();
    expect(screen.getByText('Concurrency Patterns')).toBeInTheDocument();
    expect(screen.getByText('Lesson Tip Sheet')).toBeInTheDocument();
    expect(screen.getByText('Chapter Reference')).toBeInTheDocument();

    // Open Midterm Checkpoint in drawer -> DD/MM/YYYY custom field rendered
    fireEvent.click(screen.getByRole('button', { name: 'Midterm Checkpoint' }));
    const drawer = screen.getByRole('dialog');
    expect(within(drawer).getByText('Exam Date')).toBeInTheDocument();
    expect(within(drawer).getByText('20/04/2026')).toBeInTheDocument();
  },
    15_000
  );

  it('T1-2: renaming course code and lesson title preserves existing student progress and assessment scores under rekeyed IDs', async () => {
    window.localStorage.setItem(
      STORAGE_KEYS.progress,
      JSON.stringify({
        version: 1,
        statuses: {
          'demo201-feature-showcase': {
            'demo201-ch1-l1-course-overview-tree-structure': 'done',
            'demo201-ch2-l1-asymptotic-notation-recurrences': 'learning',
          },
        },
        bookmarks: ['demo201-feature-showcase'],
        assessmentScores: {
          'demo201-feature-showcase': {
            'demo201-ch2-l1-asymptotic-notation-recurrences::Interactive Quiz: Asymptotics & Master Theorem':
              {
                bestScorePercent: 83,
                latestScorePercent: 83,
                attempts: 1,
                passed: true,
                updatedAt: '2026-11-28T00:00:00.000Z',
              },
          },
        },
      })
    );

    renderApp('/course/demo201-feature-showcase/edit');
    await screen.findByTestId('editor-sticky-bar', {}, { timeout: 5000 });

    // Rename course code DEMO201 -> DEMO202
    fireEvent.change(screen.getByLabelText(/Course Code/i), {
      target: { value: 'DEMO202' },
    });

    // Expand Chapter 2 & Ch2 / L1, rename lesson title
    fireEvent.click(screen.getByRole('button', { name: /Expand Chapter 2/i }));
    const ch2Card = getChapterCard(1);
    fireEvent.click(
      within(ch2Card).getByRole('button', {
        name: /Expand lesson Ch2 \/ L1 Asymptotic Notation & Recurrences/i,
      })
    );
    const ch2Lesson1 = ch2Card.querySelector<HTMLElement>('[data-edit-lesson]')!;
    fireEvent.change(within(ch2Lesson1).getByLabelText('Sub-Lesson Title'), {
      target: { value: 'Recurrences & Bounds' },
    });

    // Save -> navigates to /course/demo201-feature-showcase
    fireEvent.click(screen.getByRole('button', { name: /Save Course/i }));

    expect(
      await screen.findByRole('tab', { name: /Course Tree/i }, { timeout: 5000 })
    ).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: 'Feature Showcase: Sample Course' })
    ).toBeInTheDocument();
    expect(screen.getByText('DEMO202')).toBeInTheDocument();

    // Verify SVG reflects preserved done and learning statuses on rekeyed nodes
    const doneNode = document.querySelector(
      'g[data-node-id="demo202-ch1-l1-course-overview-tree-structure"]'
    );
    const learningNode = document.querySelector(
      'g[data-node-id="demo202-ch2-l1-recurrences-bounds"]'
    );
    expect(doneNode).toHaveAttribute('data-status', 'done');
    expect(learningNode).toHaveAttribute('data-status', 'learning');

    // Open renamed lesson drawer and verify Best: 83% assessment score survived
    fireEvent.click(learningNode!);
    const drawer = await screen.findByRole('dialog');
    expect(within(drawer).getByText('Best: 83%')).toBeInTheDocument();

    // Verify localStorage progress keys were cleanly rekeyed
    const rawProgress = window.localStorage.getItem(STORAGE_KEYS.progress);
    expect(rawProgress).not.toBeNull();
    const parsedProgress = JSON.parse(rawProgress!) as {
      statuses: Record<string, Record<string, string>>;
      assessmentScores?: Record<string, Record<string, { bestScorePercent: number }>>;
    };
    expect(parsedProgress.statuses['demo201-feature-showcase']).toEqual({
      'demo202-ch1-l1-course-overview-tree-structure': 'done',
      'demo202-ch2-l1-recurrences-bounds': 'learning',
    });
    expect(
      parsedProgress.assessmentScores?.['demo201-feature-showcase']?.[
        'demo202-ch2-l1-recurrences-bounds::Interactive Quiz: Asymptotics & Master Theorem'
      ]?.bestScorePercent
    ).toBe(83);
  });

  it('T1-3: clicking nodes in Live Tree Preview switches back to editor, expands cards, updates EditorStickyBar breadcrumbs, and focuses them', async () => {
    renderApp('/editor/new');
    const stickyBar = await screen.findByTestId('editor-sticky-bar', {}, { timeout: 5000 });

    // Add a spine supplement so we can test chapter, lesson, and supplement jumps
    fireEvent.click(within(stickyBar).getByRole('button', { name: /^Add$/i }));
    fireEvent.click(screen.getByRole('menuitem', { name: /Add Supplement/i }));

    // Collapse all cards
    fireEvent.click(within(stickyBar).getByRole('button', { name: /Collapse all/i }));
    expect(screen.queryByLabelText('Chapter 1 title')).not.toBeInTheDocument();
    expect(screen.queryByLabelText('Sub-Lesson Title')).not.toBeInTheDocument();
    expect(screen.queryByLabelText('Supplement Title')).not.toBeInTheDocument();

    // 1) Preview -> click Lesson 1 node
    fireEvent.click(screen.getByRole('tab', { name: /Live Tree Preview/i }));
    const lessonNode = document.querySelector<SVGGElement>('g[data-node-kind="lesson"]');
    expect(lessonNode).not.toBeNull();
    fireEvent.click(lessonNode!);

    const lessonTitleInput = await screen.findByLabelText('Sub-Lesson Title');
    expect(document.activeElement).toBe(lessonTitleInput);
    const updatedBarAfterLesson = screen.getByTestId('editor-sticky-bar');
    expect(within(updatedBarAfterLesson).getByText('Ch1')).toBeInTheDocument();
    expect(within(updatedBarAfterLesson).getByText('Ch1 / L1')).toBeInTheDocument();
    expect(within(updatedBarAfterLesson).getByText('Course Introduction')).toBeInTheDocument();

    // 2) Collapse all -> Preview -> click Chapter 1 node
    fireEvent.click(within(updatedBarAfterLesson).getByRole('button', { name: /Collapse all/i }));
    fireEvent.click(screen.getByRole('tab', { name: /Live Tree Preview/i }));
    const chapterNode = document.querySelector<SVGGElement>('g[data-node-kind="chapter"]');
    expect(chapterNode).not.toBeNull();
    fireEvent.click(chapterNode!);

    const chapterTitleInput = await screen.findByLabelText('Chapter 1 title');
    expect(document.activeElement).toBe(chapterTitleInput);
    const updatedBarAfterChapter = screen.getByTestId('editor-sticky-bar');
    expect(within(updatedBarAfterChapter).getByText('Ch1')).toBeInTheDocument();
    expect(within(updatedBarAfterChapter).getByText('1. Foundations')).toBeInTheDocument();

    // 3) Collapse all -> Preview -> click Spine Supplement node
    fireEvent.click(within(updatedBarAfterChapter).getByRole('button', { name: /Collapse all/i }));
    fireEvent.click(screen.getByRole('tab', { name: /Live Tree Preview/i }));
    const supplementNode = document.querySelector<SVGGElement>('g[data-node-kind="supplement"]');
    expect(supplementNode).not.toBeNull();
    fireEvent.click(supplementNode!);

    const supTitleInput = await screen.findByLabelText('Supplement Title');
    expect(document.activeElement).toBe(supTitleInput);
    const updatedBarAfterSup = screen.getByTestId('editor-sticky-bar');
    expect(within(updatedBarAfterSup).getByText('S1')).toBeInTheDocument();
    expect(within(updatedBarAfterSup).getByText('Supplement 1')).toBeInTheDocument();
  });

  it('T1-4: deletes unpopulated chapters/lessons immediately, prompts ConfirmDialog for populated items, and Delete Course purges course & progress', async () => {
    window.localStorage.setItem(
      STORAGE_KEYS.progress,
      JSON.stringify({
        version: 1,
        statuses: {
          'demo201-feature-showcase': {
            'demo201-ch1-l1-course-overview-tree-structure': 'done',
          },
        },
        bookmarks: ['demo201-feature-showcase'],
      })
    );

    renderApp('/editor/new');
    const stickyBar = await screen.findByTestId('editor-sticky-bar', {}, { timeout: 5000 });

    // Add Chapter 2 (contains 1 unpopulated starter lesson "Topic 2.1")
    fireEvent.click(within(stickyBar).getByRole('button', { name: /^Add$/i }));
    fireEvent.click(screen.getByRole('menuitem', { name: /Add Chapter/i }));
    expect(document.querySelectorAll('[data-edit-chapter]')).toHaveLength(2);

    // Delete unpopulated lesson "Topic 2.1" -> removes immediately with NO dialog
    const ch2Card = getChapterCard(1);
    fireEvent.click(within(ch2Card).getByRole('button', { name: /Delete Topic 2\.1/i }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(within(ch2Card).queryByText(/Topic 2\.1/i)).not.toBeInTheDocument();

    // Now Chapter 2 is unpopulated -> Delete chapter removes immediately with NO dialog
    fireEvent.click(within(ch2Card).getByRole('button', { name: /^Delete chapter$/i }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(document.querySelectorAll('[data-edit-chapter]')).toHaveLength(1);

    // Populate Lesson 1 with notes -> deleting prompts ConfirmDialog
    const ch1Card = getChapterCard(0);
    const lesson1Card = ch1Card.querySelector<HTMLElement>('[data-edit-lesson]')!;
    fireEvent.change(within(lesson1Card).getByLabelText('Lesson Notes'), {
      target: { value: 'Populated notes requiring confirmation' },
    });
    fireEvent.click(within(lesson1Card).getByRole('button', { name: /Delete Course Introduction/i }));
    const lessonConfirmDialog = screen.getByRole('dialog', {
      name: /Delete populated sub-lesson\?/i,
    });
    fireEvent.click(within(lessonConfirmDialog).getByRole('button', { name: /^Delete Sub-Lesson$/i }));
    expect(ch1Card.querySelectorAll('[data-edit-lesson]')).toHaveLength(0);

    // Add Chapter 2 (populated with Topic 2.1) -> deleting Chapter 2 prompts ConfirmDialog
    fireEvent.click(within(stickyBar).getByRole('button', { name: /^Add$/i }));
    fireEvent.click(screen.getByRole('menuitem', { name: /Add Chapter/i }));
    const populatedCh2 = getChapterCard(1);
    fireEvent.click(within(populatedCh2).getByRole('button', { name: /^Delete chapter$/i }));
    const chapterConfirmDialog = screen.getByRole('dialog', {
      name: /Delete populated chapter\?/i,
    });
    fireEvent.click(within(chapterConfirmDialog).getByRole('button', { name: /^Delete Chapter$/i }));
    expect(document.querySelectorAll('[data-edit-chapter]')).toHaveLength(1);

    // Navigate via SearchModal (discarding draft) to DEMO201 -> Edit Course -> Delete Course
    fireEvent.click(screen.getByRole('button', { name: /Search courses and lessons/i }));
    const searchDialog = screen.getByRole('dialog', {
      name: /Search courses, chapters, and lessons/i,
    });
    fireEvent.change(within(searchDialog).getByRole('textbox'), {
      target: { value: 'DEMO201' },
    });
    fireEvent.click(within(searchDialog).getByRole('button', { name: /DEMO201: Feature Showcase/i }));
    const unsavedDialog = screen.getByRole('dialog', { name: /Unsaved changes/i });
    fireEvent.click(within(unsavedDialog).getByRole('button', { name: /Discard Edits/i }));

    expect(
      await screen.findByRole('heading', { name: 'Feature Showcase: Sample Course' }, { timeout: 5000 })
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole('link', { name: /Edit Course/i }));
    await screen.findByTestId('editor-sticky-bar', {}, { timeout: 5000 });

    fireEvent.click(screen.getByRole('button', { name: /Delete Course/i }));
    const deleteCourseDialog = screen.getByRole('dialog');
    fireEvent.click(within(deleteCourseDialog).getByRole('button', { name: /^Delete Course$/i }));

    // Returns to / catalog, DEMO201 is gone, and progress/bookmarks are purged
    expect(
      await screen.findByRole('heading', { name: 'Courser' })
    ).toBeInTheDocument();
    expect(screen.queryByText('Feature Showcase: Sample Course')).not.toBeInTheDocument();

    const rawProgress = window.localStorage.getItem(STORAGE_KEYS.progress);
    const parsedProgress = JSON.parse(rawProgress!) as {
      statuses: Record<string, unknown>;
      bookmarks: string[];
    };
    expect(parsedProgress.statuses['demo201-feature-showcase']).toBeUndefined();
    expect(parsedProgress.bookmarks).not.toContain('demo201-feature-showcase');
  });

  it('T1-5: validation errors for blank title, From > To weeks, invalid URL, and invalid DD/MM/YYYY date auto-expand collapsed cards and show role="alert" in EditorStickyBar', async () => {
    renderApp('/editor/new');
    const stickyBar = await screen.findByTestId('editor-sticky-bar', {}, { timeout: 5000 });

    // Add invalid URL material to Lesson 1
    const ch1Card = getChapterCard(0);
    const lesson1Card = ch1Card.querySelector<HTMLElement>('[data-edit-lesson]')!;
    fireEvent.click(within(lesson1Card).getByRole('button', { name: /Add Material/i }));
    fireEvent.change(within(lesson1Card).getByLabelText(/Material title/i), {
      target: { value: 'Broken Lecture' },
    });
    fireEvent.change(within(lesson1Card).getByLabelText(/Material URL/i), {
      target: { value: 'ftp://invalid-url' },
    });

    // Set From > To week range on Chapter 1
    fireEvent.change(within(ch1Card).getByLabelText('Chapter 1 week from'), {
      target: { value: '5' },
    });
    fireEvent.change(within(ch1Card).getByLabelText('Chapter 1 week to'), {
      target: { value: '2' },
    });

    // Add spine supplement with invalid DD/MM/YYYY date (31/02/2026)
    fireEvent.click(within(stickyBar).getByRole('button', { name: /^Add$/i }));
    fireEvent.click(screen.getByRole('menuitem', { name: /Add Supplement/i }));
    const spineCard = getSpineSupplementCards()[0];
    fireEvent.click(within(spineCard).getByRole('button', { name: /Add Field/i }));
    fireEvent.change(within(spineCard).getByLabelText('Custom field 1 type'), {
      target: { value: 'date' },
    });
    fireEvent.change(within(spineCard).getByLabelText('Custom field 1 label'), {
      target: { value: 'Exam Date' },
    });
    fireEvent.change(within(spineCard).getByLabelText('Custom field 1 day'), {
      target: { value: '31' },
    });
    fireEvent.change(within(spineCard).getByLabelText('Custom field 1 month'), {
      target: { value: '02' },
    });
    fireEvent.change(within(spineCard).getByLabelText('Custom field 1 year'), {
      target: { value: '2026' },
    });

    // Clear Course Title
    fireEvent.change(screen.getByLabelText(/Course Title/i), { target: { value: '' } });

    // Collapse all cards before clicking Save Course
    fireEvent.click(within(stickyBar).getByRole('button', { name: /Collapse all/i }));
    expect(screen.queryByLabelText('Chapter 1 title')).not.toBeInTheDocument();
    expect(screen.queryByLabelText('Sub-Lesson Title')).not.toBeInTheDocument();
    expect(screen.queryByLabelText('Supplement Title')).not.toBeInTheDocument();

    // 1) Save Course -> blocked on blank title, alert in EditorStickyBar + auto-expands cards with errors
    fireEvent.click(screen.getByRole('button', { name: /Save Course/i }));
    expect(within(stickyBar).getByRole('alert')).toHaveTextContent(
      /Course Metadata: Please enter a Course Title\./i
    );
    expect(screen.getByLabelText('Chapter 1 title')).toBeInTheDocument();
    expect(screen.getByLabelText('Sub-Lesson Title')).toBeInTheDocument();
    expect(screen.getByLabelText('Supplement Title')).toBeInTheDocument();

    // Fix Course Title -> collapse all -> Save -> auto-expands Chapter 1 & shows From > To error
    fireEvent.change(screen.getByLabelText(/Course Title/i), {
      target: { value: 'Validated Course' },
    });
    fireEvent.click(within(stickyBar).getByRole('button', { name: /Collapse all/i }));
    fireEvent.click(screen.getByRole('button', { name: /Save Course/i }));
    expect(within(stickyBar).getByRole('alert')).toHaveTextContent(
      /To week must be greater than or equal to From week/i
    );
    expect(screen.getByLabelText('Chapter 1 week to')).toBeInTheDocument();

    // Fix week range -> collapse all -> Save -> auto-expands Lesson 1 & shows invalid URL error
    fireEvent.change(screen.getByLabelText('Chapter 1 week to'), {
      target: { value: '6' },
    });
    fireEvent.click(within(stickyBar).getByRole('button', { name: /Collapse all/i }));
    fireEvent.click(screen.getByRole('button', { name: /Save Course/i }));
    expect(within(stickyBar).getByRole('alert')).toHaveTextContent(/Please enter a valid URL/i);
    expect(screen.getByLabelText(/Material URL/i)).toBeInTheDocument();

    // Fix URL -> collapse all -> Save -> auto-expands Supplement 1 & shows invalid DD/MM/YYYY error
    fireEvent.change(screen.getByLabelText(/Material URL/i), {
      target: { value: 'https://example.org/valid-lecture' },
    });
    fireEvent.click(within(stickyBar).getByRole('button', { name: /Collapse all/i }));
    fireEvent.click(screen.getByRole('button', { name: /Save Course/i }));
    expect(within(stickyBar).getByRole('alert')).toHaveTextContent(
      /Please enter a valid date in DD\/MM\/YYYY format/i
    );
    expect(screen.getByLabelText('Custom field 1 day')).toBeInTheDocument();

    // Fix date -> Save succeeds and navigates to /course/cs101-validated-course
    fireEvent.change(screen.getByLabelText('Custom field 1 day'), {
      target: { value: '15' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Save Course/i }));
    expect(
      await screen.findByRole('heading', { name: 'Validated Course' }, { timeout: 5000 })
    ).toBeInTheDocument();
  });

  // =========================================================================
  // Tier 2: Boundary & Corner Cases
  // =========================================================================

  it('T2-1: dirty editor guard intercepts Navbar Courses link, SearchModal selection, and popstate with Keep Editing, Discard Edits, and valid/invalid Save & Leave', async () => {
    renderApp('/editor/new');
    await screen.findByTestId('editor-sticky-bar', {}, { timeout: 5000 });

    // Make draft dirty
    fireEvent.change(screen.getByLabelText(/Course Title/i), {
      target: { value: 'Guarded Draft Course' },
    });

    // 1) Navbar "Courses" link -> Unsaved changes modal -> Keep Editing
    fireEvent.click(screen.getByRole('link', { name: /^Courses$/i }));
    let guardDialog = screen.getByRole('dialog', { name: /Unsaved changes/i });
    expect(within(guardDialog).getByRole('button', { name: /Keep Editing/i })).toBeInTheDocument();
    expect(within(guardDialog).getByRole('button', { name: /Discard Edits/i })).toBeInTheDocument();
    expect(within(guardDialog).getByRole('button', { name: /Save and leave/i })).toBeInTheDocument();
    fireEvent.click(within(guardDialog).getByRole('button', { name: /Keep Editing/i }));
    expect(screen.queryByRole('dialog', { name: /Unsaved changes/i })).not.toBeInTheDocument();

    // 2) SearchModal selection -> Unsaved changes modal -> Keep Editing
    fireEvent.keyDown(window, { key: 'k', ctrlKey: true });
    const searchDialog = screen.getByRole('dialog', {
      name: /Search courses, chapters, and lessons/i,
    });
    fireEvent.change(within(searchDialog).getByRole('textbox'), {
      target: { value: 'GUIDE101' },
    });
    fireEvent.click(
      within(searchDialog).getByRole('button', { name: /GUIDE101: Quick Start/i })
    );
    guardDialog = screen.getByRole('dialog', { name: /Unsaved changes/i });
    fireEvent.click(within(guardDialog).getByRole('button', { name: /Keep Editing/i }));
    expect(screen.getByTestId('editor-sticky-bar')).toBeInTheDocument();

    // 3) Invalid Save & Leave on popstate -> stays on editor with validation error
    fireEvent.change(screen.getByLabelText(/Course Title/i), { target: { value: '' } });
    act(() => {
      window.dispatchEvent(new PopStateEvent('popstate'));
    });
    guardDialog = await screen.findByRole('dialog', { name: /Unsaved changes/i });
    fireEvent.click(within(guardDialog).getByRole('button', { name: /Save and leave/i }));

    expect(screen.queryByRole('dialog', { name: /Unsaved changes/i })).not.toBeInTheDocument();
    const stickyBar = screen.getByTestId('editor-sticky-bar');
    expect(within(stickyBar).getByRole('alert')).toHaveTextContent(
      /Course Metadata: Please enter a Course Title\./i
    );

    // 4) Valid Save & Leave via Navbar "Courses" -> saves course and leaves to catalog
    fireEvent.change(screen.getByLabelText(/Course Title/i), {
      target: { value: 'Saved Via Guard' },
    });
    fireEvent.click(screen.getByRole('link', { name: /^Courses$/i }));
    guardDialog = screen.getByRole('dialog', { name: /Unsaved changes/i });
    fireEvent.click(within(guardDialog).getByRole('button', { name: /Save and leave/i }));

    expect(await screen.findByRole('heading', { name: 'Courser' })).toBeInTheDocument();
    expect(screen.getByText('Saved Via Guard')).toBeInTheDocument();

    // 5) Discard Edits leaves without saving changes
    fireEvent.click(screen.getByRole('link', { name: /New Course/i }));
    await screen.findByTestId('editor-sticky-bar', {}, { timeout: 5000 });
    fireEvent.change(screen.getByLabelText(/Course Title/i), {
      target: { value: 'Should Be Discarded' },
    });
    fireEvent.click(screen.getByRole('link', { name: /^Courses$/i }));
    guardDialog = screen.getByRole('dialog', { name: /Unsaved changes/i });
    fireEvent.click(within(guardDialog).getByRole('button', { name: /Discard Edits/i }));

    expect(await screen.findByRole('heading', { name: 'Courser' })).toBeInTheDocument();
    expect(screen.queryByText('Should Be Discarded')).not.toBeInTheDocument();
  });

  it('T2-2: [CODE-002] deleting chapter/lesson/supplement prunes dangling prerequisite IDs across all levels so Save succeeds and avoids ID collisions with supplements', async () => {
    // Part A: Cross-level prerequisite pruning on populated chapter delete
    renderApp('/editor/new');
    const stickyBar = await screen.findByTestId('editor-sticky-bar', {}, { timeout: 5000 });

    // Add supplements inside Chapter 1 and Lesson 1
    const ch1Card = getChapterCard(0);
    const ch1Lesson1 = ch1Card.querySelector<HTMLElement>('[data-edit-lesson]')!;
    fireEvent.click(within(ch1Lesson1).getByRole('button', { name: /Add Child Supplement$/i }));
    const ch1L1Sup = ch1Lesson1.querySelector<HTMLElement>('[data-edit-supplement]')!;
    fireEvent.change(within(ch1L1Sup).getByLabelText('Supplement Title'), {
      target: { value: 'L1 Sup' },
    });

    fireEvent.click(
      within(ch1Card).getByRole('button', { name: /Add Child Supplement to Chapter 1/i })
    );
    const ch1Sup = Array.from(
      ch1Card.querySelectorAll<HTMLElement>('[data-edit-supplement]')
    ).filter((el) => !el.closest('[data-edit-lesson]'))[0];
    fireEvent.change(within(ch1Sup).getByLabelText('Supplement Title'), {
      target: { value: 'Ch1 Sup' },
    });

    // Add Chapter 2 and a Chapter 2 supplement
    fireEvent.click(within(stickyBar).getByRole('button', { name: /^Add$/i }));
    fireEvent.click(screen.getByRole('menuitem', { name: /Add Chapter/i }));
    const ch2Card = getChapterCard(1);
    const ch2Lesson1 = ch2Card.querySelector<HTMLElement>('[data-edit-lesson]')!;
    fireEvent.click(
      within(ch2Card).getByRole('button', { name: /Add Child Supplement to Chapter 2/i })
    );
    const ch2Sup = Array.from(
      ch2Card.querySelectorAll<HTMLElement>('[data-edit-supplement]')
    ).filter((el) => !el.closest('[data-edit-lesson]'))[0];

    // Add Spine Supplement S1 and Spine Child Supplement S1 / S1
    fireEvent.click(within(stickyBar).getByRole('button', { name: /^Add$/i }));
    fireEvent.click(screen.getByRole('menuitem', { name: /Add Supplement/i }));
    const spineSup = getSpineSupplementCards()[0];
    fireEvent.click(within(spineSup).getByRole('button', { name: /Add Child Supplement$/i }));
    const spineChildSup = spineSup.querySelector<HTMLElement>('[data-edit-supplement]')!;

    // Link prerequisites pointing into Chapter 1 (chapter, lesson, and both supplements)
    selectPrereqInContainer(ch2Card, /Ch1 \/ S1\s+Ch1 Sup/i);
    selectPrereqInContainer(ch2Lesson1, /Ch1 \/ L1 \/ S1\s+L1 Sup/i);
    selectPrereqInContainer(ch2Sup, /Ch1 \/ S1\s+Ch1 Sup/i);
    selectPrereqInContainer(ch2Sup, /Ch1 \/ L1 \/ S1\s+L1 Sup/i);
    selectPrereqInContainer(spineSup, /Ch1\s+1\. Foundations/i);
    selectPrereqInContainer(spineSup, /Ch1 \/ L1 \/ S1\s+L1 Sup/i);
    selectPrereqInContainer(spineChildSup, /Ch1 \/ L1\s+Course Introduction/i);
    selectPrereqInContainer(spineChildSup, /Ch1 \/ S1\s+Ch1 Sup/i);

    // Delete Chapter 1 -> Confirm populated chapter delete -> Save Course must succeed cleanly
    fireEvent.click(within(ch1Card).getByRole('button', { name: /^Delete chapter$/i }));
    const confirmCh1Dialog = screen.getByRole('dialog', {
      name: /Delete populated chapter\?/i,
    });
    fireEvent.click(within(confirmCh1Dialog).getByRole('button', { name: /^Delete Chapter$/i }));

    fireEvent.click(screen.getByRole('button', { name: /Save Course/i }));
    expect(
      await screen.findByRole('tab', { name: /Course Tree/i }, { timeout: 5000 })
    ).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: 'New College Course' })
    ).toBeInTheDocument();

    // Part B: addChapter / addLesson avoids ID collisions with existing supplements
    await resetBrowserState();
    const collisionPayload = buildValidCourseExportPayload({
      code: 'COL101',
      slug: 'col101-collision-check',
      title: 'Collision Check Course',
    });
    collisionPayload.course.supplements = [
      {
        id: 'col101-ch1-l3-new-sub-lesson-3',
        title: 'Preexisting Sup Lesson Collision',
        summary: 'Has an ID that collides with default Ch1 L3 ID.',
        afterChapterOrder: 1,
        resources: [],
      },
      {
        id: 'col101-ch3-3-new-chapter',
        title: 'Preexisting Sup Chapter Collision',
        summary: 'Has an ID that collides with default Ch3 ID.',
        afterChapterOrder: 2,
        resources: [],
      },
    ];
    window.localStorage.setItem(
      STORAGE_KEYS.catalog,
      JSON.stringify({ version: 2, courses: [collisionPayload.course] })
    );

    renderApp('/course/col101-collision-check/edit');
    const colStickyBar = await screen.findByTestId('editor-sticky-bar', {}, { timeout: 5000 });
    fireEvent.click(screen.getByRole('button', { name: /Expand Chapter 1/i }));
    fireEvent.click(screen.getByRole('button', { name: /Add Sub-Lesson to Chapter 1/i }));
    fireEvent.click(within(colStickyBar).getByRole('button', { name: /^Add$/i }));
    fireEvent.click(screen.getByRole('menuitem', { name: /Add Chapter/i }));

    const allChIds = Array.from(document.querySelectorAll<HTMLElement>('[data-edit-chapter]')).map(
      (el) => el.getAttribute('data-edit-chapter')
    );
    const allLessonIds = Array.from(
      document.querySelectorAll<HTMLElement>('[data-edit-lesson]')
    ).map((el) => el.getAttribute('data-edit-lesson'));
    const allSupIds = Array.from(
      document.querySelectorAll<HTMLElement>('[data-edit-supplement]')
    ).map((el) => el.getAttribute('data-edit-supplement'));
    const combinedIds = [...allChIds, ...allLessonIds, ...allSupIds].filter(Boolean);
    expect(new Set(combinedIds).size).toBe(combinedIds.length);
  }, 15_000);

  it('T2-3: [SEC-002] multi-tab editor lease protects Tab A unsaved IDB file when Tab B closes and Tab C runs startup GC', async () => {
    // Mount Tab A at /editor/new and upload a file into IndexedDB
    const tabA = renderApp('/editor/new');
    await screen.findByTestId('editor-sticky-bar', {}, { timeout: 5000 });

    const lesson1Card = document.querySelector<HTMLElement>('[data-edit-lesson]')!;
    const lesson1Scope = within(lesson1Card);
    fireEvent.click(lesson1Scope.getByRole('button', { name: /Add Material/i }));
    fireEvent.click(lesson1Scope.getByRole('button', { name: /^Upload$/i }));

    const fileInput = lesson1Scope.getByLabelText(/Upload material file/i) as HTMLInputElement;
    const uploadedFile = makeSyntheticFile(
      'tab-a-unsaved.txt',
      'Tab A unsaved uploaded material content',
      'text/plain'
    );
    fireEvent.change(fileInput, { target: { files: [uploadedFile] } });

    await waitFor(async () => {
      const records = await readIdbFileRecords();
      expect(records.some((r) => r.name === 'tab-a-unsaved.txt')).toBe(true);
    });

    // Mount Tab B at /course/demo201-feature-showcase/edit in an isolated tab session, then unmount Tab B
    await withIsolatedTabSession(async () => {
      const tabB = renderApp('/course/demo201-feature-showcase/edit');
      await waitFor(
        () => {
          expect(screen.getAllByTestId('editor-sticky-bar')).toHaveLength(2);
        },
        { timeout: 5000 }
      );
      const activeLeases = JSON.parse(
        window.localStorage.getItem(STORAGE_KEYS.editorLease) ?? '{}'
      ) as Record<string, unknown>;
      expect(Object.keys(activeLeases).length).toBeGreaterThanOrEqual(2);
      tabB.unmount();
    });

    // Tab A's active lease entry must remain in college_course_trees_editor_lease
    const rawLease = window.localStorage.getItem(STORAGE_KEYS.editorLease);
    expect(rawLease).not.toBeNull();
    const parsedLease = JSON.parse(rawLease!) as unknown;
    expect(typeof parsedLease).toBe('object');
    expect(parsedLease).not.toBeNull();
    expect(Array.isArray(parsedLease)).toBe(false);
    const leaseValues = Object.values(parsedLease as Record<string, unknown>);
    expect(
      leaseValues.some(
        (ts) => typeof ts === 'number' && Number.isFinite(ts) && Date.now() - ts < 60_000
      )
    ).toBe(true);

    // Mount Tab C at / (startup GC runs) -> must NOT delete Tab A's unreferenced IDB file
    await withIsolatedTabSession(async () => {
      const tabC = renderApp('/');
      expect(await screen.findByRole('heading', { name: 'Courser' })).toBeInTheDocument();

      // Give any async GC microtasks a chance to settle
      await waitFor(async () => {
        const records = await readIdbFileRecords();
        expect(records.some((r) => r.name === 'tab-a-unsaved.txt')).toBe(true);
      });

      tabC.unmount();
    });
    tabA.unmount();
  });

  it('T2-4: [CODE-004] dense lesson supplement layout (narrow lesson + wide up supplement + 3 outward supplements) has zero SVG bounding-box overlap', async () => {
    renderApp('/editor/new');
    await screen.findByTestId('editor-sticky-bar', {}, { timeout: 5000 });

    const ch1Card = getChapterCard(0);
    const lesson1Card = ch1Card.querySelector<HTMLElement>('[data-edit-lesson]')!;
    const lesson1Scope = within(lesson1Card);

    // Narrow left lesson ("Intro")
    fireEvent.change(lesson1Scope.getByLabelText('Sub-Lesson Title'), {
      target: { value: 'Intro' },
    });
    fireEvent.change(lesson1Scope.getByLabelText('Branch Side'), {
      target: { value: 'left' },
    });

    // 1 wide "up" supplement + 3 "outward" (left) supplements
    const specs: Array<{ title: string; side: 'up' | 'left' }> = [
      { title: 'Comprehensive Prerequisite Architecture Reference Guide', side: 'up' },
      { title: 'Outward Reference Note Alpha', side: 'left' },
      { title: 'Outward Reference Note Beta', side: 'left' },
      { title: 'Outward Reference Note Gamma', side: 'left' },
    ];

    for (let i = 0; i < specs.length; i += 1) {
      fireEvent.click(lesson1Scope.getByRole('button', { name: /Add Child Supplement$/i }));
      const supCards = lesson1Card.querySelectorAll<HTMLElement>('[data-edit-supplement]');
      const supScope = within(supCards[i]);
      fireEvent.change(supScope.getByLabelText('Supplement Title'), {
        target: { value: specs[i].title },
      });
      fireEvent.change(supScope.getByLabelText('Branch Side'), {
        target: { value: specs[i].side },
      });
    }

    // Switch to Live Tree Preview and inspect SVG bounding boxes
    fireEvent.click(screen.getByRole('tab', { name: /Live Tree Preview/i }));
    const svg = document.querySelector('svg.roadmap-svg');
    expect(svg).not.toBeNull();

    const supNodeGroups = Array.from(
      svg!.querySelectorAll<SVGGElement>(
        'g[data-node-kind="supplement"][data-node-placement="lesson-child"]'
      )
    );
    expect(supNodeGroups).toHaveLength(4);

    const boxes = supNodeGroups
      .map((g) => getSvgNodeBox(g))
      .filter((b): b is SvgBox => b !== null);
    expect(boxes).toHaveLength(4);

    const upGroup = supNodeGroups.find((g) =>
      g
        .getAttribute('aria-label')
        ?.includes('Comprehensive Prerequisite Architecture Reference Guide')
    );
    expect(upGroup).toBeDefined();
    const upBox = getSvgNodeBox(upGroup!)!;
    const outwardBoxes = boxes.filter((b) => b.id !== upBox.id);
    expect(outwardBoxes).toHaveLength(3);

    // Assert zero overlap between the wide "up" supplement and every "outward" supplement
    for (const outward of outwardBoxes) {
      expect(boxesOverlap(upBox, outward)).toBe(false);
    }

    // Also assert zero pairwise overlap among the outward supplements themselves
    for (let i = 0; i < outwardBoxes.length; i += 1) {
      for (let j = i + 1; j < outwardBoxes.length; j += 1) {
        expect(boxesOverlap(outwardBoxes[i], outwardBoxes[j])).toBe(false);
      }
    }
  });

  it('T2-5: [DES-012] mobile 375x812 editor tabs (shrink-0, justify-center) & + Add menu render cleanly, and [DES-020] SVG export includes .node-label font styling and explicit width/height', async () => {
    mocks!.setViewportWidth(375);

    // Part A: Mobile 375x812 editor tabs & + Add menu ([DES-012])
    const editorRender = renderApp('/course/demo201-feature-showcase/edit');
    const stickyBar = await screen.findByTestId('editor-sticky-bar', {}, { timeout: 5000 });

    const editorTab = screen.getByRole('tab', { name: /Course & Content Editor/i });
    const previewTab = screen.getByRole('tab', { name: /Live Tree Preview/i });

    expect(editorTab.className).toContain('justify-center');
    expect(previewTab.className).toContain('justify-center');
    expect(editorTab.querySelector('svg')?.getAttribute('class') ?? '').toContain('shrink-0');
    expect(previewTab.querySelector('svg')?.getAttribute('class') ?? '').toContain('shrink-0');

    // Open + Add dropdown menu and verify Add Chapter & Add Supplement items
    fireEvent.click(within(stickyBar).getByRole('button', { name: /^Add$/i }));
    const addMenu = screen.getByRole('menu', { name: /Add course item/i });
    expect(within(addMenu).getByRole('menuitem', { name: /Add Chapter/i })).toBeInTheDocument();
    expect(within(addMenu).getByRole('menuitem', { name: /Add Supplement/i })).toBeInTheDocument();
    expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(375);

    editorRender.unmount();

    // Part B: SVG Export ([DES-020])
    renderApp('/course/demo201-feature-showcase');
    expect(
      await screen.findByRole(
        'heading',
        { name: 'Feature Showcase: Sample Course' },
        { timeout: 5000 }
      )
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Expand course actions/i }));
    fireEvent.click(screen.getByRole('button', { name: /Download SVG/i }));

    expect(mocks!.anchorClicks).toHaveLength(1);
    expect(mocks!.anchorClicks[0].download).toBe('demo201-feature-showcase-tree.svg');

    expect(mocks!.createdBlobs.length).toBeGreaterThanOrEqual(1);
    const svgBlob = mocks!.createdBlobs[mocks!.createdBlobs.length - 1];
    expect(svgBlob.type).toContain('image/svg+xml');

    const svgText = await svgBlob.readText();
    expect(svgText).toMatch(/<svg\b[^>]*\bwidth="[^"]+"/i);
    expect(svgText).toMatch(/<svg\b[^>]*\bheight="[^"]+"/i);
    expect(svgText).toMatch(/\.node-label\s*\{[^}]*font-family/i);
  });
});
