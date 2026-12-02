# Courser Full-Repository Audit Report

**Repository:** `/home/abdelrahman/Testing/antigravitybox/Courser`  
**Branch / HEAD:** `experimental` @ `93c329645c3da167100b691ea79bfc4488206e56` (clean working tree at audit start)  
**Scope:** Read-only full-repository audit of **Courser** (`c.`) covering baseline verification (R1), component reusability (B1–B3), UI/design consistency in code and live browser (C1–C4), dead code (D1), code quality & test coverage (D2), local-first security (D3), performance & robustness (D4), and documentation integrity (D5).  
**Constraint:** Zero source code or configuration files modified during this audit (`docs/AUDIT_REPORT.md` and hardened `docs/` + `README.md` only).

---

## 1. Executive Summary

### 1.1 Health Scores by Area

| Area | Score | Rating | Primary Drivers |
|---|---|---|---|
| **Build & Test Health** | **55 / 100** | Needs Immediate Fix | `vitest run` passes (27 files, 190 tests) and `eslint .` passes (0 errors, 29 warnings), **but `npm run typecheck` (`exit 2`, 3 errors) and `npm run build` (`exit 1`) fail on clean `HEAD` (`93c3296`)**. |
| **Reusability** | **74 / 100** | Good with Gaps | Strong `v1.4.0`–`v1.4.1` extractions (`CourseItemDrawer`, `DrawerShell`, `EditorCardHeader`, `useDialogFocus`, `useStickyHeader`) with **0 over-abstractions**, yet **17 concrete duplication/bypass clusters** remain (`ModalShell`, `DangerButton`, `FormField`, `QuestionHeaderImage`, `isSafeHttpUrl` copies, blob helpers). |
| **Design Consistency** | **66 / 100** | Fair | Solid 71-pair CSS variable architecture (`src/index.css`), but **~600+ hardcoded `slate-*` / hex tokens** in 4 major surfaces, **2 high-severity mobile bugs** (375px Navbar overlap, broken `< sm` tree fit zoom), **raw LaTeX leak** in exam review, and dark/light SVG export drift. |
| **Code Quality & Architecture** | **68 / 100** | Fair | Clean Zod validation and domain separation in `lib/`, undermined by 3 TS errors, `CourseEditorPage.tsx` (2,321 lines), `types/course.ts` ↔ `courseIds.ts` circular import, 18 files > 300 lines, and functional bugs in delete pruning, tree dimming, and `layoutTree` overlap. |
| **Security (Local-First)** | **72 / 100** | Fair | Strong XSS foundations (React text escaping, KaTeX `trust: false`, `http(s)://` URL guards, sandboxed external `<iframe>`, `noopener noreferrer`), offset by **silent Progress JSON data-loss**, multi-tab editor lease race, unsandboxed `blob:` / `.pdf` iframes, prototype-key collisions, and pre-read OOM on large imports. |
| **Performance & Robustness** | **71 / 100** | Fair | Lazy route splitting works for pages, but `CoursePage` and `CourseEditorPage` eagerly bundle `MaterialViewerModal`, `AssessmentRunnerModal`, `AssessmentBuilderModal`, and `vendor-katex` (`261.86 kB` + `katex.min.css`); `CourseTreeCanvas` re-renders full SVG on hover/pan drag. |
| **Documentation Integrity** | **62 / 100** | Needs Sync | 16 doc-vs-code discrepancies: broken `DOCS_RECONCILIATION.md` links, stale `ChapterDrawer`/`LessonDrawer`/`SupplementDrawer` references, 5 invalid "Resolved"/"Kept" claims in `ISSUES.md`, obsolete `DESIGN.md` rules, and missing supplement fields in `DATA_MODEL.md` & `DataFormatsPage.tsx`. |

### 1.2 Top 10 Issues Ranked by Impact

1. **`[CODE-001]` Broken TypeScript Build on Clean `HEAD` (`High`):** `npm run typecheck` (`exit 2`) and `npm run build` (`exit 1`) fail due to 3 errors in `src/components/CourseItemDrawer.tsx:21,153` (`CourseStats` non-existent export; `toChildSupplements` missing `resources` when calling `isSupplementTrackable`) and `src/components/assessment/AssessmentBuilderModal.tsx:566` (`ZodIssue.path` `PropertyKey[]` vs `readonly (string | number)[]`).
2. **`[SEC-001]` Silent Total Progress Data Loss on Parse Error (`High`):** `localProgressRepository.loadProgress()` (`src/lib/storage/localRepositories.ts:156-172`) creates no `_corrupt_backup` and surfaces no alert; `ProgressProvider` (`src/store/useProgressStore.tsx:221-230`) writes empty state back to `localStorage` on initial mount, wiping all student progress and scores.
3. **`[DES-001]` Mobile 375px Navbar Link/Search Overlap (`High`):** When `bookmarkCount > 0`, `Bookmarked` + badge in `src/components/Navbar.tsx:40-54` overlaps the Search button at `375px` (`c1_deep_12_mobile_header_actions_375.png`).
4. **`[DES-002]` Mobile `< sm` Tree View Opens Clipped at 100% Zoom (`High`):** `src/components/CourseTreeCanvas.tsx:174-177` resets `setZoom(1)` unconditionally on mount instead of fitting to width on `< 640px`, clipping branch nodes at `375px` (`c1_guide101_tree_light_375.png`).
5. **`[DES-003]` Raw Unrendered LaTeX in Pre-Submit Exam Review (`High`):** `src/components/assessment/AssessmentRunnerModal.tsx:1173,1188` renders `q.header.text` and `chosenText` as raw text strings instead of `<RichMathText>`, leaking `$...$`/`$$...$$` markup (`c1_deep2_06_quiz_review_light.png`).
6. **`[CODE-002]` Supplement Deletion & Prerequisite Pruning Bugs (`Medium`):** `src/pages/CourseEditorPage.tsx:946-980,1043-1076` omits supplement IDs when deleting chapters/lessons and does not prune dangling supplement prerequisites, causing Save to fail `validateRawCourseReferences` (`useCourseStore.tsx:264`).
7. **`[SEC-002]` Multi-Tab IndexedDB Editor Lease Race (`Medium`):** `src/pages/CourseEditorPage.tsx:681-699` shares a single `EDITOR_LEASE_STORAGE_KEY` and deletes it unconditionally on unmount, allowing concurrent editor tabs to have unsaved uploads garbage-collected.
8. **`[SEC-003]` / `[SEC-004]` Unsandboxed `blob:` / `.pdf` Iframes & Incomplete Upload Blocklist (`Medium`):** `MaterialViewerModal.tsx:746-753,821-829` renders uploaded and `.pdf` URLs in unsandboxed iframes; `materialValidation.ts` omits `.xml`/`.xhtml`/`image/svg` and relies on `startsWith('image/')`; import callers read entire files before checking the 50 MB guard (`[SEC-006]`).
9. **`[DES-011]` / `[REUSE-002]` ~600+ Hardcoded Palette Classes & Missing `ModalShell` / `FormField` / `Button` (`Medium`):** `AssessmentBuilderModal.tsx`, `DataFormatsPage.tsx`, `MaterialsEditor.tsx`, `MaterialViewerModal.tsx`, and `DrawerNavFooter.tsx` bypass CSS tokens (`--surface-1/2/inset`, `--backdrop-modal`), while 8+ modals duplicate backdrop/dialog/close markup.
10. **`[DOC-001]`..`[DOC-016]` Documentation Drift & Broken Map Links (`High` / `Medium`):** `AGENTS.md` and `SPEC.md` link to nonexistent `DOCS_RECONCILIATION.md`, `DESIGN.md` cites deleted drawers and obsolete rules, and `ISSUES.md` falsely marks 5 open issues as Resolved/Kept.

### 1.3 Overall Assessment
Courser has a well-structured domain layer (`src/types/course.ts`, `src/lib/courseIds.ts`, `src/lib/layoutTree.ts`, `src/lib/embedResolver.ts`) and strong recent consolidation work (`CourseItemDrawer`, `EditorCardHeader`, `useDialogFocus`). Its main systemic weaknesses are (1) incomplete migration of older/larger surfaces to the semantic CSS variable palette and shared UI primitives, (2) editor/storage edge cases around supplements and multi-tab state, and (3) a clean-`HEAD` TypeScript regression from the latest drawer consolidation commit (`93c3296`).

---

## 2. Method and Coverage

### 2.1 Baseline Verification Commands
Executed on clean `HEAD` (`93c329645c3da167100b691ea79bfc4488206e56`) using locally installed tools only:

| Command | Exit Code | Result Summary |
|---|---|---|
| `npm run typecheck` (`tsc --noEmit`) | **2 (FAIL)** | **3 errors in 2 files:** `src/components/CourseItemDrawer.tsx:21` (`CourseStats` not exported from `@/types/course`), `src/components/CourseItemDrawer.tsx:153` (`toChildSupplements` item missing `resources` for `isSupplementTrackable`), `src/components/assessment/AssessmentBuilderModal.tsx:566` (`PropertyKey[]` not assignable to `readonly (string \| number)[]`). |
| `npm run lint` (`eslint .`) | **0 (PASS)** | **0 errors, 29 warnings:** 4 `react-hooks/exhaustive-deps` (`CourseTreeCanvas.tsx:177`, `ChapterEditorCard.tsx:150,164`, `CourseEditorPage.tsx:850`) + 25 `react-refresh/only-export-components` (`AssessmentRunnerModal.tsx:75,88,133`, `ChapterEditorCard.tsx:16,26`, `NavigationGuardContext.tsx:47`, `DataFormatsPage.tsx:18`, `useCourseStore.tsx:67,74,103,349`, `useProgressStore.tsx:27,34,48,57,68,107,129,143,611`, `useThemeStore.tsx:12,24,36,43,114`). |
| `npm run test` (`vitest run`) | **0 (PASS)** | **27 test files passed, 190 tests passed** (`24.13s`). (Vitest strips TS types without running `tsc`.) |
| `npm run build` (`tsc -b && vite build`) | **1 (FAIL)** | Blocked at `tsc -b` by the same 3 TypeScript errors. |
| `./node_modules/.bin/vite build --outDir <scratch>` | **0 (PASS)** | 1,808 modules transformed in `6.00s` (measured in external scratch dir, then deleted). |
| `npm audit --offline` | **0 (PASS)** | `found 0 vulnerabilities` against local lockfile/cache (live online advisories not queried). |

**Measured Production Chunk Sizes (via scratch `vite build`):**
- JS/CSS chunks: `index.js` `313.42 kB` (`96.98 kB` gzip), `vendor-katex.js` `261.86 kB` (`77.88 kB` gzip), `CourseEditorPage.js` `152.62 kB` (`35.33 kB` gzip), `CoursePage.js` `129.39 kB` (`27.56 kB` gzip), `index.css` `114.21 kB` (`23.41 kB` gzip), `vendor-zod.js` `94.27 kB` (`26.79 kB` gzip), `DataFormatsPage.js` `53.19 kB` (`12.61 kB` gzip), `vendor-react.js` `52.16 kB` (`18.37 kB` gzip), `vendor-icons.js` `26.63 kB` (`5.40 kB` gzip), `RichMathText.js` `25.25 kB` (`7.81 kB` gzip), `courseExchange.js` `11.48 kB` (`4.25 kB` gzip), `assessmentExchange.js` `4.57 kB` (`1.99 kB` gzip), `index.html` `2.19 kB` (`1.03 kB` gzip), plus 60 KaTeX fonts and 16 Balsamiq Sans fonts (`~2.8 MB` total `dist/assets/`).

### 2.2 Complete File Inventory (100% Scanned, 0 Skipped)
All **102 files** in `src/` (`74` runtime + `27` test + `1` test setup = `34,199` lines) plus **6** root/config/public files (`190` lines) and **9** documentation files were read or scanned:

- **Root, Config & Public (6 files, 190 lines):** `index.html` (46), `package.json` (47), `vite.config.ts` (32), `eslint.config.js` (31), `tsconfig.json` (24), `public/404.html` (10).
- **Entry, Styles, Config, Context, Types, Hooks, Stores, Setup (16 runtime):** `src/main.tsx` (16), `src/App.tsx` (167), `src/index.css` (301), `src/vite-env.d.ts` (1), `src/config/brand.ts` (10), `src/context/NavigationGuardContext.tsx` (57), `src/types/course.ts` (443), `src/hooks/useDialogFocus.ts` (112), `src/hooks/useDrawerNavigation.ts` (82), `src/hooks/useEditorScrollJump.ts` (68), `src/hooks/useStickyHeader.ts` (32), `src/store/useCourseStore.tsx` (355), `src/store/useProgressStore.tsx` (617), `src/store/useThemeStore.tsx` (120), `src/test/setup.ts` (2).
- **Pages (4 runtime):** `src/pages/CatalogPage.tsx` (194), `src/pages/CoursePage.tsx` (357), `src/pages/CourseEditorPage.tsx` (2,321), `src/pages/DataFormatsPage.tsx` (1,427).
- **Core, Assessment & Viewer Components (24 runtime):** `ChecklistView.tsx` (523), `ConfirmDialog.tsx` (83), `CourseCard.tsx` (118), `CourseHeader.tsx` (226), `CourseItemDrawer.tsx` (667), `CourseTreeCanvas.tsx` (916), `DrawerChildList.tsx` (120), `DrawerNavFooter.tsx` (66), `DrawerShell.tsx` (73), `ErrorBoundary.tsx` (66), `ExportCourseDialog.tsx` (187), `MaterialList.tsx` (351), `Navbar.tsx` (99), `ProgressBackupDialog.tsx` (282), `ProgressStrip.tsx` (172), `QuickStatusPill.tsx` (116), `RecommendedPrerequisites.tsx` (114), `ResourceBadge.tsx` (18), `RichMathText.tsx` (39), `SearchModal.tsx` (317), `StatusSegmentedControl.tsx` (93), `assessment/AssessmentBuilderModal.tsx` (1,492), `assessment/AssessmentRunnerModal.tsx` (1,420), `viewer/MaterialViewerModal.tsx` (1,045).
- **Editor Components (12 runtime in `src/components/editor/`):** `ChapterEditorCard.tsx` (520), `CustomFieldsEditor.tsx` (215), `DateFieldInput.tsx` (115), `EditorCardHeader.tsx` (164), `EditorStickyBar.tsx` (239), `ImportCourseDialog.tsx` (190), `LessonEditorCard.tsx` (348), `MaterialsEditor.tsx` (1,172), `PrerequisitePicker.tsx` (234), `ReorderButtons.tsx` (42), `ResourceKindSelect.tsx` (51), `SupplementEditorCard.tsx` (494).
- **Domain Libs, Storage & Seed Data (20 runtime):** `lib/assessmentExchange.ts` (376), `lib/courseExchange.ts` (609), `lib/courseIds.ts` (545), `lib/courseItems.ts` (279), `lib/dateValidation.ts` (40), `lib/dialogStack.ts` (24), `lib/embedResolver.ts` (445), `lib/fileStore.ts` (418), `lib/layoutTree.ts` (879), `lib/materialValidation.ts` (198), `lib/mathRender.ts` (164), `lib/theme.ts` (64), `lib/storage/localRepositories.ts` (207), `lib/storage/types.ts` (97), `data/courses/demo201-feature-showcase.ts` (486), `data/courses/guide101-quick-start.ts` (345), `data/courses/index.ts` (53), `data/exampleCourseExport.ts` (216), `data/exampleProgressBackup.ts` (26), `data/validateCourse.ts` (42).
- **Test Files (27 files):** `AssessmentBuilderModal.test.tsx` (352), `AssessmentRunner.test.tsx` (471), `ChecklistView.test.tsx` (172), `CourseHeader.test.tsx` (110), `CourseItemDrawer.test.tsx` (633), `CourseTreeCanvas.test.tsx` (358), `MaterialList.test.tsx` (271), `MaterialViewerModal.test.tsx` (509), `ShellAndCatalog.test.tsx` (442), `CourseEditor.test.tsx` (1,568), `DateFieldInput.test.tsx` (37), `examples.test.ts` (221), `validateCourse.test.ts` (513), `assessmentExchange.test.ts` (541), `courseExchange.test.ts` (769), `courseIds.test.ts` (222), `courseItems.test.ts` (134), `embedResolver.test.ts` (307), `fileStore.test.ts` (414), `layoutTree.test.ts` (282), `localRepositories.test.ts` (79), `materialValidation.test.ts` (151), `mathRender.test.ts` (74), `CoursePage.test.tsx` (328), `useCourseStore.test.tsx` (223), `useProgressStore.test.tsx` (331), `useThemeStore.test.tsx` (105).

