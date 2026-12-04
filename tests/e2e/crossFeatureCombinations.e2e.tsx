import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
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
import { buildZipAttachmentPath, createCourseZipBlob } from '@/lib/courseZip';
import {
  buildValidCourseExportPayload,
  buildValidProgressBackupPayload,
} from './helpers/fixtures';

async function completeDemo201Exam(scope: HTMLElement): Promise<void> {
  const startBtn = await within(scope).findByRole(
    'button',
    { name: /Start Exam/i },
    { timeout: 5000 }
  );
  fireEvent.click(startBtn);

  // Q1 (MCQ): correct index 1
  const q1Radios = await within(scope).findAllByRole('radio');
  fireEvent.click(q1Radios[1]);
  fireEvent.click(within(scope).getByRole('button', { name: /Next/i }));

  // Q2 (multi-select): correct indices [0, 1, 3]
  const q2Checkboxes = await within(scope).findAllByRole('checkbox');
  fireEvent.click(q2Checkboxes[0]);
  fireEvent.click(q2Checkboxes[1]);
  fireEvent.click(q2Checkboxes[3]);
  fireEvent.click(within(scope).getByRole('button', { name: /Next/i }));

  // Q3 (true-false): correct index 0 (True)
  const q3Radios = await within(scope).findAllByRole('radio');
  fireEvent.click(q3Radios[0]);
  fireEvent.click(within(scope).getByRole('button', { name: /Next/i }));

  // Q4 (short-answer): accepted '2'
  const answerInput = await within(scope).findByLabelText('Your answer');
  fireEvent.change(answerInput, { target: { value: '2' } });

  fireEvent.click(within(scope).getByRole('button', { name: /Review & Submit/i }));
  fireEvent.click(await within(scope).findByRole('button', { name: /Submit Exam/i }));

  await within(scope).findByText('Question Review');
  expect(within(scope).getByText('Passed')).toBeInTheDocument();
  expect(within(scope).getByText(/Score: 6 \/ 6 pts/i)).toBeInTheDocument();
  fireEvent.click(within(scope).getByRole('button', { name: /^Close$/i }));
}

async function findLeavingAppDialog(container: HTMLElement): Promise<HTMLElement> {
  let found: HTMLElement | undefined;
  await waitFor(() => {
    const dialogs = within(container).queryAllByRole('dialog');
    found = dialogs.find((d) =>
      Boolean(within(d).queryByRole('button', { name: /Open in new tab/i }))
    );
    expect(found).toBeDefined();
  });
  return found!;
}

