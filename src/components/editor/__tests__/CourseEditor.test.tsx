import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { BrowserRouter, Link, MemoryRouter, Route, Routes, useNavigate, useParams } from 'react-router-dom';
import { CourseProvider } from '@/store/CourseProvider';
import { loadCoursesCatalog } from '@/store/useCourseStore';
import { ProgressProvider } from '@/store/ProgressProvider';
import {
  PROGRESS_STORAGE_KEY,
  loadProgressState,
  saveProgressState,
} from '@/store/useProgressStore';
import { ASSESSMENT_EXPORT_FORMAT } from '@/lib/assessmentExchange';
import { createCourseZipBlob } from '@/lib/courseZip';
import {
  EDITOR_LEASE_STORAGE_KEY,
  EDITOR_TAB_ID_SESSION_KEY,
  clearEditorLease,
  deleteFile,
  getEditorTabId,
  getFile,
  listFileIds,
  putFile,
  touchEditorLease,
} from '@/lib/fileStore';
import { MAX_IMPORT_FILE_BYTES } from '@/lib/materialValidation';
import * as courseIds from '@/lib/courseIds';
import { EXAMPLE_COURSE_EXPORT } from '@/data/exampleCourseExport';
import { NavigationGuardProvider } from '@/context/NavigationGuardContext';
import { CourseEditorPage } from '@/pages/CourseEditorPage';
import { NotFoundPage } from '@/pages/NotFoundPage';
import App from '@/App';

async function clearStoredFiles(): Promise<void> {
  const ids = await listFileIds();
  for (const id of ids) {
    await deleteFile(id);
  }
}

function renderEditor(initialEntry: string) {
  return render(
    <MemoryRouter initialEntries={[initialEntry]}>
      <CourseProvider>
        <ProgressProvider>
          <Routes>
            <Route path="/editor/new" element={<CourseEditorPage />} />
            <Route path="/course/:slug/edit" element={<CourseEditorPage />} />
            <Route
              path="/course/:slug"
              element={<div data-testid="course-view-destination">Course Page</div>}
            />
            <Route path="/" element={<div data-testid="catalog-destination">Catalog</div>} />
          </Routes>
        </ProgressProvider>
      </CourseProvider>
    </MemoryRouter>
  );
}

function expandChapter1AndLesson1() {
  const expandCh1 = screen.queryByRole('button', { name: /Expand Chapter 1/i });
  if (expandCh1) {
    fireEvent.click(expandCh1);
  }
  const lessonCard = document.querySelector('[data-edit-lesson]') as HTMLElement | null;
  if (lessonCard) {
    const toggleBtn = lessonCard.querySelector(
      'button[aria-expanded="false"]'
    ) as HTMLButtonElement | null;
    if (toggleBtn) {
      fireEvent.click(toggleBtn);
    }
  }
}