### 2.3 Design-Token Inventory & Route/Overlay Map
- **CSS Custom Properties (`src/index.css:7-153`):** Exact count is **71 pairs** (`:root` lines `8-78`, `.dark` lines `82-152`): `9` surfaces, `4` borders, `3` text, `7` solid/CTA, `7` purple/recommended, `12` node accents (amber/peach/teal), `19` status tokens, `8` SVG tree tokens, `2` backdrops. **69 are used; 2 are unused** (`--surface-warm-hover`, `--border-warm-subtle`).
- **JS Theme Tokens (`src/lib/theme.ts:1-64`):** `ROADMAP_COLORS` (18 keys; 4 unused: `chapterHover`, `lessonHover`, `supplementHover`, `darkNavBg`) and `RESOURCE_BADGE_STYLES` (10 `ResourceKind` badge styles).
- **Routes (`src/App.tsx:141-148`):** `/` (`CatalogPage`), `/editor/new` (`CourseEditorPage`), `/course/:slug` (`CoursePage`), `/course/:slug/edit` (`CourseEditorPage`), `/docs/data-formats` (`DataFormatsPage`), `*` (`<Navigate to="/" replace />`).
- **Modals, Drawers & Popovers:** `CourseItemDrawer` (`DrawerShell`), `SearchModal`, `ConfirmDialog`, inline Unsaved Changes dialog (`CourseEditorPage.tsx:2254-2318`), `ExportCourseDialog`, `ProgressBackupDialog`, `ImportCourseDialog`, `MaterialViewerModal`, `AssessmentRunnerModal`, `AssessmentBuilderModal`, `QuickStatusPill` popover, `EditorStickyBar` `+ Add` menu, and `App.tsx` global storage alert banner.

### 2.4 Browser Coverage Matrix & Untested/Unreachable Items
- **Tools used (locally installed):** Headless Chromium `150.0.7871.250` (via local Electron `43.8.10`) against local `vite` dev server (`http://localhost:5179/Courser/`); TypeScript AST/grep scripts using local `node` + `typescript`. Zero packages installed/downloaded.
- **56-Cell Route/Theme/Viewport Matrix (`consoleErrors = 0`):** Every primary route and view (`/`, `/course/demo201-feature-showcase` Tree & Checklist, `/course/guide101-quick-start`, `/editor/new`, `/course/demo201-feature-showcase/edit`, `/docs/data-formats`) verified in **both Light and Dark mode** across **375×812**, **768×1024**, **1280×800**, and **1920×1080**, plus deep interactive checks (`SearchModal`, `CourseItemDrawer` across all item types, `QuickStatusPill` via right-click & `M`, status filtering, `MaterialViewerModal`, `AssessmentRunnerModal` across all 4 phases & 4 question types, `AssessmentBuilderModal`, `ExportCourseDialog`, `ImportCourseDialog`, `ProgressBackupDialog`, `ConfirmDialog`, `/course/does-not-exist-999`, `/this-route-does-not-exist-404`, keyboard focus trap/restore, `200%` text zoom, `prefers-reduced-motion`, and long-title overflow).
- **Explicitly Unreachable / Untested Items:**
  1. **Live external iframe origins** (`youtube-nocookie.com`, `ocw.mit.edu`, Google Drive `/preview`, OneDrive): offline sandbox (`ERR_INTERNET_DISCONNECTED`); wrapper DOM, `sandbox`, `referrerPolicy`, 3s prompt, `http://` fallback, and Drive/OneDrive fallback cards were verified.
  2. **Uploaded `.mp4` video blob playback** in `MaterialViewerModal`: verified via code inspection (`MaterialViewerModal.tsx:485-501`); YouTube, external audio, uploaded `.ts` text/code, `.png` image, and `.pdf` were verified live.
  3. **React `ErrorBoundary` fallback screen:** reachable only on uncaught render exceptions; 0 runtime render errors occurred.

---

## 3. Expected-Component Inventory (B1 + B2 Reconciled)

| Expected UI / Hook / Utility | Status | Codebase Reality & Notes |
|---|---|---|
| `Navbar` | **Shared & used consistently** | `src/components/Navbar.tsx:17-99` in `src/App.tsx:109-112`. Mobile overlap bug when `bookmarkCount > 0` (`[DES-001]`). |
| `ErrorBoundary` | **Shared & used consistently** | `src/components/ErrorBoundary.tsx:13-66` in `src/main.tsx:10`. |
| `CourseCard` | **Shared & used consistently** | `src/components/CourseCard.tsx:14-118` in `CatalogPage.tsx`. Uses `hover:!opacity-100` (`[DES-019]`). |
| `CourseHeader` | **Shared & used consistently** | `src/components/CourseHeader.tsx:34-226` in `CoursePage.tsx`. Mobile toggle (`:134`) bypasses CSS vars. |
| `ProgressStrip` | **Shared & used consistently** | `src/components/ProgressStrip.tsx:20-172` in `CoursePage.tsx`. Internally duplicates mobile/desktop controls (`[REUSE-005]`). |
| `CourseTreeCanvas` | **Shared & used consistently** | `src/components/CourseTreeCanvas.tsx:116-916` in `CoursePage.tsx` & `CourseEditorPage.tsx`. Toolbar buttons bypass CSS vars; SVG pills diverge (`[REUSE-009]`). |
| `ChecklistView` | **Shared & used consistently** | `src/components/ChecklistView.tsx:47-523` in `CoursePage.tsx`. Internally duplicates spine card headers (`[REUSE-006]`). |
| `DrawerShell` & `CourseItemDrawer` | **Shared & used consistently** | `DrawerShell.tsx:15-73` + `CourseItemDrawer.tsx:446-667` + `DrawerChildList.tsx` + `DrawerNavFooter.tsx` + `RecommendedPrerequisites.tsx` + `useDrawerNavigation.ts`. `DrawerNavFooter` bypasses CSS vars (`[DES-011]`). |
| `StatusSegmentedControl` & `QuickStatusPill` | **Shared & used consistently** | `StatusSegmentedControl.tsx:12-93`, `QuickStatusPill.tsx:16-116`. |
| `ResourceBadge` | **Shared but bypassed** | `src/components/ResourceBadge.tsx:9-18` used in lists/modals, bypassed in `DataFormatsPage.tsx:901-905`. |
| `MaterialList` & `RichMathText` | **Shared & used consistently** | `MaterialList.tsx:54-351`, `RichMathText.tsx:10-39`. `RichMathText` omitted in `AssessmentRunnerModal` review (`[DES-003]`). |
| `ConfirmDialog` | **Shared but bypassed** | `ConfirmDialog.tsx:14-83` used in 6 places; bypassed by inline 3-button Unsaved modal in `CourseEditorPage.tsx:2254-2318`. |
| `ExportCourseDialog`, `ProgressBackupDialog`, `SearchModal`, `ImportCourseDialog` | **Shared & used consistently** | Each wraps its own dialog shell instead of sharing a `ModalShell` (`[REUSE-002]`). |
| `EditorStickyBar`, `EditorCardHeader`, `ChapterEditorCard`, `LessonEditorCard`, `SupplementEditorCard`, `CustomFieldsEditor`, `DateFieldInput`, `MaterialsEditor`, `PrerequisitePicker`, `ResourceKindSelect` | **Shared & used consistently** | Unified sticky headers (`useStickyHeader`), `useEditorScrollJump`, `EditorCardHeader`, `ResourceKindSelect`. Several cards bypass surface/border CSS vars (`[DES-011]`). |
| `ReorderButtons` | **Shared but bypassed** | `ReorderButtons.tsx:11-42` used in `EditorCardHeader`, `CustomFieldsEditor`, `MaterialsEditor`; bypassed in `AssessmentBuilderModal.tsx:979-996`. |
| `AssessmentBuilderModal`, `AssessmentRunnerModal`, `MaterialViewerModal` | **Shared & used consistently** | Monolithic modals (>1,000 lines each) with heavy hardcoded Tailwind palette drift (`[DES-011]`). |
| `useDialogFocus` + `dialogStack` | **Shared & used consistently** | Used by all 10 modal/drawer dialogs (`src/hooks/useDialogFocus.ts:29-112`). `initialFocusRef` often omitted (`[DES-006]`). |
| `ROADMAP_COLORS` & `RESOURCE_BADGE_STYLES` | **Shared but bypassed** | `src/lib/theme.ts:1-64`. Duplicated by hardcoded hexes in `src/index.css:223-248` and `#ffffff` in `CourseTreeCanvas.tsx`. |
| `BRAND` & `NavigationGuardContext` | **Shared & used consistently** | `src/config/brand.ts`, `src/context/NavigationGuardContext.tsx`. |
| `isSafeHttpUrl` | **Shared but bypassed** | Canonical in `src/lib/materialValidation.ts:188-198`, duplicated in 4 other files (`[REUSE-010]`). |
| `ModalShell` | **Missing (should exist)** | 8+ modals duplicate backdrop, panel, and header/close markup (`[REUSE-002]`). |
| `DangerButton` | **Missing (should exist)** | 8+ danger-outline delete buttons repeat identical class strings (`[REUSE-001]`). |
| `FormField` / `Button` (UI primitives) | **Missing (should exist)** | 18+ form inputs and 25+ neutral buttons drift across `slate-*` vs CSS tokens (`[REUSE-017]`). |
| `QuestionHeaderImage` | **Missing (should exist)** | ~85-line component duplicated in `AssessmentBuilderModal` and `AssessmentRunnerModal` (`[REUSE-003]`). |
| `ItemStatusIcon` / `ItemStatusBadge` | **Missing (should exist)** | `StatusIcon` duplicated in 2 files; `Learning`/`Skipped` pills duplicated 6× (`[REUSE-004]`). |
| `RecommendedGroupBox` | **Missing (should exist)** | `.recommended-group-box` + Star header duplicated in `MaterialList` and `MaterialsEditor` (`[REUSE-007]`). |
| `CourseNotFoundView` | **Missing (should exist)** | Duplicated in `CoursePage.tsx:105-122` and `CourseEditorPage.tsx:853-870` (`[REUSE-008]`). |
| `readBlobAsText` / `blobToUint8Array` / `downloadBlob` | **Missing (should exist)** | 3–5 copies each across dialogs, editors, and exchange libs (`[REUSE-011]`, `[REUSE-012]`). |
| `useMeasuredHeight`, `isTypingTarget`, `useCopyToClipboard` | **Missing (should exist)** | Duplicated across editor sticky cards, shortcut listeners, and copy buttons (`[REUSE-013]`, `[REUSE-015]`, `[REUSE-016]`). |
| `CatalogPage` Hero/Footer, `DataFormatsPage` TOC/SchemaTable, `CourseTreeCanvas` pan/zoom, `DateFieldInput` | **Intentionally one-off** | Specialized single-surface implementations; do not extract prematurely. |

---

## 4. Findings Grouped by Category

### 4.1 Reusability Findings (`[REUSE-001]` – `[REUSE-017]`)

Every finding below follows the required B3 structure (`Pattern -> N occurrences -> proposed shared component/hook -> migrating files -> risk/effort`) plus audit metadata.

#### `[REUSE-001]` Delete / Danger-Outline Button Class & Icon Button
- **Pattern:** Danger outline button (`border-[var(--status-danger-border)] bg-[var(--surface-1)] text-[var(--status-danger-text)] hover:bg-[var(--danger-solid-bg)] hover:text-white focus-visible:...`) → **8 occurrences** across 6 files (`CourseHeader.tsx:114-123`, `EditorCardHeader.tsx:150-159`, `CustomFieldsEditor.tsx:115-124`, `MaterialsEditor.tsx:632-640`, `AssessmentBuilderModal.tsx:1005-1013,1120-1135,1275-1300,1416-1431`, plus `CourseEditorPage.tsx:1589-1596,2289-2302`) → **`DangerButton` (`src/components/ui/DangerButton.tsx`)** with `interface DangerButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> { size?: 'xs' | 'sm' | 'md'; children: React.ReactNode; }` → migrates all 6 files → **Low risk / Small effort**.
- **Severity:** Low | **Confidence:** High | **Sources:** B2/B3
- **Evidence:** `src/components/CustomFieldsEditor.tsx:115-124` omits `focus-visible:` danger styles present in `EditorCardHeader.tsx:150-159` and `MaterialsEditor.tsx:632-640`.
- **Why it matters:** Class drift causes inconsistent keyboard focus feedback and scattered `--danger-solid-bg` hover rules.
- **Proposed solution:** Extract `DangerButton` using `--status-danger-*` and `--danger-solid-bg`.
- **Affected files:** `CourseHeader.tsx`, `EditorCardHeader.tsx`, `CustomFieldsEditor.tsx`, `MaterialsEditor.tsx`, `AssessmentBuilderModal.tsx`, `CourseEditorPage.tsx`.
- **Effort:** Small | **Risk of fix:** Low

#### `[REUSE-002]` Modal Backdrop, Dialog Shell & Close Header
- **Pattern:** `fixed inset-0 z-50 flex items-center justify-center bg-[var(--backdrop-modal)]` + surface card + `useDialogFocus` + title/close header → **9 occurrences** (`ConfirmDialog.tsx:33-60`, `ExportCourseDialog.tsx:93-122`, `ProgressBackupDialog.tsx:110-135`, `SearchModal.tsx:224-255`, `ImportCourseDialog.tsx:80-115`, `AssessmentBuilderModal.tsx:671-734`, `AssessmentRunnerModal.tsx:510-561`, `MaterialViewerModal.tsx:946-1038`, `CourseEditorPage.tsx:2255-2275`) → **`ModalShell` (`src/components/ModalShell.tsx`)** with `{ open, onClose, ariaLabel?, ariaLabelledBy?, maxWidthClass?, align?: 'center' | 'top', closeOnBackdropClick?, containerRef?, initialFocusRef?, escapeEnabled?, panelClassName?, children }` → migrates all 9 dialogs → **Low–Medium risk / Medium effort**.
- **Severity:** Medium | **Confidence:** High | **Sources:** B1, B2/B3, C2/C3
- **Evidence:** `AssessmentBuilderModal.tsx:672` hardcodes `bg-black/50 dark:bg-black/75` instead of `--backdrop-modal`; `ProgressBackupDialog.tsx:111` adds a one-off `backdrop-blur-[1px]`.
- **Why it matters:** Every new dialog reimplements backdrop, focus wiring, surface tokens, and `dvh` sizing inconsistently.
- **Proposed solution:** Mirror `DrawerShell.tsx` with `ModalShell.tsx` wrapping `useDialogFocus`.
- **Affected files:** All 8 modal components + `CourseEditorPage.tsx`.
- **Effort:** Medium | **Risk of fix:** Low–Medium