describe('Tier 3: Cross-Feature Pairwise Combinations', () => {
  let mocks: BrowserMocksHandle;

  beforeEach(async () => {
    await resetBrowserState();
    mocks = installBrowserMocks();
  });

  afterEach(async () => {
    mocks.restore();
    await resetBrowserState();
  });

  it('1. Editor rename/rekey remaps progress & assessment scores AND syncs second mounted <App /> via StorageEvent', async () => {
    const viewA = renderApp('/course/demo201-feature-showcase');
    const viewB = renderApp('/');

    const scopeA = within(viewA.container);
    const scopeB = within(viewB.container);

    // Wait for both views to load
    await scopeA.findByText('Feature Showcase: Sample Course', {}, { timeout: 5000 });
    await scopeB.findByText('DEMO201');

    // Mark Ch1 L1 Done via Shift+Click on tree node
    const l1Node = viewA.container.querySelector(
      'g[data-node-id="demo201-ch1-l1-course-overview-tree-structure"]'
    ) as SVGGElement;
    expect(l1Node).not.toBeNull();
    fireEvent.click(l1Node, { shiftKey: true });
    await waitFor(() => {
      expect(l1Node.getAttribute('data-status')).toBe('done');
    });

    // Open Ch2 L1 drawer, pass the exam, and mark lesson Learning
    const l2Node = viewA.container.querySelector(
      'g[data-node-id="demo201-ch2-l1-asymptotic-notation-recurrences"]'
    ) as SVGGElement;
    expect(l2Node).not.toBeNull();
    fireEvent.click(l2Node);

    const examBtn = await scopeA.findByRole('button', {
      name: /Interactive Quiz: Asymptotics & Master Theorem/i,
    });
    fireEvent.click(examBtn);
    await completeDemo201Exam(viewA.container);

    expect(await scopeA.findByText('Best: 100%')).toBeInTheDocument();

    const drawer = scopeA.getByRole('dialog');
    const learningBtn = within(drawer).getByRole('button', { name: /^Learning$/i });
    fireEvent.click(learningBtn);
    expect(learningBtn).toHaveAttribute('aria-pressed', 'true');

    fireEvent.click(scopeA.getByRole('button', { name: 'Close lesson drawer' }));

    // Navigate to editor for DEMO201
    fireEvent.click(scopeA.getByRole('link', { name: 'Edit Course' }));
    const codeInput = (await scopeA.findByLabelText(
      /Course Code/i,
      {},
      { timeout: 5000 }
    )) as HTMLInputElement;
    fireEvent.change(codeInput, { target: { value: 'ALG301' } });

    // Expand Chapter 1 & Lesson 1 and rename Lesson 1
    fireEvent.click(scopeA.getByRole('button', { name: /Expand Chapter 1/i }));
    fireEvent.click(scopeA.getByRole('button', { name: /Expand lesson Ch1 \/ L1/i }));
    const ch1El = viewA.container.querySelector('[data-edit-chapter]') as HTMLElement;
    const ch1Lesson1El = ch1El.querySelector('[data-edit-lesson]') as HTMLElement;
    fireEvent.change(within(ch1Lesson1El).getByLabelText('Sub-Lesson Title'), {
      target: { value: 'Course Overview & Rekeyed Structure' },
    });

    // Expand Chapter 2 & Lesson 1 and rename Lesson 1
    fireEvent.click(scopeA.getByRole('button', { name: /Expand Chapter 2/i }));
    fireEvent.click(scopeA.getByRole('button', { name: /Expand lesson Ch2 \/ L1/i }));
    const allChapters = viewA.container.querySelectorAll('[data-edit-chapter]');
    const ch2Lesson1El = allChapters[1].querySelector('[data-edit-lesson]') as HTMLElement;
    fireEvent.change(within(ch2Lesson1El).getByLabelText('Sub-Lesson Title'), {
      target: { value: 'Asymptotic Analysis & Master Theorem' },
    });

    fireEvent.click(scopeA.getByRole('button', { name: 'Save Course' }));

    // Verify rekeyed IDs and preserved progress + Best: 100% in View A
    await scopeA.findByText('ALG301');
    const rekeyedDoneNode = await waitFor(() => {
      const node = viewA.container.querySelector(
        'g[data-node-kind="lesson"][aria-label*="Course Overview & Rekeyed Structure"]'
      );
      expect(node).not.toBeNull();
      return node as SVGGElement;
    });
    expect(rekeyedDoneNode.getAttribute('data-node-id')).toMatch(/^alg301-ch1-l1-/);
    expect(rekeyedDoneNode.getAttribute('data-status')).toBe('done');

    const rekeyedExamLessonNode = viewA.container.querySelector(
      'g[data-node-kind="lesson"][aria-label*="Asymptotic Analysis & Master Theorem"]'
    ) as SVGGElement;
    expect(rekeyedExamLessonNode.getAttribute('data-node-id')).toMatch(/^alg301-ch2-l1-/);
    expect(rekeyedExamLessonNode.getAttribute('data-status')).toBe('learning');

    fireEvent.click(rekeyedExamLessonNode);
    expect(await scopeA.findByText('Best: 100%')).toBeInTheDocument();

    // Dispatch cross-tab StorageEvent on catalog key and verify View B updates live
    window.dispatchEvent(
      new StorageEvent('storage', {
        key: STORAGE_KEYS.catalog,
        storageArea: window.localStorage,
        newValue: window.localStorage.getItem(STORAGE_KEYS.catalog),
      })
    );

    expect(await scopeB.findByText('ALG301')).toBeInTheDocument();
    expect(scopeB.queryByText('DEMO201')).not.toBeInTheDocument();
  }, 15_000);

  it('2. Dark mode + CourseTreeCanvas statuses + SVG export ([DES-020]) scopes .node-label font, includes width/height, dark & status styles', async () => {
    const { container } = renderApp('/course/demo201-feature-showcase');
    await screen.findByText('Feature Showcase: Sample Course', {}, { timeout: 5000 });

    // Switch theme: System (light) -> Light -> Dark
    fireEvent.click(screen.getByRole('button', { name: /Theme: System/i }));
    fireEvent.click(screen.getByRole('button', { name: /Theme: Light/i }));
    expect(screen.getByRole('button', { name: /Theme: Dark/i })).toBeInTheDocument();
    expect(document.documentElement.classList.contains('dark')).toBe(true);

    // Mark Done (Shift+Click on L1)
    const l1 = container.querySelector(
      'g[data-node-id="demo201-ch1-l1-course-overview-tree-structure"]'
    ) as SVGGElement;
    fireEvent.click(l1, { shiftKey: true });

    // Mark Learning (contextmenu on L2 -> Learning)
    const l2 = container.querySelector(
      'g[data-node-id="demo201-ch1-l2-left-branch-placement-example"]'
    ) as SVGGElement;
    fireEvent.contextMenu(l2);
    const pillLearning = await screen.findByRole('menuitem', { name: /Learning/i });
    fireEvent.click(pillLearning);

    // Mark Skipped (contextmenu on L3 -> Skip)
    const l3 = container.querySelector(
      'g[data-node-id="demo201-ch1-l3-right-branch-placement-example"]'
    ) as SVGGElement;
    fireEvent.contextMenu(l3);
    const pillSkip = await screen.findByRole('menuitem', { name: /Skip/i });
    fireEvent.click(pillSkip);

    await waitFor(() => {
      expect(l1.getAttribute('data-status')).toBe('done');
      expect(l2.getAttribute('data-status')).toBe('learning');
      expect(l3.getAttribute('data-status')).toBe('skipped');
    });

    const blobCountBefore = mocks.createdBlobs.length;
    fireEvent.click(screen.getByRole('button', { name: 'Download SVG' }));

    await waitFor(() => {
      expect(mocks.createdBlobs.length).toBeGreaterThan(blobCountBefore);
    });

    const svgBlob = [...mocks.createdBlobs]
      .reverse()
      .find((b) => b.type.includes('image/svg+xml'));
    expect(svgBlob).toBeDefined();
    expect(
      mocks.anchorClicks.some((c) => c.download === 'demo201-feature-showcase-tree.svg')
    ).toBe(true);

    const svgText = await svgBlob!.readText();

    // [DES-020]: explicit width/height on root <svg>
    const rootSvgMatch = /<svg\b[^>]*>/i.exec(svgText);
    expect(rootSvgMatch).not.toBeNull();
    expect(rootSvgMatch![0]).toMatch(/\bwidth="\d+(?:\.\d+)?"/);
    expect(rootSvgMatch![0]).toMatch(/\bheight="\d+(?:\.\d+)?"/);

    // [DES-020]: font-family scoped to .node-label, not blanket `text { font-family ... }`
    expect(svgText).toMatch(/\.node-label\s*\{[^}]*font-family\s*:/i);
    expect(svgText).not.toMatch(/(?:^|[\s}])text\s*\{\s*font-family\s*:/im);

    // Status rules & node classes/badges present
    expect(svgText).toContain('g.node-done');
    expect(svgText).toContain('g.node-learning');
    expect(svgText).toContain('g.node-skipped');
    expect(svgText).toContain('data-status-badge="done"');
    expect(svgText).toContain('data-status-badge="learning"');
    expect(svgText).toContain('data-status-badge="skipped"');

    // Dark-theme styling reflected in exported SVG (not light-only #000000 stroke)
    expect(svgText).not.toContain('--svg-node-stroke: #000000');
    expect(svgText).toMatch(/(#cbd5e1|#a78bfa|#f5cf6b|#0b0f17|#121926|#1b2436)/i);
  });

  it('3. Course import (uploaded PDF + assessment image) + [SEC-003]/[SEC-008] viewer/runner + delete & IDB GC', async () => {
    const pdfContent = '%PDF-1.4\n1 0 obj\n<< /Type /Catalog >>\nendobj\n';
    const pngBytes = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10, 0, 0, 0, 13]);
    const pdfId = 'imp301-file-pdf00001';
    const imgId = 'imp301-file-img00002';

    const payload = buildValidCourseExportPayload({
      code: 'IMP301',
      slug: 'imp301-visual-course',
      title: 'Imported Visual & PDF Course',
      supplements: [],
      chapters: [
        {
          id: 'imp301-ch1-media',
          order: 1,
          title: '1. Media & Assessment',
          description: 'Exercises imported PDF and assessment header images.',
          lessons: [
            {
              id: 'imp301-ch1-l1-assets',
              title: 'Imported Assets Lesson',
              summary: 'Contains an uploaded PDF and an exam with uploaded & external images.',
              side: 'left',
              resources: [
                {
                  title: 'Imported Lecture Slides',
                  kind: 'slides',
                  file: {
                    id: pdfId,
                    name: 'lecture-01.pdf',
                    mimeType: 'application/pdf',
                    sizeBytes: pdfContent.length,
                  },
                },
                {
                  title: 'Imported Visual Exam',
                  kind: 'exam',
                  assessment: {
                    mode: 'exam',
                    passingScorePercent: 50,
                    questions: [
                      {
                        id: 'imp-q1',
                        type: 'mcq',
                        header: {
                          text: 'Inspect uploaded diagram.',
                          imageFile: {
                            id: imgId,
                            name: 'diagram.png',
                            mimeType: 'image/png',
                            sizeBytes: pngBytes.byteLength,
                          },
                        },
                        options: ['Option A', 'Option B'],
                        correctIndices: [0],
                        points: 1,
                      },
                      {
                        id: 'imp-q2',
                        type: 'mcq',
                        header: {
                          text: 'Inspect external diagram.',
                          imageUrl: 'https://cdn.example.org/diagram.png',
                        },
                        options: ['Yes', 'No'],
                        correctIndices: [0],
                        points: 1,
                      },
                    ],
                  },
                },
              ],
            },
          ],
        },
      ],
      attachments: [
        {
          id: pdfId,
          name: 'lecture-01.pdf',
          mimeType: 'application/pdf',
          sizeBytes: pdfContent.length,
          path: buildZipAttachmentPath(pdfId, 'lecture-01.pdf'),
        },
        {
          id: imgId,
          name: 'diagram.png',
          mimeType: 'image/png',
          sizeBytes: pngBytes.byteLength,
          path: buildZipAttachmentPath(imgId, 'diagram.png'),
        },
      ],
    });

    const zipBlob = await createCourseZipBlob(JSON.stringify(payload), [
      {
        path: buildZipAttachmentPath(pdfId, 'lecture-01.pdf'),
        blob: new Blob([pdfContent], { type: 'application/pdf' }),
      },
      {
        path: buildZipAttachmentPath(imgId, 'diagram.png'),
        blob: new Blob([new Uint8Array(pngBytes)], { type: 'image/png' }),
      },
    ]);
    const zipFile = new File([zipBlob], 'e2e401-imported-assets.course.zip', {
      type: 'application/zip',
    });

    renderApp('/editor/new');

    const importOpenBtn = await screen.findByRole(
      'button',
      { name: /Import Course/i },
      { timeout: 5000 }
    );
    fireEvent.click(importOpenBtn);

    const dialog = await screen.findByRole(
      'dialog',
      { name: 'Import Course' },
      { timeout: 5000 }
    );
    fireEvent.change(within(dialog).getByLabelText('Upload course file'), {
      target: { files: [zipFile] },
    });
    await waitFor(() => {
      expect(
        within(dialog).getByText(/Loaded:\s*e2e401-imported-assets\.course\.zip/)
      ).toBeInTheDocument();
    });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Import Course' }));

    await screen.findByText('Imported — review and click Save');
    fireEvent.click(screen.getByRole('button', { name: 'Save Course' }));

    await screen.findByText('Imported Visual & PDF Course', {}, { timeout: 5000 });

    const storedAfterSave = await readIdbFileRecords();
    expect(storedAfterSave).toHaveLength(2);
    expect(storedAfterSave.map((r) => r.name).sort()).toEqual(['diagram.png', 'lecture-01.pdf']);

    // Open Lesson drawer
    const lessonNode = document.querySelector(
      'g[data-node-kind="lesson"][aria-label*="Imported Assets Lesson"]'
    ) as SVGGElement;
    expect(lessonNode).not.toBeNull();
    fireEvent.click(lessonNode);

    // Open uploaded PDF -> check [SEC-003] sandbox + forced application/pdf blob + toolbar fallback
    fireEvent.click(await screen.findByRole('button', { name: /Imported Lecture Slides/i }));
    const pdfDialog = await screen.findByRole(
      'dialog',
      { name: /Imported Lecture Slides/i },
      { timeout: 5000 }
    );
    const pdfIframe = await within(pdfDialog).findByTitle('Imported Lecture Slides');
    expect(pdfIframe.tagName).toBe('IFRAME');
    expect(pdfIframe).toHaveAttribute('sandbox');
    const sandboxAttr = pdfIframe.getAttribute('sandbox') ?? '';
    expect(sandboxAttr.includes('allow-scripts') && sandboxAttr.includes('allow-same-origin')).toBe(
      false
    );
    expect(mocks.createdBlobs.some((b) => b.type === 'application/pdf')).toBe(true);
    expect(within(pdfDialog).getByRole('link', { name: /Open in new tab/i })).toBeInTheDocument();
    expect(within(pdfDialog).getByRole('button', { name: 'Download' })).toBeInTheDocument();

    fireEvent.click(within(pdfDialog).getByRole('button', { name: 'Close viewer' }));

    // Open Assessment -> verify uploaded image + external image referrerPolicy="no-referrer" ([SEC-008])
    fireEvent.click(screen.getByRole('button', { name: /Imported Visual Exam/i }));
    fireEvent.click(await screen.findByRole('button', { name: /Start Exam/i }, { timeout: 5000 }));

    const uploadedImg = await screen.findByAltText('diagram.png');
    expect(uploadedImg.getAttribute('src')).toMatch(/^blob:/);

    fireEvent.click(screen.getByRole('button', { name: /Next/i }));
    const externalImg = await screen.findByAltText('Question illustration');
    expect(externalImg).toHaveAttribute('src', 'https://cdn.example.org/diagram.png');
    expect(externalImg).toHaveAttribute('referrerpolicy', 'no-referrer');

    fireEvent.click(screen.getByRole('button', { name: 'Close assessment' }));
    const leaveDialog = await screen.findByRole('dialog', { name: 'Leave assessment?' });
    fireEvent.click(within(leaveDialog).getByRole('button', { name: 'Leave Assessment' }));
    await waitFor(() => {
      expect(
        screen.queryByRole('dialog', { name: /Imported Visual Exam/i })
      ).not.toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: 'Close lesson drawer' }));

    // Delete course & remount '/' -> verify IDB GC cleans all orphaned files
    fireEvent.click(screen.getByRole('button', { name: 'Delete Course' }));
    const deleteConfirmDialog = await screen.findByRole('dialog', {
      name: /Delete IMP301/i,
    });
    fireEvent.click(within(deleteConfirmDialog).getByRole('button', { name: 'Delete Course' }));

    await screen.findByRole('heading', { level: 1, name: /Courser/i });

    cleanup();
    renderApp('/');
    await screen.findByRole('heading', { level: 1, name: /Courser/i });

    await waitFor(async () => {
      const remainingFiles = await readIdbFileRecords();
      expect(remainingFiles).toEqual([]);
    });
  });

  it('4. SearchModal (Ctrl+K) + Dirty Editor Guard ("Save & Leave") -> lands in GUIDE101 with deep-linked drawer open', async () => {
    renderApp('/course/demo201-feature-showcase/edit');

    const titleInput = (await screen.findByLabelText(
      /Course Title/i,
      {},
      { timeout: 5000 }
    )) as HTMLInputElement;
    fireEvent.change(titleInput, { target: { value: 'Feature Showcase: Dirty Save Title' } });

    // Open SearchModal via Ctrl+K
    fireEvent.keyDown(window, { key: 'k', ctrlKey: true });
    const searchDialog = await screen.findByRole('dialog', {
      name: 'Search courses, chapters, and lessons',
    });

    const searchInput = within(searchDialog).getByPlaceholderText(/Search courses/i);
    fireEvent.change(searchInput, { target: { value: 'Searching with Ctrl+K' } });

    const lessonResult = await within(searchDialog).findByRole('button', {
      name: /Searching with Ctrl\+K/i,
    });
    fireEvent.click(lessonResult);

    // Dirty editor guard intercepts
    const unsavedDialog = await screen.findByRole('dialog', { name: 'Unsaved changes' });
    fireEvent.click(within(unsavedDialog).getByRole('button', { name: /Save and leave/i }));

    // Lands in GUIDE101 with target lesson drawer open
    const drawer = await screen.findByRole(
      'dialog',
      { name: 'Searching with Ctrl+K' },
      { timeout: 5000 }
    );
    expect(within(drawer).getByText('GUIDE101')).toBeInTheDocument();
    expect(within(drawer).getByTestId('lesson-position-tag')).toHaveTextContent('Ch1 / L2');

    // Verify DEMO201 edits were persisted
    const storedCatalog = window.localStorage.getItem(STORAGE_KEYS.catalog);
    expect(storedCatalog).not.toBeNull();
    expect(storedCatalog).toContain('Feature Showcase: Dirty Save Title');
  });

  it('5. All 4 supplement placements (trackable & non-trackable) + ProgressStrip filters maintain Tree/Checklist parity', async () => {
    const course = {
      slug: 'sup401-placements',
      code: 'SUP401',
      title: 'Supplement Placements Parity Course',
      department: 'Computer Science',
      year: 2,
      semester: 1 as const,
      credits: 3,
      description: 'Tests spine, spine child, chapter, and lesson supplements under status filtering.',
      chapters: [
        {
          id: 'sup401-ch1-core',
          order: 1,
          title: '1. Core Chapter',
          description: 'Contains learning lesson, trackable lesson supplement, and info chapter supplement.',
          lessons: [
            {
              id: 'sup401-ch1-l1-alpha',
              title: 'Lesson Alpha',
              summary: 'Will be marked learning.',
              side: 'left' as const,
              resources: [],
              supplements: [
                {
                  id: 'sup401-ch1-l1-s1-lesson-sup-trackable',
                  title: 'Lesson Trackable Sup',
                  summary: 'Lesson child supplement marked done.',
                  side: 'down' as const,
                  resources: [],
                },
              ],
            },
            {
              id: 'sup401-ch1-l2-beta',
              title: 'Lesson Beta',
              summary: 'Remains todo.',
              side: 'right' as const,
              resources: [],
            },
          ],
          supplements: [
            {
              id: 'sup401-ch1-s1-chap-sup-info',
              title: 'Chapter Info Sup',
              summary: 'Informational non-trackable chapter supplement.',
              side: 'right' as const,
              trackable: false,
              resources: [],
            },
          ],
        },
        {
          id: 'sup401-ch2-only-sup',
          order: 2,
          title: '2. Chapter With Done Sup',
          description: 'Only its chapter supplement is marked done.',
          lessons: [
            {
              id: 'sup401-ch2-l1-gamma',
              title: 'Lesson Gamma',
              summary: 'Remains todo.',
              side: 'left' as const,
              resources: [],
            },
          ],
          supplements: [
            {
              id: 'sup401-ch2-s1-chap-sup-trackable',
              title: 'Chapter Trackable Sup',
              summary: 'Trackable chapter supplement marked done.',
              side: 'left' as const,
              resources: [],
            },
          ],
        },
      ],
      supplements: [
        {
          id: 'sup401-s1-spine-parent',
          title: 'Spine Parent Sup',
          summary: 'Spine supplement with done and skipped children.',
          afterChapterOrder: 1,
          resources: [],
          children: [
            {
              id: 'sup401-s1-s1-spine-child-done',
              title: 'Spine Child Done',
              summary: 'Marked done.',
              side: 'left' as const,
              resources: [],
            },
            {
              id: 'sup401-s1-s2-spine-child-skip',
              title: 'Spine Child Skipped',
              summary: 'Marked skipped.',
              side: 'right' as const,
              resources: [],
            },
          ],
        },
        {
          id: 'sup401-s2-spine-leaf-info',
          title: 'Spine Leaf Info',
          summary: 'Non-trackable spine leaf supplement.',
          afterChapterOrder: 2,
          trackable: false,
          resources: [],
        },
      ],
    };

    window.localStorage.setItem(
      STORAGE_KEYS.catalog,
      JSON.stringify({ version: 2, courses: [course] })
    );
    window.localStorage.setItem(
      STORAGE_KEYS.progress,
      JSON.stringify({
        version: 1,
        statuses: {
          'sup401-placements': {
            'sup401-ch1-l1-alpha': 'learning',
            'sup401-ch1-l1-s1-lesson-sup-trackable': 'done',
            'sup401-ch2-s1-chap-sup-trackable': 'done',
            'sup401-s1-s1-spine-child-done': 'done',
            'sup401-s1-s2-spine-child-skip': 'skipped',
          },
        },
        bookmarks: [],
      })
    );

    const { container } = renderApp('/course/sup401-placements');
    await screen.findByText('Supplement Placements Parity Course', {}, { timeout: 5000 });

    const getTreeNode = (id: string) =>
      container.querySelector(`g[data-node-id="${id}"]`) as SVGGElement;

    const clickFilter = (label: 'All' | 'Todo' | 'Learning' | 'Done' | 'Skipped') => {
      fireEvent.click(screen.getAllByRole('button', { name: label })[0]);
    };

    // Spine Parent badge should reflect required count (1 done / 1 required, excluding skipped child)
    expect(getTreeNode('sup401-s1-spine-parent')).toHaveTextContent('1/1');

    // Tree View: Done filter
    clickFilter('Done');
    expect(getTreeNode('sup401-ch1-core').style.opacity).toBe('1');
    expect(getTreeNode('sup401-ch2-only-sup').style.opacity).toBe('1');
    expect(getTreeNode('sup401-s1-spine-parent').style.opacity).toBe('1');
    expect(getTreeNode('sup401-ch1-l1-s1-lesson-sup-trackable').style.opacity).toBe('1');
    expect(getTreeNode('sup401-ch2-s1-chap-sup-trackable').style.opacity).toBe('1');
    expect(getTreeNode('sup401-s1-s1-spine-child-done').style.opacity).toBe('1');
    // Learning, Todo, Skipped, and trackable: false nodes must dim
    expect(getTreeNode('sup401-ch1-l1-alpha').style.opacity).toBe('0.3');
    expect(getTreeNode('sup401-ch1-l2-beta').style.opacity).toBe('0.3');
    expect(getTreeNode('sup401-s1-s2-spine-child-skip').style.opacity).toBe('0.3');
    expect(getTreeNode('sup401-ch1-s1-chap-sup-info').style.opacity).toBe('0.3');
    expect(getTreeNode('sup401-s2-spine-leaf-info').style.opacity).toBe('0.3');

    // Tree View: Learning filter
    clickFilter('Learning');
    expect(getTreeNode('sup401-ch1-core').style.opacity).toBe('1');
    expect(getTreeNode('sup401-ch1-l1-alpha').style.opacity).toBe('1');
    expect(getTreeNode('sup401-ch2-only-sup').style.opacity).toBe('0.3');
    expect(getTreeNode('sup401-s1-spine-parent').style.opacity).toBe('0.3');

    // Tree View: Skipped filter
    clickFilter('Skipped');
    expect(getTreeNode('sup401-s1-spine-parent').style.opacity).toBe('1');
    expect(getTreeNode('sup401-s1-s2-spine-child-skip').style.opacity).toBe('1');
    expect(getTreeNode('sup401-ch1-core').style.opacity).toBe('0.3');
    expect(getTreeNode('sup401-ch2-only-sup').style.opacity).toBe('0.3');

    // Tree View: Todo filter
    clickFilter('Todo');
    expect(getTreeNode('sup401-ch1-core').style.opacity).toBe('1');
    expect(getTreeNode('sup401-ch2-only-sup').style.opacity).toBe('1');
    expect(getTreeNode('sup401-ch1-l2-beta').style.opacity).toBe('1');
    expect(getTreeNode('sup401-ch2-l1-gamma').style.opacity).toBe('1');
    expect(getTreeNode('sup401-s1-spine-parent').style.opacity).toBe('0.3');

    // Switch to Syllabus Checklist and verify parity across filters
    fireEvent.click(screen.getByRole('tab', { name: /Syllabus Checklist/i }));

    clickFilter('All');
    expect(screen.getByText('1 skipped')).toBeInTheDocument();
    expect(screen.getByText('Spine Leaf Info')).toBeInTheDocument();
    expect(screen.getByText('Chapter Info Sup')).toBeInTheDocument();

    clickFilter('Done');
    expect(screen.getByText('Lesson Trackable Sup')).toBeInTheDocument();
    expect(screen.getByText('Chapter Trackable Sup')).toBeInTheDocument();
    expect(screen.getByText('Spine Child Done')).toBeInTheDocument();
    expect(screen.queryByText('Lesson Beta')).not.toBeInTheDocument();
    expect(screen.queryByText('Chapter Info Sup')).not.toBeInTheDocument();
    const filteredCardsDone = container.querySelectorAll('[data-filtered-out="true"]');
    expect(filteredCardsDone).toHaveLength(1); // Spine Leaf Info only

    clickFilter('Learning');
    expect(screen.getByText('Lesson Alpha')).toBeInTheDocument();
    expect(screen.queryByText('Lesson Trackable Sup')).not.toBeInTheDocument();
    expect(container.querySelectorAll('[data-filtered-out="true"]')).toHaveLength(3);

    clickFilter('Skipped');
    expect(screen.getByText('Spine Child Skipped')).toBeInTheDocument();
    expect(screen.queryByText('Spine Child Done')).not.toBeInTheDocument();
    expect(container.querySelectorAll('[data-filtered-out="true"]')).toHaveLength(3);

    clickFilter('Todo');
    expect(screen.getByText('Lesson Beta')).toBeInTheDocument();
    expect(screen.getByText('Lesson Gamma')).toBeInTheDocument();
    expect(container.querySelectorAll('[data-filtered-out="true"]')).toHaveLength(2);
  });

  it('6. Multi-tab editor lease preserves Tab A PDF upload while Tab B triggers R2 leaving-app ConfirmDialog on CustomFields & MaterialList', async () => {
    // Tab A holds /editor/new with an uploaded PDF
    const tabA = renderApp('/editor/new');
    const scopeA = within(tabA.container);
    await scopeA.findByLabelText(/Course Title/i, {}, { timeout: 5000 });

    const expandCh1Btn = scopeA.queryByRole('button', { name: /Expand Chapter 1/i });
    if (expandCh1Btn) {
      fireEvent.click(expandCh1Btn);
    }
    const lessonEl = tabA.container.querySelector('[data-edit-lesson]') as HTMLElement;
    const lessonToggle = lessonEl.querySelector(
      'button[aria-expanded="false"]'
    ) as HTMLButtonElement | null;
    if (lessonToggle) {
      fireEvent.click(lessonToggle);
    }

    const lessonScope = within(lessonEl);
    fireEvent.click(lessonScope.getByRole('button', { name: /Add Material/i }));
    fireEvent.click(lessonScope.getByRole('button', { name: /^Upload$/i }));
    const fileInput = lessonScope.getByLabelText('Upload material file');
    const pdfFile = makeSyntheticFile('tab-a-notes.pdf', '%PDF-1.4\n%TabA', 'application/pdf');
    fireEvent.change(fileInput, { target: { files: [pdfFile] } });

    await waitFor(async () => {
      const records = await readIdbFileRecords();
      expect(records.some((r) => r.name === 'tab-a-notes.pdf')).toBe(true);
    });
    expect(window.localStorage.getItem(STORAGE_KEYS.editorLease)).not.toBeNull();

    // Simulate Tab B2 opening and closing another editor route in an isolated tab session: Tab A's lease must survive
    await withIsolatedTabSession(async () => {
      const tabB2 = renderApp('/course/demo201-feature-showcase/edit');
      await within(tabB2.container).findByDisplayValue(
        'Feature Showcase: Sample Course',
        {},
        { timeout: 5000 }
      );
      tabB2.unmount();
    });

    // Tab B opens GUIDE101 Supplements Sandbox drawer (startup GC runs if lease missing)
    await withIsolatedTabSession(async () => {
      const tabB = renderApp('/course/guide101-quick-start?supplement=guide101-s1-supplements-sandbox');
      const scopeB = within(tabB.container);
      await scopeB.findByRole('dialog', { name: 'Supplements Sandbox' }, { timeout: 5000 });

      // Tab A's uploaded PDF must still exist in IndexedDB
      const recordsAfterTabB = await readIdbFileRecords();
      expect(recordsAfterTabB.some((r) => r.name === 'tab-a-notes.pdf')).toBe(true);

      // Click CustomFieldsSection link (`Format Docs`) -> leaving-app ConfirmDialog opens
      const formatDocsLink = scopeB.getByText(/Format Docs/i);
      fireEvent.click(formatDocsLink);

      const leaveDialog1 = await findLeavingAppDialog(tabB.container);
      expect(leaveDialog1).toHaveTextContent('courser.app');
      fireEvent.click(within(leaveDialog1).getByRole('button', { name: /Open in new tab/i }));
      expect(mocks.openSpy).toHaveBeenCalledWith(
        'https://courser.app/docs/data-formats',
        '_blank',
        'noopener,noreferrer'
      );

      // Close supplement drawer & open Ch1 L1 (`Browsing & Bookmarks`) -> test MaterialList external link
      fireEvent.click(scopeB.getByRole('button', { name: 'Close supplement drawer' }));
      const ch1L1Node = tabB.container.querySelector(
        'g[data-node-id="guide101-ch1-l1-browsing-bookmarks"]'
      ) as SVGGElement;
      fireEvent.click(ch1L1Node);

      const extMaterialBtn = await scopeB.findByRole('button', {
        name: /Catalog Navigation Overview/i,
      });
      fireEvent.click(extMaterialBtn);

      const leaveDialog2 = await findLeavingAppDialog(tabB.container);
      expect(leaveDialog2).toHaveTextContent('roadmap.sh');
      fireEvent.click(within(leaveDialog2).getByText('Cancel'));
      expect(mocks.openSpy).toHaveBeenCalledTimes(1);

      fireEvent.click(extMaterialBtn);
      const leaveDialog3 = await findLeavingAppDialog(tabB.container);
      fireEvent.click(within(leaveDialog3).getByRole('button', { name: /Open in new tab/i }));
      expect(mocks.openSpy).toHaveBeenCalledWith(
        'https://roadmap.sh/guides',
        '_blank',
        'noopener,noreferrer'
      );

      tabB.unmount();
    });

    // Final check: Tab A's PDF is still safe in IDB
    expect((await readIdbFileRecords()).some((r) => r.name === 'tab-a-notes.pdf')).toBe(true);
    tabA.unmount();
  });

  it('7. Corrupt progress JSON triggers role="alert" banner & *_corrupt_backup preservation, then ProgressBackupDialog (All Courses) restores & persists', async () => {
    const corruptRaw = '{"version":1,"statuses":{"guide101-quick-start":BROKEN_JSON';
    window.localStorage.setItem(STORAGE_KEYS.progress, corruptRaw);

    renderApp('/');

    // Recovery banner & corrupt backup verification ([SEC-001])
    const alertBanner = await screen.findByRole('alert');
    expect(alertBanner).toHaveTextContent(/progress/i);
    expect(window.localStorage.getItem(STORAGE_KEYS.progressCorruptBackup)).toBe(corruptRaw);

    // Navigate to GUIDE101 and open ProgressBackupDialog
    fireEvent.click(screen.getByRole('link', { name: 'Quick Start: Using Course Trees' }));
    await screen.findByRole(
      'heading',
      { level: 1, name: 'Quick Start: Using Course Trees' },
      { timeout: 5000 }
    );

    fireEvent.click(screen.getByRole('button', { name: 'Backup Progress' }));
    const backupDialog = await screen.findByRole('dialog', {
      name: /Backup & Restore Progress/i,
    });

    // Switch to 'All Courses' tab
    fireEvent.click(within(backupDialog).getByRole('tab', { name: 'All Courses' }));

    const backupPayload = buildValidProgressBackupPayload({
      statuses: {
        'guide101-quick-start': {
          'guide101-ch1-l1-browsing-bookmarks': 'done',
        },
        'demo201-feature-showcase': {
          'demo201-ch1-l1-course-overview-tree-structure': 'learning',
        },
      },
      bookmarks: ['guide101-quick-start', 'demo201-feature-showcase'],
    });

    const textarea = within(backupDialog).getByLabelText('Restore from JSON');
    fireEvent.change(textarea, { target: { value: JSON.stringify(backupPayload) } });
    fireEvent.click(within(backupDialog).getByRole('button', { name: /^Restore Progress$/i }));

    const confirmDialog = await screen.findByRole('dialog', {
      name: /Restore progress from JSON\?/i,
    });
    fireEvent.click(within(confirmDialog).getByRole('button', { name: 'Restore Progress' }));

    expect(
      await within(backupDialog).findByText('Progress restored for all courses.')
    ).toBeInTheDocument();
    fireEvent.click(within(backupDialog).getByRole('button', { name: 'Close backup dialog' }));

    // Verify restored state in GUIDE101 + Navbar
    expect(screen.getByRole('link', { name: 'Bookmarked (2)' })).toBeInTheDocument();
    expect(screen.getByText(/1 of 14 Required Items Done/i)).toBeInTheDocument();

    // Remount on DEMO201 and verify restored statuses persist
    cleanup();
    renderApp('/course/demo201-feature-showcase');
    await screen.findByText('Feature Showcase: Sample Course', {}, { timeout: 5000 });
    expect(screen.getByRole('link', { name: 'Bookmarked (2)' })).toBeInTheDocument();
    expect(screen.getAllByText(/1 Learning/i).length).toBeGreaterThan(0);
  });

  it('8. Export DEMO201 -> Re-import slug conflict (-2) -> Pre-Submit Review KaTeX ([DES-003]) -> This Course scoped backup', async () => {
    renderApp('/course/demo201-feature-showcase');
    await screen.findByText('Feature Showcase: Sample Course', {}, { timeout: 5000 });

    // Export DEMO201
    fireEvent.click(screen.getByRole('button', { name: 'Export Course' }));
    const exportDialog = await screen.findByRole('dialog', { name: /Export Course/i });
    const blobsBefore = mocks.createdBlobs.length;
    expect(
      within(exportDialog).getByText('demo201-feature-showcase.course.json')
    ).toBeInTheDocument();
    fireEvent.click(
      within(exportDialog).getByRole('button', { name: 'Export Course' })
    );

    await waitFor(() => {
      expect(mocks.createdBlobs.length).toBeGreaterThan(blobsBefore);
    });
    const exportBlob = [...mocks.createdBlobs]
      .reverse()
      .find((b) => b.type.includes('application/json'));
    expect(exportBlob).toBeDefined();
    const exportedJson = await exportBlob!.readText();

    // Navigate to /editor/new and import exported JSON
    fireEvent.click(within(exportDialog).getByRole('button', { name: 'Close export dialog' }));
    fireEvent.click(screen.getByRole('link', { name: 'New Course' }));

    const importBtn = await screen.findByRole('button', { name: /Import Course/i }, { timeout: 5000 });
    fireEvent.click(importBtn);
    const importDialog = await screen.findByRole('dialog', { name: 'Import Course' }, { timeout: 5000 });
    fireEvent.change(within(importDialog).getByLabelText('Course JSON'), {
      target: { value: exportedJson },
    });
    fireEvent.click(within(importDialog).getByRole('button', { name: 'Import Course' }));

    expect(
      await screen.findByText(/renamed to "demo201-feature-showcase-2"/i)
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Save Course' }));

    await screen.findByText('Feature Showcase: Sample Course');
    expect(screen.getByRole('link', { name: 'Edit Course' })).toHaveAttribute(
      'href',
      '/course/demo201-feature-showcase-2/edit'
    );

    // Open Ch2 L1 Exam and inspect Pre-Submit Review KaTeX ([DES-003])
    const examLessonNode = document.querySelector(
      'g[data-node-kind="lesson"][aria-label*="Asymptotic Notation & Recurrences"]'
    ) as SVGGElement;
    fireEvent.click(examLessonNode);
    fireEvent.click(
      await screen.findByRole('button', {
        name: /Interactive Quiz: Asymptotics & Master Theorem/i,
      })
    );

    fireEvent.click(await screen.findByRole('button', { name: /Start Exam/i }, { timeout: 5000 }));
    const q1Radios = await screen.findAllByRole('radio');
    fireEvent.click(q1Radios[1]); // $\Theta(n \log n)$
    fireEvent.click(screen.getByRole('button', { name: /Next/i }));
    fireEvent.click(screen.getByRole('button', { name: /Next/i }));
    fireEvent.click(screen.getByRole('button', { name: /Next/i }));
    fireEvent.click(screen.getByRole('button', { name: /Review & Submit/i }));

    const reviewHeading = await screen.findByText('Review Before Submitting');
    const reviewContainer = reviewHeading.closest('[role="dialog"]') as HTMLElement;
    expect(reviewContainer.querySelectorAll('.katex').length).toBeGreaterThan(0);
    expect(reviewContainer.textContent).not.toContain('$$T(n) = 2T(n/2) + n$$');
    expect(reviewContainer.textContent).not.toContain('$\\Theta(n \\log n)$');

    fireEvent.click(within(reviewContainer).getByRole('button', { name: /Submit Exam/i }));
    const submitUnanswered = screen.queryByRole('dialog', {
      name: /Submit with unanswered questions\?/i,
    });
    if (submitUnanswered) {
      fireEvent.click(within(submitUnanswered).getByRole('button', { name: /^Submit/i }));
    }

    await screen.findByText('Question Review');
    fireEvent.click(screen.getByRole('button', { name: /^Close$/i }));
    fireEvent.click(screen.getByRole('button', { name: 'Close lesson drawer' }));

    // Export 'This Course' progress and verify isolation to demo201-feature-showcase-2
    fireEvent.click(screen.getByRole('button', { name: 'Backup Progress' }));
    const backupDialog = await screen.findByRole('dialog', {
      name: /Backup & Restore Progress/i,
    });
    const blobsBeforeProgress = mocks.createdBlobs.length;
    expect(
      within(backupDialog).getByText('demo201-feature-showcase-2-progress.json')
    ).toBeInTheDocument();
    fireEvent.click(
      within(backupDialog).getByRole('button', { name: /^Download DEMO201 Progress$/i })
    );

    await waitFor(() => {
      expect(mocks.createdBlobs.length).toBeGreaterThan(blobsBeforeProgress);
    });
    const progressBlob = mocks.createdBlobs[mocks.createdBlobs.length - 1];
    const progressJson = JSON.parse(await progressBlob.readText()) as {
      assessmentScores?: Record<string, unknown>;
    };
    expect(Object.keys(progressJson.assessmentScores ?? {})).toEqual([
      'demo201-feature-showcase-2',
    ]);
  });
});