describe('CourseEditorPage & editor components', () => {
  beforeEach(async () => {
    window.localStorage.clear();
    window.sessionStorage.clear();
    await clearStoredFiles();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  it('renders active Department defaulting to Preparatory, Year input + 1st/2nd Semester radios, and no estimated time inputs', () => {
    renderEditor('/editor/new');

    const deptInput = screen.getByLabelText(/Department/i) as HTMLInputElement;
    expect(deptInput).toBeVisible();
    expect(deptInput.value).toBe('Preparatory');

    const yearInput = screen.getByLabelText(/Year/i) as HTMLInputElement;
    expect(yearInput.value).toBe('');
    expect(yearInput.min).toBe('1');
    expect(yearInput.max).toBe('10');

    const semGroup = screen.getByRole('radiogroup', { name: /Semester/i });
    const sem1 = within(semGroup).getByRole('radio', { name: '1st' }) as HTMLInputElement;
    const sem2 = within(semGroup).getByRole('radio', { name: '2nd' }) as HTMLInputElement;
    expect(sem1.checked).toBe(false);
    expect(sem2.checked).toBe(false);

    fireEvent.click(sem2);
    expect(sem2.checked).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: /^Clear$/i }));
    expect(sem2.checked).toBe(false);

    // No estimated time / duration inputs anywhere in the editor
    expect(screen.queryByLabelText(/estimated/i)).not.toBeInTheDocument();
    expect(screen.queryByLabelText(/duration/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/est\.?\s*minutes/i)).not.toBeInTheDocument();
  });

  it('validates uploads: rejects .exe, accepts .pdf into IndexedDB, allows large files with no size cap, warns without blocking mismatched kind, and auto-suggests kind', async () => {
    renderEditor('/editor/new');
    expandChapter1AndLesson1();

    const lessonCard = document.querySelector('[data-edit-lesson]') as HTMLElement;
    const lessonScope = within(lessonCard);

    // Add a material row inside the initially expanded lesson
    fireEvent.click(lessonScope.getByRole('button', { name: /Add Material/i }));

    // Switch row to Upload mode
    fireEvent.click(lessonScope.getByRole('button', { name: /^Upload$/i }));

    // Shows expected extensions hint for default kind (document)
    expect(lessonScope.getByText(/Expected for/i)).toBeInTheDocument();
    expect(lessonScope.getByText(/\.pdf, \.doc, \.docx/i)).toBeInTheDocument();

    // 1) Reject .exe
    const exeInput = lessonScope.getByLabelText(/Upload material file/i) as HTMLInputElement;
    const exeFile = new File(['MZ'], 'installer.exe', {
      type: 'application/x-msdownload',
    });
    fireEvent.change(exeInput, { target: { files: [exeFile] } });

    await waitFor(() => {
      expect(lessonScope.getByRole('alert')).toHaveTextContent(/blocked/i);
    });
    expect(await listFileIds()).toHaveLength(0);

    // 2) Auto-suggest kind on fresh upload (.pptx -> Slides) and persist in IndexedDB
    const pptxFile = new File(['slides-binary'], 'lecture-01.pptx', {
      type: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    });
    fireEvent.change(lessonScope.getByLabelText(/Upload material file/i), {
      target: { files: [pptxFile] },
    });

    await waitFor(() => {
      expect(lessonScope.getByText('lecture-01.pptx')).toBeInTheDocument();
    });
    expect(lessonScope.getByText(/Auto-suggested kind: Slides/i)).toBeInTheDocument();
    expect(lessonScope.getAllByText(/Expected for/i)).toHaveLength(1);

    const storedIdsAfterPptx = await listFileIds();
    expect(storedIdsAfterPptx).toHaveLength(1);
    const storedPptx = await getFile(storedIdsAfterPptx[0]);
    expect(storedPptx?.name).toBe('lecture-01.pptx');

    // 3) Switching Link <-> Upload clears opposite field (after confirming populated upload discard)
    fireEvent.click(lessonScope.getByRole('button', { name: /^Link$/i }));
    fireEvent.click(screen.getByRole('button', { name: /^Switch Mode$/i }));
    const urlInput = lessonScope.getByLabelText(/Material URL/i) as HTMLInputElement;
    expect(urlInput.value).toBe('');
    fireEvent.change(urlInput, { target: { value: 'https://example.edu/test' } });
    fireEvent.click(lessonScope.getByRole('button', { name: /^Upload$/i }));
    expect(lessonScope.queryByText('lecture-01.pptx')).not.toBeInTheDocument();

    // 4) Explicitly select Video kind, then upload .txt -> non-blocking warning while keeping file attached
    const kindSelect = lessonScope.getByLabelText(/Resource kind/i) as HTMLSelectElement;
    fireEvent.change(kindSelect, { target: { value: 'video' } });

    const txtFile = new File(['transcript text'], 'notes.txt', { type: 'text/plain' });
    fireEvent.change(lessonScope.getByLabelText(/Upload material file/i), {
      target: { files: [txtFile] },
    });

    await waitFor(() => {
      expect(lessonScope.getByText('notes.txt')).toBeInTheDocument();
    });
    expect(lessonScope.getByRole('status')).toHaveTextContent(
      /doesn't match typical video extensions/i
    );
    expect(kindSelect.value).toBe('video');

    // Clicking "Use document" applies suggested kind and clears warning
    fireEvent.click(lessonScope.getByRole('button', { name: /Use document/i }));
    expect(kindSelect.value).toBe('document');
    expect(lessonScope.queryByRole('status')).not.toBeInTheDocument();

    // 5) Accepts .pdf and large file metadata (> 25 MB) with NO size cap
    fireEvent.click(lessonScope.getByRole('button', { name: /Remove file/i }));
    const largePdf = new File(['%PDF-1.7'], 'big-textbook.pdf', {
      type: 'application/pdf',
    });
    Object.defineProperty(largePdf, 'size', { value: 60 * 1024 * 1024 });
    fireEvent.change(lessonScope.getByLabelText(/Upload material file/i), {
      target: { files: [largePdf] },
    });

    await waitFor(() => {
      expect(lessonScope.getByText('big-textbook.pdf')).toBeInTheDocument();
    });
    expect(lessonScope.getByText('60 MB')).toBeInTheDocument();
    expect(lessonScope.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('toggles chapter prerequisites while excluding self and own lessons, and displays 0-lesson hint when 0 lessons', () => {
    renderEditor('/editor/new');

    // Add a second chapter so Chapter 2 has Chapter 1 + Lesson 1 as eligible prerequisites
    fireEvent.click(within(screen.getByTestId('editor-sticky-bar')).getByRole('button', { name: /^Add$/i }));
    fireEvent.click(screen.getByRole('menuitem', { name: /Add Chapter/i }));

    const chapterCards = document.querySelectorAll('[data-edit-chapter]');
    expect(chapterCards).toHaveLength(2);

    const chapter2Card = chapterCards[1] as HTMLElement;
    const ch2Id = chapter2Card.getAttribute('data-edit-chapter')!;
    const ch2PrereqPicker = chapter2Card.querySelector(
      `[data-prereq-for="${ch2Id}"]`
    ) as HTMLElement;
    const ch2PrereqScope = within(ch2PrereqPicker);

    // Prerequisites section starts collapsed by default
    const ch2PrereqToggle = ch2PrereqScope.getByRole('button', {
      name: /Prerequisites \(click to toggle\)/i,
    });
    expect(ch2PrereqToggle).toHaveAttribute('aria-expanded', 'false');
    expect(ch2PrereqScope.queryByText('Ch1: 1. Foundations')).not.toBeInTheDocument();

    // Expand Prerequisites section
    fireEvent.click(ch2PrereqToggle);
    expect(ch2PrereqToggle).toHaveAttribute('aria-expanded', 'true');

    // Chapter 2's PrerequisitePicker excludes itself ("Ch2: 2. New Chapter") and its own lesson ("Topic 2.1")
    expect(
      ch2PrereqScope.queryByRole('button', { name: /Ch2\s+2\. New Chapter/i })
    ).not.toBeInTheDocument();
    expect(ch2PrereqScope.queryByRole('button', { name: /Topic 2\.1/i })).not.toBeInTheDocument();

    // Group heading keeps "Ch1: 1. Foundations" format
    expect(ch2PrereqScope.getByText('Ch1: 1. Foundations')).toBeInTheDocument();

    // Chapter 1 and its lesson are available in Chapter 2's PrerequisitePicker with Ch1 and Ch1 / L1 tags
    const ch1PrereqBtn = ch2PrereqScope.getByRole('button', {
      name: /Ch1\s+1\. Foundations/i,
    });
    const ch1Tag = within(ch1PrereqBtn).getByTestId('prereq-tag-chapter');
    expect(ch1Tag).toHaveTextContent('Ch1');
    expect(ch1Tag.className).toContain('bg-[var(--tag-amber-bg)]');
    expect(ch1Tag.className).toContain('text-[var(--tag-amber-text)]');
    expect(ch1PrereqBtn).toHaveAttribute('aria-pressed', 'false');

    // Selecting chapter prerequisite applies amber fill
    fireEvent.click(ch1PrereqBtn);
    expect(ch1PrereqBtn).toHaveAttribute('aria-pressed', 'true');
    expect(ch1PrereqBtn.className).toContain('bg-[var(--tag-amber-bg)]');

    // Toggle back off
    fireEvent.click(ch1PrereqBtn);
    expect(ch1PrereqBtn).toHaveAttribute('aria-pressed', 'false');

    // Selecting lesson prerequisite shows Ch1 / L1 light-blue tag and applies blue fill on selection
    const l1PrereqBtn = ch2PrereqScope.getByRole('button', {
      name: /Ch1 \/ L1\s+Course Introduction/i,
    });
    const l1Tag = within(l1PrereqBtn).getByTestId('prereq-tag-lesson');
    expect(l1Tag).toHaveTextContent('Ch1 / L1');
    expect(l1Tag.className).toContain('bg-[var(--tag-peach-bg)]');
    expect(l1Tag.className).toContain('text-[var(--tag-peach-text)]');
    fireEvent.click(l1PrereqBtn);
    expect(l1PrereqBtn).toHaveAttribute('aria-pressed', 'true');
    expect(l1PrereqBtn.className).toContain('bg-[var(--tag-peach-bg)]');
    fireEvent.click(l1PrereqBtn);
    expect(l1PrereqBtn).toHaveAttribute('aria-pressed', 'false');

    // Delete Chapter 2's only lesson -> becomes 0-lesson chapter with updated empty message
    const ch2Scope = within(chapter2Card);
    fireEvent.click(ch2Scope.getByRole('button', { name: /Delete Topic 2\.1/i }));
    expect(ch2Scope.getByText(/No sub-lessons added yet/i)).toBeInTheDocument();
  });

  it('updates the sticky bar breadcrumb when focusing chapter or lesson fields and falls back on metadata focus', () => {
    renderEditor('/editor/new');

    const stickyBar = screen.getByTestId('editor-sticky-bar');
    expect(within(stickyBar).getByText('CS101')).toBeInTheDocument();
    expect(within(stickyBar).getByText('Course Overview')).toBeInTheDocument();

    expandChapter1AndLesson1();

    // Focus chapter title input inside Chapter 1 -> shows amber Ch1 tag + chapter title
    const ch1TitleInput = screen.getByLabelText('Chapter 1 title');
    fireEvent.focus(ch1TitleInput);
    expect(within(stickyBar).getByText('Ch1')).toBeInTheDocument();
    expect(within(stickyBar).getByText('1. Foundations')).toBeInTheDocument();

    // Focus lesson title input inside Lesson 1 -> shows Ch1 tag, chapter title, Ch1 / L1 tag, and lesson title
    const lessonTitleInput = screen.getByLabelText('Sub-Lesson Title');
    fireEvent.focus(lessonTitleInput);
    expect(within(stickyBar).getByText('Ch1')).toBeInTheDocument();
    expect(within(stickyBar).getByText('1. Foundations')).toBeInTheDocument();
    expect(within(stickyBar).getByText('Ch1 / L1')).toBeInTheDocument();
    expect(within(stickyBar).getByText('Course Introduction')).toBeInTheDocument();

    // Focus metadata input -> falls back cleanly to Course Overview
    fireEvent.focus(screen.getByLabelText(/Course Code/i));
    expect(within(stickyBar).getByText('Course Overview')).toBeInTheDocument();
    expect(within(stickyBar).queryByText('Course Introduction')).not.toBeInTheDocument();

    // Add & focus a lesson child supplement -> shows Ch1 › Ch1 / L1 › Ch1 / L1 / S1
    const lessonCard = document.querySelector('[data-edit-lesson]') as HTMLElement;
    fireEvent.click(within(lessonCard).getByRole('button', { name: /Add Child Supplement$/i }));
    const lessonSupTitle = within(lessonCard).getByLabelText('Supplement Title');
    fireEvent.focus(lessonSupTitle);
    expect(within(stickyBar).getByText('Ch1 / L1 / S1')).toBeInTheDocument();
    expect(within(stickyBar).getByText('Child Supplement 1')).toBeInTheDocument();

    // Add a spine supplement & spine child supplement -> shows S1 › S1 / S1
    fireEvent.click(within(stickyBar).getByRole('button', { name: /^Add$/i }));
    fireEvent.click(screen.getByRole('menuitem', { name: /Add Supplement/i }));
    expect(within(stickyBar).getByText('S1')).toBeInTheDocument();
    expect(within(stickyBar).getByText('Supplement 1')).toBeInTheDocument();

    const spineCard = Array.from(document.querySelectorAll('[data-edit-supplement]')).find((el) =>
      el.querySelector('[data-sticky-header="supplement-spine"]')
    ) as HTMLElement;
    fireEvent.click(within(spineCard).getByRole('button', { name: /Add Child Supplement/i }));
    const spineChildCard = spineCard.querySelector('[data-edit-supplement]') as HTMLElement;
    fireEvent.focus(within(spineChildCard).getByLabelText('Supplement Title'));
    expect(within(stickyBar).getByText('S1')).toBeInTheDocument();
    expect(within(stickyBar).getByText('S1 / S1')).toBeInTheDocument();

    // Nav has vertical padding so overflow-x-auto does not clip tag borders on mobile
    const nav = within(stickyBar).getByRole('navigation', { name: /Editing context/i });
    expect(nav.className).toContain('py-0.5');
  });

  it('remaps saved progress and bookmarks when renaming a lesson and course code on save', () => {
    // Seed existing progress on GUIDE101's first lesson ("guide101-ch1-l1-browsing-bookmarks")
    saveProgressState({
      version: 1,
      statuses: {
        'guide101-quick-start': {
          'guide101-ch1-l1-browsing-bookmarks': 'done',
        },
      },
      bookmarks: ['guide101-quick-start'],
    });

    renderEditor('/course/guide101-quick-start/edit');
    expandChapter1AndLesson1();

    // Change course code and slug so both slug and item IDs change
    const codeInput = screen.getByLabelText(/Course Code/i);
    fireEvent.change(codeInput, { target: { value: 'GUIDE102' } });
    const slugInput = screen.getByLabelText(/URL Slug/i);
    fireEvent.change(slugInput, { target: { value: 'guide102-quick-start' } });

    // Rename the first lesson (already expanded initially)
    const lessonTitleInput = screen.getByLabelText('Sub-Lesson Title');
    fireEvent.change(lessonTitleInput, { target: { value: 'Catalog Navigation' } });

    // Click Save in the sticky bar
    const stickyBar = screen.getByTestId('editor-sticky-bar');
    fireEvent.click(within(stickyBar).getByRole('button', { name: /^Save$/i }));

    expect(screen.getByTestId('course-view-destination')).toBeInTheDocument();

    const updatedProgress = loadProgressState();
    expect(updatedProgress.statuses['guide101-quick-start']).toBeUndefined();
    expect(updatedProgress.statuses['guide102-quick-start']).toEqual({
      'guide102-ch1-l1-catalog-navigation': 'done',
    });
    expect(updatedProgress.bookmarks).toEqual(['guide102-quick-start']);
    expect(window.localStorage.getItem(PROGRESS_STORAGE_KEY)).toContain(
      'guide102-ch1-l1-catalog-navigation'
    );
  });

  it('imports EXAMPLE_COURSE_EXPORT via ImportCourseDialog and displays the imported banner', async () => {
    renderEditor('/editor/new');

    fireEvent.click(screen.getByRole('button', { name: /Import Course/i }));

    const dialog = await screen.findByRole('dialog', { name: /Import Course/i }, { timeout: 5000 });
    const jsonTextarea = within(dialog).getByLabelText(/^Course JSON$/i);
    fireEvent.change(jsonTextarea, {
      target: { value: JSON.stringify(EXAMPLE_COURSE_EXPORT) },
    });

    fireEvent.click(within(dialog).getByRole('button', { name: /Import Course/i }));

    await waitFor(() => {
      expect(screen.queryByRole('dialog', { name: /Import Course/i })).not.toBeInTheDocument();
    });

    expect(screen.getByText(/Imported — review and click Save/i)).toBeInTheDocument();
    expect((screen.getByLabelText(/Course Code/i) as HTMLInputElement).value).toBe('STAT101');
    expect((screen.getByLabelText(/Course Title/i) as HTMLInputElement).value).toBe(
      'Probability & Statistics'
    );
    expect(document.querySelectorAll('[data-edit-chapter]')).toHaveLength(3);
  });

  it('shows inline error in ImportCourseDialog on invalid JSON and warns on slug conflict', async () => {
    renderEditor('/editor/new');

    fireEvent.click(screen.getByRole('button', { name: /Import Course/i }));
    const dialog = await screen.findByRole('dialog', { name: /Import Course/i }, { timeout: 5000 });
    const jsonTextarea = within(dialog).getByLabelText(/^Course JSON$/i);

    // Invalid JSON shows inline error inside dialog
    fireEvent.change(jsonTextarea, { target: { value: '{bad json' } });
    fireEvent.click(within(dialog).getByRole('button', { name: /Import Course/i }));

    await waitFor(() => {
      expect(within(dialog).getByRole('alert')).toHaveTextContent(/Invalid JSON/i);
    });
    expect(screen.getByRole('dialog', { name: /Import Course/i })).toBeInTheDocument();

    // Valid import whose slug conflicts with existing GUIDE101 resolves slug + shows warning
    const conflictingExport = {
      ...EXAMPLE_COURSE_EXPORT,
      course: {
        ...EXAMPLE_COURSE_EXPORT.course,
        slug: 'guide101-quick-start',
      },
    };
    fireEvent.change(jsonTextarea, { target: { value: JSON.stringify(conflictingExport) } });
    fireEvent.click(within(dialog).getByRole('button', { name: /Import Course/i }));

    await waitFor(() => {
      expect(screen.queryByRole('dialog', { name: /Import Course/i })).not.toBeInTheDocument();
    });
    const banner = screen.getByRole('status');
    expect(within(banner).getByText(/Imported — review and click Save/i)).toBeInTheDocument();
    expect(within(banner).getByText(/guide101-quick-start-2/i)).toBeInTheDocument();
  });

  it('lesson PrerequisitePicker excludes self and own parent chapter, and Collapse all collapses expanded lessons', () => {
    renderEditor('/editor/new');
    expandChapter1AndLesson1();

    // Add a second lesson inside Chapter 1 and a second chapter
    fireEvent.click(screen.getByRole('button', { name: /Add Sub-Lesson to Chapter 1/i }));
    fireEvent.click(within(screen.getByTestId('editor-sticky-bar')).getByRole('button', { name: /^Add$/i }));
    fireEvent.click(screen.getByRole('menuitem', { name: /Add Chapter/i }));

    const chapter1Card = document.querySelectorAll('[data-edit-chapter]')[0] as HTMLElement;
    const ch1Lessons = chapter1Card.querySelectorAll('[data-edit-lesson]');
    expect(ch1Lessons).toHaveLength(2);

    const firstLessonCard = ch1Lessons[0] as HTMLElement;
    const firstLessonId = firstLessonCard.getAttribute('data-edit-lesson')!;
    const lessonPrereqPicker = firstLessonCard.querySelector(
      `[data-prereq-for="${firstLessonId}"]`
    ) as HTMLElement;
    const lessonPrereqScope = within(lessonPrereqPicker);

    // Expand Prerequisites section (collapsed by default)
    fireEvent.click(
      lessonPrereqScope.getByRole('button', { name: /Prerequisites \(click to toggle\)/i })
    );

    // Excludes self ("Course Introduction") and own parent chapter ("Ch1 1. Foundations")
    expect(
      lessonPrereqScope.queryByRole('button', { name: /Course Introduction/i })
    ).not.toBeInTheDocument();
    expect(
      lessonPrereqScope.queryByRole('button', { name: /Ch1\s+1\. Foundations/i })
    ).not.toBeInTheDocument();

    // Allows sibling lesson ("Ch1 / L2 New Sub-Lesson 2") and Chapter 2 ("Ch2 2. New Chapter")
    expect(
      lessonPrereqScope.getByRole('button', { name: /Ch1 \/ L2\s+New Sub-Lesson 2/i })
    ).toBeInTheDocument();
    expect(
      lessonPrereqScope.getByRole('button', { name: /Ch2\s+2\. New Chapter/i })
    ).toBeInTheDocument();

    // Collapse all collapses expanded lessons and chapters, and chapters can be manually toggled
    const stickyBar = screen.getByTestId('editor-sticky-bar');
    expect(screen.getAllByLabelText('Sub-Lesson Title').length).toBeGreaterThan(0);
    expect(screen.getByLabelText('Chapter 1 title')).toBeInTheDocument();

    // Manually collapse and expand Chapter 1
    fireEvent.click(screen.getByRole('button', { name: /Collapse Chapter 1/i }));
    expect(screen.queryByLabelText('Chapter 1 title')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Expand Chapter 1/i }));
    expect(screen.getByLabelText('Chapter 1 title')).toBeInTheDocument();

    // Collapse all collapses all chapters and lessons
    fireEvent.click(within(stickyBar).getByRole('button', { name: /Collapse all/i }));
    expect(screen.queryByLabelText('Sub-Lesson Title')).not.toBeInTheDocument();
    expect(screen.queryByLabelText('Chapter 1 title')).not.toBeInTheDocument();
  });

  it('forgets progress and bookmarks when deleting an existing course', () => {
    saveProgressState({
      version: 1,
      statuses: {
        'guide101-quick-start': {
          'guide101-ch1-l1-browsing-bookmarks': 'done',
        },
      },
      bookmarks: ['guide101-quick-start'],
    });

    renderEditor('/course/guide101-quick-start/edit');

    fireEvent.click(screen.getByRole('button', { name: /Delete Course/i }));
    const confirmDialog = screen.getByRole('dialog');
    fireEvent.click(within(confirmDialog).getByRole('button', { name: /^Delete Course$/i }));

    expect(screen.getByTestId('catalog-destination')).toBeInTheDocument();
    const progress = loadProgressState();
    expect(progress.statuses['guide101-quick-start']).toBeUndefined();
    expect(progress.bookmarks).toEqual([]);
  });

  it('keeps sticky Add Chapter in EditorStickyBar and smoothly scrolls to newly added chapters', () => {
    const scrollIntoViewMock = vi.fn();
    Object.defineProperty(Element.prototype, 'scrollIntoView', {
      configurable: true,
      writable: true,
      value: scrollIntoViewMock,
    });

    renderEditor('/editor/new');

    const stickyBar = screen.getByTestId('editor-sticky-bar');
    const addButtons = screen.getAllByRole('button', { name: /^Add$/i });
    expect(addButtons).toHaveLength(1);
    expect(within(stickyBar).getByRole('button', { name: /^Add$/i })).toBe(
      addButtons[0]
    );

    fireEvent.click(addButtons[0]);
    fireEvent.click(screen.getByRole('menuitem', { name: /Add Chapter/i }));

    const chapters = document.querySelectorAll('[data-edit-chapter]');
    expect(chapters).toHaveLength(2);
    expect(scrollIntoViewMock).toHaveBeenCalledTimes(1);
    expect(scrollIntoViewMock).toHaveBeenCalledWith({
      behavior: 'smooth',
      block: 'start',
    });
    expect(scrollIntoViewMock.mock.instances[0]).toBe(chapters[1]);
  });

  it('preserves typed #course-year text on out-of-range input, shows inline alert, blocks Save, and saves valid year', () => {
    renderEditor('/editor/new');

    const yearInput = screen.getByLabelText(/Year/i) as HTMLInputElement;
    const stickyBar = screen.getByTestId('editor-sticky-bar');

    // Out-of-range high (11)
    fireEvent.change(yearInput, { target: { value: '11' } });
    expect(yearInput.value).toBe('11');
    expect(screen.getByRole('alert')).toHaveTextContent(
      /Year must be an integer from 1 to 10\./i
    );

    // Save is blocked while year is invalid
    fireEvent.click(within(stickyBar).getByRole('button', { name: /^Save$/i }));
    expect(screen.queryByTestId('course-view-destination')).not.toBeInTheDocument();

    // Out-of-range low (0)
    fireEvent.change(yearInput, { target: { value: '0' } });
    expect(yearInput.value).toBe('0');
    expect(screen.getAllByRole('alert').length).toBeGreaterThan(0);

    // Valid integer (2) clears error and saves cleanly
    fireEvent.change(yearInput, { target: { value: '2' } });
    expect(yearInput.value).toBe('2');
    expect(screen.queryByText(/Year must be an integer from 1 to 10\./i)).not.toBeInTheDocument();

    fireEvent.click(within(stickyBar).getByRole('button', { name: /^Save$/i }));
    expect(screen.getByTestId('course-view-destination')).toBeInTheDocument();

    const savedCourses = loadCoursesCatalog();
    expect(savedCourses.some((c) => c.year === 2)).toBe(true);
  });

  it('keeps LessonEditorCard header background and border classes identical across expand/collapse', () => {
    renderEditor('/editor/new');
    expandChapter1AndLesson1();

    const lessonCard = document.querySelector('[data-edit-lesson]') as HTMLElement;
    const toggleBtn = lessonCard.querySelector('button[aria-expanded]') as HTMLButtonElement;
    const headerRow = toggleBtn.parentElement as HTMLElement;

    expect(toggleBtn).toHaveAttribute('aria-expanded', 'true');
    const expandedClasses = headerRow.className;
    expect(expandedClasses).toContain('bg-[var(--surface-editor-header)]');
    expect(expandedClasses).toContain('border-[var(--border-subtle)]');
    expect(expandedClasses).toContain('border-l-4');
    expect(expandedClasses).toContain('border-l-[var(--tag-peach-border)]');
    expect(expandedClasses).not.toContain('#ffe599');

    const lessonPosBadge = within(headerRow).getByText('Ch1 / L1');
    expect(lessonPosBadge.className).toContain('bg-[var(--tag-peach-bg)]');
    expect(lessonPosBadge.className).toContain('text-[var(--tag-peach-text)]');
    expect(lessonPosBadge.className).toContain('border-[var(--tag-peach-border)]');
    expect(lessonPosBadge.className).not.toContain('bg-slate-900');

    fireEvent.click(toggleBtn);
    expect(toggleBtn).toHaveAttribute('aria-expanded', 'false');
    const collapsedClasses = headerRow.className;

    expect(collapsedClasses).toContain('bg-[var(--surface-editor-header)]');
    expect(collapsedClasses).toContain('border-[var(--border-subtle)]');
    expect(collapsedClasses).toContain('border-l-[var(--tag-peach-border)]');
    expect(collapsedClasses).not.toContain('#ffe599');
  });

  it('toggles Pin as Recommended on a material row and persists recommended: true on Save', () => {
    renderEditor('/editor/new');
    expandChapter1AndLesson1();

    const lessonCard = document.querySelector('[data-edit-lesson]') as HTMLElement;
    const lessonScope = within(lessonCard);

    fireEvent.click(lessonScope.getByRole('button', { name: /Add Material/i }));
    fireEvent.change(lessonScope.getByLabelText(/Material title/i), {
      target: { value: 'Core Syllabus PDF' },
    });
    fireEvent.change(lessonScope.getByLabelText(/Material URL/i), {
      target: { value: 'https://example.edu/syllabus.pdf' },
    });

    const pinBtn = lessonScope.getByRole('button', { name: /Pin as recommended/i });
    expect(pinBtn).toHaveAttribute('aria-pressed', 'false');
    fireEvent.click(pinBtn);
    const unpinBtn = lessonScope.getByRole('button', { name: /Unpin recommended material/i });
    expect(unpinBtn).toHaveAttribute('aria-pressed', 'true');
    expect(unpinBtn.className).toContain('border-[var(--recommended-border)]');

    // Pinned resources are grouped inside a single dashed purple Recommended container
    const recGroup = lessonScope.getByTestId('editor-recommended-group');
    expect(recGroup).toHaveClass('recommended-group-box');
    expect(within(recGroup).getByRole('heading', { name: 'Recommended' })).toBeInTheDocument();

    // Add a second material and verify reordering with Move material up / Move material down + delete button consistency
    fireEvent.click(lessonScope.getByRole('button', { name: /Add Material/i }));
    const titleInputs = lessonScope.getAllByLabelText(/Material title/i) as HTMLInputElement[];
    fireEvent.change(titleInputs[1], { target: { value: 'Second Material' } });
    fireEvent.change(lessonScope.getAllByLabelText(/Material URL/i)[1], {
      target: { value: 'https://example.edu/second.pdf' },
    });
    // Pin second material too so both are in the same group and can be reordered
    fireEvent.click(lessonScope.getByRole('button', { name: /Pin as recommended/i }));
    const moveUpBtns = lessonScope.getAllByRole('button', { name: /Move material up/i });
    const moveDownBtns = lessonScope.getAllByRole('button', { name: /Move material down/i });
    expect(moveUpBtns[0]).toBeDisabled();
    expect(moveDownBtns[1]).toBeDisabled();
    fireEvent.click(moveUpBtns[1]);
    expect(
      (lessonScope.getAllByLabelText(/Material title/i)[0] as HTMLInputElement).value
    ).toBe('Second Material');
    // Move back so Core Syllabus PDF is first for the existing assertion below
    fireEvent.click(lessonScope.getAllByRole('button', { name: /Move material down/i })[0]);
    expect(
      (lessonScope.getAllByLabelText(/Material title/i)[0] as HTMLInputElement).value
    ).toBe('Core Syllabus PDF');
    // Delete button matches chapter/sublesson delete button styling
    const removeBtns = lessonScope.getAllByRole('button', { name: /Remove material/i });
    expect(removeBtns[0]).toHaveClass('border', 'border-[var(--status-danger-border)]');

    const stickyBar = screen.getByTestId('editor-sticky-bar');
    fireEvent.click(within(stickyBar).getByRole('button', { name: /^Save$/i }));
    expect(screen.getByTestId('course-view-destination')).toBeInTheDocument();

    const savedCourses = loadCoursesCatalog();
    const created = savedCourses.find((c) => c.slug === 'cs101-new-college-course');
    const resource = created?.chapters[0]?.lessons[0]?.resources[0];
    expect(resource?.title).toBe('Core Syllabus PDF');
    expect(resource?.recommended).toBe(true);
  });

  it('supports Interactive material mode only when exam or assignment kind is chosen: 3-way XOR, Build / Edit modal, inline Import JSON, and Export JSON', async () => {
    renderEditor('/editor/new');
    expandChapter1AndLesson1();

    const lessonCard = document.querySelector('[data-edit-lesson]') as HTMLElement;
    const lessonScope = within(lessonCard);

    fireEvent.click(lessonScope.getByRole('button', { name: /Add Material/i }));
    fireEvent.change(lessonScope.getByLabelText(/Material URL/i), {
      target: { value: 'https://example.edu/will-be-cleared' },
    });

    // Default kind is 'document' -> Interactive tab is NOT visible
    expect(lessonScope.queryByRole('button', { name: /^Interactive$/i })).not.toBeInTheDocument();

    // Select 'exam' kind -> Interactive tab becomes visible
    const kindSelect = lessonScope.getByLabelText(/Resource kind/i) as HTMLSelectElement;
    fireEvent.change(kindSelect, { target: { value: 'exam' } });
    expect(lessonScope.getByRole('button', { name: /^Interactive$/i })).toBeInTheDocument();

    // Switch to Interactive mode (clears URL)
    fireEvent.click(lessonScope.getByRole('button', { name: /^Interactive$/i }));
    expect(lessonScope.queryByLabelText(/Material URL/i)).not.toBeInTheDocument();

    // Open Build / Edit -> AssessmentBuilderModal
    fireEvent.click(lessonScope.getByRole('button', { name: /Build \/ Edit/i }));
    const builderDialog = await screen.findByRole('dialog', {}, { timeout: 5000 });
    const builderScope = within(builderDialog);

    fireEvent.change(builderScope.getByLabelText(/Assessment title/i), {
      target: { value: 'Midterm Diagnostic' },
    });
    fireEvent.change(builderScope.getByLabelText(/Question text/i), {
      target: { value: 'What is $2 + 2$?' },
    });
    fireEvent.click(builderScope.getByRole('button', { name: /^Save$/i }));

    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });

    expect(lessonScope.getByText(/Exam · 1 question/i)).toBeInTheDocument();
    expect((lessonScope.getByLabelText(/Material title/i) as HTMLInputElement).value).toBe(
      'Midterm Diagnostic'
    );

    // Export JSON produces formatted .assessment.json envelope and revokes Blob URL
    const originalCreateObjectURL = URL.createObjectURL;
    const originalRevokeObjectURL = URL.revokeObjectURL;
    const createObjectURLMock = vi.fn(
      (_obj: Blob | MediaSource) => 'blob:mock-assessment-url'
    );
    const revokeObjectURLMock = vi.fn();
    Object.defineProperty(URL, 'createObjectURL', {
      configurable: true,
      writable: true,
      value: createObjectURLMock,
    });
    Object.defineProperty(URL, 'revokeObjectURL', {
      configurable: true,
      writable: true,
      value: revokeObjectURLMock,
    });
    const anchorClickSpy = vi
      .spyOn(HTMLAnchorElement.prototype, 'click')
      .mockImplementation(() => {});

    try {
      vi.useFakeTimers();
      fireEvent.click(lessonScope.getByRole('button', { name: /Export JSON/i }));

      await vi.advanceTimersByTimeAsync(1000);
      vi.useRealTimers();

      expect(createObjectURLMock).toHaveBeenCalledTimes(1);
      expect(anchorClickSpy).toHaveBeenCalledTimes(1);
      expect(revokeObjectURLMock).toHaveBeenCalledWith('blob:mock-assessment-url');

      const exportedBlob = createObjectURLMock.mock.calls[0][0] as Blob;
      const exportedText = await new Promise<string>((resolve, reject) => {
        if (typeof exportedBlob.text === 'function') {
          exportedBlob.text().then(resolve, reject);
          return;
        }
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result ?? ''));
        reader.onerror = () => reject(reader.error ?? new Error('Failed to read blob'));
        reader.readAsText(exportedBlob);
      });
      const exportedParsed = JSON.parse(exportedText) as {
        format: string;
        title?: string;
        assessment: { questions: Array<{ header: { text?: string } }> };
      };
      expect(exportedParsed.format).toBe(ASSESSMENT_EXPORT_FORMAT);
      expect(exportedParsed.title).toBe('Midterm Diagnostic');
      expect(exportedParsed.assessment.questions[0]?.header.text).toBe('What is $2 + 2$?');
    } finally {
      vi.useRealTimers();
      Object.defineProperty(URL, 'createObjectURL', {
        configurable: true,
        writable: true,
        value: originalCreateObjectURL,
      });
      Object.defineProperty(URL, 'revokeObjectURL', {
        configurable: true,
        writable: true,
        value: originalRevokeObjectURL,
      });
    }

    // Inline Import JSON: malformed JSON shows role="alert", valid JSON updates row
    fireEvent.click(lessonScope.getByRole('button', { name: /Import JSON/i }));
    const pasteBox = lessonScope.getByLabelText(/Paste assessment JSON/i);
    fireEvent.change(pasteBox, { target: { value: '{not valid json' } });
    fireEvent.click(lessonScope.getByRole('button', { name: /Apply Import/i }));

    await waitFor(() => {
      expect(lessonScope.getByRole('alert')).toHaveTextContent(/Invalid JSON/i);
    });

    const validEnvelope = {
      format: ASSESSMENT_EXPORT_FORMAT,
      version: 1,
      title: 'Lab Quiz 1',
      kind: 'assignment',
      assessment: {
        mode: 'assignment',
        questions: [
          {
            id: 'q-1',
            type: 'true-false',
            header: { text: 'Arrays have $O(1)$ random access.' },
            options: ['True', 'False'],
            correctIndices: [0],
          },
          {
            id: 'q-2',
            type: 'short-answer',
            header: { text: 'Name the LIFO structure.' },
            acceptedAnswers: ['stack'],
          },
        ],
      },
    };
    fireEvent.change(pasteBox, { target: { value: JSON.stringify(validEnvelope) } });
    fireEvent.click(lessonScope.getByRole('button', { name: /Apply Import/i }));

    await waitFor(() => {
      expect(lessonScope.getByText(/Assignment · 2 questions/i)).toBeInTheDocument();
    });

    // Save course -> assessment persisted with 3-way XOR (no url, no file)
    const stickyBar = screen.getByTestId('editor-sticky-bar');
    fireEvent.click(within(stickyBar).getByRole('button', { name: /^Save$/i }));
    expect(screen.getByTestId('course-view-destination')).toBeInTheDocument();

    const savedCourses = loadCoursesCatalog();
    const created = savedCourses.find((c) => c.slug === 'cs101-new-college-course');
    const savedResource = created?.chapters[0]?.lessons[0]?.resources[0];
    expect(savedResource?.url).toBeUndefined();
    expect(savedResource?.file).toBeUndefined();
    expect(savedResource?.assessment?.mode).toBe('assignment');
    expect(savedResource?.assessment?.questions).toHaveLength(2);
  });

  it('clears interactive assessment when switching back to Link mode or changing kind away from exam/assignment', () => {
    renderEditor('/editor/new');
    expandChapter1AndLesson1();

    const lessonCard = document.querySelector('[data-edit-lesson]') as HTMLElement;
    const lessonScope = within(lessonCard);

    fireEvent.click(lessonScope.getByRole('button', { name: /Add Material/i }));
    const kindSelect = lessonScope.getByLabelText(/Resource kind/i) as HTMLSelectElement;
    fireEvent.change(kindSelect, { target: { value: 'exam' } });
    fireEvent.click(lessonScope.getByRole('button', { name: /^Interactive$/i }));
    fireEvent.click(lessonScope.getByRole('button', { name: /Import JSON/i }));

    const validEnvelope = {
      format: ASSESSMENT_EXPORT_FORMAT,
      version: 1,
      assessment: {
        mode: 'exam',
        questions: [
          {
            id: 'q-1',
            type: 'true-false',
            header: { text: 'Is 1 prime?' },
            options: ['True', 'False'],
            correctIndices: [1],
          },
        ],
      },
    };
    fireEvent.change(lessonScope.getByLabelText(/Paste assessment JSON/i), {
      target: { value: JSON.stringify(validEnvelope) },
    });
    fireEvent.click(lessonScope.getByRole('button', { name: /Apply Import/i }));

    return waitFor(() => {
      expect(lessonScope.getByText(/Exam · 1 question/i)).toBeInTheDocument();
    }).then(() => {
      // Switch to Link -> clears assessment (after confirming), switching back to Interactive shows empty state
      fireEvent.click(lessonScope.getByRole('button', { name: /^Link$/i }));
      fireEvent.click(screen.getByRole('button', { name: /^Switch Mode$/i }));
      fireEvent.click(lessonScope.getByRole('button', { name: /^Interactive$/i }));
      expect(lessonScope.queryByText(/Exam · 1 question/i)).not.toBeInTheDocument();
      expect(
        lessonScope.getByText(/No interactive exam or assignment configured yet\./i)
      ).toBeInTheDocument();

      // Changing kind to 'video' hides Interactive tab and switches back to Link mode
      fireEvent.change(kindSelect, { target: { value: 'video' } });
      expect(lessonScope.queryByRole('button', { name: /^Interactive$/i })).not.toBeInTheDocument();
      expect(lessonScope.getByLabelText(/Material URL/i)).toBeInTheDocument();
    });
  });

  it('surfaces human-clear validation errors in EditorStickyBar, highlights offending field, and prompts before leaving with unsaved edits', () => {
    renderEditor('/editor/new');
    expandChapter1AndLesson1();

    const lessonCard = document.querySelector('[data-edit-lesson]') as HTMLElement;
    const lessonScope = within(lessonCard);

    // Add a material row with a title but leave URL empty
    fireEvent.click(lessonScope.getByRole('button', { name: /Add Material/i }));
    fireEvent.change(lessonScope.getByLabelText(/Material title/i), {
      target: { value: 'Incomplete Lecture Link' },
    });

    const stickyBar = screen.getByTestId('editor-sticky-bar');
    fireEvent.click(within(stickyBar).getByRole('button', { name: /^Save$/i }));

    // Save is blocked, error is shown inside sticky bar with clear Ch1 / L1 and Material #1 context
    expect(screen.queryByTestId('course-view-destination')).not.toBeInTheDocument();
    expect(within(stickyBar).getByRole('alert')).toHaveTextContent(
      /Ch1 \/ L1 \("Course Introduction"\), Material #1 \("Incomplete Lecture Link"\): Please enter a valid URL/i
    );

    // Offending material row and URL input are highlighted
    expect(document.querySelectorAll('[data-field-error="true"]').length).toBeGreaterThanOrEqual(1);

    // Resolving the invalid URL immediately clears both inline field error and sticky error banner
    fireEvent.change(lessonScope.getByLabelText(/Material URL/i), {
      target: { value: 'https://example.edu/lecture-1' },
    });
    expect(within(stickyBar).queryByRole('alert')).not.toBeInTheDocument();
    expect(document.querySelectorAll('[data-field-error="true"]')).toHaveLength(0);

    // Clicking Back link while dirty opens the Unsaved changes confirmation dialog
    fireEvent.click(screen.getByRole('link', { name: /All Courses/i }));
    const unsavedDialog = screen.getByRole('dialog', { name: /Unsaved changes/i });
    expect(unsavedDialog).toBeInTheDocument();

    // Keep Editing closes the dialog and stays in the editor
    fireEvent.click(within(unsavedDialog).getByRole('button', { name: /Keep Editing/i }));
    expect(screen.queryByRole('dialog', { name: /Unsaved changes/i })).not.toBeInTheDocument();

    // Clicking Back link again and choosing Discard Edits navigates away
    fireEvent.click(screen.getByRole('link', { name: /All Courses/i }));
    const unsavedDialog2 = screen.getByRole('dialog', { name: /Unsaved changes/i });
    fireEvent.click(within(unsavedDialog2).getByRole('button', { name: /Discard Edits/i }));
    expect(screen.getByTestId('catalog-destination')).toBeInTheDocument();
  });

  it('renders Live Tree Preview unframed (framed={false}) and uses 4-tier Light/Dark classes without legacy washes', async () => {
    renderEditor('/editor/new');

    const mainEl = document.querySelector('main') as HTMLElement;
    expect(mainEl.className).toContain('bg-[var(--surface-canvas)]');
    expect(mainEl.className).toContain('text-[var(--text-primary)]');
    expect(mainEl.innerHTML).not.toContain('#fdff00');
    expect(mainEl.innerHTML).not.toContain('#ffe599');
    expect(mainEl.innerHTML).not.toContain('yellow-950');

    // Preview tab renders CourseTreeCanvas with framed={false} (no duplicate .roadmap-canvas-frame)
    fireEvent.click(screen.getByRole('tab', { name: /Live Tree Preview/i }));
    expect(document.querySelector('.roadmap-canvas-frame')).toBeNull();
    expect(document.querySelector('svg.roadmap-svg')).not.toBeNull();

    // ImportCourseDialog uses updated Light/Dark dialog & inset classes
    fireEvent.click(screen.getByRole('button', { name: /Import Course/i }));
    const dialog = await screen.findByRole('dialog', { name: /Import Course/i }, { timeout: 5000 });
    expect(dialog.className).toContain('bg-[var(--surface-1)]');
    expect(within(dialog).getByLabelText(/^Course JSON$/i).className).toContain(
      'bg-[var(--surface-inset)]'
    );
  });

  it('starts existing chapters and lessons collapsed, expands newly added chapters and lessons, and initializes optional/required fields properly', () => {
    renderEditor('/editor/new');

    // Optional fields start empty with placeholders
    const yearInput = screen.getByLabelText(/Year/i) as HTMLInputElement;
    const creditsInput = screen.getByLabelText(/Credits/i) as HTMLInputElement;
    expect(yearInput.value).toBe('');
    expect(yearInput.placeholder).toBe('e.g. 2');
    expect(creditsInput.value).toBe('');
    expect(creditsInput.placeholder).toBe('e.g. 3');

    // Required fields start with default values AND placeholders
    const codeInput = screen.getByLabelText(/Course Code/i) as HTMLInputElement;
    const titleInput = screen.getByLabelText(/Course Title/i) as HTMLInputElement;
    const slugInput = screen.getByLabelText(/URL Slug/i) as HTMLInputElement;
    const descInput = screen.getAllByLabelText(/Description/i)[0] as HTMLTextAreaElement;
    expect(codeInput.value).toBe('CS101');
    expect(codeInput.placeholder).toBe('e.g. MATH201');
    expect(titleInput.value).toBe('New College Course');
    expect(titleInput.placeholder).toBe('e.g. Linear Algebra');
    expect(slugInput.value).toBe('cs101-new-college-course');
    expect(slugInput.placeholder).toBe('e.g. cs101-new-college-course');
    expect(descInput.value).toContain('Course overview');
    expect(descInput.placeholder).toContain('Course overview');

    // New courses open Chapter 1 and its starter Lesson 1 expanded by default
    expect(screen.getByRole('button', { name: /Collapse Chapter 1/i })).toHaveAttribute(
      'aria-expanded',
      'true'
    );
    expect(screen.getByLabelText('Chapter 1 title')).toBeInTheDocument();
    expect(screen.getAllByLabelText('Sub-Lesson Title')).toHaveLength(1);

    // Adding a new Sub-Lesson to Chapter 1 opens it expanded immediately
    fireEvent.click(screen.getByRole('button', { name: /Add Sub-Lesson to Chapter 1/i }));
    const lessonTitleInputs = screen.getAllByLabelText('Sub-Lesson Title') as HTMLInputElement[];
    expect(lessonTitleInputs).toHaveLength(2);
    expect(lessonTitleInputs[1].value).toBe('New Sub-Lesson 2');
    expect(lessonTitleInputs[1].placeholder).toBe('e.g. Course Introduction');
    const lessonSummaryInputs = screen.getAllByLabelText('Lesson Summary') as HTMLTextAreaElement[];
    expect(lessonSummaryInputs[1].placeholder).toContain('Brief summary');

    // Adding a new Chapter opens both the new chapter and its initial sub-lesson expanded
    fireEvent.click(within(screen.getByTestId('editor-sticky-bar')).getByRole('button', { name: /^Add$/i }));
    fireEvent.click(screen.getByRole('menuitem', { name: /Add Chapter/i }));
    expect(screen.getByLabelText('Chapter 2 title')).toBeInTheDocument();
    expect(screen.getAllByLabelText('Sub-Lesson Title')).toHaveLength(3);
  });

  it('formats From and To week range inputs (empty, single week, equal From/To, multi-week) and disables To when From is empty', () => {
    renderEditor('/editor/new');
    expandChapter1AndLesson1();

    const fromInput = screen.getByLabelText('Chapter 1 week from') as HTMLInputElement;
    const toInput = screen.getByLabelText('Chapter 1 week to') as HTMLInputElement;

    // Both start empty and To is disabled
    expect(fromInput.value).toBe('');
    expect(toInput.value).toBe('');
    expect(toInput).toBeDisabled();
    expect(
      screen.queryByText(/Hidden on syllabus views since it duplicates/i)
    ).not.toBeInTheDocument();

    // Reject non-positive integer (0 or negative)
    fireEvent.change(fromInput, { target: { value: '0' } });
    expect(fromInput.value).toBe('');
    expect(toInput).toBeDisabled();

    // From = 1, To = empty -> enables To and saves as "Week 1"
    fireEvent.change(fromInput, { target: { value: '1' } });
    expect(fromInput.value).toBe('1');
    expect(toInput).not.toBeDisabled();

    // From = 1, To = 2 -> formats as "Week 1-2"
    fireEvent.change(toInput, { target: { value: '2' } });
    expect(toInput.value).toBe('2');

    // Clearing From clears and disables To
    fireEvent.change(fromInput, { target: { value: '' } });
    expect(fromInput.value).toBe('');
    expect(toInput.value).toBe('');
    expect(toInput).toBeDisabled();

    // Set From = 3, To = 3 -> saves as "Week 3"
    fireEvent.change(fromInput, { target: { value: '3' } });
    fireEvent.change(toInput, { target: { value: '3' } });

    const stickyBar = screen.getByTestId('editor-sticky-bar');
    fireEvent.click(within(stickyBar).getByRole('button', { name: /^Save$/i }));
    expect(screen.getByTestId('course-view-destination')).toBeInTheDocument();

    const savedCourses = loadCoursesCatalog();
    const created = savedCourses.find((c) => c.slug === 'cs101-new-college-course');
    expect(created?.chapters[0]?.weekRange).toBe('Week 3');
  });

  it('displays live resource-count tags on sublessons (light blue after ID) and chapters (amber when > 0 resources)', () => {
    renderEditor('/editor/new');
    expandChapter1AndLesson1();

    const chapter1Card = document.querySelectorAll('[data-edit-chapter]')[0] as HTMLElement;
    const ch1Scope = within(chapter1Card);

    // Chapter starts with 0 resources -> chapter-resource-count-tag is not rendered
    expect(ch1Scope.queryByTestId('chapter-resource-count-tag')).not.toBeInTheDocument();

    // Sublesson starts with 0 materials -> lesson-resource-count-tag is rendered in burnt peach right after derived ID
    const lessonTag = ch1Scope.getByTestId('lesson-resource-count-tag');
    expect(lessonTag).toHaveTextContent('0 materials');
    expect(lessonTag.className).toContain('bg-[var(--tag-peach-bg)]');
    expect(lessonTag.className).toContain('text-[var(--tag-peach-text)]');
    expect(lessonTag.className).toContain('border-[var(--tag-peach-border)]');
    expect(lessonTag.previousElementSibling).toHaveTextContent('cs101-ch1-l1-course-introduction');

    // Add a material to Lesson 1 -> updates live to "1 material"
    const lessonCard = chapter1Card.querySelector('[data-edit-lesson]') as HTMLElement;
    fireEvent.click(within(lessonCard).getByRole('button', { name: /Add Material/i }));
    expect(ch1Scope.getByTestId('lesson-resource-count-tag')).toHaveTextContent('1 material');

    // Add a material to Chapter 1 -> chapter-resource-count-tag appears in amber with "1 material"
    const chapterMaterialsBtn = ch1Scope.getAllByRole('button', { name: /Add Material/i })[0];
    fireEvent.click(chapterMaterialsBtn);
    const chapterResTag = ch1Scope.getByTestId('chapter-resource-count-tag');
    expect(chapterResTag).toHaveTextContent('1 material');
    expect(chapterResTag.className).toContain('bg-[var(--tag-amber-bg)]');
    expect(chapterResTag.className).toContain('text-[var(--tag-amber-text)]');
    expect(chapterResTag.className).toContain('border-[var(--tag-amber-border)]');
  });

  it('removes the duplicate page-top error banner, offsets sticky headers below EditorStickyBar when error banner is visible, and strips top rounded corners when stuck', () => {
    renderEditor('/editor/new');
    expandChapter1AndLesson1();

    const mainEl = document.querySelector('main') as HTMLElement;
    const stickyBar = screen.getByTestId('editor-sticky-bar');
    const chapterHeader = document.querySelector('[data-sticky-header="chapter"]') as HTMLElement;
    const lessonHeader = document.querySelector('[data-sticky-header="lesson"]') as HTMLElement;

    // Before validation error: sticky bar height is 56px, chapter top offset is calc(64px + 56px)
    expect(mainEl.style.getPropertyValue('--editor-sticky-bar-height')).toBe('56px');
    expect(mainEl.style.getPropertyValue('--editor-chapter-sticky-top')).toBe('calc(64px + 56px)');
    expect(chapterHeader.className).toContain('top-[var(--editor-chapter-sticky-top,120px)]');
    expect(lessonHeader.className).toContain('top-[var(--editor-lesson-sticky-top,168px)]');

    // Trigger validation error by clearing Course Title
    fireEvent.change(screen.getByLabelText(/Course Title/i), { target: { value: '' } });
    fireEvent.click(within(stickyBar).getByRole('button', { name: /^Save$/i }));

    // 1 top-level banner alert inside EditorStickyBar + 1 inline field alert (no duplicate summary banner at top of page)
    const bannerAlerts = screen.getAllByText(/Course Metadata: Please enter a Course Title\./i);
    expect(bannerAlerts).toHaveLength(2);
    expect(within(stickyBar).getByText(/Course Metadata: Please enter a Course Title\./i)).toBeInTheDocument();

    // When sticky error banner is visible, --editor-sticky-bar-height increases to push sticky headers down
    expect(mainEl.style.getPropertyValue('--editor-sticky-bar-height')).toBe('92px');
    expect(mainEl.style.getPropertyValue('--editor-chapter-sticky-top')).toBe('calc(64px + 92px)');

    // Initially unstuck -> top rounded corners are present
    expect(chapterHeader).toHaveAttribute('data-stuck', 'false');
    expect(chapterHeader.className).toContain('rounded-t-lg');
    expect(lessonHeader).toHaveAttribute('data-stuck', 'false');
    expect(lessonHeader.className).toContain('rounded-t-md');

    // Simulate scrolling so chapter and lesson headers reach their sticky top threshold
    const originalScrollY = window.scrollY;
    Object.defineProperty(window, 'scrollY', { configurable: true, writable: true, value: 300 });
    vi.spyOn(chapterHeader, 'getBoundingClientRect').mockReturnValue({
      top: 120,
      bottom: 168,
      left: 0,
      right: 800,
      width: 800,
      height: 48,
      x: 0,
      y: 120,
      toJSON: () => ({}),
    });
    vi.spyOn(lessonHeader, 'getBoundingClientRect').mockReturnValue({
      top: 168,
      bottom: 210,
      left: 0,
      right: 800,
      width: 800,
      height: 42,
      x: 0,
      y: 168,
      toJSON: () => ({}),
    });

    fireEvent.scroll(window);

    expect(chapterHeader).toHaveAttribute('data-stuck', 'true');
    expect(chapterHeader.className).toContain('rounded-t-none');
    expect(chapterHeader.className).not.toContain('rounded-t-lg');

    expect(lessonHeader).toHaveAttribute('data-stuck', 'true');
    expect(lessonHeader.className).toContain('rounded-t-none');
    expect(lessonHeader.className).not.toContain('rounded-t-md');

    // Unstick when scrolled back to top -> restores top rounded corners
    Object.defineProperty(window, 'scrollY', {
      configurable: true,
      writable: true,
      value: originalScrollY,
    });
    fireEvent.scroll(window);

    expect(chapterHeader).toHaveAttribute('data-stuck', 'false');
    expect(chapterHeader.className).toContain('rounded-t-lg');
    expect(lessonHeader).toHaveAttribute('data-stuck', 'false');
    expect(lessonHeader.className).toContain('rounded-t-md');
  });

  it('switches from Live Tree Preview to editor, expands collapsed chapter/lesson, scrolls into view, and focuses title on node click', () => {
    const scrollIntoViewMock = vi.fn();
    Object.defineProperty(Element.prototype, 'scrollIntoView', {
      configurable: true,
      writable: true,
      value: scrollIntoViewMock,
    });

    renderEditor('/editor/new');

    // Collapse Chapter 1 and Lesson 1 first so we can verify Preview click re-expands them
    const stickyBar = screen.getByTestId('editor-sticky-bar');
    fireEvent.click(within(stickyBar).getByRole('button', { name: /Collapse all/i }));
    expect(screen.queryByLabelText('Chapter 1 title')).not.toBeInTheDocument();

    // Switch to Live Tree Preview and click Lesson 1 node
    fireEvent.click(screen.getByRole('tab', { name: /Live Tree Preview/i }));
    const lessonNode = document.querySelector(
      'g[data-node-kind="lesson"]'
    ) as SVGGElement;
    expect(lessonNode).not.toBeNull();
    fireEvent.click(lessonNode);

    // Switches back to editor, expands Chapter 1 & Lesson 1, scrolls into view, and focuses Sub-Lesson Title
    const lessonTitleInput = screen.getByLabelText('Sub-Lesson Title') as HTMLInputElement;
    expect(lessonTitleInput).toBeInTheDocument();
    expect(document.activeElement).toBe(lessonTitleInput);
    expect(scrollIntoViewMock).toHaveBeenCalled();

    // Collapse all, switch to Live Tree Preview, and click Chapter 1 node
    fireEvent.click(within(stickyBar).getByRole('button', { name: /Collapse all/i }));
    fireEvent.click(screen.getByRole('tab', { name: /Live Tree Preview/i }));
    const chapterNode = document.querySelector(
      'g[data-node-kind="chapter"]'
    ) as SVGGElement;
    fireEvent.click(chapterNode);

    const chapterTitleInput = screen.getByLabelText('Chapter 1 title') as HTMLInputElement;
    expect(chapterTitleInput).toBeInTheDocument();
    expect(document.activeElement).toBe(chapterTitleInput);

    // Chapter and Lesson cards align scroll-mt-* to the stacked sticky header CSS variables
    const chCard = document.querySelector('[data-edit-chapter]') as HTMLElement;
    const lessonCard = document.querySelector('[data-edit-lesson]') as HTMLElement;
    expect(chCard.className).toContain('scroll-mt-[var(--editor-chapter-sticky-top,120px)]');
    expect(lessonCard.className).toContain('scroll-mt-[var(--editor-lesson-sticky-top,168px)]');

    // Add a spine supplement, collapse all, click its node in Live Tree Preview -> jumps, expands, scrolls, and focuses Supplement Title
    const currentStickyBar = screen.getByTestId('editor-sticky-bar');
    fireEvent.click(within(currentStickyBar).getByRole('button', { name: /^Add$/i }));
    fireEvent.click(screen.getByRole('menuitem', { name: /Add Supplement/i }));
    fireEvent.click(within(currentStickyBar).getByRole('button', { name: /Collapse all/i }));
    expect(screen.queryByLabelText('Supplement Title')).not.toBeInTheDocument();

    scrollIntoViewMock.mockClear();
    fireEvent.click(screen.getByRole('tab', { name: /Live Tree Preview/i }));
    const supplementNode = document.querySelector(
      'g[data-node-kind="supplement"]'
    ) as SVGGElement;
    expect(supplementNode).not.toBeNull();
    fireEvent.click(supplementNode);

    const supplementTitleInput = screen.getByLabelText('Supplement Title') as HTMLInputElement;
    expect(supplementTitleInput).toBeInTheDocument();
    expect(document.activeElement).toBe(supplementTitleInput);
    expect(scrollIntoViewMock).toHaveBeenCalledTimes(1);
    const supCard = document.querySelector('[data-edit-supplement]') as HTMLElement;
    expect(supCard.className).toContain('scroll-mt-[var(--editor-chapter-sticky-top,120px)]');
  });

  it('toggles chapter and sublesson expand/collapse when clicking the outer header row side area without intercepting action buttons', () => {
    renderEditor('/editor/new');

    const chapterHeader = document.querySelector('[data-sticky-header="chapter"]') as HTMLElement;
    expect(screen.getByLabelText('Chapter 1 title')).toBeInTheDocument();

    // Clicking the outer chapter header container collapses Chapter 1, and clicking again expands it
    fireEvent.click(chapterHeader);
    expect(screen.queryByLabelText('Chapter 1 title')).not.toBeInTheDocument();
    fireEvent.click(chapterHeader);
    expect(screen.getByLabelText('Chapter 1 title')).toBeInTheDocument();

    // Clicking an interactive button inside the header (e.g. Move chapter down — disabled or Delete) does NOT collapse it
    const moveDownBtn = within(chapterHeader).getByRole('button', { name: /Move chapter down/i });
    fireEvent.click(moveDownBtn);
    expect(screen.getByLabelText('Chapter 1 title')).toBeInTheDocument();

    // Clicking the outer sublesson header row collapses Lesson 1, and clicking again expands it
    const lessonHeader = document.querySelector('[data-sticky-header="lesson"]') as HTMLElement;
    expect(screen.getByLabelText('Sub-Lesson Title')).toBeInTheDocument();
    fireEvent.click(lessonHeader);
    expect(screen.queryByLabelText('Sub-Lesson Title')).not.toBeInTheDocument();
    fireEvent.click(lessonHeader);
    expect(screen.getByLabelText('Sub-Lesson Title')).toBeInTheDocument();
  });

  it('validates duplicate slug, min-length fields, To < From week ranges, and guards beforeunload when dirty', () => {
    renderEditor('/editor/new');

    // Clean state: beforeunload does not preventDefault
    const cleanEvent = new Event('beforeunload', { cancelable: true });
    window.dispatchEvent(cleanEvent);
    expect(cleanEvent.defaultPrevented).toBe(false);

    // Dirty state: beforeunload calls preventDefault
    const titleInput = screen.getByLabelText(/Course Title/i);
    fireEvent.change(titleInput, { target: { value: 'A' } });
    const dirtyEvent = new Event('beforeunload', { cancelable: true });
    window.dispatchEvent(dirtyEvent);
    expect(dirtyEvent.defaultPrevented).toBe(true);

    // Min-length + duplicate slug validation on Save
    const slugInput = screen.getByLabelText(/URL Slug/i);
    fireEvent.change(slugInput, { target: { value: 'guide101-quick-start' } });
    const stickyBar = screen.getByTestId('editor-sticky-bar');
    fireEvent.click(within(stickyBar).getByRole('button', { name: /^Save$/i }));
    expect(screen.getAllByText(/at least 2 characters/i).length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText(/already exists/i).length).toBeGreaterThanOrEqual(1);

    // To < From week range validation
    const fromInput = screen.getByLabelText('Chapter 1 week from');
    const toInput = screen.getByLabelText('Chapter 1 week to');
    fireEvent.change(fromInput, { target: { value: '5' } });
    fireEvent.change(toInput, { target: { value: '2' } });
    expect(screen.getByText(/To week must be greater than or equal to From week/i)).toBeInTheDocument();
  });

  it('adds spine and lesson supplements via + Add menu, supports typed custom fields with DD/MM/YYYY date validation & reordering, disables colliding side, and saves cleanly', () => {
    renderEditor('/editor/new');

    // Add a child supplement to Lesson 1 (Lesson 1 is at index 0 -> auto-placed on left -> Right is disabled)
    fireEvent.click(screen.getByRole('button', { name: /Add Child Supplement$/i }));
    const supplementCard = document.querySelector('[data-edit-supplement]') as HTMLElement;
    const sideSelect = within(supplementCard).getByLabelText('Branch Side') as HTMLSelectElement;
    const rightOption = within(sideSelect).getByRole('option', {
      name: /Right/i,
    }) as HTMLOptionElement;
    expect(rightOption.disabled).toBe(true);

    // Add two typed custom fields (badge + date), reorder, and validate invalid date highlights exact field
    fireEvent.click(within(supplementCard).getByRole('button', { name: /Add Field/i }));
    fireEvent.change(within(supplementCard).getByLabelText('Custom field 1 label'), {
      target: { value: 'Weight' },
    });
    fireEvent.change(within(supplementCard).getByLabelText('Custom field 1 type'), {
      target: { value: 'badge' },
    });
    fireEvent.change(within(supplementCard).getByLabelText('Custom field 1 value'), {
      target: { value: '20%' },
    });

    fireEvent.click(within(supplementCard).getByRole('button', { name: /Add Field/i }));
    fireEvent.change(within(supplementCard).getByLabelText('Custom field 2 label'), {
      target: { value: 'Due Date' },
    });
    fireEvent.change(within(supplementCard).getByLabelText('Custom field 2 type'), {
      target: { value: 'date' },
    });
    fireEvent.change(within(supplementCard).getByLabelText('Custom field 2 day'), {
      target: { value: '31' },
    });
    fireEvent.change(within(supplementCard).getByLabelText('Custom field 2 month'), {
      target: { value: '02' },
    });
    fireEvent.change(within(supplementCard).getByLabelText('Custom field 2 year'), {
      target: { value: '2026' },
    });

    // Reorder field 2 up
    fireEvent.click(within(supplementCard).getByRole('button', { name: 'Move custom field 2 up' }));
    expect(
      (within(supplementCard).getByLabelText('Custom field 1 label') as HTMLInputElement).value
    ).toBe('Due Date');

    // Invalid date blocks Save and highlights field 1 value
    const stickyBar = screen.getByTestId('editor-sticky-bar');
    fireEvent.click(within(stickyBar).getByRole('button', { name: /^Save$/i }));
    expect(
      screen.getAllByText(/Please enter a valid date in DD\/MM\/YYYY format/i).length
    ).toBeGreaterThanOrEqual(2);

    // Fix date -> error clears live
    fireEvent.change(within(supplementCard).getByLabelText('Custom field 1 day'), {
      target: { value: '15' },
    });
    expect(
      screen.queryByText(/Please enter a valid date in DD\/MM\/YYYY format/i)
    ).not.toBeInTheDocument();

    // Add a spine supplement from the + Add toolbar menu and save
    fireEvent.click(within(stickyBar).getByRole('button', { name: /^Add$/i }));
    fireEvent.click(screen.getByRole('menuitem', { name: /Add Supplement/i }));
    fireEvent.click(within(stickyBar).getByRole('button', { name: /^Save$/i }));

    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('matches Custom Fields container and neutral Add Field button to MaterialsEditor, and stacks child supplement sticky headers directly below parent supplement headers', () => {
    renderEditor('/editor/new');

    const stickyBar = screen.getByTestId('editor-sticky-bar');
    fireEvent.click(within(stickyBar).getByRole('button', { name: /^Add$/i }));
    fireEvent.click(screen.getByRole('menuitem', { name: /Add Supplement/i }));

    const spineCard = document.querySelector('[data-edit-supplement]') as HTMLElement;
    const spineHeader = spineCard.querySelector(
      '[data-sticky-header="supplement-spine"]'
    ) as HTMLElement;

    // Default height matches min-h-12 (48px), and updates dynamically when header height changes
    expect(spineCard.style.getPropertyValue('--editor-supplement-header-height')).toBe('48px');
    vi.spyOn(spineHeader, 'getBoundingClientRect').mockReturnValue({
      top: 0,
      bottom: 52,
      left: 0,
      right: 800,
      width: 800,
      height: 52,
      x: 0,
      y: 0,
      toJSON: () => ({}),
    });
    fireEvent.change(within(spineCard).getByLabelText('Supplement Title'), {
      target: { value: 'Supplement 1 Updated' },
    });
    fireEvent.click(within(spineCard).getByRole('button', { name: /Add Field/i }));

    // Custom Fields header & Add Field button match MaterialsEditor's borderless layout and neutral button styling
    const addFieldBtn = within(spineCard).getByRole('button', { name: /Add Field/i });
    const addMaterialBtn = within(spineCard).getByRole('button', { name: /Add Material/i });
    expect(addFieldBtn.className).toBe(addMaterialBtn.className);
    expect(addFieldBtn.className).not.toContain('--tag-teal-bg');

    const customFieldsSection = addFieldBtn.closest('div')?.parentElement as HTMLElement;
    expect(customFieldsSection.className).toContain('border-t');
    expect(customFieldsSection.className).not.toContain('bg-[var(--surface-2)]');
    expect(customFieldsSection.className).not.toContain('rounded-md');

    const customFieldsContainer = within(spineCard).getByTestId(
      'editor-custom-fields-container'
    );
    expect(customFieldsContainer.className).toContain('rounded-lg');
    expect(customFieldsContainer.className).toContain('border-[var(--border-subtle)]');
    expect(customFieldsContainer.className).toContain('bg-[var(--surface-1)]');

    // Add a child supplement to the spine supplement -> parent dynamically sets --editor-lesson-sticky-top
    fireEvent.click(within(spineCard).getByRole('button', { name: /Add Child Supplement/i }));
    expect(spineCard.style.getPropertyValue('--editor-supplement-header-height')).toBe('52px');
    expect(spineCard.style.getPropertyValue('--editor-lesson-sticky-top')).toBe(
      'calc(var(--editor-chapter-sticky-top, 120px) + var(--editor-supplement-header-height, 48px))'
    );

    const childHeader = spineCard.querySelector(
      '[data-sticky-header="supplement-child"]'
    ) as HTMLElement;
    expect(childHeader.className).toContain('top-[var(--editor-lesson-sticky-top,168px)]');
    expect(childHeader.className).toContain('z-10');

    // Lesson child supplement stacks below LessonEditorCard header via --editor-lesson-supplement-sticky-top
    const lessonCard = document.querySelector('[data-edit-lesson]') as HTMLElement;
    expect(lessonCard.style.getPropertyValue('--editor-lesson-supplement-sticky-top')).toBe(
      'calc(var(--editor-lesson-sticky-top, 168px) + var(--editor-lesson-header-height, 42px))'
    );
    fireEvent.click(within(lessonCard).getByRole('button', { name: /Add Child Supplement$/i }));
    const lessonSupHeader = lessonCard.querySelector(
      '[data-sticky-header="supplement-child"]'
    ) as HTMLElement;
    expect(lessonSupHeader.className).toContain(
      'top-[var(--editor-lesson-supplement-sticky-top,210px)]'
    );

    // Spine supplement header matches chapter header padding; child supplement header matches lesson header padding
    const chapterHeader = document.querySelector('[data-sticky-header="chapter"]') as HTMLElement;
    expect(chapterHeader.className).toContain('min-h-12');
    expect(chapterHeader.className).toContain('px-4');
    expect(chapterHeader.className).toContain('py-2');
    expect(spineHeader.className).toContain('min-h-12');
    expect(spineHeader.className).toContain('px-4');
    expect(spineHeader.className).toContain('py-2');

    const lessonHeader = document.querySelector('[data-sticky-header="lesson"]') as HTMLElement;
    expect(lessonHeader.className).toContain('px-3');
    expect(lessonHeader.className).toContain('py-2');
    expect(childHeader.className).toContain('px-3');
    expect(childHeader.className).toContain('py-2');
    expect(lessonSupHeader.className).toContain('px-3');
    expect(lessonSupHeader.className).toContain('py-2');

    // Dashed add buttons have hover border-color classes
    const addSubLessonBtn = screen.getByRole('button', { name: /Add Sub-Lesson to Chapter 1/i });
    expect(addSubLessonBtn.className).toContain('hover:border-[var(--tag-peach-border)]');
    const addChildSupBtns = screen.getAllByRole('button', { name: /Add Child Supplement/i });
    for (const btn of addChildSupBtns) {
      expect(btn.className).toContain('hover:border-[var(--tag-teal-border)]');
    }

    // + Add dropdown menu is centered below the trigger button
    fireEvent.click(within(stickyBar).getByRole('button', { name: /^Add$/i }));
    const addMenu = screen.getByRole('menu', { name: /Add course item/i });
    expect(addMenu.className).toContain('left-1/2');
    expect(addMenu.className).toContain('-translate-x-1/2');
    expect(addMenu.className).not.toContain('right-0');
  });

  it('renders tag-colored ResourceKindSelect without duplicate badge, mobile-row material & custom-field layouts, accent focus tokens, and Prerequisites -> Custom Fields -> Materials order', () => {
    renderEditor('/editor/new');

    // Chapter fields use --border-focus (no hardcoded blue focus)
    const ch1Title = screen.getByLabelText('Chapter 1 title');
    const ch1WeekFrom = screen.getByLabelText('Chapter 1 week from');
    expect(ch1Title.className).toContain('focus:border-[var(--border-focus)]');
    expect(ch1Title.className).not.toContain('focus:border-blue-500');
    expect(ch1WeekFrom.className).toContain('focus:border-[var(--border-focus)]');
    expect(ch1WeekFrom.className).not.toContain('focus:border-blue-500');

    // Material row inside Lesson 1: tag-styled kind dropdown, no redundant badge, mobile ordering, --border-focus
    const lessonCard = document.querySelector('[data-edit-lesson]') as HTMLElement;
    const lessonScope = within(lessonCard);
    fireEvent.click(lessonScope.getByRole('button', { name: /Add Material/i }));

    const kindSelect = lessonScope.getByLabelText(/Resource kind/i) as HTMLSelectElement;
    const kindWrapper = lessonScope.getByTestId('resource-kind-select-wrapper');
    expect(kindWrapper.className).toContain('bg-sky-200');
    expect(kindWrapper.parentElement?.querySelectorAll('span')).toHaveLength(0);
    expect(kindSelect.className).toContain('focus:border-[var(--border-focus)]');
    expect(kindSelect.className).not.toContain('focus:border-blue-500');

    fireEvent.change(kindSelect, { target: { value: 'video' } });
    expect(kindWrapper.className).toContain('bg-rose-300');

    fireEvent.change(kindSelect, { target: { value: 'audio' } });
    expect(kindWrapper.className).toContain('bg-purple-300');

    fireEvent.change(kindSelect, { target: { value: 'playlist' } });
    expect(kindWrapper.className).toContain('bg-red-600');

    fireEvent.change(kindSelect, { target: { value: 'course' } });
    expect(kindWrapper.className).toContain('bg-orange-500');

    const matTitle = lessonScope.getByLabelText(/Material title/i);
    const matUrl = lessonScope.getByLabelText(/Material URL/i);
    expect(matTitle.className).toContain('order-3');
    expect(matTitle.className).toContain('w-full');
    expect(matTitle.className).toContain('sm:order-2');
    expect(matTitle.className).toContain('focus:border-[var(--border-focus)]');
    expect(matTitle.className).not.toContain('focus:border-blue-500');
    expect(matUrl.className).toContain('focus:border-[var(--border-focus)]');
    expect(matUrl.className).not.toContain('focus:border-blue-500');

    const pinBtn = lessonScope.getByRole('button', { name: /Pin as recommended/i });
    expect(pinBtn.parentElement?.className).toContain('order-2');
    expect(pinBtn.parentElement?.className).toContain('ml-auto');
    expect(pinBtn.parentElement?.className).toContain('sm:order-4');

    const sourceRow = lessonScope.getByTestId('material-source-row');
    expect(sourceRow.className).toContain('order-4');
    expect(sourceRow.className).toContain('flex');
    expect(sourceRow.className).toContain('w-full');
    expect(within(sourceRow).getByRole('group', { name: /Material source mode/i })).toBeInTheDocument();
    expect(within(sourceRow).getByLabelText(/Material URL/i)).toBeInTheDocument();

    // Switch to Upload mode -> Choose File sits inside material-source-row beside Link/Upload
    fireEvent.click(lessonScope.getByRole('button', { name: /^Upload$/i }));
    const uploadInput = within(sourceRow).getByLabelText(/Upload material file/i);
    expect(uploadInput).toBeInTheDocument();
    expect(uploadInput.closest('.dashed-box')).not.toBeNull();

    // Supplement section ordering & custom field layout
    const stickyBar = screen.getByTestId('editor-sticky-bar');
    fireEvent.click(within(stickyBar).getByRole('button', { name: /^Add$/i }));
    fireEvent.click(screen.getByRole('menuitem', { name: /Add Supplement/i }));

    const spineCard = document.querySelector('[data-edit-supplement]') as HTMLElement;
    const spineScope = within(spineCard);
    fireEvent.click(spineScope.getByRole('button', { name: /Add Field/i }));

    // Prerequisites -> Custom Fields (with border-t) -> Course Materials (with border-t)
    const prereqEl = spineCard.querySelector('[data-prereq-for]') as HTMLElement;
    const customFieldsSection = spineScope.getByTestId('custom-fields-section');
    const materialsHeading = spineScope.getByText(/Course Materials \(0\)/i);
    const materialsSection = materialsHeading.closest('div')?.parentElement as HTMLElement;

    expect(prereqEl.className).not.toContain('border-t');
    expect(customFieldsSection.className).toContain('border-t');
    expect(materialsSection.className).toContain('border-t');
    expect(
      Boolean(prereqEl.compareDocumentPosition(customFieldsSection) & Node.DOCUMENT_POSITION_FOLLOWING)
    ).toBe(true);
    expect(
      Boolean(
        customFieldsSection.compareDocumentPosition(materialsSection) & Node.DOCUMENT_POSITION_FOLLOWING
      )
    ).toBe(true);

    // Custom field order: Type (1st) -> Label -> Value -> Toolbar (order-2 mobile / col-span-2 sm)
    const typeSelect = spineScope.getByLabelText('Custom field 1 type');
    const labelInput = spineScope.getByLabelText('Custom field 1 label') as HTMLInputElement;
    const valueInput = spineScope.getByLabelText('Custom field 1 value') as HTMLInputElement;
    const removeFieldBtn = spineScope.getByRole('button', { name: 'Remove custom field 1' });
    expect(labelInput.placeholder).toBe('Label');
    expect(labelInput.placeholder).not.toContain('Weight');
    expect(
      Boolean(typeSelect.compareDocumentPosition(labelInput) & Node.DOCUMENT_POSITION_FOLLOWING)
    ).toBe(true);
    expect(typeSelect.parentElement?.className).toContain('order-1');
    expect(typeSelect.parentElement?.className).toContain('flex-1');
    expect(typeSelect.parentElement?.className).toContain('sm:order-none');
    expect(typeSelect.parentElement?.className).toContain('sm:col-span-2');
    expect(typeSelect.parentElement?.parentElement?.className).toContain('flex-wrap');
    expect(typeSelect.parentElement?.parentElement?.className).toContain('sm:grid-cols-12');
    expect(labelInput.parentElement?.className).toContain('sm:col-span-4');
    expect(valueInput.parentElement?.className).toContain('sm:col-span-4');
    expect(labelInput.parentElement?.parentElement?.className).toContain('order-3');
    expect(labelInput.parentElement?.parentElement?.className).toContain('sm:contents');
    expect(removeFieldBtn.parentElement?.className).toContain('order-2');
    expect(removeFieldBtn.parentElement?.className).toContain('max-sm:gap-1.5');
    expect(removeFieldBtn.parentElement?.className).toContain('sm:order-none');
    expect(removeFieldBtn.parentElement?.className).toContain('sm:col-span-2');
  });

  it('rejects reserved prototype-key slugs (constructor, prototype) in editor validation', () => {
    renderEditor('/editor/new');

    const slugInput = screen.getByLabelText(/URL Slug/i);
    const stickyBar = screen.getByTestId('editor-sticky-bar');

    for (const badSlug of ['constructor', 'prototype']) {
      fireEvent.change(slugInput, { target: { value: badSlug } });
      fireEvent.click(within(stickyBar).getByRole('button', { name: /^Save$/i }));
      expect(
        screen.getAllByText(/URL Slug cannot use a reserved prototype key/i).length
      ).toBeGreaterThanOrEqual(1);
    }
  });

  it('manages per-tab editor leases without clobbering sibling tabs and guards GC on Save/Delete when another tab has an active lease', async () => {
    const orphanId = 'cs101-file-orphan99';
    await putFile(orphanId, new Blob(['orphan']), 'orphan.txt', 'text/plain');

    // Sibling tab holds an active lease
    touchEditorLease('sibling-tab-1');

    const { unmount } = renderEditor('/editor/new');
    const currentTabId = getEditorTabId();
    expect(window.sessionStorage.getItem(EDITOR_TAB_ID_SESSION_KEY)).toBe(currentTabId);

    const leaseMapAfterMount = JSON.parse(
      window.localStorage.getItem(EDITOR_LEASE_STORAGE_KEY) || '{}'
    );
    expect(leaseMapAfterMount['sibling-tab-1']).toBeTypeOf('number');
    expect(leaseMapAfterMount[currentTabId]).toBeTypeOf('number');

    // Save while sibling tab has an active lease -> GC MUST be skipped
    const stickyBar = screen.getByTestId('editor-sticky-bar');
    fireEvent.click(within(stickyBar).getByRole('button', { name: /^Save$/i }));
    await waitFor(() => {
      expect(screen.getByTestId('course-view-destination')).toBeInTheDocument();
    });
    await new Promise((resolve) => setTimeout(resolve, 25));
    expect(await listFileIds()).toContain(orphanId);

    // Unmount clears ONLY currentTabId, leaving sibling-tab-1 intact
    unmount();
    const leaseMapAfterUnmount = JSON.parse(
      window.localStorage.getItem(EDITOR_LEASE_STORAGE_KEY) || '{}'
    );
    expect(leaseMapAfterUnmount['sibling-tab-1']).toBeTypeOf('number');
    expect(leaseMapAfterUnmount[currentTabId]).toBeUndefined();

    // Edit existing course while sibling-tab-1 is still active -> Delete skips GC
    const { unmount: unmountEdit1 } = renderEditor('/course/cs101-new-college-course/edit');
    fireEvent.click(screen.getByRole('button', { name: /Delete Course/i }));
    const confirmDlg1 = screen.getByRole('dialog');
    fireEvent.click(within(confirmDlg1).getByRole('button', { name: /^Delete Course$/i }));
    await waitFor(() => {
      expect(screen.getByTestId('catalog-destination')).toBeInTheDocument();
    });
    await new Promise((resolve) => setTimeout(resolve, 25));
    expect(await listFileIds()).toContain(orphanId);
    unmountEdit1();

    // Clear sibling-tab-1 lease, then Save in a single editor tab -> GC runs and deletes orphanId
    clearEditorLease('sibling-tab-1');
    renderEditor('/editor/new');
    fireEvent.click(within(screen.getByTestId('editor-sticky-bar')).getByRole('button', { name: /^Save$/i }));
    await waitFor(async () => {
      expect(await listFileIds()).not.toContain(orphanId);
    });
  });

  it('rejects > 50 MB JSON files before reading in ImportCourseDialog and MaterialsEditor while allowing <= 50 MB', async () => {
    renderEditor('/editor/new');

    // 1) ImportCourseDialog > 50 MB guard before file.text()
    fireEvent.click(screen.getByRole('button', { name: /Import Course/i }));
    const importDialog = await screen.findByRole(
      'dialog',
      { name: /Import Course/i },
      { timeout: 5000 }
    );
    const courseFileInput = within(importDialog).getByLabelText('Upload course file');

    const oversizedCourseFile = new File(['{}'], 'huge.course.json', { type: 'application/json' });
    Object.defineProperty(oversizedCourseFile, 'size', { value: MAX_IMPORT_FILE_BYTES + 1 });
    const oversizedCourseTextSpy = vi.fn().mockResolvedValue('{}');
    Object.defineProperty(oversizedCourseFile, 'text', { value: oversizedCourseTextSpy });

    fireEvent.change(courseFileInput, { target: { files: [oversizedCourseFile] } });
    await waitFor(() => {
      expect(within(importDialog).getByRole('alert')).toHaveTextContent(/50 MB/i);
    });
    expect(oversizedCourseTextSpy).not.toHaveBeenCalled();

    // Exactly 50 MB passes pre-read guard
    const exactLimitCourseFile = new File(['{}'], 'exact.course.json', { type: 'application/json' });
    Object.defineProperty(exactLimitCourseFile, 'size', { value: MAX_IMPORT_FILE_BYTES });
    const exactCourseText = JSON.stringify(EXAMPLE_COURSE_EXPORT);
    const exactCourseTextSpy = vi.fn().mockResolvedValue(exactCourseText);
    Object.defineProperty(exactLimitCourseFile, 'text', { value: exactCourseTextSpy });

    fireEvent.change(courseFileInput, { target: { files: [exactLimitCourseFile] } });
    await waitFor(() => {
      expect(exactCourseTextSpy).toHaveBeenCalledTimes(1);
    });
    expect(within(importDialog).queryByRole('alert')).not.toBeInTheDocument();
    fireEvent.click(within(importDialog).getByRole('button', { name: /Cancel/i }));

    // 2) MaterialsEditor inline assessment JSON > 50 MB guard before file.text()
    expandChapter1AndLesson1();
    const lessonCard = document.querySelector('[data-edit-lesson]') as HTMLElement;
    const lessonScope = within(lessonCard);
    fireEvent.click(lessonScope.getByRole('button', { name: /Add Material/i }));
    fireEvent.change(lessonScope.getByLabelText(/Resource kind/i), {
      target: { value: 'exam' },
    });
    fireEvent.click(lessonScope.getByRole('button', { name: /^Interactive$/i }));
    fireEvent.click(lessonScope.getByRole('button', { name: /Import JSON/i }));

    const matFileInput = lessonScope.getByLabelText('Import assessment JSON file');
    const oversizedAssessmentFile = new File(['{}'], 'huge.assessment.json', {
      type: 'application/json',
    });
    Object.defineProperty(oversizedAssessmentFile, 'size', { value: MAX_IMPORT_FILE_BYTES + 1 });
    const oversizedAssessmentTextSpy = vi.fn().mockResolvedValue('{}');
    Object.defineProperty(oversizedAssessmentFile, 'text', { value: oversizedAssessmentTextSpy });

    fireEvent.change(matFileInput, { target: { files: [oversizedAssessmentFile] } });
    await waitFor(() => {
      expect(lessonScope.getByRole('alert')).toHaveTextContent(/50 MB/i);
    });
    expect(oversizedAssessmentTextSpy).not.toHaveBeenCalled();
  });

  it('prunes dangling prerequisites across all levels when deleting populated chapters, lessons, and supplements and saves cleanly', async () => {
    renderEditor('/course/demo201-feature-showcase/edit');

    // Delete Ch2 (contains lessons + lesson supplements referenced by spine supplement)
    const ch2Card = document.querySelectorAll('[data-edit-chapter]')[1] as HTMLElement;
    fireEvent.click(within(ch2Card).getByRole('button', { name: /Delete chapter/i }));
    const confirmCh2 = await screen.findByRole('dialog', { name: /Delete populated chapter/i });
    fireEvent.click(within(confirmCh2).getByRole('button', { name: /Delete Chapter/i }));

    // Delete Ch1's syllabus reference card supplement (chapter supplement)
    const ch1Card = document.querySelectorAll('[data-edit-chapter]')[0] as HTMLElement;
    const ch1SupCard = ch1Card.querySelector('[data-edit-supplement]') as HTMLElement | null;
    if (ch1SupCard) {
      fireEvent.click(within(ch1SupCard).getByRole('button', { name: /Delete/i }));
    }

    // Delete Spine Supplement 1 (Midterm Checkpoint + its child)
    const spineCards = document.querySelectorAll('[data-edit-supplement]');
    if (spineCards.length > 0) {
      fireEvent.click(
        within(spineCards[0] as HTMLElement).getByRole('button', { name: /Delete/i })
      );
    }

    // Add a new chapter and save — no duplicate ID or dangling prerequisite errors should block Save
    const stickyBar = screen.getByTestId('editor-sticky-bar');
    fireEvent.click(within(stickyBar).getByRole('button', { name: /^Add$/i }));
    fireEvent.click(screen.getByRole('menuitem', { name: /Add Chapter/i }));
    fireEvent.click(within(stickyBar).getByRole('button', { name: /^Save$/i }));

    await waitFor(() => {
      expect(screen.getByTestId('course-view-destination')).toBeInTheDocument();
    });

    const saved = loadCoursesCatalog().find((c) => c.slug === 'demo201-feature-showcase');
    expect(saved).toBeDefined();
    // Ch3/Ch4 no longer hold dangling prerequisites to deleted Ch2/supplements
    const remainingIds = new Set(
      saved!.chapters.flatMap((c) => [
        c.id,
        ...(c.supplements ?? []).map((s) => s.id),
        ...c.lessons.flatMap((l) => [l.id, ...(l.supplements ?? []).map((s) => s.id)]),
      ])
    );
    for (const ch of saved!.chapters) {
      for (const prereq of ch.prerequisites ?? []) {
        expect(remainingIds.has(prereq)).toBe(true);
      }
    }
  });

  it('prompts ConfirmDialog when deleting a lesson that contains only a child supplement', async () => {
    renderEditor('/editor/new');
    expandChapter1AndLesson1();

    const lessonCard = document.querySelector('[data-edit-lesson]') as HTMLElement;
    fireEvent.click(within(lessonCard).getByRole('button', { name: /Add Child Supplement/i }));

    // Delete lesson -> ConfirmDialog must open because lesson.supplements is non-empty
    fireEvent.click(within(lessonCard).getByRole('button', { name: /Delete Course Introduction/i }));
    const confirmDialog = await screen.findByRole('dialog', {
      name: /Delete populated sub-lesson/i,
    });
    expect(confirmDialog).toHaveTextContent(/contains supplements/i);
    fireEvent.click(within(confirmDialog).getByRole('button', { name: /Delete Sub-Lesson/i }));

    expect(document.querySelector('[data-edit-lesson]')).toBeNull();
  });

  it('renders CourseNotFoundView with #main-content and catalog link when editing an unknown course slug', () => {
    renderEditor('/course/nonexistent-course-404/edit');

    const mainEl = document.getElementById('main-content');
    expect(mainEl).not.toBeNull();
    expect(screen.getByRole('heading', { name: /Course Not Found/i })).toBeInTheDocument();
    expect(screen.getByText('nonexistent-course-404')).toBeInTheDocument();
    const backLink = screen.getByRole('link', { name: /Back to All Courses/i });
    expect(backLink).toHaveAttribute('href', '/');
  });

  it('adopts M3-C primitives, focus/touch-target parity, Info supplement icon, and FileReader fallback in ImportCourseDialog', async () => {
    renderEditor('/editor/new');

    // [DES-012] Tab buttons use justify-center & shrink-0 on SVG icons
    const editorTab = screen.getByRole('tab', { name: /Course & Content Editor/i });
    const previewTab = screen.getByRole('tab', { name: /Live Tree Preview/i });
    expect(editorTab.className).toContain('justify-center');
    expect(previewTab.className).toContain('justify-center');
    expect(editorTab.querySelector('svg')?.getAttribute('class')).toContain('shrink-0');
    expect(previewTab.querySelector('svg')?.getAttribute('class')).toContain('shrink-0');

    // [DES-009] EditorStickyBar uses Info (not Sparkles) for Add Supplement
    const stickyBar = screen.getByTestId('editor-sticky-bar');
    fireEvent.click(within(stickyBar).getByRole('button', { name: /^Add$/i }));
    const addSupMenuItem = screen.getByRole('menuitem', { name: /Add Supplement/i });
    expect(addSupMenuItem.querySelector('svg')?.className.baseVal ?? '').not.toContain('sparkles');

    // [DES-019] EditorCardHeader delete button & sticky error dismiss X have 44px touch targets on < sm
    const deleteLessonBtn = screen.getByRole('button', { name: /Delete Course Introduction/i });
    expect(deleteLessonBtn.className).toContain('max-sm:after:h-[44px]');
    fireEvent.change(screen.getByLabelText(/Course Title/i), { target: { value: '' } });
    fireEvent.click(within(stickyBar).getByRole('button', { name: /^Save$/i }));
    const dismissErrBtn = within(stickyBar).getByRole('button', {
      name: /Dismiss validation error/i,
    });
    expect(dismissErrBtn.className).toContain('max-sm:after:h-[44px]');

    // [REUSE-001/002] Unsaved modal uses ModalShell & DangerButton for Discard Edits
    fireEvent.click(screen.getByRole('link', { name: /All Courses/i }));
    const unsavedDialog = screen.getByRole('dialog', { name: /Unsaved changes/i });
    const discardBtn = within(unsavedDialog).getByRole('button', { name: /Discard Edits/i });
    expect(discardBtn.className).toContain('border-[var(--status-danger-border)]');
    fireEvent.click(within(unsavedDialog).getByRole('button', { name: /Keep Editing/i }));

    // [REUSE-002/011] & [DES-006/019] ImportCourseDialog does not auto-focus X, gives X 44px touch target, and reads via FileReader when file.text is absent
    fireEvent.click(screen.getByRole('button', { name: /Import Course/i }));
    const importDialog = await screen.findByRole(
      'dialog',
      { name: /Import Course/i },
      { timeout: 5000 }
    );
    const closeBtn = within(importDialog).getByRole('button', { name: /Close import dialog/i });
    expect(document.activeElement).not.toBe(closeBtn);
    expect(closeBtn.className).toContain('max-sm:after:h-[44px]');

    const fileWithoutTextMethod = new File([JSON.stringify(EXAMPLE_COURSE_EXPORT)], 'fallback.course.json', {
      type: 'application/json',
    });
    Object.defineProperty(fileWithoutTextMethod, 'text', { value: undefined });
    fireEvent.change(within(importDialog).getByLabelText('Upload course file'), {
      target: { files: [fileWithoutTextMethod] },
    });
    await waitFor(() => {
      expect(within(importDialog).getByText(/Loaded:\s*fallback\.course\.json/)).toBeInTheDocument();
    });
    expect(within(importDialog).queryByLabelText(/^Course JSON$/i)).not.toBeInTheDocument();
    expect(within(importDialog).getByRole('button', { name: /^Remove file$/i })).toBeInTheDocument();
    expect(within(importDialog).queryByText(/Browse File/i)).not.toBeInTheDocument();
    fireEvent.click(within(importDialog).getByRole('button', { name: /^Remove file$/i }));
    expect(within(importDialog).getByLabelText(/^Course JSON$/i)).toBeInTheDocument();
    fireEvent.click(closeBtn);

    // [DES-011] MaterialsEditor Auto-suggested kind keeps Sparkles and uses --status-info-* tokens
    expandChapter1AndLesson1();
    const lessonCard = document.querySelector('[data-edit-lesson]') as HTMLElement;
    const lessonScope = within(lessonCard);
    fireEvent.click(lessonScope.getByRole('button', { name: /Add Material/i }));
    fireEvent.click(lessonScope.getByRole('button', { name: /^Upload$/i }));
    const pptx = new File(['slides'], 'deck.pptx', {
      type: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    });
    fireEvent.change(lessonScope.getByLabelText(/Upload material file/i), {
      target: { files: [pptx] },
    });
    await waitFor(() => {
      expect(lessonScope.getByText(/Auto-suggested kind: Slides/i)).toBeInTheDocument();
    });
    const autoSuggestedBadge = lessonScope.getByText(/Auto-suggested kind: Slides/i);
    expect(autoSuggestedBadge.className).toContain('bg-[var(--status-info-bg)]');
    expect(autoSuggestedBadge.className).toContain('text-[var(--status-info-text)]');
  });

  it('expands collapsed supplements at all 4 levels when only a supplement material resource is invalid on Save', () => {
    renderEditor('/editor/new');

    // 1) Lesson supplement: valid title/summary, invalid URL resource
    const lessonCard = document.querySelector('[data-edit-lesson]') as HTMLElement;
    fireEvent.click(within(lessonCard).getByRole('button', { name: /Add Child Supplement$/i }));
    const lessonSupCard = lessonCard.querySelector('[data-edit-supplement]') as HTMLElement;
    const lessonSupId = lessonSupCard.getAttribute('data-edit-supplement')!;
    fireEvent.click(within(lessonSupCard).getByRole('button', { name: /Add Material/i }));
    fireEvent.change(within(lessonSupCard).getByLabelText(/Material title/i), {
      target: { value: 'Lesson Sup Resource' },
    });
    fireEvent.change(within(lessonSupCard).getByLabelText(/Material URL/i), {
      target: { value: 'javascript:alert(1)' },
    });

    // 2) Chapter supplement: valid title/summary, missing material title
    const chapterCard = document.querySelector('[data-edit-chapter]') as HTMLElement;
    fireEvent.click(
      within(chapterCard).getByRole('button', { name: /Add Child Supplement to Chapter 1/i })
    );
    const chapterSupCards = Array.from(chapterCard.querySelectorAll('[data-edit-supplement]')).filter(
      (el) => !el.closest('[data-edit-lesson]')
    );
    const chapterSupCard = chapterSupCards[0] as HTMLElement;
    const chapterSupId = chapterSupCard.getAttribute('data-edit-supplement')!;
    fireEvent.click(within(chapterSupCard).getByRole('button', { name: /Add Material/i }));
    fireEvent.change(within(chapterSupCard).getByLabelText(/Material URL/i), {
      target: { value: 'https://example.com/chapter-ref' },
    });

    // 3) Spine supplement: valid title/summary, missing URL/file source
    const stickyBar = screen.getByTestId('editor-sticky-bar');
    fireEvent.click(within(stickyBar).getByRole('button', { name: /^Add$/i }));
    fireEvent.click(screen.getByRole('menuitem', { name: /Add Supplement/i }));
    const spineSupCard = Array.from(document.querySelectorAll('[data-edit-supplement]')).find(
      (el) => Boolean(el.querySelector('[data-sticky-header="supplement-spine"]'))
    ) as HTMLElement;
    const spineSupId = spineSupCard.getAttribute('data-edit-supplement')!;
    fireEvent.click(within(spineSupCard).getByRole('button', { name: /Add Material/i }));
    fireEvent.change(within(spineSupCard).getByLabelText(/Material title/i), {
      target: { value: 'Spine Sup Resource' },
    });

    // 4) Spine child supplement: valid title/summary, invalid URL resource
    fireEvent.click(within(spineSupCard).getByRole('button', { name: /Add Child Supplement/i }));
    const spineChildSupCard = spineSupCard.querySelector('[data-edit-supplement]') as HTMLElement;
    const spineChildSupId = spineChildSupCard.getAttribute('data-edit-supplement')!;
    fireEvent.click(within(spineChildSupCard).getByRole('button', { name: /Add Material/i }));
    fireEvent.change(within(spineChildSupCard).getByLabelText(/Material title/i), {
      target: { value: 'Spine Child Resource' },
    });
    fireEvent.change(within(spineChildSupCard).getByLabelText(/Material URL/i), {
      target: { value: 'https:invalid-url' },
    });

    // Collapse all chapters, lessons, and supplements before saving
    fireEvent.click(within(stickyBar).getByRole('button', { name: /Collapse all/i }));
    expect(
      chapterCard.querySelector(':scope > div > button[aria-expanded]')
    ).toHaveAttribute('aria-expanded', 'false');
    expect(
      spineSupCard.querySelector(':scope > div > button[aria-expanded]')
    ).toHaveAttribute('aria-expanded', 'false');

    // Click Save Course -> validation must fail and expand all 4 supplement levels + parent containers
    fireEvent.click(screen.getByRole('button', { name: /^Save Course$/i }));

    expect(within(stickyBar).getByRole('alert')).toBeInTheDocument();
    expect(
      chapterCard.querySelector(':scope > div > button[aria-expanded]')
    ).toHaveAttribute('aria-expanded', 'true');
    expect(
      document
        .querySelector('[data-edit-lesson]')
        ?.querySelector(':scope > div > button[aria-expanded]')
    ).toHaveAttribute('aria-expanded', 'true');

    for (const supId of [lessonSupId, chapterSupId, spineSupId, spineChildSupId]) {
      const supEl = document.querySelector(`[data-edit-supplement="${supId}"]`) as HTMLElement | null;
      expect(supEl).not.toBeNull();
      expect(supEl!.querySelector(':scope > div > button[aria-expanded]')).toHaveAttribute(
        'aria-expanded',
        'true'
      );
      expect(supEl!.querySelector('[data-field-error="true"]')).not.toBeNull();
    }
  });

  it('defers rekeyCourseContentIds to Live Tree Preview, avoids keystroke JSON.stringify, and reconciles isDirty across edits, undo, import, save, and slug switch [PERF-001/003]', async () => {
    const rekeySpy = vi.spyOn(courseIds, 'rekeyCourseContentIds');
    const stringifySpy = vi.spyOn(JSON, 'stringify');

    const firstView = renderEditor('/editor/new');

    // Lazy ImportCourseDialog & AssessmentBuilderModal are not mounted on initial render
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.queryByLabelText('Loading')).not.toBeInTheDocument();

    // 0 calls to rekeyCourseContentIds and 0 full-draft JSON.stringify calls on mount
    expect(rekeySpy).toHaveBeenCalledTimes(0);
    const initialDraftStringifyCount = stringifySpy.mock.calls.filter(
      ([arg]) => typeof arg === 'object' && arg !== null && 'chapters' in arg
    ).length;
    expect(initialDraftStringifyCount).toBe(0);

    // Keystrokes in editor tab trigger 0 rekeyCourseContentIds and 0 full-draft JSON.stringify calls
    const titleInput = screen.getByLabelText(/Course Title/i) as HTMLInputElement;
    const originalTitle = titleInput.value;
    fireEvent.change(titleInput, { target: { value: 'Algorithms I' } });
    fireEvent.change(screen.getByLabelText('Chapter 1 title'), {
      target: { value: '1. Asymptotics' },
    });
    expect(rekeySpy).toHaveBeenCalledTimes(0);
    const afterTypingDraftStringifyCount = stringifySpy.mock.calls.filter(
      ([arg]) => typeof arg === 'object' && arg !== null && 'chapters' in arg
    ).length;
    expect(afterTypingDraftStringifyCount).toBe(0);

    // beforeunload is synchronously prevented when dirty
    const dirtyEvt = new Event('beforeunload', { cancelable: true });
    window.dispatchEvent(dirtyEvt);
    expect(dirtyEvt.defaultPrevented).toBe(true);

    // Switching to Live Tree Preview triggers rekeyCourseContentIds once; returning and typing triggers 0 more
    fireEvent.click(screen.getByRole('tab', { name: /Live Tree Preview/i }));
    expect(rekeySpy).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole('tab', { name: /Course & Content Editor/i }));
    const returnedTitleInput = screen.getByLabelText(/Course Title/i) as HTMLInputElement;
    fireEvent.change(returnedTitleInput, { target: { value: 'Algorithms II' } });
    expect(rekeySpy).toHaveBeenCalledTimes(1);

    // Test undo back to baseline -> immediate Back navigation skips Unsaved changes modal
    fireEvent.change(returnedTitleInput, { target: { value: originalTitle } });
    fireEvent.change(screen.getByLabelText('Chapter 1 title'), {
      target: { value: '1. Foundations' },
    });
    // Undo immediately and click Back without waiting 300ms
    fireEvent.click(screen.getByRole('link', { name: /All Courses/i }));
    expect(screen.queryByRole('dialog', { name: /Unsaved changes/i })).not.toBeInTheDocument();
    expect(screen.getByTestId('catalog-destination')).toBeInTheDocument();

    // Re-mount editor to test debounced 300ms undo clearing beforeunload, import dirty state, save reset, and slug switch
    firstView.unmount();
    const secondView = renderEditor('/editor/new');

    const freshTitleInput = screen.getByLabelText(/Course Title/i) as HTMLInputElement;
    const baseTitle = freshTitleInput.value;
    fireEvent.change(freshTitleInput, { target: { value: 'Temporary Title' } });
    const dirtyBeforeUndo = new Event('beforeunload', { cancelable: true });
    window.dispatchEvent(dirtyBeforeUndo);
    expect(dirtyBeforeUndo.defaultPrevented).toBe(true);

    // Undo back to baseline and wait for 300ms debounced reconciliation
    fireEvent.change(freshTitleInput, { target: { value: baseTitle } });
    await waitFor(
      () => {
        const cleanAfterDebounce = new Event('beforeunload', { cancelable: true });
        window.dispatchEvent(cleanAfterDebounce);
        expect(cleanAfterDebounce.defaultPrevented).toBe(false);
      },
      { timeout: 1500 }
    );

    // Import via lazy ImportCourseDialog sets isDirty = true
    fireEvent.click(screen.getByRole('button', { name: /Import Course/i }));
    const importDialog = await screen.findByRole(
      'dialog',
      { name: /Import Course/i },
      { timeout: 5000 }
    );
    fireEvent.change(within(importDialog).getByLabelText(/^Course JSON$/i), {
      target: { value: JSON.stringify(EXAMPLE_COURSE_EXPORT) },
    });
    fireEvent.click(within(importDialog).getByRole('button', { name: /Import Course/i }));
    await waitFor(() => {
      expect(screen.queryByRole('dialog', { name: /Import Course/i })).not.toBeInTheDocument();
    });
    await waitFor(() => {
      const dirtyAfterImport = new Event('beforeunload', { cancelable: true });
      window.dispatchEvent(dirtyAfterImport);
      expect(dirtyAfterImport.defaultPrevented).toBe(true);
    });

    // Save resets isDirty cleanly and navigates
    fireEvent.click(within(screen.getByTestId('editor-sticky-bar')).getByRole('button', { name: /^Save$/i }));
    await waitFor(() => {
      expect(screen.getByTestId('course-view-destination')).toBeInTheDocument();
    });

    // Slug switch on a mounted CourseEditorPage resets baselineDraft & clears isDirty
    secondView.unmount();
    function SwitchSlugButton() {
      const nav = useNavigate();
      return (
        <button
          type="button"
          onClick={() => nav('/course/demo201-feature-showcase/edit')}
        >
          Switch Course Slug
        </button>
      );
    }
    render(
      <MemoryRouter initialEntries={['/course/guide101-quick-start/edit']}>
        <CourseProvider>
          <ProgressProvider>
            <SwitchSlugButton />
            <Routes>
              <Route path="/course/:slug/edit" element={<CourseEditorPage />} />
              <Route path="/" element={<div data-testid="catalog-destination">Catalog</div>} />
            </Routes>
          </ProgressProvider>
        </CourseProvider>
      </MemoryRouter>
    );
    fireEvent.change(screen.getByLabelText(/Course Title/i), {
      target: { value: 'Edited Guide Title' },
    });
    const dirtyBeforeSlugSwitch = new Event('beforeunload', { cancelable: true });
    window.dispatchEvent(dirtyBeforeSlugSwitch);
    expect(dirtyBeforeSlugSwitch.defaultPrevented).toBe(true);

    fireEvent.click(screen.getByRole('button', { name: 'Switch Course Slug' }));
    await waitFor(() => {
      expect((screen.getByLabelText(/Course Code/i) as HTMLInputElement).value).toBe('DEMO201');
    });
    const cleanAfterSlugSwitch = new Event('beforeunload', { cancelable: true });
    window.dispatchEvent(cleanAfterSlugSwitch);
    expect(cleanAfterSlugSwitch.defaultPrevented).toBe(false);
  });

  it('isolates dirty navigation click-capture guards across sibling App roots in the same document [GAP-T5-001]', async () => {
    const rootA = render(
      <MemoryRouter initialEntries={['/editor/new']}>
        <App />
      </MemoryRouter>
    );
    const rootB = render(
      <MemoryRouter initialEntries={['/']}>
        <App />
      </MemoryRouter>
    );

    try {
      const titleInputA = (await within(rootA.container).findByLabelText(
        /Course Title/i,
        {},
        { timeout: 5000 }
      )) as HTMLInputElement;
      fireEvent.change(titleInputA, { target: { value: 'Dirty Root A Draft' } });

      // Clicking a <Link> inside sibling Root B must navigate cleanly without triggering Root A's guard
      const guideLinkB = within(rootB.container).getByRole('link', {
        name: 'Quick Start: Using Course Trees',
      });
      fireEvent.click(guideLinkB);

      expect(
        await within(rootB.container).findByRole(
          'heading',
          { level: 1, name: 'Quick Start: Using Course Trees' },
          { timeout: 5000 }
        )
      ).toBeInTheDocument();
      expect(
        within(rootA.container).queryByRole('dialog', { name: /Unsaved changes/i })
      ).not.toBeInTheDocument();

      // Clicking Root A's own Navbar <Link> still triggers Root A's UnsavedChangesDialog
      fireEvent.click(within(rootA.container).getByRole('link', { name: /All Courses/i }));
      expect(
        await within(rootA.container).findByRole('dialog', { name: /Unsaved changes/i })
      ).toBeInTheDocument();
    } finally {
      rootA.unmount();
      rootB.unmount();
    }
  });

  it('adjusts and clamps spine supplement afterChapterOrder when deleting chapters [GAP-T5-001]', () => {
    // 1) 2-chapter draft with spine supplements at afterChapterOrder 1 and 2 -> delete Ch2
    const firstMount = renderEditor('/editor/new');
    const stickyBar = screen.getByTestId('editor-sticky-bar');

    fireEvent.click(within(stickyBar).getByRole('button', { name: /^Add$/i }));
    fireEvent.click(screen.getByRole('menuitem', { name: /Add Chapter/i }));
    expect(document.querySelectorAll('[data-edit-chapter]')).toHaveLength(2);

    // Add Spine Supplement 1 (after Ch1)
    fireEvent.click(within(stickyBar).getByRole('button', { name: /^Add$/i }));
    fireEvent.click(screen.getByRole('menuitem', { name: /Add Supplement/i }));
    // Add Spine Supplement 2 (after Ch2)
    fireEvent.click(within(stickyBar).getByRole('button', { name: /^Add$/i }));
    fireEvent.click(screen.getByRole('menuitem', { name: /Add Supplement/i }));

    const spineCards = Array.from(document.querySelectorAll('[data-edit-supplement]')).filter(
      (el) => Boolean(el.querySelector('[data-sticky-header="supplement-spine"]'))
    ) as HTMLElement[];
    expect(spineCards).toHaveLength(2);

    const posSelect1 = within(spineCards[0]).getByLabelText('Spine Position') as HTMLSelectElement;
    const posSelect2 = within(spineCards[1]).getByLabelText('Spine Position') as HTMLSelectElement;
    fireEvent.change(posSelect1, { target: { value: '1' } });
    fireEvent.change(posSelect2, { target: { value: '2' } });
    expect(posSelect1.value).toBe('1');
    expect(posSelect2.value).toBe('2');

    // Delete Chapter 2 -> afterChapterOrder 2 must clamp to 1 (matching remaining Ch1)
    const ch2Card = document.querySelectorAll('[data-edit-chapter]')[1] as HTMLElement;
    fireEvent.click(within(ch2Card).getByRole('button', { name: /Delete chapter/i }));
    const confirmCh2 = screen.queryByRole('dialog', { name: /Delete populated chapter/i });
    if (confirmCh2) {
      fireEvent.click(within(confirmCh2).getByRole('button', { name: /Delete Chapter/i }));
    }

    expect(document.querySelectorAll('[data-edit-chapter]')).toHaveLength(1);
    expect(posSelect1.value).toBe('1');
    expect(posSelect2.value).toBe('1');

    // Save and verify persisted afterChapterOrder values are clamped within 0..1
    fireEvent.click(within(stickyBar).getByRole('button', { name: /^Save$/i }));
    expect(screen.getByTestId('course-view-destination')).toBeInTheDocument();
    const savedCourse = loadCoursesCatalog().find((c) => c.slug === 'cs101-new-college-course');
    expect(savedCourse?.supplements?.map((s) => s.afterChapterOrder)).toEqual([1, 1]);

    firstMount.unmount();

    // 2) Fresh 2-chapter draft with spine supplement at afterChapterOrder 2 -> delete Ch1 -> adjusts 2 -> 1
    renderEditor('/editor/new');
    const stickyBar2 = screen.getByTestId('editor-sticky-bar');
    fireEvent.click(within(stickyBar2).getByRole('button', { name: /^Add$/i }));
    fireEvent.click(screen.getByRole('menuitem', { name: /Add Chapter/i }));
    fireEvent.click(within(stickyBar2).getByRole('button', { name: /^Add$/i }));
    fireEvent.click(screen.getByRole('menuitem', { name: /Add Supplement/i }));

    const spineCardB = Array.from(document.querySelectorAll('[data-edit-supplement]')).find(
      (el) => Boolean(el.querySelector('[data-sticky-header="supplement-spine"]'))
    ) as HTMLElement;
    const posSelectB = within(spineCardB).getByLabelText('Spine Position') as HTMLSelectElement;
    fireEvent.change(posSelectB, { target: { value: '2' } });
    expect(posSelectB.value).toBe('2');

    const ch1Card = document.querySelectorAll('[data-edit-chapter]')[0] as HTMLElement;
    fireEvent.click(within(ch1Card).getByRole('button', { name: /Delete chapter/i }));
    const confirmCh1 = screen.queryByRole('dialog', { name: /Delete populated chapter/i });
    if (confirmCh1) {
      fireEvent.click(within(confirmCh1).getByRole('button', { name: /Delete Chapter/i }));
    }

    expect(document.querySelectorAll('[data-edit-chapter]')).toHaveLength(1);
    expect(posSelectB.value).toBe('1');
  });

  it('handles browser Back (popstate) Discard Edits, valid Save & Leave, and invalid Save & Leave without trap loops [GAP-T5-001]', () => {
    function renderDirtyHistoryEditor() {
      return render(
        <MemoryRouter initialEntries={['/', '/editor/new']} initialIndex={1}>
          <CourseProvider>
            <ProgressProvider>
              <Routes>
                <Route path="/editor/new" element={<CourseEditorPage />} />
                <Route path="/course/:slug" element={<div data-testid="course-view-destination">Course Page</div>} />
                <Route path="/" element={<div data-testid="catalog-destination">Catalog</div>} />
              </Routes>
            </ProgressProvider>
          </CourseProvider>
        </MemoryRouter>
      );
    }

    // 1) Discard Edits on popstate exits cleanly without re-opening UnsavedChangesDialog
    const discardView = renderDirtyHistoryEditor();
    fireEvent.change(screen.getByLabelText(/Course Title/i), {
      target: { value: 'PopState Discard Course' },
    });

    fireEvent(window, new PopStateEvent('popstate'));
    const discardDialog = screen.getByRole('dialog', { name: /Unsaved changes/i });
    fireEvent.click(within(discardDialog).getByRole('button', { name: /Discard Edits/i }));
    // Simulate navigate(-1) browser popstate firing right after Discard Edits
    fireEvent(window, new PopStateEvent('popstate'));

    expect(screen.queryByRole('dialog', { name: /Unsaved changes/i })).not.toBeInTheDocument();
    expect(screen.getByTestId('catalog-destination')).toBeInTheDocument();
    discardView.unmount();

    // 2) Valid Save & Leave on popstate saves course and exits cleanly without re-trapping
    const validSaveView = renderDirtyHistoryEditor();
    fireEvent.change(screen.getByLabelText(/Course Code/i), {
      target: { value: 'BACK201' },
    });
    fireEvent.change(screen.getByLabelText(/Course Title/i), {
      target: { value: 'PopState Valid Save Course' },
    });

    fireEvent(window, new PopStateEvent('popstate'));
    const validDialog = screen.getByRole('dialog', { name: /Unsaved changes/i });
    fireEvent.click(within(validDialog).getByRole('button', { name: /Save and leave/i }));
    // Simulate navigate(-1) browser popstate firing right after Save & Leave
    fireEvent(window, new PopStateEvent('popstate'));

    expect(screen.queryByRole('dialog', { name: /Unsaved changes/i })).not.toBeInTheDocument();
    expect(screen.getByTestId('catalog-destination')).toBeInTheDocument();
    expect(
      loadCoursesCatalog().some((c) => c.title === 'PopState Valid Save Course')
    ).toBe(true);
    validSaveView.unmount();

    // 3) Invalid Save & Leave stays on editor and keeps subsequent popstate events guarded
    const invalidSaveView = renderDirtyHistoryEditor();
    fireEvent.change(screen.getByLabelText(/Course Title/i), {
      target: { value: '' },
    });

    fireEvent(window, new PopStateEvent('popstate'));
    const invalidDialog = screen.getByRole('dialog', { name: /Unsaved changes/i });
    fireEvent.click(within(invalidDialog).getByRole('button', { name: /Save and leave/i }));

    expect(screen.queryByTestId('catalog-destination')).not.toBeInTheDocument();
    expect(within(screen.getByTestId('editor-sticky-bar')).getByRole('alert')).toBeInTheDocument();

    // Subsequent popstate must still open UnsavedChangesDialog
    fireEvent(window, new PopStateEvent('popstate'));
    expect(screen.getByRole('dialog', { name: /Unsaved changes/i })).toBeInTheDocument();
    invalidSaveView.unmount();
  });

  it('resets stranded bypassPopStateRef after 150ms when navigate(-1) is a no-op and bypasses real BrowserRouter popstate on Discard Edits [BUG-T5-003]', async () => {
    // 1) No-op navigate(-1) at MemoryRouter initialIndex: 0 must not strand bypassPopStateRef
    vi.useFakeTimers();
    const noopView = render(
      <MemoryRouter initialEntries={['/editor/new']} initialIndex={0}>
        <CourseProvider>
          <ProgressProvider>
            <Routes>
              <Route path="/editor/new" element={<CourseEditorPage />} />
              <Route path="/" element={<div data-testid="catalog-destination">Catalog</div>} />
            </Routes>
          </ProgressProvider>
        </CourseProvider>
      </MemoryRouter>
    );

    try {
      fireEvent.change(screen.getByLabelText(/Course Title/i), {
        target: { value: 'No-op Back Draft' },
      });

      fireEvent(window, new PopStateEvent('popstate'));
      const firstDialog = screen.getByRole('dialog', { name: /Unsaved changes/i });
      fireEvent.click(within(firstDialog).getByRole('button', { name: /Discard Edits/i }));

      // Editor remains mounted because initialIndex is 0 (no prior entry -> no popstate emitted)
      expect(screen.getByLabelText(/Course Title/i)).toBeInTheDocument();

      // Advance past 150ms fallback reset so subsequent popstate events remain guarded
      act(() => {
        vi.advanceTimersByTime(160);
      });
      vi.useRealTimers();

      fireEvent(window, new PopStateEvent('popstate'));
      expect(screen.getByRole('dialog', { name: /Unsaved changes/i })).toBeInTheDocument();
    } finally {
      vi.useRealTimers();
      noopView.unmount();
    }

    // 2) Real BrowserRouter popstate bypass exercise (window.history.pushState + navigate(-1))
    const originalUrl =
      `${window.location.pathname}${window.location.search}${window.location.hash}` || '/';
    let browserView: ReturnType<typeof render> | null = null;

    try {
      // 2a) Unmocked BrowserRouter: handlePopState pushes current URL, navigate(-1) emits a real async popstate
      window.history.pushState(null, '', '/');
      window.history.pushState(null, '', '/editor/new');

      browserView = render(
        <BrowserRouter>
          <CourseProvider>
            <ProgressProvider>
              <Routes>
                <Route path="/editor/new" element={<CourseEditorPage />} />
                <Route path="/" element={<div data-testid="catalog-destination">Catalog</div>} />
              </Routes>
            </ProgressProvider>
          </CourseProvider>
        </BrowserRouter>
      );

      fireEvent.change(screen.getByLabelText(/Course Title/i), {
        target: { value: 'BrowserRouter PopState Draft' },
      });

      fireEvent(window, new PopStateEvent('popstate'));
      const dialog = screen.getByRole('dialog', { name: /Unsaved changes/i });

      const asyncPopStatePromise = new Promise<void>((resolve) => {
        window.addEventListener('popstate', () => resolve(), { once: true });
      });
      fireEvent.click(within(dialog).getByRole('button', { name: /Discard Edits/i }));
      await asyncPopStatePromise;

      expect(screen.queryByRole('dialog', { name: /Unsaved changes/i })).not.toBeInTheDocument();
      browserView.unmount();
      browserView = null;

      // 2b) BrowserRouter landing on '/': intercept pushState duplicate from synthetic popstate so navigate(-1) pops to '/'
      window.history.pushState(null, '', '/');
      window.history.pushState(null, '', '/editor/new');

      browserView = render(
        <BrowserRouter>
          <CourseProvider>
            <ProgressProvider>
              <Routes>
                <Route path="/editor/new" element={<CourseEditorPage />} />
                <Route path="/" element={<div data-testid="catalog-destination">Catalog</div>} />
              </Routes>
            </ProgressProvider>
          </CourseProvider>
        </BrowserRouter>
      );

      fireEvent.change(screen.getByLabelText(/Course Title/i), {
        target: { value: 'BrowserRouter PopState Exit To Root' },
      });

      const pushStateSpy = vi.spyOn(window.history, 'pushState').mockImplementation(() => {});
      fireEvent(window, new PopStateEvent('popstate'));
      expect(pushStateSpy).toHaveBeenCalledTimes(1);
      pushStateSpy.mockRestore();

      const dialogToRoot = screen.getByRole('dialog', { name: /Unsaved changes/i });
      fireEvent.click(within(dialogToRoot).getByRole('button', { name: /Discard Edits/i }));

      expect(await screen.findByTestId('catalog-destination')).toBeInTheDocument();
      await new Promise((resolve) => setTimeout(resolve, 40));

      expect(screen.getByTestId('catalog-destination')).toBeInTheDocument();
      expect(window.location.pathname).toBe('/');
      expect(screen.queryByRole('dialog', { name: /Unsaved changes/i })).not.toBeInTheDocument();
    } finally {
      browserView?.unmount();
      window.history.replaceState(null, '', originalUrl);
    }
  });

  it('stages .course.zip archives in ImportCourseDialog, skips 50 MB JSON guard on ZIP selection, clears back to textarea, and imports files', async () => {
    renderEditor('/editor/new');

    fireEvent.click(screen.getByRole('button', { name: /Import Course/i }));
    const importDialog = await screen.findByRole(
      'dialog',
      { name: /Import Course/i },
      { timeout: 5000 }
    );
    const importSubmitBtn = within(importDialog).getByRole('button', { name: 'Import Course' });
    expect(importSubmitBtn).toBeDisabled();
    const fileInput = within(importDialog).getByLabelText('Upload course file');

    // 1. A > 50 MB .course.zip is allowed to stage (not blocked by the 50 MB JSON guard),
    // hides the textarea, shows Loaded: <name> (<size>) with purple icon, and replaces Browse File with Remove file
    const largeZipFile = new File(['PK'], 'big-video-course.course.zip', {
      type: 'application/zip',
    });
    Object.defineProperty(largeZipFile, 'size', { value: MAX_IMPORT_FILE_BYTES + 1024 });
    fireEvent.change(fileInput, { target: { files: [largeZipFile] } });

    await waitFor(() => {
      expect(within(importDialog).getByText(/Loaded:\s*big-video-course\.course\.zip/)).toBeInTheDocument();
    });
    expect(within(importDialog).getByText(/\(50 MB\)/)).toBeInTheDocument();
    expect(within(importDialog).queryByLabelText(/^Course JSON$/i)).not.toBeInTheDocument();
    expect(within(importDialog).queryByText(/Browse File/i)).not.toBeInTheDocument();
    expect(within(importDialog).getByRole('button', { name: /^Remove file$/i })).toBeInTheDocument();
    expect(importDialog.querySelector('.text-\\[var\\(--accent-purple\\)\\]')).not.toBeNull();
    expect(importSubmitBtn).toBeEnabled();
    expect(within(importDialog).queryByRole('alert')).not.toBeInTheDocument();

    // 2. Clicking Remove file restores Browse File and the Course JSON textarea, and disables Import Course
    fireEvent.click(within(importDialog).getByRole('button', { name: /^Remove file$/i }));
    expect(within(importDialog).getByLabelText(/^Course JSON$/i)).toBeInTheDocument();
    expect(within(importDialog).getByText(/Browse File/i)).toBeInTheDocument();
    expect(within(importDialog).queryByText(/Loaded:\s*big-video-course\.course\.zip/)).not.toBeInTheDocument();
    expect(importSubmitBtn).toBeDisabled();

    // 3. Stage a real .course.zip and import it
    const zipEnvelope = {
      ...EXAMPLE_COURSE_EXPORT,
      version: 2 as const,
      course: {
        ...EXAMPLE_COURSE_EXPORT.course,
        slug: 'zip101-staged-course',
        code: 'ZIP101',
        title: 'Staged ZIP Course',
        chapters: [
          {
            ...EXAMPLE_COURSE_EXPORT.course.chapters[0],
            resources: [
              {
                title: 'Lecture Notes',
                kind: 'document' as const,
                file: {
                  id: 'zip101-file-12345678',
                  name: 'notes.txt',
                  mimeType: 'text/plain',
                  sizeBytes: 12,
                },
              },
            ],
          },
        ],
      },
      attachments: [
        {
          id: 'zip101-file-12345678',
          name: 'notes.txt',
          mimeType: 'text/plain',
          sizeBytes: 12,
          path: 'files/zip101-file-12345678-notes.txt',
        },
      ],
    };
    const zipBlob = await createCourseZipBlob(JSON.stringify(zipEnvelope), [
      {
        path: 'files/zip101-file-12345678-notes.txt',
        blob: new Blob(['Hello ZIP!'], { type: 'text/plain' }),
      },
    ]);
    const realZipFile = new File([zipBlob], 'zip101-staged-course.course.zip', {
      type: 'application/zip',
    });

    fireEvent.change(within(importDialog).getByLabelText('Upload course file'), {
      target: { files: [realZipFile] },
    });
    await waitFor(() => {
      expect(within(importDialog).getByText(/Loaded:\s*zip101-staged-course\.course\.zip/)).toBeInTheDocument();
    });
    expect(within(importDialog).queryByLabelText(/^Course JSON$/i)).not.toBeInTheDocument();

    fireEvent.click(within(importDialog).getByRole('button', { name: 'Import Course' }));
    await waitFor(() => {
      expect(screen.queryByRole('dialog', { name: /Import Course/i })).not.toBeInTheDocument();
    });

    expect(screen.getByLabelText(/Course Code/i)).toHaveValue('ZIP101');
    const storedIds = await listFileIds();
    expect(storedIds.length).toBeGreaterThanOrEqual(1);
    const restored = await getFile(storedIds[0]);
    expect(restored?.name).toBe('notes.txt');
  });

  it('exits cleanly on Discard Edits and Save & Leave under BrowserRouter basename="/Courser" without duplicate basename 404', () => {
    const originalUrl =
      `${window.location.pathname}${window.location.search}${window.location.hash}` || '/';
    const slug = 'guide101-quick-start';
    const editPath = `/Courser/course/${slug}/edit`;

    function CourseDestination() {
      const params = useParams();
      const saved = loadCoursesCatalog().find((c) => c.slug === params.slug);
      return (
        <div data-testid="course-view-destination">
          <span data-testid="dest-slug">{params.slug}</span>
          <span data-testid="dest-title">{saved?.title ?? ''}</span>
        </div>
      );
    }

    function renderBasenameEditor() {
      return render(
        <BrowserRouter basename="/Courser">
          <CourseProvider>
            <ProgressProvider>
              <NavigationGuardProvider>
                <nav aria-label="Test links">
                  <Link to="/">Catalog Nav Link</Link>
                  <Link to={`/course/${slug}/edit`}>Same Editor Link</Link>
                </nav>
                <Routes>
                  <Route path="/course/:slug/edit" element={<CourseEditorPage />} />
                  <Route path="/course/:slug" element={<CourseDestination />} />
                  <Route path="/" element={<div data-testid="catalog-destination">Catalog</div>} />
                  <Route path="*" element={<NotFoundPage />} />
                </Routes>
              </NavigationGuardProvider>
            </ProgressProvider>
          </CourseProvider>
        </BrowserRouter>
      );
    }

    try {
      // 1) Discard Edits from in-page Back link returns to /Courser/course/<slug> without duplicate /Courser/ or 404
      localStorage.clear();
      window.history.replaceState(null, '', editPath);
      const discardView = renderBasenameEditor();
      const originalTitle = (screen.getByLabelText(/Course Title/i) as HTMLInputElement).value;

      fireEvent.change(screen.getByLabelText(/Course Title/i), {
        target: { value: 'Discarded Basename Edit' },
      });
      fireEvent.click(screen.getByRole('link', { name: /Back to /i }));
      const discardDialog = screen.getByRole('dialog', { name: /Unsaved changes/i });
      fireEvent.click(within(discardDialog).getByRole('button', { name: /Discard Edits/i }));

      expect(screen.getByTestId('course-view-destination')).toBeInTheDocument();
      expect(screen.queryByText(/404 — Page Not Found/i)).not.toBeInTheDocument();
      expect(window.location.pathname).toBe(`/Courser/course/${slug}`);
      expect(screen.getByTestId('dest-title')).toHaveTextContent(originalTitle);
      expect(
        loadCoursesCatalog().find((c) => c.slug === slug)?.title
      ).toBe(originalTitle);
      discardView.unmount();

      // 2) Save & Leave from in-page Back link persists edits and returns to /Courser/course/<slug>
      localStorage.clear();
      window.history.replaceState(null, '', editPath);
      const saveView = renderBasenameEditor();

      fireEvent.change(screen.getByLabelText(/Course Title/i), {
        target: { value: 'Saved Basename Edit' },
      });
      fireEvent.click(screen.getByRole('link', { name: /Back to /i }));
      const saveDialog = screen.getByRole('dialog', { name: /Unsaved changes/i });
      fireEvent.click(within(saveDialog).getByRole('button', { name: /Save and leave/i }));

      expect(screen.getByTestId('course-view-destination')).toBeInTheDocument();
      expect(screen.queryByText(/404 — Page Not Found/i)).not.toBeInTheDocument();
      expect(window.location.pathname).toBe(`/Courser/course/${slug}`);
      expect(screen.getByTestId('dest-title')).toHaveTextContent('Saved Basename Edit');
      expect(
        loadCoursesCatalog().find((c) => c.slug === slug)?.title
      ).toBe('Saved Basename Edit');
      saveView.unmount();

      // 3) Save & Leave after renaming slug navigates to /Courser/course/<new-slug> and persists
      localStorage.clear();
      window.history.replaceState(null, '', editPath);
      const renameView = renderBasenameEditor();
      const newSlug = 'guide101-renamed-basename';

      fireEvent.change(screen.getByLabelText(/URL Slug/i), {
        target: { value: newSlug },
      });
      fireEvent.change(screen.getByLabelText(/Course Title/i), {
        target: { value: 'Renamed Basename Course' },
      });
      fireEvent.click(screen.getByRole('link', { name: /Back to /i }));
      const renameDialog = screen.getByRole('dialog', { name: /Unsaved changes/i });
      fireEvent.click(within(renameDialog).getByRole('button', { name: /Save and leave/i }));

      expect(screen.getByTestId('course-view-destination')).toBeInTheDocument();
      expect(screen.queryByText(/404 — Page Not Found/i)).not.toBeInTheDocument();
      expect(window.location.pathname).toBe(`/Courser/course/${newSlug}`);
      expect(screen.getByTestId('dest-slug')).toHaveTextContent(newSlug);
      expect(
        loadCoursesCatalog().find((c) => c.slug === newSlug)?.title
      ).toBe('Renamed Basename Course');
      renameView.unmount();

      // 4) Discard Edits from root catalog link (<Link to="/">) navigates to /Courser without duplicating basename
      localStorage.clear();
      window.history.replaceState(null, '', editPath);
      const rootLinkView = renderBasenameEditor();

      fireEvent.change(screen.getByLabelText(/Course Title/i), {
        target: { value: 'Dirty For Root Link' },
      });
      fireEvent.click(screen.getByRole('link', { name: 'Catalog Nav Link' }));
      const rootDialog = screen.getByRole('dialog', { name: /Unsaved changes/i });
      fireEvent.click(within(rootDialog).getByRole('button', { name: /Discard Edits/i }));

      expect(screen.getByTestId('catalog-destination')).toBeInTheDocument();
      expect(screen.queryByText(/404 — Page Not Found/i)).not.toBeInTheDocument();
      expect(
        window.location.pathname === '/Courser' || window.location.pathname === '/Courser/'
      ).toBe(true);
      rootLinkView.unmount();

      // 5) Clicking an anchor pointing to current editor pathname while dirty does not open UnsavedChangesDialog
      localStorage.clear();
      window.history.replaceState(null, '', editPath);
      const samePathView = renderBasenameEditor();

      fireEvent.change(screen.getByLabelText(/Course Title/i), {
        target: { value: 'Dirty Same Path Check' },
      });
      fireEvent.click(screen.getByRole('link', { name: 'Same Editor Link' }));
      expect(screen.queryByRole('dialog', { name: /Unsaved changes/i })).not.toBeInTheDocument();
      samePathView.unmount();
    } finally {
      window.history.replaceState(null, '', originalUrl);
    }
  });

  it('orders MaterialRow & CustomFieldsEditor DOM for logical Tab traversal and uses compact mobile gaps & single-line UnsavedChangesDialog', () => {
    renderEditor('/editor/new');

    // 1. EditorCardHeader compact mobile gap + compact delete hit target
    const chHeader = document.querySelector('[data-sticky-header="chapter"]') as HTMLElement;
    const deleteChBtn = within(chHeader).getByRole('button', { name: 'Delete chapter' });
    expect(deleteChBtn.parentElement).toHaveClass('max-sm:gap-1.5');
    expect(deleteChBtn).toHaveClass('max-sm:after:h-[44px]', 'max-sm:after:-inset-x-0.5');

    // 2. MaterialRow logical DOM/Tab order: Kind < Title < Link/Upload < URL < Pin < Move Up < Move Down < Delete
    const lessonCard = document.querySelector('[data-edit-lesson]') as HTMLElement;
    const lessonScope = within(lessonCard);
    fireEvent.click(lessonScope.getByRole('button', { name: /Add Material/i }));

    const kindSelect = lessonScope.getByLabelText('Resource kind');
    const matTitle = lessonScope.getByLabelText('Material title');
    const sourceRow = lessonScope.getByTestId('material-source-row');
    const linkBtn = within(sourceRow).getByRole('button', { name: 'Link' });
    const matUrl = within(sourceRow).getByLabelText('Material URL');
    const pinBtn = lessonScope.getByRole('button', { name: 'Pin as recommended' });
    const moveUpMatBtn = lessonScope.getByRole('button', { name: 'Move material up' });
    const moveDownMatBtn = lessonScope.getByRole('button', { name: 'Move material down' });
    const removeMatBtn = lessonScope.getByRole('button', { name: 'Remove material' });

    expect(removeMatBtn.parentElement).toHaveClass('max-sm:gap-1.5');
    const matOrder = [
      kindSelect,
      matTitle,
      linkBtn,
      matUrl,
      pinBtn,
      moveUpMatBtn,
      moveDownMatBtn,
      removeMatBtn,
    ];
    for (let i = 0; i < matOrder.length - 1; i += 1) {
      expect(
        Boolean(matOrder[i].compareDocumentPosition(matOrder[i + 1]) & Node.DOCUMENT_POSITION_FOLLOWING)
      ).toBe(true);
    }

    // 3. CustomFieldsEditor logical DOM/Tab order: Type < Label < Value < Move Up < Move Down < Remove
    const stickyBar = screen.getByTestId('editor-sticky-bar');
    fireEvent.click(within(stickyBar).getByRole('button', { name: /^Add$/i }));
    fireEvent.click(screen.getByRole('menuitem', { name: /Add Supplement/i }));
    const supCard = document.querySelector('[data-edit-supplement]') as HTMLElement;
    const supScope = within(supCard);
    fireEvent.click(supScope.getByRole('button', { name: /Add Field/i }));

    const fieldOrder = [
      supScope.getByLabelText('Custom field 1 type'),
      supScope.getByLabelText('Custom field 1 label'),
      supScope.getByLabelText('Custom field 1 value'),
      supScope.getByRole('button', { name: 'Move custom field 1 up' }),
      supScope.getByRole('button', { name: 'Move custom field 1 down' }),
      supScope.getByRole('button', { name: 'Remove custom field 1' }),
    ];
    for (let i = 0; i < fieldOrder.length - 1; i += 1) {
      expect(
        Boolean(
          fieldOrder[i].compareDocumentPosition(fieldOrder[i + 1]) & Node.DOCUMENT_POSITION_FOLLOWING
        )
      ).toBe(true);
    }

    // 4. UnsavedChangesDialog mobile single-line responsive classes
    fireEvent.click(screen.getByRole('link', { name: /All Courses/i }));
    const dialog = screen.getByRole('dialog', { name: 'Unsaved changes' });
    expect(dialog).toHaveClass('p-4', 'sm:p-6');

    const keepBtn = within(dialog).getByRole('button', { name: 'Keep Editing' });
    const discardBtn = within(dialog).getByRole('button', { name: 'Discard Edits' });
    const saveBtn = within(dialog).getByRole('button', { name: /Save and leave/i });
    expect(keepBtn.parentElement).toHaveClass('gap-1.5', 'sm:gap-2');
    expect(keepBtn).toBeInTheDocument();
    expect(discardBtn).toBeInTheDocument();
    expect(saveBtn).toHaveTextContent('Save & Leave');
    expect(saveBtn.querySelector('svg')?.getAttribute('class')).toContain('hidden');
    expect(saveBtn.querySelector('svg')?.getAttribute('class')).toContain('sm:inline-block');
    expect(within(dialog).getByText(/&\s*Leave/)).toHaveClass('hidden', 'sm:inline');
  });
});