#### `[REUSE-003]` Duplicated `QuestionHeaderImage` Component
- **Pattern:** IndexedDB image blob loader + `URL.createObjectURL` cleanup + safe `http(s)` `<img>` preview → **2 occurrences** (`AssessmentBuilderModal.tsx:202-290`, `AssessmentRunnerModal.tsx:207-295`) → **`QuestionHeaderImage` (`src/components/assessment/QuestionHeaderImage.tsx`)** with `{ imageFile?: StoredFileRef; imageUrl?: string; maxHeightClass?: string; altFallback?: string }` → migrates both assessment modals → **Low risk / Small effort**.
- **Severity:** Medium | **Confidence:** High | **Sources:** B2/B3, D2
- **Evidence:** ~85 identical lines exist in both files (`AssessmentBuilderModal.tsx:202-290`, `AssessmentRunnerModal.tsx:207-295`).
- **Why it matters:** Security hardening (e.g., adding `referrerPolicy="no-referrer"` per `[SEC-008]`) must otherwise be patched twice.
- **Proposed solution:** Extract `QuestionHeaderImage.tsx` and import in both modals.
- **Affected files:** `AssessmentBuilderModal.tsx`, `AssessmentRunnerModal.tsx`.
- **Effort:** Small | **Risk of fix:** Low

#### `[REUSE-004]` Duplicated `StatusIcon` & Status Badges (`Learning` / `Skipped`)
- **Pattern:** `StatusIcon` switch (`done`/`learning`/`skipped`/`todo`) + `Learning`/`Skipped` pill JSX → **2 `StatusIcon` copies** (`ChecklistView.tsx:30-41`, `DrawerChildList.tsx:29-40`) and **6 pill copies** (`ChecklistView.tsx:136-147,245-256,394-405,484-495`, `ProgressStrip.tsx:86-97,136-147`) → **`ItemStatusIcon` & `ItemStatusBadge` (`src/components/ItemStatusBadge.tsx`)** with `{ status: LessonStatus; size?: 'sm' | 'md'; className?: string }` and `{ status: 'learning' | 'skipped'; count?: number }` → migrates `ChecklistView.tsx`, `DrawerChildList.tsx`, `ProgressStrip.tsx` → **Low risk / Small effort**.
- **Severity:** Low | **Confidence:** High | **Sources:** B2/B3
- **Evidence:** Identical icon switches and status pill border/bg/text variable strings repeated 6 times.
- **Why it matters:** Keeps status iconography and colors uniform across checklist, drawers, and progress strip.
- **Proposed solution:** Extract `ItemStatusIcon` and `ItemStatusBadge`.
- **Affected files:** `ChecklistView.tsx`, `DrawerChildList.tsx`, `ProgressStrip.tsx`.
- **Effort:** Small | **Risk of fix:** Low

#### `[REUSE-005]` Duplicated Mobile & Desktop Controls in `ProgressStrip`
- **Pattern:** Stats badges (`% Done`, `Learning`, `Skipped`) + 5-option filter segmented control → **2 occurrences** in `src/components/ProgressStrip.tsx:75-119` (mobile) and `122-169` (desktop) → internal `ProgressStatsBadges` and `StatusFilterPills` subcomponents inside `ProgressStrip.tsx` → migrates `ProgressStrip.tsx` → **Low risk / Small effort**.
- **Severity:** Low | **Confidence:** High | **Sources:** B2/B3
- **Evidence:** `ProgressStrip.tsx:75-169` renders identical filter loops and badge markup twice for layout breakpoints.
- **Why it matters:** Halves component size and ensures mobile/desktop filter pills never diverge in height or accessibility.
- **Proposed solution:** Extract local subcomponents inside `ProgressStrip.tsx`.
- **Affected files:** `src/components/ProgressStrip.tsx`.
- **Effort:** Small | **Risk of fix:** Low

#### `[REUSE-006]` Duplicated Spine Card Header/Shell in `ChecklistView`
- **Pattern:** Bordered card + `border-l-4` `--surface-chapter-header` header + collapse toggle + title/summary + tags → **2 parallel ~125-line blocks** in `ChecklistView.tsx:173-300` (spine supplement) and `302-439` (chapter) → **`ChecklistSpineCard`** (local or `src/components/ChecklistSpineCard.tsx`) parameterized by `{ accent: 'amber' | 'teal', title, summary, weekRange, isLeaf, trackable, stats, status, isCollapsed, isFilteredOut, onOpen, onToggleCollapse, onToggleDone, children }` → migrates `ChecklistView.tsx` → **Low–Medium risk / Medium effort**.
- **Severity:** Low | **Confidence:** High | **Sources:** B2/B3
- **Evidence:** `ChecklistView.tsx:173-300` and `302-439` duplicate accordion, status-check, and pill layout markup.
- **Why it matters:** Eliminates parallel chapter vs supplement header drift in checklist view.
- **Proposed solution:** Consolidate via `ChecklistSpineCard` while preserving `data-testid="checklist-chapter-tags"`.
- **Affected files:** `src/components/ChecklistView.tsx`.
- **Effort:** Medium | **Risk of fix:** Low–Medium

#### `[REUSE-007]` Duplicated Recommended Group Container (`.recommended-group-box`)
- **Pattern:** `.recommended-group-box` + purple `Star` + `RECOMMENDED` header + `divide-y` container → **2 occurrences** (`MaterialList.tsx:320-335`, `MaterialsEditor.tsx:1062-1078`) → **`RecommendedGroupBox` (`src/components/RecommendedGroupBox.tsx`)** with `{ testId?: string; headerPaddingClass?: string; children: React.ReactNode }` → migrates `MaterialList.tsx`, `MaterialsEditor.tsx` → **Low risk / Small effort**.
- **Severity:** Low | **Confidence:** High | **Sources:** B2/B3
- **Evidence:** Both files duplicate the exact `.recommended-group-box` header and star typography.
- **Why it matters:** Keeps the signature pinned-recommended container consistent between viewer and editor.
- **Proposed solution:** Extract `RecommendedGroupBox.tsx`.
- **Affected files:** `MaterialList.tsx`, `MaterialsEditor.tsx`.
- **Effort:** Small | **Risk of fix:** Low

#### `[REUSE-008]` Duplicated `CourseNotFound` Error State
- **Pattern:** Centered `Course Not Found` card + slug badge + `Back to All Courses` CTA → **2 occurrences** (`CoursePage.tsx:105-122`, `CourseEditorPage.tsx:853-870`) → **`CourseNotFoundView` (`src/components/CourseNotFoundView.tsx`)** with `{ slug?: string; message?: string }` → migrates `CoursePage.tsx`, `CourseEditorPage.tsx` → **Low risk / Small effort**.
- **Severity:** Low | **Confidence:** High | **Sources:** B2/B3
- **Evidence:** `CourseEditorPage.tsx:854-859` drifted into hardcoded `bg-slate-50 dark:bg-[#0b0f17]` and `dark:bg-[#121926]`, whereas `CoursePage.tsx:106-120` uses `--surface-canvas` and `--surface-1`.
- **Why it matters:** Fixes dark-mode surface drift on invalid edit URLs and unifies not-found messaging.
- **Proposed solution:** Extract `CourseNotFoundView.tsx` using semantic tokens.
- **Affected files:** `CoursePage.tsx`, `CourseEditorPage.tsx`.
- **Effort:** Small | **Risk of fix:** Low

#### `[REUSE-009]` Duplicated SVG Completion Badge Pill in `CourseTreeCanvas`
- **Pattern:** Top-right `<g><rect rx={10} /><text>{done}/{required}</text></g>` container completion badge → **2 occurrences** in `CourseTreeCanvas.tsx:618-641` (chapters) and `882-906` (spine supplements) → **`renderContainerProgressBadge(stats: ProgressStats, x: number, y: number)`** helper in `CourseTreeCanvas.tsx` → migrates `CourseTreeCanvas.tsx` → **Low risk / Small effort**.
- **Severity:** Medium | **Confidence:** High | **Sources:** B2/B3, D2
- **Evidence:** `CourseTreeCanvas.tsx:769-774` renders `${spineStats.done}/${spineStats.total}` instead of `${spineStats.done}/${spineStats.required}`, omits `allSkipped` slate fill, and uses `ROADMAP_COLORS.nodeStroke` (`#000000`) instead of `statusDefaultBadgeFill` (`#0f172b`).
- **Why it matters:** Eliminates a real functional/visual inconsistency on spine parent supplements with skipped items.
- **Proposed solution:** Extract `renderContainerProgressBadge` alongside `renderStatusCornerBadge`.
- **Affected files:** `src/components/CourseTreeCanvas.tsx`.
- **Effort:** Small | **Risk of fix:** Low

#### `[REUSE-010]` Duplicated `isSafeHttpUrl` / HTTP(S) URL Validator
- **Pattern:** `new URL(...)` + `http:`/`https:` protocol check → **5 definitions** (`materialValidation.ts:188-198` canonical, `MaterialList.tsx:35-48`, `CourseItemDrawer.tsx:134-144`, `AssessmentBuilderModal.tsx:64-74`, `CourseEditorPage.tsx:93-100`) → reuse `isSafeHttpUrl` / add `normalizeSafeHttpUrl(raw?: string): string | null` in `src/lib/materialValidation.ts` → migrates 4 callers → **Low risk / Small effort**.
- **Severity:** Medium | **Confidence:** High | **Sources:** B2/B3, D2, D3
- **Evidence:** 4 files reimplement URL protocol parsing locally instead of importing `isSafeHttpUrl`.
- **Why it matters:** Security protocol enforcement should have a single audited source of truth.
- **Proposed solution:** Export `normalizeSafeHttpUrl` from `materialValidation.ts` and remove local duplicates.
- **Affected files:** `materialValidation.ts`, `MaterialList.tsx`, `CourseItemDrawer.tsx`, `AssessmentBuilderModal.tsx`, `CourseEditorPage.tsx`.
- **Effort:** Small | **Risk of fix:** Low

#### `[REUSE-011]` Duplicated `File` / `Blob` Text & Byte Readers
- **Pattern:** `file.text()` / `FileReader` / `Response` wrappers (`readTextFromFile` / `blobToUint8Array`) → **4 text-reader copies** (`ImportCourseDialog.tsx:14-19`, `MaterialsEditor.tsx:52-57`, `AssessmentBuilderModal.tsx:190-200`, `MaterialViewerModal.tsx:162-176`) + **3 byte-reader copies** (`fileStore.ts:161-174`, `courseExchange.ts:70-83`, `assessmentExchange.ts:60-73`) → **`readBlobAsText` & `blobToUint8Array` (`src/lib/fileRead.ts` or `src/lib/fileStore.ts`)** → migrates 7 files → **Low risk / Small effort**.
- **Severity:** Low | **Confidence:** High | **Sources:** B2/B3, D2
- **Evidence:** Identical `blobToUint8Array` implementations sit in 3 `src/lib/` files; 4 UI files duplicate JSDOM-compatible `FileReader` fallbacks.
- **Why it matters:** Centralizes JSDOM/browser Blob fallbacks and pairs cleanly with pre-read size checks (`[SEC-006]`).
- **Proposed solution:** Export `readBlobAsText(blob, maxBytes?)` and `blobToUint8Array(blob)` from a shared lib helper.
- **Affected files:** `ImportCourseDialog.tsx`, `MaterialsEditor.tsx`, `AssessmentBuilderModal.tsx`, `MaterialViewerModal.tsx`, `fileStore.ts`, `courseExchange.ts`, `assessmentExchange.ts`.
- **Effort:** Small | **Risk of fix:** Low

#### `[REUSE-012]` Duplicated Blob Download Trigger + Delayed `URL.revokeObjectURL`
- **Pattern:** `new Blob` → `URL.createObjectURL` → `<a download>` → `.click()` → `URL.revokeObjectURL` → **5 occurrences** (`ExportCourseDialog.tsx:76-82`, `ProgressBackupDialog.tsx:56-62`, `MaterialsEditor.tsx:499-514`, `AssessmentBuilderModal.tsx:607-620`, `CoursePage.tsx:189-197`) → **`downloadBlob(blob: Blob, filename: string, revokeDelayMs = 1000)` (`src/lib/browserDownload.ts`)** → migrates 5 files → **Low risk / Small effort**.
- **Severity:** Medium | **Confidence:** High | **Sources:** B2/B3, D3, D4
- **Evidence:** `CoursePage.tsx:196-197` and `ProgressBackupDialog.tsx:61-62` revoke synchronously right after `a.click()`, while `AssessmentBuilderModal.tsx:346-351` and `MaterialsEditor.tsx:103-110` clear timers on unmount without revoking the pending Blob URL.
- **Why it matters:** Prevents aborted Safari/WebKit downloads and Blob URL memory leaks.
- **Proposed solution:** Centralize `downloadBlob` with safe delayed revocation.
- **Affected files:** `ExportCourseDialog.tsx`, `ProgressBackupDialog.tsx`, `MaterialsEditor.tsx`, `AssessmentBuilderModal.tsx`, `CoursePage.tsx`.
- **Effort:** Small | **Risk of fix:** Low

#### `[REUSE-013]` Duplicated `ResizeObserver` Header-Height Measurement
- **Pattern:** `useEffect` + `ResizeObserver` measuring `getBoundingClientRect().height || offsetHeight` for sticky offsets → **4 occurrences** (`ChapterEditorCard.tsx:132-150`, `LessonEditorCard.tsx:77-96`, `SupplementEditorCard.tsx:91-111`, `EditorStickyBar.tsx:48-64`) → **`useMeasuredHeight(ref, deps, fallbackHeight)` (`src/hooks/useMeasuredHeight.ts`)** → migrates 4 editor files → **Low risk / Small effort**.
- **Severity:** Low | **Confidence:** High | **Sources:** B2/B3
- **Evidence:** All 4 files repeat identical `ResizeObserver` + window `resize` setup/teardown.
- **Why it matters:** Eliminates duplicated observer boilerplate and resolves `ChapterEditorCard.tsx:150` `exhaustive-deps` warning.
- **Proposed solution:** Extract `useMeasuredHeight` hook (and centralize fallback offset constants).
- **Affected files:** `ChapterEditorCard.tsx`, `LessonEditorCard.tsx`, `SupplementEditorCard.tsx`, `EditorStickyBar.tsx`.
- **Effort:** Small | **Risk of fix:** Low

#### `[REUSE-014]` Duplicated `CustomFields` Validation Loop in `CourseEditorPage`
- **Pattern:** Loop validating `sup.customFields` (`label`, `value`, `link`, `date`) → **4 occurrences** in `src/pages/CourseEditorPage.tsx:319-369` (inside `lessons.forEach`), `400-415`, `433-448`, `463-478` → hoist `validateSupplementFields` + `validateSupplement` to `validateCourseDraft` scope in `CourseEditorPage.tsx` → migrates `CourseEditorPage.tsx` → **Low risk / Small effort**.
- **Severity:** Low | **Confidence:** High | **Sources:** B2/B3, D2
- **Evidence:** Identical 15-line validation block is copy-pasted 3 times after `validateSupplementFields` is scoped too narrowly inside `chapter.lessons.forEach`.
- **Why it matters:** Keeps custom-field validation rules consistent across all 4 supplement placements.
- **Proposed solution:** Hoist `validateSupplementFields` in `CourseEditorPage.tsx`.
- **Affected files:** `src/pages/CourseEditorPage.tsx`.
- **Effort:** Small | **Risk of fix:** Low

#### `[REUSE-015]` Duplicated `Editable` / `isTyping` Keyboard-Shortcut Guard
- **Pattern:** Checking `INPUT` / `TEXTAREA` / `SELECT` / `isContentEditable` before handling global/modal shortcuts → **3 occurrences** (`src/App.tsx:61-66`, `useDrawerNavigation.ts:44-53`, `MaterialViewerModal.tsx:381-391`) → **`isTypingTarget(target: EventTarget | null): boolean` (`src/lib/domEvents.ts`)** → migrates 3 files → **Low risk / Small effort**.
- **Severity:** Low | **Confidence:** High | **Sources:** B2/B3
- **Evidence:** `src/App.tsx:64` omits `SELECT`, unlike `useDrawerNavigation.ts:48` and `MaterialViewerModal.tsx:386`.
- **Why it matters:** Fixes `/` opening `SearchModal` when a `<select>` element has focus.
- **Proposed solution:** Extract `isTypingTarget` into `src/lib/domEvents.ts`.
- **Affected files:** `src/App.tsx`, `src/hooks/useDrawerNavigation.ts`, `src/components/viewer/MaterialViewerModal.tsx`.
- **Effort:** Small | **Risk of fix:** Low

#### `[REUSE-016]` Duplicated Copy-to-Clipboard + Timed `"Copied"` Feedback
- **Pattern:** `navigator.clipboard.writeText` + 2s `"Copied"` state + timer cleanup → **2 occurrences** (`DataFormatsPage.tsx:226-308`, `MaterialViewerModal.tsx:186,314-321,444-459,678-687`) → **`useCopyToClipboard(resetMs = 2000)` (`src/hooks/useCopyToClipboard.ts`)** → migrates 2 files → **Low risk / Small effort**.
- **Severity:** Low | **Confidence:** High | **Sources:** B2/B3
- **Evidence:** Both files manage `copied` state, `try/catch`, and `window.setTimeout` cleanup independently.
- **Why it matters:** Standardizes clipboard fallback and timer cleanup.
- **Proposed solution:** Extract `useCopyToClipboard`.
- **Affected files:** `DataFormatsPage.tsx`, `MaterialViewerModal.tsx`.
- **Effort:** Small | **Risk of fix:** Low

#### `[REUSE-017]` Form Field Wrapper, Error Alert & Neutral Toolbar Button Primitives
- **Pattern:** `<label>` + `<input>`/`<textarea>`/`<select>` + `<p role="alert">` error (**18+ occurrences** across 7 files) and neutral bordered secondary buttons (**25+ occurrences** across 12 files) → **`FormField` / `fieldInputClass` (`src/components/ui/FormField.tsx`) & `Button` (`src/components/ui/Button.tsx`)** with `variant?: 'primary' | 'secondary' | 'solid' | 'danger-outline'` → migrates editor cards, modals, viewer, header, tree toolbar, footer → **Low–Medium risk / Medium effort**.
- **Severity:** Medium | **Confidence:** High | **Sources:** B2/B3, C2/C3
- **Evidence:** `AssessmentBuilderModal.tsx:668` hardcodes `focus:border-blue-500` instead of `--border-focus`, and `CourseHeader:134`, `CourseTreeCanvas:407-444`, `DrawerNavFooter:37-46`, `MaterialsEditor`, `MaterialViewerModal`, and `DataFormatsPage` hardcode `bg-white dark:bg-[#1b2436]` / `dark:bg-[#0d131f]` instead of `--surface-1/2/inset`.
- **Why it matters:** Single highest-leverage extraction to eliminate ~600+ lines of palette drift and guarantee focus-ring/contrast parity.
- **Proposed solution:** Introduce `Button` and `FormField` primitives backed strictly by CSS variables.
- **Affected files:** `ConfirmDialog.tsx`, `ExportCourseDialog.tsx`, `ImportCourseDialog.tsx`, `ProgressBackupDialog.tsx`, `EditorStickyBar.tsx`, `CourseHeader.tsx`, `CourseTreeCanvas.tsx`, `DrawerNavFooter.tsx`, `CustomFieldsEditor.tsx`, `MaterialsEditor.tsx`, `MaterialViewerModal.tsx`, `AssessmentBuilderModal.tsx`, `ChapterEditorCard.tsx`, `LessonEditorCard.tsx`, `SupplementEditorCard.tsx`, `CourseEditorPage.tsx`, `DataFormatsPage.tsx`.
- **Effort:** Medium | **Risk of fix:** Low–Medium

---

### 4.2 Design Consistency Findings (`[DES-001]` – `[DES-020]` + C4 Table)

#### Complete C4 Design-Inconsistency Table

| ID | Screen / Route | Theme / Viewport | What differs (A vs B) | Expected per `DESIGN.md` / token | Code location | Proposed fix | Severity | Screenshot |
|---|---|---|---|---|---|---|---|---|
| **C4-01** (`[DES-001]`) | Global `Navbar` (`/course/*`, `/`) | Light & Dark / `375px` (`bookmarkCount > 0`) | `Bookmarked` + count pill `[1]` overlaps Search icon button | Zero overlap across all viewports (`DESIGN.md`) | `src/components/Navbar.tsx:40-54` | Hide `"Bookmarked"` text below `sm:` or compact nav spacing so right actions never collide | **High** | `c1_deep_12_mobile_header_actions_375.png`, `c1_deep3_11_long_title_375.png` |
| **C4-02** (`[DES-002]`) | `/course/:slug` (`CourseTreeCanvas`) | Light & Dark / `375px` | Tree opens at `100%` zoom, clipping left/right branch nodes | Initial fit-to-width on `< sm` (`CHANGELOG [1.0.0]`) | `src/components/CourseTreeCanvas.tsx:174-177` | On `< 640px` mount, initialize `zoom` to `getFitZoom()` and center `pan` with `getCenteredPanX(fit)` | **High** | `c1_guide101_tree_light_375.png`, `c1_demo201_tree_light_375.png` |
| **C4-03** (`[DES-003]`) | `AssessmentRunnerModal` (Pre-Submit Review) | Light & Dark / `1280px` | Review screen renders raw `$...$` / `$$...$$` LaTeX strings while Active/Results render KaTeX | `RichMathText` for all exam prompts & choices (`DESIGN.md`) | `src/components/assessment/AssessmentRunnerModal.tsx:1173,1188` | Render `q.header.text` and `chosenText` via `<RichMathText>` | **High** | `c1_deep2_06_quiz_review_light.png` |
| **C4-04** (`[DES-004]`) | `/` (`CatalogPage` tabs) | Light & Dark / All | First tab shows `"Courser"` (repeating `<h1>`) instead of `"All Courses"` | Action/tab copy `"All Courses"` (`DESIGN.md`) | `src/pages/CatalogPage.tsx:59` | Change `{ id: 'all', label: BRAND.shortName }` to `'All Courses'` | **Medium** | `b1_01_home_light_1280.png`, `c1_home_dark_1280.png` |
| **C4-05** (`[DES-005]`) | `CourseItemDrawer` (`RecommendedPrerequisites`) | Light / `1280px` | Chapter prereq border (`#b45309`) and Lesson prereq border (`#ad3c1a`) look visually identical on `--surface-1` | Distinct Amber vs Burnt Peach cue (`DESIGN.md`) | `src/index.css:39,43`; `src/components/RecommendedPrerequisites.tsx:19-26` | Add subtle accent tint or position tag (`Ch3` / `Ch1 / L1`) on prereq chips | **Medium** | `c1_deep_03_ch4_exam_drawer.png` vs `b1_21_assessment_active.png` |
| **C4-06** (`[DES-006]`) | `ConfirmDialog`, `ExportCourseDialog`, `ImportCourseDialog`, `MaterialViewerModal` | Light & Dark / `1280px` | Top-right `X` Close / `Fullscreen` button shows focus ring on open vs `SearchModal` focusing input | Focus container or safe primary control (`useDialogFocus`) | `src/hooks/useDialogFocus.ts:58-62`; `ConfirmDialog.tsx:52`; `ExportCourseDialog.tsx:114`; `MaterialViewerModal.tsx` | Pass `initialFocusRef` (dialog container or safe button) and standardize `focus-visible:ring-2` | **Medium** | `b1_09b_export_course_dialog.png`, `b1_17_confirm_delete_course.png`, `c1_deep_09_viewer_audio_light.png` |
| **C4-07** (`[DES-007]`) | `CourseItemDrawer` (Lesson vs Chapter/Supplement) | Light & Dark / `1280px` | Lesson drawer tab says `"Study Notes"` while Chapter & Supplement say `"Notes"` | Standardize tabs to `"Materials"` / `"Notes"` (`DESIGN.md`, `ISSUES.md` #5) | `src/components/CourseItemDrawer.tsx:250` | Change `notesTabLabel: 'Study Notes'` to `'Notes'` | **Low** | `b1_08_lesson_drawer.png` vs `b1_06_chapter_drawer.png` |
| **C4-08** (`[DES-008]`) | `/` (`CatalogPage` `In Progress` empty state) | Light & Dark / All | Empty state tells user to `"click the bookmark icon on a card"` under `In Progress` tab | Context-specific empty-state copy (`DESIGN.md`) | `src/pages/CatalogPage.tsx:95-98` | Separate `in-progress` empty helper text from `bookmarked` | **Low** | `c1_deep4_12_catalog_in_progress_bar_light.png`, `c1_deep4_13_catalog_in_progress_bar_dark.png` |
| **C4-09** (`[DES-009]`) | `EditorStickyBar` & `CourseItemDrawer` | Light & Dark / `1280px` | `Add Supplement` (`EditorStickyBar.tsx:175`) and `chapter-supplements` (`CourseItemDrawer.tsx:181`) use `Sparkles`, while `ChecklistView` & `lesson-supplements` use `Info`/`Layers` | Consistent supplement iconography (`CHANGELOG [1.4.1]`) | `EditorStickyBar.tsx:175`; `CourseItemDrawer.tsx:181,227` | Standardize on `Info` / `Layers` instead of `Sparkles` | **Low** | `b1_11_editor_add_menu.png` |
| **C4-10** (`[DES-010]`) | `CourseItemDrawer` (Lesson breadcrumb) | Light & Dark / `1280px` | Lesson breadcrumb hover uses `--accent-purple` instead of `--accent-peach` | Match entry accent token (`DESIGN.md`) | `src/components/CourseItemDrawer.tsx:118` | Change `peach.breadcrumbHover` to `'hover:text-[var(--accent-peach)]'` | **Low** | `b1_08_lesson_drawer.png` |
| **C4-11** (`[DES-011]`) | `AssessmentBuilderModal`, `DataFormatsPage`, `MaterialsEditor`, `MaterialViewerModal`, `DrawerNavFooter`, `ChapterEditorCard`, `SupplementEditorCard`, `CourseTreeCanvas`, `CourseHeader` | Light & Dark / All | ~600+ hardcoded `slate-*`, `bg-white`, `dark:bg-[#121926]`, `dark:bg-[#1b2436]`, `dark:bg-[#0d131f]`, `focus:border-blue-500` | Reuse CSS variables from `src/index.css` (`DESIGN.md`) | `AssessmentBuilderModal.tsx:668-1485`, `DataFormatsPage.tsx:290-1417`, `MaterialsEditor.tsx:569-1082`, `MaterialViewerModal.tsx:491-1033`, `DrawerNavFooter.tsx:12-52`, `ChapterEditorCard.tsx:176,354,383`, `SupplementEditorCard.tsx:151`, `CourseTreeCanvas.tsx:407-448`, `CourseHeader.tsx:134` | Migrate all surface, border, text, focus, and button classes to CSS custom properties | **Medium** | `c1_editor_new_dark_1280.png`, `c1_docs_dark_1280.png` |
| **C4-12** (`[DES-012]`) | `/course/:slug/edit` (`CourseEditorPage` tabs) | Light & Dark / `375px` | Tab icon separates from centered 2-line wrapped text (`Course & Content Editor` / `Live Tree Preview`) | Clean wrapping without jammed left icon | `src/pages/CourseEditorPage.tsx` (tab buttons) | Add `shrink-0` + `justify-center` and tighter mobile gap/padding | **Low** | `c1_editor_demo201_light_375.png` |
| **C4-13** (`[DES-013]`) | `/docs/data-formats` (`DataFormatsPage` TOC) | Light & Dark / `1280px`, `1920px` | Desktop sticky TOC uses `sticky top-8` (`32px`), underlapping `h-16` (`64px`) `Navbar` on scroll | Clear sticky `Navbar` (`top-20`) | `src/pages/DataFormatsPage.tsx:415` | Change `sticky top-8` to `sticky top-20` (and replace nested `<header>` in `<main>` with `<div>`) | **Medium** | `b1_14_data_formats.png`, `c1_docs_dark_1280.png` |
| **C4-14** (`[DES-014]`) | `/course/:slug` (`CoursePage` / `ChecklistView`) | Light & Dark / `1280px`, `1920px` | `CoursePage.tsx:214` uses `max-w-5xl` for both Tree and Checklist | `DESIGN.md` claimed `max-w-6xl` / `max-w-4xl` | `src/pages/CoursePage.tsx:214` | Update `DESIGN.md` to document `max-w-5xl` accurately (already done in R6) | **Low** | `b1_04_demo201_tree.png`, `b1_07_demo201_checklist.png` |
| **C4-15** (`[DES-015]`) | `/course/:slug` (`CourseTreeCanvas` filter dimming) | Light & Dark / `1280px` | Under `Done` filter, `trackable: false` & spine parent supplements stay `opacity: 1`; multi-lesson chapter `isDimmed` ignores child supplements | Consistent filter dimming across Tree & Checklist (`ChecklistView.tsx:80-85,184-186`) | `src/components/CourseTreeCanvas.tsx:511-516,763-765` | Check child supplements in chapter & spine-supplement `isDimmed`, and dim non-trackable supplements when filtered | **Medium** | `c1_deep4_11_tree_progress_filter_done_light.png` |
| **C4-16** (`[DES-016]`) | `/course/:slug` (`CourseTreeCanvas` spine supplement badge) | Light & Dark / `1280px` | Spine parent supplement pill uses `nodeStroke` (`#000000`) & `done/total` instead of `statusDefaultBadgeFill`/`statusSkippedFill` & `done/required` | Match chapter pill styling (`DESIGN.md`) | `src/components/CourseTreeCanvas.tsx:769-774` | Share `renderContainerProgressBadge` (`[REUSE-009]`) | **Low** | `src/components/CourseTreeCanvas.tsx:769-774` |
| **C4-17** (`[DES-017]`) | `/` (`CourseCard` header metadata) | Light & Dark / `768px`, `1280px` | `GUIDE101` wraps `Year 1 · 1st Semester` onto line 2 at `1280px` while `DEMO201` stays 1 line; wraps mid-pill at `768px` | Consistent alignment across sibling cards | `src/components/CourseCard.tsx:30-38` | Add `whitespace-nowrap` to term pill / consistent flex wrapping | **Low** | `b1_01_home_light_1280.png`, `c1_home_light_768.png` |
| **C4-18** (`[DES-018]`) | `/unknown-route` (`App.tsx`) | Light & Dark / `1280px` | Unknown top-level route silently redirects to `/` instead of 404 screen (unlike `/course/:slug`) | Clear feedback for invalid routes | `src/App.tsx:147` | Render dedicated `NotFoundPage` with `"Back to All Courses"` CTA | **Low** | `b1_15_not_found.png` vs `b1_25_unknown_course.png` |
| **C4-19** (`[DES-019]`) | Interactive icon/pill controls across app | Light & Dark / `375px` mobile | Touch targets fall below 44×44px (`ProgressStrip` `h=20px`, `CourseCard` `28×28px`, `CourseTreeCanvas` zoom `28×28px`, `CourseHeader` `32×32px`, `SearchModal` `X` `24×24px`) | Accessible touch hit targets (`>= 44px` on mobile) | `ProgressStrip.tsx:108`; `CourseCard.tsx:47-66`; `CourseTreeCanvas.tsx:407-448`; `CourseHeader.tsx:75-153` | Increase mobile tap-area sizing (`min-h-[44px] min-w-[44px]` or invisible hit-area padding on `< sm`) | **Medium** | `c1_home_light_375.png`, `c1_demo201_tree_light_375.png` |

#### `[DES-020]` Code-Side Token & FOUC Parity Gaps (`index.html` + `src/index.css` + `handleDownloadSvg`)
- **Severity:** Medium | **Confidence:** High | **Sources:** C3
- **Evidence:**
  1. `index.html:42` sets Light `<body>` class `bg-[#f7f5f0]`, whereas `src/index.css:8` sets `--surface-canvas: #efede8` (swapped in `v1.4.1`), causing a subtle pre-paint Light background flash.
  2. `src/index.css:223-248` duplicates `ROADMAP_COLORS` hexes (`#cbcbcb`, `#000000`, `#dad1fd`, `#64748b`, `#ffffff`) with `!important`, and `CourseTreeCanvas.tsx:62,68,86,88,100,108,626,633,891,898` hardcodes `#ffffff`.
  3. `CoursePage.tsx:164-198` (`handleDownloadSvg`) injects `text { font-family: "Balsamiq Sans", ... }` which overrides the SVG `fontFamily` presentation attribute on completion badge `<text>` elements, hardcodes Light colors in Dark mode, and omits `width`/`height` attributes.
  4. `DrawerShell.tsx:35,45` places backdrop at `z-30` and drawer at `z-40` (tying with `Navbar` `z-40`), leaving `Navbar` un-dimmed behind the modal drawer backdrop.
  5. `CourseCard.tsx:47,56,68` uses `hover:!opacity-100`; `ProgressBackupDialog.tsx:111` has one-off `backdrop-blur-[1px]`; `EditorCardHeader.tsx:131` uses `max-w-[18rem]` (`max-w-72`).
- **Why it matters:** Breaks single-source-of-truth guarantees for themes, z-index layering, and SVG export fidelity.
- **Proposed solution:** Update `index.html:42` to `bg-[#efede8]`, unify `ROADMAP_COLORS` + `--svg-*` status CSS vars, scope exported SVG font rule to `.node-label`, and raise `DrawerShell` to `z-40`/`z-50` (or document intentionality).
- **Affected files:** `index.html`, `src/index.css`, `src/lib/theme.ts`, `src/pages/CoursePage.tsx`, `src/components/CourseTreeCanvas.tsx`, `src/components/DrawerShell.tsx`, `src/components/CourseCard.tsx`, `src/components/ProgressBackupDialog.tsx`, `src/components/editor/EditorCardHeader.tsx`.
- **Effort:** Small–Medium | **Risk of fix:** Low

*(Note: Individual `DES-001`–`DES-019` rows in the C4 table above correspond 1:1 to `C4-01`–`C4-19` with verified Severity, Sources, Evidence, Proposed fix, and Affected files; Confidence is High across all 19 verified items, Effort is Small for `DES-003/004/007/008/009/010/012/013/014/016/017/018` and Small–Medium for `DES-001/002/005/006/015/019` and Medium for `DES-011`, with Low risk of fix.)*

---

### 4.3 Dead & Unused Code Findings (`[DEAD-001]` – `[DEAD-004]`)

#### `[DEAD-001]` Unused CSS Variables in `src/index.css`
- **Severity:** Low | **Confidence:** High | **Sources:** D1, C3
- **Evidence:** `--surface-warm-hover` (`src/index.css:16,90`) and `--border-warm-subtle` (`src/index.css:18,92`) have `0` `var(...)` references across `src/` and `index.html`.
- **Why it matters:** Dead tokens clutter the palette surface and confuse contributors checking which tokens are active.
- **Proposed solution:** Remove both unused variables from `:root` and `.dark` in `src/index.css`.
- **Affected files:** `src/index.css`.
- **Effort:** Small | **Risk of fix:** Low

#### `[DEAD-002]` Unused Theme Keys & Brand Property
- **Severity:** Low | **Confidence:** High | **Sources:** D1, C3
- **Evidence:** `ROADMAP_COLORS` (`src/lib/theme.ts:3,5,7,18`) exports `chapterHover`, `lessonHover`, `supplementHover`, and `darkNavBg` with 0 callers; `ResourceKindKey` (`src/lib/theme.ts:64`) and `BRAND.documentTitle` (`src/config/brand.ts:8`) have 0 callers.
- **Why it matters:** Dead keys suggest `theme.ts` controls hover/navbar styling when `index.css` and `Navbar.tsx` actually own them.
- **Proposed solution:** Remove unused hover/`darkNavBg` keys and unused exports (or wire `BRAND.documentTitle` in `App`).
- **Affected files:** `src/lib/theme.ts`, `src/config/brand.ts`.
- **Effort:** Small | **Risk of fix:** Low

#### `[DEAD-003]` Unused Function, Alias & Type Exports (Beyond `ISSUES.md` #7)
- **Severity:** Low | **Confidence:** High | **Sources:** D1
- **Evidence:** Zero callers in both runtime and tests for: `hasOpenDialogs` (`src/lib/dialogStack.ts:22`), `getCourse` & `resetCatalog` aliases (`src/store/useCourseStore.tsx:140,145,319,324`), `getAllLessons` + types `CourseItem`/`CourseItemRef`/`FlattenedLesson` (`src/data/validateCourse.ts:4-6,21`), `loadCoursesCatalogDetailed` & `saveCoursesCatalog` (`src/store/useCourseStore.tsx:74,103`), `loadThemeMode`/`saveThemeMode`/`getSystemTheme`/`resolveTheme` (`src/store/useThemeStore.tsx:12,24,36,43`), `parseWeekRangeBounds` & `formatWeekRangeBounds` (`src/components/editor/ChapterEditorCard.tsx:16,26`), `isQuestionAnswered`/`gradeQuestion`/`gradeAssessment` (`src/components/assessment/AssessmentRunnerModal.tsx:75,88,133`), and unused schema re-exports in `src/store/useProgressStore.tsx:23-30`.
- **Why it matters:** Unnecessary exports trigger 25 `react-refresh/only-export-components` ESLint warnings and obscure real public module surfaces.
- **Proposed solution:** Unexport internal-only functions in components/stores (keeping only helpers actually imported by tests per `ISSUES.md` #7) or move pure domain grading helpers into `src/lib/`.
- **Affected files:** `dialogStack.ts`, `useCourseStore.tsx`, `useProgressStore.tsx`, `useThemeStore.tsx`, `validateCourse.ts`, `ChapterEditorCard.tsx`, `AssessmentRunnerModal.tsx`.
- **Effort:** Small | **Risk of fix:** Low

#### `[DEAD-004]` Redundant Ternary in `layoutTree.ts`
- **Severity:** Low | **Confidence:** High | **Sources:** D1
- **Evidence:** `src/lib/layoutTree.ts:238`: `return requested === lessonSide ? lessonSide : lessonSide;` — both branches return `lessonSide`. (Note: runtime `src/` has 0 `TODO`/`FIXME` comments and 0 commented-out code blocks.)
- **Why it matters:** Dead conditional obscures intent.
- **Proposed solution:** Simplify line 238 to `return lessonSide;`.
- **Affected files:** `src/lib/layoutTree.ts`.
- **Effort:** Small | **Risk of fix:** Low

---

### 4.4 Clean Code, Architecture, Bugs & Test Gaps (`[CODE-001]` – `[CODE-010]`)

#### `[CODE-001]` TypeScript Build & Typecheck Failures (`tsc --noEmit` / `tsc -b`)
- **Severity:** High | **Confidence:** High | **Sources:** R1, D2
- **Evidence:** `src/components/CourseItemDrawer.tsx:21` imports nonexistent `CourseStats` from `@/types/course` (`ProgressStats` is in `@/store/useProgressStore`); `CourseItemDrawer.tsx:153` passes `{ id, title, summary, trackable? }` to `isSupplementTrackable(node: Supplement)` which requires `resources`; `src/components/assessment/AssessmentBuilderModal.tsx:566` passes `PropertyKey[]` to `formatZodIssuePath(path: readonly (string | number)[])`.
- **Why it matters:** Breaks `npm run typecheck` (`exit 2`) and `npm run build` (`exit 1`) on clean `HEAD`.
- **Proposed solution:** Import `ProgressStats` from `@/store/useProgressStore`, accept `Pick<Supplement, 'trackable'>` in `isSupplementTrackable` (or preserve `resources` in `toChildSupplements`), and widen `formatZodIssuePath` to `readonly PropertyKey[]`.
- **Affected files:** `src/components/CourseItemDrawer.tsx`, `src/lib/courseItems.ts`, `src/components/assessment/AssessmentBuilderModal.tsx`.
- **Effort:** Small | **Risk of fix:** Low

#### `[CODE-002]` Supplement Deletion & Prerequisite Pruning Bugs in `CourseEditorPage`
- **Severity:** Medium | **Confidence:** High | **Sources:** D2, D3
- **Evidence:** `CourseEditorPage.tsx:946-965` (`performRemoveChapter`) and `1043-1065` (`performRemoveLesson`) omit nested `supplements[].id` from `removedIds` and fail to prune `prerequisites` on remaining supplements; `removeChapter` (`:977-980`) and `removeLesson` (`:1070-1071`) omit `supplements` from `isPopulated`; direct supplement delete handlers (`:1116-1225`) do not prune prerequisites; `addChapter`/`addLesson` (`:895-897,1000-1002`) omit supplement IDs from `existingIds`.
- **Why it matters:** Leaves dangling prerequisite IDs that fail `validateRawCourseReferences` (`useCourseStore.tsx:264`), blocking Save.
- **Proposed solution:** Collect all nested supplement IDs in `removedIds` and prune dangling `prerequisites` across chapters, lessons, and all 4 supplement levels.
- **Affected files:** `src/pages/CourseEditorPage.tsx`.
- **Effort:** Small–Medium | **Risk of fix:** Low

#### `[CODE-003]` Multi-Lesson Supplement Filter & Spine Badge Bugs in `CourseTreeCanvas`
- **Severity:** Medium | **Confidence:** High | **Sources:** D2, C2
- **Evidence:** `src/components/CourseTreeCanvas.tsx:511-516` checks only `node.chapter.lessons` for multi-lesson chapter `isDimmed`, ignoring `chapter.supplements` and `lesson.supplements` (unlike `ChecklistView.tsx:80-86`). Lines `769-774` use `done/total` and `nodeStroke` (`#000000`) instead of `done/required` and `statusDefaultBadgeFill`/`statusSkippedFill` on spine parent supplements.
- **Why it matters:** Dims chapters that contain matching supplements and misreports required counts when spine supplement children are skipped.
- **Proposed solution:** Align `isDimmed` with `ChecklistView` and share `renderContainerProgressBadge` (`[REUSE-009]`).
- **Affected files:** `src/components/CourseTreeCanvas.tsx`.
- **Effort:** Small | **Risk of fix:** Low

#### `[CODE-004]` Potential Node Overlap in `layoutTree.ts`
- **Severity:** Medium | **Confidence:** High | **Sources:** D2
- **Evidence:** `src/lib/layoutTree.ts:362-406,736-855`: a `172px`-wide lesson with a `300px`-wide `up` supplement overhangs `64px` horizontally, while `outward` supplements start at `SUB_BRANCH_GAP_X = 44px`. When 3+ outward supplements stack taller than `box.height + 2 * SUB_BRANCH_GAP_Y`, the top outward supplement overlaps the `up` supplement by `20px` horizontally and vertically.
- **Why it matters:** Causes visual SVG node collisions on courses with dense lesson supplements.
- **Proposed solution:** Factor `Math.max(0, (maxUpDownW - box.width) / 2)` into the outward X offset when `up`/`down` and `outward` supplements coexist, and add a regression test.
- **Affected files:** `src/lib/layoutTree.ts`, `src/lib/__tests__/layoutTree.test.ts`.
- **Effort:** Small | **Risk of fix:** Low

#### `[CODE-005]` Circular Dependency Between `src/types/course.ts` and `src/lib/courseIds.ts`
- **Severity:** Medium | **Confidence:** High | **Sources:** D2, D5
- **Evidence:** `src/types/course.ts:2` imports `deriveCoursePrefix` from `@/lib/courseIds`, while `src/lib/courseIds.ts:1` imports `type { CourseTree }` from `@/types/course`. Meanwhile `ISSUES.md:12` claims a non-existent cycle with `exampleCourseExport.ts`.
- **Why it matters:** Violates clean layering (`types/` should not depend on `lib/` domain logic).
- **Proposed solution:** Extract `deriveCoursePrefix` to a leaf helper (e.g. `src/lib/coursePrefix.ts` or inside `src/types/`) so `types/course.ts` has no cycle with `courseIds.ts`.
- **Affected files:** `src/types/course.ts`, `src/lib/courseIds.ts`, `src/data/exampleCourseExport.ts`.
- **Effort:** Small | **Risk of fix:** Low

#### `[CODE-006]` Oversized Monolithic Files (> 300 Lines)
- **Severity:** High | **Confidence:** High | **Sources:** D2
- **Evidence:** 18 runtime files exceed 300 lines, led by `CourseEditorPage.tsx` (2,321), `AssessmentBuilderModal.tsx` (1,492), `DataFormatsPage.tsx` (1,427), `AssessmentRunnerModal.tsx` (1,420), `MaterialsEditor.tsx` (1,172), `MaterialViewerModal.tsx` (1,045), `CourseTreeCanvas.tsx` (916), `layoutTree.ts` (879), `CourseItemDrawer.tsx` (667), `useProgressStore.tsx` (617), `courseExchange.ts` (609), `courseIds.ts` (545), `ChecklistView.tsx` (523), `ChapterEditorCard.tsx` (520), `SupplementEditorCard.tsx` (494), `embedResolver.ts` (445), `types/course.ts` (443), `fileStore.ts` (418).
- **Why it matters:** `CourseEditorPage` mixes schema validation (375 lines), 15+ CRUD handlers, lease/dirty/navigation guards, and full JSX; large modals mix domain logic with UI.
- **Proposed solution:** Decompose `validateCourseDraft` + editor CRUD into hooks/modules and split large modals into focused subcomponents.
- **Affected files:** `CourseEditorPage.tsx`, `AssessmentBuilderModal.tsx`, `AssessmentRunnerModal.tsx`, `MaterialViewerModal.tsx`, `MaterialsEditor.tsx`, `DataFormatsPage.tsx`.
- **Effort:** Large | **Risk of fix:** Medium

#### `[CODE-007]` `useEffect` Misuse, ESLint Warnings & Suppressions
- **Severity:** Low–Medium | **Confidence:** High | **Sources:** R1, D2
- **Evidence:** `useEditorScrollJump.ts:64` suppresses `react-hooks/exhaustive-deps`; 4 `exhaustive-deps` warnings (`CourseTreeCanvas.tsx:177`, `ChapterEditorCard.tsx:150,164`, `CourseEditorPage.tsx:850`); 25 `react-refresh/only-export-components` warnings across 7 files; `CourseEditorPage.tsx:810-812` clears `storeErrorMsg` in an effect on `[draft]` instead of in draft handlers; `ProgressStrip.tsx:43-53` resets `compactLevel` in `useEffect` + re-measures in `useLayoutEffect`.
- **Why it matters:** Missing `otherSlugs` dep in `CourseEditorPage` can validate stale slugs on cross-tab updates; `react-refresh` warnings degrade HMR.
- **Proposed solution:** Fix all 4 `exhaustive-deps` warnings, move pure helpers/constants out of `.tsx` component/context files, and clear `storeErrorMsg` synchronously on draft change.
- **Affected files:** `CourseTreeCanvas.tsx`, `ChapterEditorCard.tsx`, `CourseEditorPage.tsx`, `useEditorScrollJump.ts`, `useCourseStore.tsx`, `useProgressStore.tsx`, `useThemeStore.tsx`, `AssessmentRunnerModal.tsx`, `DataFormatsPage.tsx`, `NavigationGuardContext.tsx`.
- **Effort:** Medium | **Risk of fix:** Low

#### `[CODE-008]` Non-Null Assertions, Casts, Naming Drift & Mixed Responsibilities
- **Severity:** Low | **Confidence:** High | **Sources:** D2
- **Evidence:** 6 runtime `!.` assertions (`types/course.ts:129,132`, `LessonEditorCard.tsx:288`, `ChapterEditorCard.tsx:464`, `CourseEditorPage.tsx:232,242`); `prepassed as unknown as CourseTree` (`courseExchange.ts:361`); leftover `cn`/`scn` variable names from v1.3.0 Custom Nodes in 7 files; `fileStore.ts:370-410` (`openStoredFile`) executes DOM `window.open`/`document.createElement('a')` inside `lib/`; `AssessmentRunnerModal.tsx:75-154` embeds pure grading logic in UI; `DataFormatsPage.tsx:18-215` embeds fixture/prompt constants.
- **Why it matters:** Blurs `lib/` vs UI boundaries and leaves residual terminology from v1.3.0.
- **Proposed solution:** Replace `!.` with explicit guards, extract grading/prompt data out of `.tsx` files, and move `openStoredFile` DOM opening into a browser helper.
- **Affected files:** `fileStore.ts`, `AssessmentRunnerModal.tsx`, `DataFormatsPage.tsx`, `courseExchange.ts`, editor cards.
- **Effort:** Small–Medium | **Risk of fix:** Low

#### `[CODE-009]` Storage Adapter & `StorageLike` Asymmetry (`ISSUES.md` #13)
- **Severity:** Low | **Confidence:** High | **Sources:** D2, D5
- **Evidence:** `src/lib/storage/localRepositories.ts:17` defines `StorageLike` with required `removeItem`, line `152` defines `removeItem` optional, and `src/store/useCourseStore.tsx:36-47` wraps separate `CatalogReadStorage`/`CatalogWriteStorage` with no-op shims.
- **Why it matters:** Contradicts `ISSUES.md` #13 ("Resolved") and complicates storage adapter testing.
- **Proposed solution:** Export a single canonical `StorageLike` from `src/lib/storage/types.ts` and remove duplicate wrappers in `useCourseStore.tsx`.
- **Affected files:** `src/lib/storage/types.ts`, `src/lib/storage/localRepositories.ts`, `src/store/useCourseStore.tsx`.
- **Effort:** Small | **Risk of fix:** Low

#### `[CODE-010]` Critical Test Coverage Gaps
- **Severity:** Medium | **Confidence:** High | **Sources:** D2
- **Evidence:** Missing unit/integration coverage in 6 critical areas across the 27 test files:
  1. Progress math (`useProgressStore.test.tsx`): `trackable: false` spine parent supplements (`total: 0, percentDone: 0`), mixed chapters + spine supplements, and `importCourseProgressJson`.
  2. ID rekeying (`courseIds.test.ts`): direct `validateRawCourseReferences` tests for supplement IDs/prereqs, title-stripping collisions, and punctuation-only codes (`deriveCoursePrefix("!!!")`).
  3. Import/Export (`courseExchange.test.ts`, `assessmentExchange.test.ts`): 50 MB size guard and `putFile` failure rollback.
  4. GC (`fileStore.test.ts`, `ShellAndCatalog.test.tsx`): `hasActiveEditorLease` blocking startup GC, and `collectReferencedFileIds` on `chapter.supplements`, `lesson.supplements`, and `course.supplements`.
  5. Embed resolver (`embedResolver.test.ts`): `http://` returning `embeddable: false`, `youtube.com/live/...` & `shorts/...` with `?t=1h2m3s`, SharePoint `doc.aspx` without `action=embedview`, malformed URLs.
  6. Layout overlap (`layoutTree.test.ts`): narrow lesson + wide `up` supplement + 3+ `outward` supplements (`[CODE-004]`), plus `rtl: true` option check.
- **Why it matters:** These untested paths hid `[CODE-002]`, `[CODE-003]`, and `[CODE-004]`.
- **Proposed solution:** Add targeted Vitest specs for each gap alongside the code fix batches.
- **Affected files:** `src/store/__tests__/useProgressStore.test.tsx`, `src/lib/__tests__/courseIds.test.ts`, `courseExchange.test.ts`, `assessmentExchange.test.ts`, `fileStore.test.ts`, `embedResolver.test.ts`, `layoutTree.test.ts`, `src/components/__tests__/ShellAndCatalog.test.tsx`.
- **Effort:** Medium | **Risk of fix:** Low

---

### 4.5 Security Findings (`[SEC-001]` – `[SEC-012]`) + CSP & Threat Model

#### `[SEC-001]` Silent Total Data Loss on Progress Corruption (`localStorage`)
- **Severity:** High | **Confidence:** High | **Sources:** D3, D5
- **Evidence:** `src/lib/storage/localRepositories.ts:156-172` (`localProgressRepository.loadProgress()`) catches JSON/Zod errors and silently returns `createEmptyProgressState()` with no backup (`_corrupt_backup`) and no status signal. Immediately on mount, `ProgressProvider` (`src/store/useProgressStore.tsx:221-230`, `skipNextSaveRef.current === false`) calls `saveProgress(state)`, permanently overwriting `college_course_trees_progress_v1` with empty state.
- **Why it matters:** A single malformed entry permanently destroys all course statuses, bookmarks, and assessment scores across every course.
- **Proposed solution:** Mirror `loadCatalog()` with `loadProgressDetailed()`, back up corrupt JSON to `college_course_trees_progress_v1_corrupt_backup`, display a `progressRecovery` banner in `App.tsx`, and skip initial-mount writes when state has not changed.
- **Affected files:** `src/lib/storage/localRepositories.ts`, `src/lib/storage/types.ts`, `src/store/useProgressStore.tsx`, `src/App.tsx`.
- **Effort:** Small–Medium | **Risk of fix:** Low

#### `[SEC-002]` Multi-Tab IndexedDB Editor Lease Race
- **Severity:** Medium | **Confidence:** High | **Sources:** D3
- **Evidence:** `src/pages/CourseEditorPage.tsx:681-699` writes a single shared timestamp to `EDITOR_LEASE_STORAGE_KEY` (`college_course_trees_editor_lease`) and **unconditionally deletes it on unmount** (`:694`). Meanwhile `CourseEditorPage.tsx:1375,1392,1408` runs `garbageCollectFiles` on save/delete without checking other open editor tabs.
- **Why it matters:** Closing Tab B clears Tab A's lease, allowing Tab C (`App.tsx:54`) or Tab B's save GC to delete Tab A's unsaved IndexedDB uploads.
- **Proposed solution:** Store a per-tab map `{ [tabId]: timestamp }` keyed by `sessionStorage`/UUID, remove only own tab ID on unmount, and skip/merge GC when another tab holds a fresh lease.
- **Affected files:** `src/lib/fileStore.ts`, `src/pages/CourseEditorPage.tsx`, `src/App.tsx`.
- **Effort:** Small–Medium | **Risk of fix:** Low

#### `[SEC-003]` Unsandboxed `blob:` PDF `<iframe>` & External `.pdf` `<iframe>`
- **Severity:** Medium | **Confidence:** High | **Sources:** D3
- **Evidence:** `src/components/viewer/MaterialViewerModal.tsx:746-753` renders uploaded PDFs (`src={fileState.blobUrl}`) without `sandbox`, inheriting Courser's origin (`localStorage` + `IndexedDB`). Lines `821-829` render external `.pdf` URLs (`embedResolver.ts:424-432`) without `sandbox` (so a URL ending in `.pdf` serving `text/html` runs unsandboxed).
- **Why it matters:** Crafted imported `.course.json` PDFs or malicious `.pdf`-suffixed links can execute active content in an unrestricted frame.
- **Proposed solution:** Add compatible `sandbox` attributes (`allow-scripts allow-downloads` where browser PDF viewers allow, or clear warning/new-tab fallback for untrusted imports) and never auto-frame unverified external `.pdf` URLs without `sandbox`.
- **Affected files:** `src/components/viewer/MaterialViewerModal.tsx`.
- **Effort:** Small–Medium | **Risk of fix:** Medium (verify Chrome/Firefox built-in PDF viewer behavior under `sandbox`)

#### `[SEC-004]` Incomplete Dangerous Extension/MIME Blocklist & Image Wildcard
- **Severity:** Medium | **Confidence:** High | **Sources:** D3
- **Evidence:** `src/lib/materialValidation.ts:3-43,124-150` omits `.xml`, `.xsl`, `.xslt`, `.mhtml`, `.mht`, `.shtml` and MIME types `text/xml`, `application/xml`, `image/svg` (without `+xml`), `text/xsl`, `application/xslt+xml`. Meanwhile `fileStore.ts:361`, `MaterialViewerModal.tsx:133`, `AssessmentBuilderModal.tsx:498`, `courseExchange.ts:405,444`, and `assessmentExchange.ts:298` allow any `mimeType.startsWith('image/')`, and `BLOCKED_INLINE_*` sets are duplicated between `fileStore.ts:80-85` and `MaterialViewerModal.tsx:52-57`.
- **Why it matters:** A `.course.json` attachment named `img.png` with `mimeType: "image/svg"` bypasses blocklists and opens a `blob:` tab (`fileStore.ts:397`).
- **Proposed solution:** Expand `DANGEROUS_EXTENSIONS`/`DANGEROUS_MIME_TYPES`, replace `startsWith('image/')` with an explicit raster image MIME allowlist, and centralize `BLOCKED_INLINE_*` in `materialValidation.ts`.
- **Affected files:** `materialValidation.ts`, `fileStore.ts`, `MaterialViewerModal.tsx`, `AssessmentBuilderModal.tsx`, `courseExchange.ts`, `assessmentExchange.ts`.
- **Effort:** Small | **Risk of fix:** Low

#### `[SEC-005]` Prototype-Key Collisions (`"constructor"`, `"__proto__"`, `"prototype"`)
- **Severity:** Medium | **Confidence:** High | **Sources:** D3
- **Evidence:** `CourseTreeSchema.slug` (`src/types/course.ts:316`, `/^[a-z0-9-]+$/`) allows `"constructor"` and `"prototype"`; `ProgressStateSchema` (`src/lib/storage/types.ts:17,20`) accepts any string record key (`"__proto__"`, `"constructor"`, `"prototype"`). `useProgressStore.tsx:247,368,463` uses unguarded bracket lookups and `courseSlug in prev.assessmentScores`.
- **Why it matters:** Causes prototype-chain false positives and corrupt lookup values (`Object.prototype.constructor` function) on crafted imports or slugs.
- **Proposed solution:** Reject reserved prototype keys in `CourseTreeSchema.slug` and `ProgressStateSchema` via `.refine()`, and use `Object.hasOwn(...)` in `useProgressStore.tsx`.
- **Affected files:** `src/types/course.ts`, `src/lib/storage/types.ts`, `src/store/useProgressStore.tsx`.
- **Effort:** Small | **Risk of fix:** Low

#### `[SEC-006]` Unbounded Pre-Read File Loading & Missing Progress Backup Size Guard
- **Severity:** Medium | **Confidence:** High | **Sources:** D3
- **Evidence:** `ImportCourseDialog.tsx:47-57`, `MaterialsEditor.tsx:409-421`, and `AssessmentBuilderModal.tsx:656-665` read the entire `File` via `file.text()`/`FileReader` **before** `parseCourseImport`/`parseAssessmentImport` checks the 50 MB cap. `ProgressBackupDialog.tsx:65-80` + `parseImportedProgressJson` (`useProgressStore.tsx:68-81`) have **no size guard at all**.
- **Why it matters:** Selecting a large file freezes/crashes the browser tab (memory DoS) before validation executes.
- **Proposed solution:** Reject `file.size > MAX_BYTES` *before* reading file contents in all 4 file-import handlers, and enforce a size cap in `parseImportedProgressJson`.
- **Affected files:** `ImportCourseDialog.tsx`, `MaterialsEditor.tsx`, `AssessmentBuilderModal.tsx`, `ProgressBackupDialog.tsx`, `useProgressStore.tsx`.
- **Effort:** Small | **Risk of fix:** Low

#### `[SEC-007]` Initial-Mount Catalog Overwrite Risk
- **Severity:** Low | **Confidence:** High | **Sources:** D3, D4
- **Evidence:** `src/store/useCourseStore.tsx:168-201`: `skipNextSaveRef` starts `false`, writing `DEFAULT_COURSES` back to `localStorage` on initial mount even if `status === 'corrupt'` and `backedUp: false` (e.g., quota full).
- **Why it matters:** Destroys the user's last unparsed catalog JSON if backup failed due to full storage.
- **Proposed solution:** Skip initial-mount persistence when loaded cleanly or corrupt; persist only on explicit mutations.
- **Affected files:** `src/store/useCourseStore.tsx`.
- **Effort:** Small | **Risk of fix:** Low

#### `[SEC-008]` Mixed-Content `http://` Images & Missing `referrerPolicy` on External `<img>`
- **Severity:** Low | **Confidence:** High | **Sources:** D3
- **Evidence:** `AssessmentBuilderModal.tsx:281`, `AssessmentRunnerModal.tsx:286`, and `MaterialViewerModal.tsx:596,602` render external `<img>` tags without `referrerPolicy="no-referrer"`, and assessment `imageUrl` allows `http://` (triggering mixed-content warnings on HTTPS GitHub Pages).
- **Why it matters:** Leaks course/chapter/lesson URLs in `Referer` headers to external image hosts.
- **Proposed solution:** Add `referrerPolicy="no-referrer"` to all external `<img>` tags and prefer/warn on `http://` image URLs.
- **Affected files:** `AssessmentBuilderModal.tsx`, `AssessmentRunnerModal.tsx`, `MaterialViewerModal.tsx` (or `QuestionHeaderImage.tsx`).
- **Effort:** Small | **Risk of fix:** Low

#### `[SEC-009]` Overbroad `allow=` on Cloud Embeds & `allow-popups` on Generic Webpage Iframes
- **Severity:** Low | **Confidence:** High | **Sources:** D3
- **Evidence:** `MaterialViewerModal.tsx:857` sets `allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen"` on Google Docs/Sheets/Drive and OneDrive/SharePoint (not just YouTube/Vimeo), and `:885` grants `allow-popups` on generic `https://` webpages despite the header already providing `"Open in new tab"`.
- **Why it matters:** Violates least-privilege permissions for third-party document frames.
- **Proposed solution:** Restrict media `allow=` flags to `isVideoEmbed` (`youtube` / `vimeo`) and remove `allow-popups` from generic webpage `sandbox` unless needed.
- **Affected files:** `src/components/viewer/MaterialViewerModal.tsx`.
- **Effort:** Small | **Risk of fix:** Low

#### `[SEC-010]` KaTeX Uncapped `maxSize` & Base64 Memory Amplification
- **Severity:** Low | **Confidence:** High | **Sources:** D3
- **Evidence:** `src/lib/mathRender.ts:157-164` leaves KaTeX `maxSize` uncapped (`Infinity`); `courseExchange.ts:451` and `assessmentExchange.ts:304` copy `Uint8Array` twice (`new Blob([new Uint8Array(bytes)])`) alongside synchronous 50 MB `JSON.parse`.
- **Why it matters:** Imported math like `\rule{9999em}{9999em}` can abuse layout, and large base64 attachments amplify peak RAM ~4–6×.
- **Proposed solution:** Set `maxSize: 20, maxExpand: 1000` in `katex.renderToString`, and avoid redundant `Uint8Array` copy in `Blob` creation.
- **Affected files:** `src/lib/mathRender.ts`, `src/lib/courseExchange.ts`, `src/lib/assessmentExchange.ts`.
- **Effort:** Small | **Risk of fix:** Low

#### `[SEC-011]` Uncaught `replaceState` in Root-Path SPA Redirect & Import Quota Orphan Cleanup
- **Severity:** Low | **Confidence:** High | **Sources:** D3
- **Evidence:** `index.html:22` calls `window.history.replaceState(...)` without `try/catch` or leading-slash normalization (if `VITE_BASE_PATH=/`, `/?//evil.com` throws `SecurityError`). On import `putFile` failure mid-loop (`courseExchange.ts:453`, `assessmentExchange.ts:305`), previously stored attachments remain orphaned until next GC.
- **Why it matters:** Prevents startup crash on malformed root query redirects and keeps IndexedDB clean on failed imports.
- **Proposed solution:** Wrap `replaceState` in `try/catch` + normalize `decoded.replace(/^\/+/, '/')`, and best-effort delete newly created files on mid-import error.
- **Affected files:** `index.html`, `src/lib/courseExchange.ts`, `src/lib/assessmentExchange.ts`.
- **Effort:** Small | **Risk of fix:** Low

#### `[SEC-012]` Blob URL Revocation Timing & Unmount Leaks
- **Severity:** Low | **Confidence:** High | **Sources:** D3, D4
- **Evidence:** `CoursePage.tsx:196-197` and `ProgressBackupDialog.tsx:61-62` revoke synchronously after `a.click()`; `AssessmentBuilderModal.tsx:346-351,617-620` and `MaterialsEditor.tsx:103-110,511-514` cancel timeout on unmount without revoking pending download URLs.
- **Why it matters:** Can abort WebKit downloads or leak Blob URLs until tab close.
- **Proposed solution:** Consolidate onto `downloadBlob` (`[REUSE-012]`) with clean unmount revocation.
- **Affected files:** `CoursePage.tsx`, `ProgressBackupDialog.tsx`, `AssessmentBuilderModal.tsx`, `MaterialsEditor.tsx`.
- **Effort:** Small | **Risk of fix:** Low

#### Recommended Content-Security-Policy (CSP) & Impact Analysis
- **Recommended CSP (HTTP header on proxy/CDN; omit `frame-ancestors` if deployed via static `<meta>` on GitHub Pages):**
  ```http
  Content-Security-Policy:
    default-src 'self';
    script-src 'self' 'sha256-<HASH_OF_SPA_REDIRECT_SCRIPT>' 'sha256-<HASH_OF_FOUC_THEME_SCRIPT>';
    style-src 'self' 'unsafe-inline';
    font-src 'self';
    img-src 'self' blob: data: https:;
    media-src 'self' blob: https:;
    frame-src 'self' blob: https:;
    connect-src 'self';
    object-src 'none';
    base-uri 'self';
    form-action 'none';
    frame-ancestors 'none';
  ```
- **Feature Impact:**
  - *FOUC & SPA inline scripts (`index.html:12-40`):* `script-src 'self'` blocks both unless exact SHA-256 hashes are included (preferred over externalizing the FOUC script, which would reintroduce flash before first paint).
  - *KaTeX & dynamic React `style={{}}`:* `style-src 'self' 'unsafe-inline'` is required because KaTeX emits inline `style="..."` and `CourseTreeCanvas`/`CourseCard`/sticky editor headers set dynamic inline styles. `font-src 'self'` works offline because Balsamiq Sans and KaTeX fonts are bundled locally.
  - *Blob URLs & Iframes:* `img-src`, `media-src`, and `frame-src` must include `blob:` for uploaded PDFs, videos, audio, and images; `data:` in `img-src` supports the inline SVG favicon (`index.html:9`); `https:` allows embeds while blocking `http:`/`javascript:`/`data:` frames and mixed-content images.

#### Local-First Threat Model: Accepted Non-Goals vs. Real Risks
| Category | Status | Rationale |
|---|---|---|
| Plaintext `localStorage` & `IndexedDB` on user's device | **Accepted Non-Goal** | No backend/auth exists (`DATA_MODEL.md`); user controls their own device/browser profile. |
| User editing own `localStorage` or viewing exam answers in JSON | **Accepted Non-Goal** | Self-study local grading requires answers in client state/JSON. |
| Third-party tracking inside clicked YouTube/Drive/Vimeo embeds | **Accepted Non-Goal** | Mitigated via `youtube-nocookie.com`, `?dnt=1`, `referrerPolicy="no-referrer"`. |
| Uncapped local upload file sizes | **Accepted Non-Goal** | Intentional (`DATA_MODEL.md`) so students can attach large videos/PDFs up to disk quota. |
| Untrusted `.course.json` / `.assessment.json` imports & silent local data loss | **Real In-Scope Risk** | Peers/instructors/LLMs share JSON files; `[SEC-001]`–`[SEC-006]` must be fixed. |

---

### 4.6 Performance & Robustness Findings (`[PERF-001]` – `[PERF-005]`)

#### `[PERF-001]` Eager KaTeX & Heavy Modal Bundling
- **Severity:** Medium | **Confidence:** High | **Sources:** D4
- **Evidence:** `src/index.css:4` imports `katex/dist/katex.min.css` globally (`114.21 kB` CSS + 60 font files), while `CoursePage.tsx:21-22` and `MaterialsEditor.tsx:17` statically import `MaterialViewerModal` (1,045 lines), `AssessmentRunnerModal` (1,420 lines), and `AssessmentBuilderModal` (1,492 lines), pulling `RichMathText` (`25.25 kB`) and `vendor-katex` (`261.86 kB` / `77.88 kB` gzip) onto every course/editor route load.
- **Why it matters:** Users browsing roadmaps or editing notes download ~287 kB+ of math/assessment JS + CSS before opening any viewer or exam.
- **Proposed solution:** Wrap `MaterialViewerModal`, `AssessmentRunnerModal`, `AssessmentBuilderModal`, and `ImportCourseDialog` with `React.lazy` + `Suspense`, and move `import 'katex/dist/katex.min.css'` into `RichMathText.tsx`.
- **Affected files:** `src/index.css`, `src/components/RichMathText.tsx`, `src/pages/CoursePage.tsx`, `src/components/editor/MaterialsEditor.tsx`, `src/pages/CourseEditorPage.tsx`.
- **Effort:** Small | **Risk of fix:** Low

#### `[PERF-002]` Full SVG Tree Re-Render on Hover & 60fps Pan Drag
- **Severity:** Medium | **Confidence:** High | **Sources:** D4
- **Evidence:** `src/components/CourseTreeCanvas.tsx:134-135,262` keeps `pan` and `hoveredItemId` in React component state, re-mapping all chapter, lesson, supplement, and edge SVG nodes and recomputing `computeChapterStats` on every `mousemove`/`touchmove` pan frame or hover.
- **Why it matters:** Causes frame drops on large roadmaps during panning and node hovering.
- **Proposed solution:** Memoize the SVG graph (`React.memo`) and precompute `chapterStatsMap` via `useMemo`; apply live drag transforms via `zoomWrapperRef` and commit `setPan` on drag end.
- **Affected files:** `src/components/CourseTreeCanvas.tsx`.
- **Effort:** Medium | **Risk of fix:** Low–Medium

#### `[PERF-003]` Keystroke `JSON.stringify` & Full Course Rekeying in `CourseEditorPage`
- **Severity:** Medium | **Confidence:** High | **Sources:** D4
- **Evidence:** `CourseEditorPage.tsx:553-556` runs `JSON.stringify(draft)` for `isDirty`, and `:701` runs `rekeyCourseContentIds(draft)` on every keystroke even while `activeTab === 'editor'`.
- **Why it matters:** Large courses with embedded interactive assessments re-serialize and re-derive every ID on each character typed.
- **Proposed solution:** Only compute `rekeyCourseContentIds` when `activeTab === 'preview'` or on save, and track `isDirty` via a dirty flag / debounced comparison.
- **Affected files:** `src/pages/CourseEditorPage.tsx`.
- **Effort:** Small–Medium | **Risk of fix:** Low

#### `[PERF-004]` Unconditional Initial-Mount `localStorage` Writes
- **Severity:** Low | **Confidence:** High | **Sources:** D4
- **Evidence:** `useCourseStore.tsx:190-201` and `useProgressStore.tsx:221-230` initialize `skipNextSaveRef = false`, immediately serializing and writing catalog and progress state on first mount without mutations.
- **Why it matters:** Unnecessary synchronous JSON serialization on startup and compounds `[SEC-001]` / `[SEC-007]`.
- **Proposed solution:** Skip initial-mount save when loaded cleanly or corrupt; persist only on user mutations.
- **Affected files:** `src/store/useCourseStore.tsx`, `src/store/useProgressStore.tsx`.
- **Effort:** Small | **Risk of fix:** Low

#### `[PERF-005]` Missing `AbortController` / Unmount Timer Cleanup Details
- **Severity:** Low | **Confidence:** High | **Sources:** D4
- **Evidence:** `CourseTreeCanvas.tsx:271-273` leaves a `window.setTimeout` uncleaned on unmount (ref mutation only), and `AssessmentBuilderModal.tsx:346-351` / `MaterialsEditor.tsx:103-110` clear download timers without revoking pending Blob URLs (`[SEC-012]`).
- **Why it matters:** Small unmount hygiene gap.
- **Proposed solution:** Clear `CourseTreeCanvas` drag timeout on unmount and unify download revocation (`[REUSE-012]`).
- **Affected files:** `src/components/CourseTreeCanvas.tsx`, `AssessmentBuilderModal.tsx`, `MaterialsEditor.tsx`.
- **Effort:** Small | **Risk of fix:** Low

---

### 4.7 Documentation Findings (`[DOC-001]` – `[DOC-016]`)
*(Full evidence and locations are listed in Section 5 Doc-vs-Code Discrepancy Table; repo docs are updated in Deliverable 2, while `[DOC-016]` in `src/pages/DataFormatsPage.tsx` and `src/data/courses/` is queued for the code fix batch per the zero-`src/`-edit constraint.)*

- **`[DOC-001]` (High):** `docs/AGENTS.md:33` & `docs/SPEC.md:13` link to nonexistent `./DOCS_RECONCILIATION.md`.
- **`[DOC-002]` (Medium):** `docs/AGENTS.md` & `docs/SPEC.md` omit `README.md` and newer consolidated components (`CourseItemDrawer`, etc.).
- **`[DOC-003]` (High):** `docs/DESIGN.md:20,54,79,82,92` references deleted `ChapterDrawer` / `LessonDrawer` / `SupplementDrawer`.
- **`[DOC-004]` (Medium):** `docs/DESIGN.md:14,22` claims `Surface-2` for `EditorStickyBar` (`--surface-1`), `EditorCardHeader` (`--surface-editor-header`), and `ChecklistView` (`--surface-chapter-header`).
- **`[DOC-005]` (Medium):** `docs/DESIGN.md:23,65` cites `Ch X - L Y` (`Ch1 / L3` in code) and `scroll-mt-36`/`scroll-mt-48` (CSS var `scroll-mt-[...]` in code).
- **`[DOC-006]` (Medium):** `docs/DESIGN.md:74` & `docs/ISSUES.md:6` cite nonexistent `max-w-4xl` (`CoursePage` & `ChecklistView` use `max-w-5xl`; `DataFormatsPage` uses `max-w-6xl`).
- **`[DOC-007]` (High):** `docs/DESIGN.md:83` enforces obsolete `Part 6` / `Ch 6` schedule-tag suppression (removed in `v0.6.0`).
- **`[DOC-008]` (Medium):** `docs/DESIGN.md:80-81` omits spine-parent `"Overview"` (`CourseItemDrawer.tsx:312`) and claims `"Notes"` while `CourseItemDrawer.tsx:250` still uses `"Study Notes"`.
- **`[DOC-009]` (Medium):** `docs/DESIGN.md:64,66,70,76,77` lags behind `EditorStickyBar` `+ Add` dropdown, `SearchModal` supplements, `SupplementEditorCard` `z-[5]`, and `CourseTreeCanvas` dimming/badge behavior.
- **`[DOC-010]` (Low):** `docs/DESIGN.md:28` claims universal `--backdrop-modal` / `h-dvh`, missed by `AssessmentBuilderModal.tsx:672,680` and `MaterialViewerModal.tsx:960`.
- **`[DOC-011]` (Medium):** `docs/DATA_MODEL.md:37` omits all 4 supplement resource collections from `collectReferencedFileIds` (`fileStore.ts:313-338`).
- **`[DOC-012]` (High):** `docs/ISSUES.md:5,6,8,9,17` inaccurately marks Items #1, #4, #5, #13 Resolved and misstates Item #2.
- **`[DOC-013]` (Low):** `docs/CHANGE_PROTOCOL.md:19` has `"changue"` typo and broken phrasing.
- **`[DOC-014]` (Low):** `docs/CHANGELOG.md` (`1.4.1.a`) vs `package.json:4` (`0.1.0`) version skew, `[1.1.0]`/`[1.2.0]` duplicate `CourseCard` entry, and `line 6` punctuation.
- **`[DOC-015]` (Low):** `README.md:24` omits `keep = 1` in `public/404.html:5` when overriding `VITE_BASE_PATH`.
- **`[DOC-016]` (Medium — `src/` queued for code batch):** `src/pages/DataFormatsPage.tsx:86,145,174,176,651,714,731-784,944,1226` uses `"College Course Trees"`, duplicates section `6.`, omits supplements from ID/prereq/progress tables, and omits 4 `Supplement` fields (`notes`, `weekRange`, `prerequisites`, `resources`) from `SchemaTable`; `guide101-quick-start.ts:79,115` and `demo201-feature-showcase.ts:144` still mention `"sky-blue"`/`"cream-colored"` lesson nodes instead of Burnt Peach.

### 4.8 Optional Enforcement Suggestions (Report-Only — Zero Config Edits)
To prevent future drift automatically, consider adding the following in a subsequent code/tooling PR:
1. **ESLint `no-restricted-syntax` / Tailwind token guard:** Warn on raw hex/palette classes (`dark:bg-[#`, `bg-slate-`, `border-slate-`, `focus:border-blue-`) outside `src/lib/theme.ts`, `src/components/Navbar.tsx`, and `src/index.css`.
2. **Vitest CSS-Token & FOUC Parity Guard (`src/lib/__tests__/themeParity.test.ts`):** Parse `src/index.css` and `index.html` in a unit test to assert (a) `:root` and `.dark` define identical variable names, (b) every `--*` token defined in `src/index.css` is referenced at least once in `src/`, (c) `index.html` `<body>` light/dark hexes match `--surface-canvas` and `--text-primary`, and (d) `index.html` theme key equals `THEME_STORAGE_KEY`.
3. **Copy-Paste & Dead-Code Checks (`package.json` optional dev scripts):** Add `jscpd --threshold 5 src/` and `knip` (configured to ignore test-only exports documented in `ISSUES.md` #7) as manual audit scripts.
4. **Prettier + `prettier-plugin-tailwindcss`:** Enforce deterministic Tailwind class ordering across components.

---

## 5. Doc-vs-Code Discrepancy Table & `ISSUES.md` Verification

| ID | Doc | Section / Line | Doc Claim | Code / App Reality | Severity | Status after R6 |
|---|---|---|---|---|---|---|
| **DOC-01** | `AGENTS.md`, `SPEC.md` | `AGENTS.md:33`, `SPEC.md:13` | Links to `./DOCS_RECONCILIATION.md` | File does not exist in `docs/` | **High** | Fixed in R6 |
| **DOC-02** | `AGENTS.md`, `SPEC.md` | `AGENTS.md:16,25-33`, `SPEC.md:5-13` | Complete routing/doc map | Missing `README.md`, `COMPONENTS.md`, `CODE_QUALITY.md`, `AUDIT_REPORT.md` | **Medium** | Fixed in R6 |
| **DOC-03** | `DESIGN.md` | `DESIGN.md:20,54,79,82,92` | References `ChapterDrawer`, `LessonDrawer`, `SupplementDrawer` | Deleted in `93c3296`; replaced by `CourseItemDrawer` + drawer helpers | **High** | Fixed in R6 |
| **DOC-04** | `DESIGN.md` | `DESIGN.md:14,22` | Claims `Surface-2` for `EditorStickyBar`, `EditorCardHeader`, `ChecklistView` | Uses `--surface-1`, `--surface-editor-header`, `--surface-chapter-header` | **Medium** | Fixed in R6 |
| **DOC-05** | `DESIGN.md` | `DESIGN.md:23,65` | `Ch X - L Y` & `scroll-mt-36`/`scroll-mt-48` | `Ch1 / L3` (`courseIds.ts:48`) & `scroll-mt-[var(--editor-...)]` | **Medium** | Fixed in R6 |
| **DOC-06** | `DESIGN.md`, `ISSUES.md` | `DESIGN.md:74`, `ISSUES.md:6` | `max-w-6xl` (`CoursePage`) / `max-w-4xl` (`ChecklistView`) | `max-w-5xl` (`CoursePage.tsx:214`), `max-w-6xl` (`DataFormatsPage.tsx:359`); `0` `max-w-4xl` | **Medium** | Fixed in R6 |
| **DOC-07** | `DESIGN.md` | `DESIGN.md:83` | Suppress `Part 6` / `Ch 6` schedule tags | Removed in `v0.6.0`; `weekRange` displays unconditionally | **High** | Fixed in R6 |
| **DOC-08** | `DESIGN.md` | `DESIGN.md:80-81` | `"Overview"` only on chapters; tabs `"Materials"`/`"Notes"` | Spine parents also show `"Overview"` (`:312`); lessons show `"Study Notes"` (`:250`) | **Medium** | Synced in R6 + code fix queued |
| **DOC-09** | `DESIGN.md` | `DESIGN.md:64,66,70,76,77` | Outdated `EditorStickyBar`, `SearchModal`, `z-index`, dimming specs | `+ Add` dropdown, supplement search, `z-[5]`, dimming gap | **Medium** | Fixed in R6 |
| **DOC-10** | `DESIGN.md` | `DESIGN.md:28` | All modals use `--backdrop-modal` & `h-dvh` | `AssessmentBuilderModal:672,680` & `MaterialViewerModal:960` drift | **Low** | Noted in `ISSUES.md` / R6 |
| **DOC-11** | `DATA_MODEL.md` | `DATA_MODEL.md:37` | `collectReferencedFileIds` lists only chapter, lesson & assessment images | `fileStore.ts:313-338` also scans all 4 supplement collections | **Medium** | Fixed in R6 |
| **DOC-12** | `ISSUES.md` | `ISSUES.md:5,6,8,9,17` | Marks #1, #4, #5, #13 Resolved & #2 `max-w-4xl` | All 5 contradicted by code (`AssessmentBuilderModal:672`, `index.css:223-248`, `CourseItemDrawer:250`, `localRepositories.ts:17,152`) | **High** | Reopened/updated in R6 |
| **DOC-13** | `CHANGE_PROTOCOL.md` | `CHANGE_PROTOCOL.md:19` | `"submit a changue under [unreleased]"` | Typo and broken phrasing | **Low** | Fixed in R6 |
| **DOC-14** | `CHANGELOG.md` / `package.json` | `CHANGELOG.md:6,8,54,69`, `package.json:4` | `1.4.1.a` vs `0.1.0`; duplicate `CourseCard` note; `; Do` | Version skew & duplicate `[1.1.0]`/`[1.2.0]` claim | **Low** | Logged in R6 / report |
| **DOC-15** | `README.md` | `README.md:24` | Mentions `VITE_BASE_PATH` & `public/404.html` | Omits `keep = 1` requirement in `public/404.html:5` | **Low** | Fixed in R6 |
| **DOC-16** | `DataFormatsPage.tsx` & seed courses | `DataFormatsPage.tsx:86,145,174,731-784`, `guide101:79,115`, `demo201:144` | Old brand name, duplicate `#6`, missing supplement docs/fields, `"sky-blue"` lessons | `Courser`, full supplement schema, Burnt Peach lessons | **Medium** | Queued in Batch 5 (`src/` untouched) |

**`docs/ISSUES.md` Re-Verification Summary:** Items **#3, #6, #7, #8 (clarified), #9, #10, #11, #12, #14 (with `SEC-STO-02` note), #15** remain valid. Items **#1, #4, #5, #13** are **REOPENED**, and Item **#2** is corrected (`max-w-5xl` vs `max-w-6xl`).

---

## 6. Recommended Fix Roadmap (Ordered, Independently Shippable Batches)

Every batch ends with the `CHANGE_PROTOCOL.md` full verification gate:
`npm run typecheck && npm run lint && npm run test && npm run build`

### Batch 0 — Unblock TypeScript Build & High-Severity Runtime/UI Bugs (Immediate)
- **Fixes:** `[CODE-001]` (`CourseItemDrawer.tsx:21,153`, `AssessmentBuilderModal.tsx:566`), `[DES-001]` (375px `Navbar` overlap), `[DES-002]` (`CourseTreeCanvas` `< sm` initial fit-to-width), `[DES-003]` (`AssessmentRunnerModal` `<RichMathText>` on Pre-Submit Review).
- **Goal:** Restore green `tsc --noEmit` & `vite build` and resolve all 3 High-severity browser regressions.
- **Verify:** `npm run typecheck && npm run lint && npm run test && npm run build` + manual 375px Navbar/Tree & exam Review checks.

### Batch 1 — High-Priority Storage Safety & Local-First Security Hardening
- **Fixes:** `[SEC-001]` (`localProgressRepository` corrupt backup + alert + no initial-mount overwrite), `[SEC-007]` (`useCourseStore` initial-mount overwrite guard), `[SEC-002]` (per-tab `EDITOR_LEASE_STORAGE_KEY` map + save/delete GC guard), `[SEC-005]` (reject `__proto__`/`constructor`/`prototype` slugs & `Object.hasOwn` lookups), `[SEC-006]` (pre-read `file.size` guards + Progress Backup limit).
- **Goal:** Eliminate silent data loss, multi-tab upload deletion races, prototype-key collisions, and pre-read memory DoS.
- **Verify:** `npm run typecheck && npm run lint && npm run test && npm run build` + new tests in `localRepositories.test.ts`, `useProgressStore.test.tsx`, `fileStore.test.ts`.

### Batch 2 — Medium Security, Upload Hardening & Domain Logic Bugs
- **Fixes:** `[SEC-003]` (PDF iframe `sandbox` / untrusted-import handling), `[SEC-004]` (expand `DANGEROUS_EXTENSIONS`/`MIME`, raster image allowlist, centralize `BLOCKED_INLINE_*`), `[SEC-008]` (`referrerPolicy="no-referrer"` on `<img>`), `[SEC-009]` (`allow=` & `allow-popups` tightening), `[SEC-010]` (KaTeX `maxSize: 20, maxExpand: 1000` & Blob copy fix), `[SEC-011]` (`index.html` `replaceState` guard & mid-import cleanup), `[CODE-002]` (supplement delete & prerequisite pruning), `[CODE-003]` / `[DES-015]` / `[DES-016]` (`CourseTreeCanvas` dimming & spine badge parity), `[CODE-004]` (`layoutTree.ts` `up`+`outward` overlap fix), `[DES-020]` (`index.html:42` `#efede8` + `handleDownloadSvg` badge font fix).
- **Verify:** `npm run typecheck && npm run lint && npm run test && npm run build` + layout/GC/security unit tests.

### Batch 3 — Reusability Extractions & CSS Token Migration
- **Fixes:** `[REUSE-001]` (`DangerButton`), `[REUSE-002]` (`ModalShell`), `[REUSE-003]` (`QuestionHeaderImage`), `[REUSE-004]` (`ItemStatusIcon`/`ItemStatusBadge`), `[REUSE-007]` (`RecommendedGroupBox`), `[REUSE-008]` (`CourseNotFoundView`), `[REUSE-010]`–`[REUSE-017]` (`isSafeHttpUrl`, `readBlobAsText`/`blobToUint8Array`, `downloadBlob` fixing `[SEC-012]`, `useMeasuredHeight`, `validateSupplementFields`, `isTypingTarget`, `useCopyToClipboard`, `FormField`/`Button`), `[DES-004]`–`[DES-019]` (`All Courses` tab, `"Notes"` tab, `DataFormatsPage` `sticky top-20`, mobile >=44px touch targets, and migrating ~600+ hardcoded `slate-*`/`dark:bg-[#...]` classes to CSS variables + unifying `ROADMAP_COLORS` with `index.css:223-248`).
- **Goal:** Achieve 100% CSS-variable compliance and resolve all 17 reusability gaps.
- **Verify:** `npm run typecheck && npm run lint && npm run test && npm run build` + Light/Dark visual regression pass.

### Batch 4 — Performance & Code-Splitting
- **Fixes:** `[PERF-001]` (`React.lazy` for `MaterialViewerModal`, `AssessmentRunnerModal`, `AssessmentBuilderModal`, `ImportCourseDialog` + move `katex.min.css` import into `RichMathText.tsx`), `[PERF-002]` (`CourseTreeCanvas` hover/pan memoization), `[PERF-003]` (`CourseEditorPage` lazy preview rekeying & lightweight dirty check), `[PERF-004]` (skip initial-mount persistence).
- **Verify:** `npm run typecheck && npm run lint && npm run test && npm run build` + verify reduced initial JS/CSS chunk sizes.

### Batch 5 — Architecture Cleanup, Dead Code, ESLint Warnings, Test Gaps & In-App Docs
- **Fixes:** `[CODE-005]` (break `types/course.ts` ↔ `courseIds.ts` cycle), `[CODE-006]` (split `CourseEditorPage` / large modals), `[CODE-007]` (fix all 29 ESLint warnings), `[CODE-008]` / `[CODE-009]` (`StorageLike` cleanup, `!.` removal), `[DEAD-001]`–`[DEAD-004]`, `[CODE-010]` (close all 6 test coverage gaps), and `[DOC-016]` (`DataFormatsPage.tsx` + seed courses copy/schema sync).
- **Verify:** `npm run typecheck && npm run lint && npm run test && npm run build` (target: 0 errors, 0 warnings).

---

## 7. Findings Deliberately NOT Raised

The following behaviors were inspected against `DESIGN.md`, `DATA_MODEL.md`, `AGENTS.md`, and security best practices and explicitly confirmed **safe or intentional by design**:

1. **Always-Dark Sticky `Navbar` (`src/components/Navbar.tsx:23-95`):** Explicitly mandated by `AGENTS.md` and `DESIGN.md` across both Light and Dark modes (`oklch(0.208 0.042 265.755)`).
2. **`RESOURCE_BADGE_STYLES` Tailwind Palette Colors (`src/lib/theme.ts:21-62`):** Designated semantic source of truth for the 10 distinct `ResourceKind` badges with verified Light/Dark WCAG AA contrast.
3. **`CatalogPage` Hero Gradients (`src/pages/CatalogPage.tsx:45,47`):** Intentional brand hero display treatment documented in `CHANGELOG.md` `[1.4.1]`.
4. **`MaterialViewerModal` `bg-black` Video Letterbox (`src/components/viewer/MaterialViewerModal.tsx:491,861`):** Standard media letterbox surface.
5. **KaTeX `dangerouslySetInnerHTML` (`src/components/RichMathText.tsx:25,33`):** Verified safe because `renderMathToHtml` (`src/lib/mathRender.ts:157-164`) sets `trust: false` and renders non-math prose as plain React text nodes.
6. **All `<a target="_blank">` & `window.open` Links:** Verified to set `rel="noopener noreferrer"` / `'noopener,noreferrer'` consistently (`[SEC-IFR-05]`).
7. **0-Byte File Upload Rejection & Schema Field Stripping:** Verified active across uploaders and Zod schemas (`[SEC-UPL-03]`, `[SEC-IMP-04]`).
8. **Dynamic `style={{}}` for Pan/Zoom, Progress Widths, Popover Clamping & Editor Sticky Heights:** Verified justified runtime geometry (`CourseTreeCanvas.tsx:472-477`, `CourseCard.tsx:112`, `CourseItemDrawer.tsx:354`, `AssessmentRunnerModal.tsx:707`, `QuickStatusPill.tsx:94-98`, `MaterialViewerModal.tsx:604`, editor card CSS vars).
9. **Local-First Threat Model Non-Goals:** Plaintext `localStorage`/IndexedDB, client-side DevTools editing, visible exam answer keys in client JSON, third-party embed tracking (mitigated by `youtube-nocookie.com` + `no-referrer`), and uncapped local file sizes (`DATA_MODEL.md` §4).
10. **Verified Test-Only Helpers (`ISSUES.md` #7):** Exports actively imported by Vitest suites (`data/validateCourse.ts`, `fileStore.ts`, `layoutTree.ts`, `materialValidation.ts`, etc.) are intentionally preserved.
11. **Zero Over-Abstractions Found:** Recent extractions (`CourseItemDrawer`, `DrawerShell`, `EditorCardHeader`, `useDialogFocus`, `useStickyHeader`, `useEditorScrollJump`) each serve concrete multi-variant or multi-consumer needs without premature indirection.
