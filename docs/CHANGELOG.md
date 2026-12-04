# Changelog

All notable user-visible changes to **Courser** (formerly College Course Trees) are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/). Versions prior to a formal release are grouped chronologically from the project's git history, in newest-first order without dates.
Version headings use `[MAJOR.MINOR.PATCH]` (with an optional `.a-z` suffix) classified by **app & data impact** rather than library-API SemVer:
- **`MAJOR`**: Breaking storage/export schema changes (`localStorage`, IndexedDB, `.course.json`) or new top-level product pillars (e.g., sync, `Scheduler`, `Stacks`).
- **`MINOR`**: User-visible feature additions, behavioral/UX changes, or backward-compatible codebase-wide refactors and security/architecture overhauls (like `1.5.0`).
- **`PATCH`**: Localized bug fixes, small UI polish, or targeted hardening without new features or breaking changes.
- **`.a-z` suffix**: Follow-up documentation, audit, or metadata entries under the same release without changing app behavior.

## [2.3.0]

### Added
- **Shared `DialogHeader` & `FilePickerButton` Primitives (`src/components/ui/DialogHeader.tsx`, `src/components/ui/FilePickerButton.tsx`)**: Extracted a reusable compact modal header with circular `rounded-full` semantic icon badges (`accent`, `warning`, `danger`), consistent `text-base` title/subtitle alignment, and unified `X` close buttons (`ConfirmDialog`, `UnsavedChangesDialog`, `ExportCourseDialog`, `ImportCourseDialog`, `ProgressBackupDialog`); extracted a shared accessible file-picker trigger replacing duplicated `<label>` + `sr-only` `<input type="file">` patterns across `MaterialUploadPanel`, `MaterialInteractivePanel`, `ImportCourseDialog`, `ProgressBackupDialog`, `AssessmentSettingsBar`, and `QuestionEditorPane`.
- **Dashed `Button` Variant & `DESIGN.md` Convention (`Button`, `buttonStyles.ts`, `docs/DESIGN.md`)**: Added `variant="dashed"` with `tone?: 'neutral' | 'amber' | 'peach' | 'teal'` to `Button` / `buttonClass`, and documented the three canonical dashed container types (**empty-state**, **dropzone**, and **dashed action button**) in `docs/DESIGN.md`.
- **Data Formats Sticky Breadcrumb & Placeholder Highlighting (`DataFormatsPage`, `DataFormatsShared`)**: Added a `sticky top-16 z-30 lg:hidden` current-section breadcrumb bar for mobile and tablet on `DataFormatsPage` with `IntersectionObserver` scroll-spy and smooth-scroll TOC navigation (`prefers-reduced-motion` aware); tokenized quoted `<...>` ID placeholder patterns in `SchemaTable` (`DataFormatsShared`) into inline `<code>` chips using `--surface-inset` and `--syntax-string`.

### Changed
- **Unified Compact Modal Headers (`ConfirmDialog`, `UnsavedChangesDialog`, `ExportCourseDialog`, `ImportCourseDialog`, `ProgressBackupDialog`)**: Standardized all five compact dialogs on `DialogHeader` with circular `rounded-full` icon badges (`--accent-purple-*` for utility dialogs Export/Import/Backup, `--status-warning-*` for Unsaved Changes & external links, `--status-danger-*` for destructive confirmations) and aligned `ProgressBackupDialog` panel corners to `rounded-lg`.
- **Unified File-Removal Button Labels (`ImportCourseDialog`, `ProgressBackupDialog`, `MaterialUploadPanel`)**: Standardized loaded-file removal buttons to `"Remove file"` (replacing `"Clear"` in `ImportCourseDialog` and `ProgressBackupDialog`).
- **Mobile `MaterialRow` & `UnsavedChangesDialog` Responsive Layout (`MaterialRow`, `MaterialUploadPanel`, `UnsavedChangesDialog`)**: Reorganized `MaterialRow` on mobile (`< sm`) so `Kind` and the row toolbar share line 1, `Title` spans full width on line 2, and the source mode switcher + URL/upload payload sit cleanly below (keeping logical `Tab` order and desktop `sm:+` layout unchanged); hid the `<Save />` icon and `" & Leave"` suffix below `sm:` in `UnsavedChangesDialog` so all three actions fit on one line on mobile while displaying `<Save /> Save & Leave` on desktop.
- **Dashed Container Standardization (`MaterialUploadPanel`, `MaterialInteractivePanel`, `AssessmentSettingsBar`, `ChapterEditorCard`, `LessonEditorCard`, `SupplementEditorCard`)**: Refactored `MaterialUploadDropzone` to use `.dashed-box` and unified `--border-focus`/`--surface-hover` drag highlights across all breakpoints; migrated `MaterialInteractivePanel`'s unconfigured prompt and `AssessmentSettingsBar`'s empty instructions preview note onto `.dashed-box` (`--border-strong`); replaced copy-pasted dashed add buttons across `ChapterEditorCard`, `LessonEditorCard`, and `SupplementEditorCard` with `<Button variant="dashed" tone="peach" | "teal">`.
- **Data Formats Table Column Balance (`DataFormatsShared`)**: Expanded minimum column width on `SchemaTable` `Rules & Notes` cells (`min-w-[260px] sm:min-w-[340px]`) so multi-pattern ID rules stay readable without cramped wrapping.

### Fixed
- **Non-Link Modal Trigger Cursor (`src/index.css`, `CatalogPage`, `CourseItemDrawer`)**: Scoped `.link-dotted` `cursor: pointer` to `a.link-dotted` (and explicit `cursor-pointer` on drawer navigation breadcrumbs) so `<button>` modal triggers such as `"Backup & Restore Progress"` in the `CatalogPage` footer retain the dotted-underline hover styling without showing a pointer cursor.
- **Data Formats Sticky TOC Sidebar (`DataFormatsPage`, `DataFormatsSections`)**: Removed `lg:items-start` from the `DataFormatsPage` flex wrapper so the `lg:w-56` desktop sidebar stretches across the full page height and `sticky top-20` persists across every section (paired with `scroll-mt-28 lg:scroll-mt-20` section offsets and a neutral `rounded-md` sliding active-section highlight), and scoped section outer card containers to `lg:` so mobile and tablet views render borderless full-width sections below the hero/TOC divider.

## [2.2.0]

### Added
- **Unified Media Control Bar & Audio Visualizer (`src/components/viewer/player/`, `MaterialViewerModal`, `UnsupportedFileCard`)**: Added a unified custom video/audio control bar (`MediaControlBar`, `MediaSeekBar`, `PlaybackSpeedMenu`, `useMediaPlayback`, `formatMediaTime`) with play/pause, seek slider, mute/volume controls, speed menu (`role="menu"` / `role="menuitemradio"`), and a keyboard shortcuts popover; added a 32-bar Web Audio frequency `AudioVisualizer` (`useAudioAnalyser`) with `prefers-reduced-motion` and theme reactivity; added the `M` mute/unmute keyboard shortcut for both video and audio; extracted `UnsupportedFileCard` for unsupported files and media playback errors.

### Changed
- **Audio-Only Container Fallback (`VideoPlayerView`)**: Audio-only `.mp4`/`.mov` files (`videoWidth === 0` on `loadedmetadata`) now switch automatically into `AudioPlayerView`.
- **Unified Link Arrows (`CatalogPage`, `DataFormatsPage`)**: Standardized `Data formats` (`ArrowRight`) and `Back to Catalog` (`ArrowLeft`) links onto `lucide-react` icons matching `CourseHeader`'s `All Courses` link.
- **Light-Mode `Course` Badge (`RESOURCE_BADGE_STYLES`)**: Updated light-mode `Course` material badge styling to `bg-orange-500 text-slate-950` so it reads clearly as orange alongside `Playlist` red (dark mode unchanged).
- **Mobile Course Toolbar Spacing (`CourseHeader`)**: Widened the mobile extra-actions tray gap to `gap-1` and smoothly collapses the Bookmark wrapper (`inert` + `aria-hidden`) when the mobile tray expands so `All Courses` stays visible on narrow screens.
- **Conditional Export Uploads Checkbox (`ExportCourseDialog`)**: Hidden the *"Include uploaded files"* checkbox whenever a course has zero uploaded files (and while file sizes are calculating).
- **Unsaved Changes Modal Buttons (`UnsavedChangesDialog`)**: Removed custom compact button overrides so `Keep Editing`, `Discard Edits`, and `Save` (`aria-label="Save and leave"`) use standard `Button` / `DangerButton` `size="md"` sizing matching `ConfirmDialog`.
- **Exam Overview Copy (`AssessmentOverviewPhase`)**: Clarified that hints and per-question answer checking are not available in exam mode and that answers are graded after submission with correct answers and explanations shown in results.
- **Material Upload Layout (`MaterialUploadPanel`, `MaterialRow`)**: Moved the `"Expected for <kind>"` format tip inside `MaterialUploadDropzone` when no file is attached (keeping it in `MaterialUploadPanel` once a file is attached) and styled the mobile empty upload area as a full-width dashed dropzone card.

### Fixed
- **Audio Playback MIME Types (`viewerFileClassifier.ts`, `MaterialViewerModal`)**: Prioritized canonical extension MIME types for common audio and video formats (`.m4a` → `audio/mp4`, `.flac` → `audio/flac`, `.ogg`/`.oga`/`.opus` → `audio/ogg`, `.aac` → `audio/aac`, `.weba` → `audio/webm`, `.ogv` → `video/ogg`) when creating media object URLs, and added a friendly playback-error fallback card (`UnsupportedFileCard` / external `"Open in new tab"` card) when a browser cannot decode a media file.
- **Data Formats Footer Link Hover Flicker (`CatalogPage`)**: Narrowed `transition-colors` to `transition-[color]` and replaced the fallback-font `→` character with a `lucide-react` `ArrowRight` icon so the dotted underline no longer flickers on hover.

## [2.1.0]

### Added
- **Playlist Material Category (`ResourceKindSchema`, `RESOURCE_BADGE_STYLES`, `materialValidation.ts`, `DEMO201`)**: Added `'playlist'` (`bg-red-600 text-white`) to `ResourceKindSchema`, auto-suggested `'playlist'` for `.m3u`, `.m3u8`, and `.pls` uploads, and showcased it in `DEMO201`.
- **Shared UI Primitives (`EmptyState`, `CodeBlock`, `syntaxHighlight.ts`, `buttonStyles.ts`)**: Added `EmptyState` (`.dashed-box`) for consistent empty-state containers across `MaterialList` and `AssessmentResultsPhase`; added zero-dependency lossless `syntaxHighlight.ts` and `CodeBlock` with 6 `--syntax-*` Light/Dark CSS token pairs for JSON/code blocks (`DataFormatsSections` and `TextFileView` in `MaterialViewerModal`); added `TOUCH_TARGET_COMPACT_CLASS` (`touchTargetCompact` on `Button`/`DangerButton`) and `ghostIconButtonClass` (`neutral`, `danger`, and `purple` tones without hover backgrounds).
- **Global Custom Scrollbars (`src/index.css`)**: Added 4 `--scrollbar-*` Light/Dark CSS token pairs (`color-scheme: light` / `dark`) and cross-browser custom scrollbar styling (`::-webkit-scrollbar` and Firefox `@supports not selector(::-webkit-scrollbar)` `scrollbar-width: thin`).
- **Tablet E2E Coverage (`tests/e2e/realWorldWorkflows.e2e.tsx`)**: Added a `768px` tablet viewport workflow exercising Catalog, Course View, and Course Editor responsive layouts.

### Changed
- **Change Protocol (`docs/CHANGE_PROTOCOL.md`)**: Updated Section 4 handoff rules to require an organized **End-User Verification Checklist** covering changed, added, removed, and potentially affected behaviors, designs, and areas from a normal end-user perspective (no code inspections or console outputs), and codified checking UI/responsive changes across mobile (`375px`), tablet (`768px`), and desktop (`1280px`) viewports in `Verify` (`CODE_QUALITY.md` & `CHANGE_PROTOCOL.md`).
- **Material Category Color Remapping (`RESOURCE_BADGE_STYLES`)**: Remapped `Course` to high-contrast orange (`bg-orange-700 text-white` Light / `bg-orange-500 text-slate-950` Dark) and swapped `Video` (`rose`) and `Audio` (`purple`) badge styles globally.
- **Hover States & Global Dotted Links (`src/index.css`, `CourseItemDrawer`, `MaterialList`, `ChecklistSpineCard`, `Navbar`, `CourseHeader`, `CourseEditorPage`, `DataFormatsPage`, `CatalogPage`)**: Darkened `--svg-supplement-hover` (`#5eead4` Light / `#2dd4bf` Dark) to match chapter and sub-lesson hover darkening; added `.link-dotted` dotted hover/focus-visible underlines across global text links (`Navbar` `Courses` and `Bookmarked` label span, `All Courses`, `Back to Catalog`, `ChecklistSpineCard`, and drawer breadcrumbs); added `cursor-pointer` on `MaterialList` rows and `CourseItemDrawer` custom link fields while underlining only the link URL on hover (not the field label).
- **Assessment Modals & Card Action Consistency (`AssessmentRunnerModal`, `AssessmentBuilderModal`, `AssessmentOverviewPhase`, `AssessmentResultsPhase`, `CourseCard`)**: Standardized both `AssessmentRunnerModal` and `AssessmentBuilderModal` to a fixed responsive height (`h-[92dvh] sm:h-[min(90dvh,780px)]`) with internal scrolling and a pinned `AssessmentOverviewPhase` footer so modal height never jumps between questions; adopted `EmptyState` for empty filter results (`"No <filter> questions"`) in `AssessmentResultsPhase`; updated `CourseCard` Edit, Delete, and Bookmark icon actions to use `ghostIconButtonClass` without hover background fills.
- **Data Formats LLM Prompts (`dataFormatsContent.ts`, `DataFormatsSections.tsx`)**: Updated `LLM_AUTHORING_PROMPT` and `LLM_EXAM_PROMPT` to instruct AI assistants to provide downloadable `.course.json` / `.assessment.json` files rather than dumping raw JSON inline in chat (unless file creation is unavailable), and updated prompt copy (`"import into any Interactive material row"`).
- **Documentation Sync (`docs/*.md`)**: Updated `COMPONENTS.md`, `DATA_MODEL.md`, `CONTRIBUTING_COURSES.md`, `DESIGN.md`, `CODE_QUALITY.md`, `SPEC.md`, and `TODO.md` to reflect `11` resource kinds, `88` Light/Dark CSS variable pairs, new shared primitives/tokens, and completed Batches 2–6.

### Fixed
- **Course Edit Exit & Save Navigation (`useEditorNavigationGuards`, `useCourseEditorDraft`)**: Stripped the active router `basename` in `handleDocumentClickCapture` so clicking **Discard Edits** or **Save & Leave** in the unsaved-changes modal returns cleanly to the active course (or catalog) without injecting a duplicate `/Courser/` URL segment or hitting `404 — Page Not Found`; updated `handleSave` to redirect to the new `/course/<savedSlug>` path when the course slug is renamed before **Save & Leave**, and added `<BrowserRouter basename="/Courser">` regression tests in `CourseEditor.test.tsx`.
- **Mobile Toolbar Gaps, Single-Line Header & Unsaved Dialog (`ReorderButtons`, `EditorCardHeader`, `QuestionListSidebar`, `CourseHeader`, `UnsavedChangesDialog`)**: Switched compact mobile reorder/header action rows from `max-sm:gap-6` to `max-sm:gap-1.5` with `TOUCH_TARGET_COMPACT_CLASS` so buttons no longer show excessive mobile spacing; made `CourseHeader`'s top row `flex-nowrap` with uniform-width (`h-8 min-w-8 px-2!`) extra actions using `touchTargetCompact` in an `overflow-x-clip` tray that expands smoothly to the left of the collapse button without scrollbars at `375px`; compacted `UnsavedChangesDialog` padding and mobile button labels (`max-sm:px-2 max-sm:text-[11px] whitespace-nowrap`) so all three actions fit on one line on mobile without altering desktop layout.
- **Editor Logical `Tab` Order (`MaterialRow`, `CustomFieldsEditor`)**: Aligned DOM order with logical left-to-right `Tab` navigation (`Kind → Title → Mode → URL/File → Pin → Move Up → Move Down → Delete` in `MaterialRow`; `Type → Label → Value → Move Up → Move Down → Remove` in `CustomFieldsEditor`) while preserving identical visual layout on mobile and desktop via CSS `order-*` / `sm:contents`.

## [2.0.0]

### Added
- **Streaming `.course.zip` Course Archives (`src/lib/courseZip.ts`)**: Added lazy-loaded `@zip.js/zip.js` streaming ZIP creation and extraction (`createCourseZipBlob`, `openCourseZipArchive`), storing `course.json` at the archive root (`DEFLATE`) and uploaded file blobs under `files/<fileId>-<sanitizedFilename>` (`STORE` for already-compressed media/archives, `DEFLATE` for text/JSON) without base64 bloat or browser heap spikes on large videos.

### Changed
- **Course Export Envelope v2 (`COURSE_EXPORT_VERSION = 2`)**: Replaced `dataBase64` attachments in `CourseAttachment` with `path` (`"files/..."`), split base64 helpers for `.assessment.json` (`version: 1`) into `src/lib/assessmentExchange.ts`, and updated `buildCoursePackageExport` to emit `<slug>.course.zip` when uploaded files are included or `<slug>.course.json` (with no `attachments`) when no files exist or *"Include uploaded files"* is unchecked. Legacy v1 `.course.json` files with base64 attachments are no longer supported.
- **Export, Import & Progress Backup Dialogs (`ExportCourseDialog`, `ImportCourseDialog`, `ProgressBackupDialog`)**: Updated `ExportCourseDialog` and `ProgressBackupDialog` to display `` `<filename>` will be exported `` inline in the modal body (with an inline *"Include uploaded files"* + size summary row in `ExportCourseDialog` and simplified action buttons); updated `ImportCourseDialog` and `ProgressBackupDialog` to unify `.course.zip` / `.json` file uploads into a single `Loaded: <filename> (<size>)` bar with a purple icon, a `Clear` button replacing `Browse File`, and the JSON textarea hidden whenever a file is loaded.
- **Docs & Data Formats Page**: Updated `/docs/data-formats` (`dataFormatsContent.ts`, `DataFormatsSections.tsx`, `exampleCourseExport.ts`) and repository docs (`DATA_MODEL.md`, `COMPONENTS.md`, `CODE_QUALITY.md`) for v2 `.course.zip` / `.course.json`.

### Security
- **`.course.zip` Archive Hardening**: Added global zip-slip rejection (`isSafeArchiveEntryPath`, `isSafeZipAttachmentPath`), pre-read (`entry.uncompressedSize`) and post-read 50 MB `MAX_IMPORT_FILE_BYTES` zip-bomb guards on `course.json`, `validateMaterialFile` / `isAllowedRasterImage` checks on extracted attachment `Blob`s, and full IndexedDB rollback on storage failure.

## [1.5.0.a]

### Changed
- **Package Metadata & Docs Cleanup**: Updated `package.json` and `package-lock.json` from `"college-course-trees"` (`"0.1.0"`) to `"courser"` (`"1.5.0"`) to match the Courser brand and `CHANGELOG.md` release history; documented in `docs/CHANGE_PROTOCOL.md` that `package.json` / `package-lock.json` `"version"` stays synced to the `[MAJOR.MINOR.PATCH]` base of `CHANGELOG.md` (omitting `.a-z` suffixes); consolidated remaining `style={{}}` rules into `docs/DESIGN.md`, removed `docs/AUDIT_REPORT.md` and `docs/ISSUES.md` (and their stale doc links), noted in `docs/AGENTS.md` that `docs/TODO.md` is a volatile PM scratchpad, and unified `exampleCourseExport.ts` on `CourseExportEnvelope` from `courseExchange.ts`.

## [1.5.0]

### Added
- **404 Route & Shared UI Primitives**: Added `NotFoundPage` (`*` route) backed by `CourseNotFoundView`, plus shared `Button`, `DangerButton`, `FormField`, `ModalShell`, `ModalLoadingFallback`, `QuestionHeaderImage`, `ItemStatusIcon`/`ItemStatusBadge`, `RecommendedGroupBox`, `ChecklistSpineCard`, and `ConfirmDialog` (`variant="external"`) primitives (`--status-info-*`, `--danger-solid-text`, and SVG status CSS variables across `78` parity pairs).
- **Modular Architecture & Test Coverage**: Extracted leaf `coursePrefix.ts`, `courseValidation.ts`, `assessmentBuilderUtils.ts`, `assessmentGrading.ts`, `viewerFileClassifier.ts`, `weekRange.ts`, `openStoredFile.ts`, `browserDownload.ts`, `domEvents.ts`, `fileRead.ts`, `dataFormatsContent.ts`, `CourseProvider.tsx`, `ProgressProvider.tsx`, `ThemeProvider.tsx`, `navigationGuardContext.ts`, and reusable hooks/subcomponents across `CourseEditorPage`, `MaterialsEditor`, `AssessmentBuilderModal`, `AssessmentRunnerModal`, `MaterialViewerModal`, and `DataFormatsPage` (`47` unit test files, `346` tests; `7` E2E spec files, `66` tests).

### Changed
- **Design System & Mobile UX (`Navbar`, `CourseTreeCanvas`, `CourseItemDrawer`, `RecommendedPrerequisites`, `DataFormatsPage`)**: Standardized `"All Courses"` catalog tab, `"Notes"` drawer tab, subtle accent-tinted `RecommendedPrerequisites` chips with `ChX` / `ChX · LY` tags, `DrawerShell` `z-[45]`, `ModalShell` `dvh` sizing, `44×44px` mobile `::after` hit targets with widened mobile toolbar gaps (`max-sm:gap-6` / `max-sm:gap-4`), `DataFormatsPage` `sticky top-20` TOC, and migrated all remaining hardcoded `slate-*` / hex surface and modal styles to semantic CSS tokens.
- **Performance & Code-Splitting**: Lazy-loaded `MaterialViewerModal`, `AssessmentRunnerModal`, `AssessmentBuilderModal`, and `ImportCourseDialog` (`React.lazy` + `ModalLoadingFallback`), scoped KaTeX CSS loading to `RichMathText`, memoized `CourseTreeCanvas` SVG layers, deferred `CourseEditorPage` preview rekeying, and skipped unnecessary initial-mount `localStorage` writes.
- **In-App & Repository Docs (`[DOC-016]`)**: Updated `DataFormatsPage` / `dataFormatsContent.ts` copy (`Courser`, numbering, `Supplement` fields `notes`/`weekRange`/`prerequisites`/`resources`, `<ResourceBadge>` reuse), seed courses (`GUIDE101` & `DEMO201` Burnt Peach references), and `docs/*.md` + `README.md`.

### Fixed
- **TypeScript Build, Tree & Editor Bugs**: Resolved `CourseItemDrawer` and `AssessmentBuilderModal` TypeScript build errors; fixed 375px `Navbar` badge/search overlap; restored `< sm` initial fit-to-width in `CourseTreeCanvas`; rendered `<RichMathText>` on `AssessmentRunnerModal` Pre-Submit Review; fixed supplement deletion prerequisite pruning (`pruneDanglingPrerequisites`), `CourseTreeCanvas` filter dimming and spine badge `done/required` + all-skipped parity, `layoutTree` `up`+`outward` overlap, `ProgressBackupDialog` focus restore after `ConfirmDialog` cancel, `MaterialViewerModal` `Escape` exiting fullscreen before closing, and `index.html` body FOUC background (`#efede8`).
- **ESLint & Code Hygiene**: Eliminated all 28 `react-refresh/only-export-components` and 4 `react-hooks/exhaustive-deps` warnings (`0` errors, `0` warnings, `0` `eslint-disable` comments in `src/`), broke the `types/course.ts` ↔ `courseIds.ts` circular import, and removed all runtime `!.` assertions, `as unknown as` casts, and legacy `cn`/`scn` variable names.
- **Final Adversarial Hardening (`[BUG-T5-001]`–`[BUG-T5-003]`)**: Scoped dirty-editor `<a>` click-capture navigation guards to their owning `AppShell` container via `NavigationGuardContext` (`[BUG-T5-001]`), adjusted and clamped spine supplement `afterChapterOrder` on chapter deletion in `useCourseEditorDraft` (`[BUG-T5-002]`), and added a synchronous browser Back (`popstate`) bypass on `"Discard Edits"` and post-save `"Save & Leave"` in `useEditorNavigationGuards` + `CourseEditorPage` (`[BUG-T5-003]`).

### Removed
- **Dead Code (`[DEAD-001]`–`[DEAD-004]`)**: Removed unused CSS variables (`--surface-warm-hover`, `--border-warm-subtle`), unused `ROADMAP_COLORS` (`chapterHover`, `lessonHover`, `supplementHover`, `darkNavBg`) and `BRAND.documentTitle` keys, unused non-test exports (`hasOpenDialogs`, `getCourse`/`resetCatalog` aliases, unused store/type re-exports), and the redundant ternary in `layoutTree.ts`.

### Security
- **Local-First Storage & Viewer Hardening (`[SEC-001]`–`[SEC-012]`)**: Added `_corrupt_backup` and recovery banners for malformed catalog/progress JSON; per-tab IndexedDB editor leases and GC guards; `sandbox="allow-downloads"` on PDF iframes; expanded `DANGEROUS_EXTENSIONS`/`MIME` (`svg`, `html`, `xhtml`, `xml`, `xsl`, `mhtml`), centralized `BLOCKED_INLINE_*`, and explicit `isAllowedRasterImage` allowlisting; `isReservedPrototypeKey` + `Object.hasOwn` guards; `50 MB` pre-read `file.size` checks on imports; `referrerPolicy="no-referrer"` on `<img>`/`<iframe>`; video-only `allow=` + `ConfirmDialog` (`variant="external"`) before leaving the app on external links; KaTeX `maxSize: 20, maxExpand: 1000`; `index.html` SPA restore + mid-import cleanup; and delayed `downloadBlob` URL revocation.

## [1.4.1.b]

### Changed
- Added `AUDIT_REPORT.md` (since removed) with the full-repository baseline, reusability (`B1`–`B3`), design consistency (`C1`–`C4`), dead-code, code-quality, local-first security, performance, and documentation integrity findings plus an ordered fix roadmap.
- Hardened repository documentation: added [`COMPONENTS.md`](./COMPONENTS.md) and [`CODE_QUALITY.md`](./CODE_QUALITY.md), added the Reuse-First Gate and decision-record template to [`AGENTS.md`](./AGENTS.md) and [`CHANGE_PROTOCOL.md`](./CHANGE_PROTOCOL.md), added anti-drift scales and synced layout/drawer specs in [`DESIGN.md`](./DESIGN.md), updated [`DATA_MODEL.md`](./DATA_MODEL.md) (`collectReferencedFileIds`), cleaned up documentation maps in [`AGENTS.md`](./AGENTS.md) and [`SPEC.md`](./SPEC.md), reopened/updated stale items in `ISSUES.md` (since removed), and documented `public/404.html` `keep = 1` in [`../README.md`](../README.md). No source code or configuration files changed.

## [1.4.1.a]

### Changed
- Reconciled the documentation set under `docs/`: standardized folder references, completed both documentation maps, clarified changelog and handoff rules, deduplicated schema guidance, and corrected seed-course, theme-token, and issue-status documentation. No app behavior changed.

## [1.4.1]

### Changed
- **Course Overview Drawer (`CourseItemDrawer`, `RecommendedPrerequisites`, `DrawerNavFooter`, `DrawerChildList`, `useDrawerNavigation`)**:
  - Consolidated `ChapterDrawer`, `LessonDrawer`, and `SupplementDrawer` into a single reusable `CourseItemDrawer` component driven by a unified item descriptor for chapters (parent & leaf), sub-lessons, spine parent supplements, and child/leaf supplements, simplifying `CoursePage` to render one shared drawer.
  - Consolidated prerequisite chips into reusable `RecommendedPrerequisites`, styling neutral prerequisite pills with the referenced item's own accent outline (`--tag-amber-border`, `--tag-peach-border`, `--tag-teal-border`) and matching accent background on hover (`--tag-*-bg` / `--tag-*-text`).
  - Removed the redundant `"Supplement"` pill from supplement overviews and replaced `Sparkles` with the `Info` icon inside the `"Informational"` badge for non-trackable supplements.
  - Added `getOrderedCourseItems`, `useDrawerNavigation`, and `DrawerNavFooter` so Prev/Next navigation buttons and `ArrowLeft`/`ArrowRight` shortcuts across all course items traverse every spine node top-to-bottom (parent and leaf chapters, sub-lessons, and all trackable/informational parent and child supplements).
  - Extracted reusable `DrawerChildList` so sub-lesson and child supplement lists share `ChecklistView`'s card/hover surface tokens (`--surface-1`, `--surface-hover`, `--border-subtle`) in light and dark mode, and use the `Info` icon for non-trackable child supplements.
  - Removed the `"Custom Fields"` section title and bordered boxes from custom fields in `CourseItemDrawer`, rendering them with their type icons directly below the item summary as a borderless description extension where hovering a custom link underlines only the entry title and URL.
- **Course Editor (`CourseEditorPage`, `EditorStickyBar`, `EditorCardHeader`, `CustomFieldsEditor`, `MaterialsEditor`, `ResourceKindSelect`)**:
  - Unified chapter, sub-lesson, and supplement headers under shared `EditorCardHeader` (`primary` and `nested` levels) with semantic `--surface-editor-header` (`#f7f5f0` Light / `#1b2436` Dark) background contrast, fixed sticky header height measurement on spine supplements and sub-lessons so child supplement headers stack flush without gaps, and added accent hover borders to dashed `"Add Sub-Lesson"` and `"Add Child Supplement"` buttons.
  - Replaced the redundant `ResourceBadge` + plain select in `MaterialsEditor` with a single tag-colored `ResourceKindSelect`, improved mobile row layout (`[Category][Title][Toolbar]` and `[Link/Upload][URL / Choose File]`), and switched material/chapter focus borders from blue to each node's `--border-focus` accent.
  - Refactored Supplement Custom Fields into `CustomFieldsEditor` matching `MaterialsEditor`'s borderless header and neutral `+ Add Field` button, moved it beneath `PrerequisitePicker` with `border-t` dividers, reordered fields to `Category → Label → Value` (`"Label"` placeholder), and improved mobile row layout.
  - Centered the `+ Add` dropdown menu below its trigger, extended `EditorStickyBar` breadcrumbs to display supplements (`S1`, `S1 › S1 / S1`, `Ch1 › Ch1 / S1`, `Ch1 › Ch1 / L1 › Ch1 / L1 / S1`) with mobile top-padding to prevent clipping, and unified Live Tree Preview jumping across chapters, sub-lessons, and supplements via `useEditorScrollJump` with exact sticky-stack `scroll-mt-*` offsets.
- **Syllabus Checklist (`ChecklistView`) & Light Mode Surfaces**:
  - Swapped Light-mode `--surface-canvas` (`#efede8`) and `--surface-chapter-header` (`#f7f5f0`), automatically struck through parent chapter and parent spine supplement titles when all trackable children are done, removed the `"Info"` pill from non-trackable supplements, and replaced `Sparkles` with an `Info` icon.
- **Navbar & Homepage Hero (`Navbar`, `CatalogPage`)**:
  - Kept the `Navbar` search trigger icon-only below `md:` to prevent medium-screen link overlap, added a Light-mode text gradient to the `CatalogPage` hero heading (`from-stone-900 to-violet-700`), matched the Light-mode hero background to `bg-[var(--surface-1)]`, and added a subtle violet gradient to the Dark-mode hero background.

## [1.4.0]

### Changed
- **Renamed Custom Nodes to Supplements**: Completely replaced "Custom Node" / `customNodes` across UI copy, schema/JSON keys (`supplements`, `-s<order>-` IDs, `S1` tags, `?supplement=<id>`), `SupplementDrawer`, `SupplementEditorCard`, seed courses, `DataFormatsPage`, and documentation.
- **Course Editor (`EditorStickyBar`, `CourseEditorPage`, `ChapterEditorCard`, `LessonEditorCard`, `SupplementEditorCard`)**:
  - Replaced separate `Add Chapter` / `Add Supplement` toolbar buttons with a single neutral `+ Add ▾` menu (`Add Chapter` / `Add Supplement`), removed the redundant section-level add button, and made the mobile toolbar wrap cleanly without horizontal overflow.
  - Shared scroll-and-focus behavior on `Add Chapter` and `Add Supplement`, shared `useStickyHeader` across Chapter/Lesson/Supplement cards, shared `ReorderButtons` across Chapters/Lessons/Supplements/Materials/Custom Fields, and scoped per-entry `--border-focus` accents (Amber, Burnt Peach, Teal).
  - Styled dashed `"Add Sub-Lesson to Chapter X"` buttons with Burnt Peach, updated section heading to `SUPPLEMENTS` and nested labels to `Child Supplement`, and styled Custom Fields rows similarly to Materials (without left icon) with a segmented `DD/MM/YYYY` `DateFieldInput` and auto-expanding/focusing validation errors.
- **Syllabus Checklist (`ChecklistView`)**: Matched Light-mode `--surface-chapter-header` to `--surface-1`, removed the redundant `"Supplement"` pill, capitalized `"n Materials"`, and colored `"n Materials"` and `"Week x"` pills with each entry's accent tokens (Amber/Peach/Teal).
- **Course Tree & Drawer (`CourseTreeCanvas`, `SupplementDrawer`)**: Added Dark-mode `--svg-node-stroke` (`#cbd5e1`, 11.1:1 contrast vs `#121926`) while keeping Light mode `#000000`, and styled Supplement custom fields like Material rows with `ExternalLink`, `Calendar`, `Tag`, and `AlignLeft` icons.

## [1.3.0]

### Added
- **Custom Nodes**: Added a new Teal-accented node type (`CustomNode` / `SpineCustomNode`) that can be placed on the spine (`afterChapterOrder`, with optional child custom nodes), under a chapter, or under a lesson (`left`, `right`, `up`, `down`, with inward horizontal directions constrained/coerced outward to avoid spine collisions).
- **Custom Fields & Trackable Toggle**: Custom nodes support typed `customFields` (`text`, `link`, `badge`, `date`), materials, prerequisites, study notes, and an optional `trackable: false` informational-only mode (dashed SVG border, `Info` badge, excluded from progress %).
- **Full App Integration**: Added `CustomNodeDrawer` (`?node=<id>`), `CustomNodeEditorCard`, interleaved spine & sub-node layout in `layoutTree.ts` and `CourseTreeCanvas.tsx`, `ChecklistView`, `SearchModal`, `PrerequisitePicker`, `.course.json` import/export (v1 compatible), `DataFormatsPage` + LLM prompt, and showcases in `GUIDE101` and `DEMO201`.

## [1.2.0]

### Changed
- Homepage catalog (`CourseCard`): moved Edit, Delete, and Bookmark controls inside the card's top content row on both mobile and desktop so they no longer eat into the title, stats, or progress bar width.
- Tree view (`CourseTreeCanvas`): anchored zoom in/out around the centered tree spine while preserving zoom range (`50%–250%`) and smooth transitions.
- Light mode amber accent (`--accent-amber`): brightened from `#b45309` to `#ca6a04` (while keeping Dark mode unchanged).
- Material rows (`MaterialList`): removed redundant `Exam`/`Assignment` metadata pills from interactive assessments and switched both interactive and uploaded material rows to a one-line-first layout (wrapping to two lines only when tags would heavily truncate the title; external links unchanged).
- Syllabus checklist (`ChecklistView`): added semantic token `--surface-chapter-header` (`#dfd9ce` in Light, `#1b2436` in Dark) so Light-mode chapter headers stand out clearly from both `--surface-canvas` and `--surface-1` sub-lesson rows.
- Course editor (`CourseEditorPage`): switched Semester radio button accent from `--accent-amber` to `--accent-purple` in both Light and Dark modes.

## [1.1.0]

### Added
- Progress backup & restore: added reusable `ProgressBackupDialog` supporting `.json` file upload (in addition to pasting JSON), per-course export/restore (`This Course` vs `All Courses` in `CoursePage`), and an `All Courses` `Backup & Restore Progress` action in the `CatalogPage` footer.

### Changed
- Chapter & lesson overviews: matched `ChapterDrawer` section icons, notes left-border, and `< 100%` progress bar to Amber (`--accent-amber`, turning Green at `100%`), and matched `LessonDrawer` section icons and notes left-border to Burnt Peach (`--accent-peach`).
- Interactive exams (`AssessmentRunnerModal`): moved `Previous` (`←`) to bottom-left and `Next` (`→`) to bottom-right beside an icon-only `Flag` button (replaced by `Review & Submit` on the last question); made Pre-Submit Review rows directly clickable to jump to any question while displaying a unified-width chosen answer preview (keycap letter + truncated answer text); and styled the `"Not Passed"` results badge in red (`--status-danger-*`).
- Catalog home page: unified `CourseCard` across mobile and desktop by placing Edit/Delete/Bookmark controls in the top-right on all viewports (removing the mobile bottom strip), and improved the mobile `CatalogPage` footer layout.
- Navbar: kept the `"Bookmarked"` label visible on mobile viewports instead of hiding it below `sm:`.

### Fixed
- Syllabus checklist (`ChecklistView`): matched chapter header backgrounds to `--surface-1` in Light mode so chapter entries no longer blend into the canvas background.
- Data formats page: matched the header badge to the Violet-Purple accent and added `scroll-mt-20` to all Table of Contents target sections so jumping to a section clears the sticky `Navbar`.
- Course editor tree-mode navigation: increased `scroll-mt-*` offsets on `ChapterEditorCard` (`scroll-mt-36`) and `LessonEditorCard` (`scroll-mt-48`) so clicking nodes in Live Tree Preview scrolls cleanly below sticky headers.

## [1.0.0] - DEPLOYED AT GITHUB PAGES

### Added
- Pre-release accessibility & keyboard navigation: shared `useDialogFocus` (`Tab` trap, focus restore, topmost `Escape`), `Skip to main content` link, `ArrowUp`/`ArrowDown`/`Enter` navigation in `SearchModal`, `Shift+Enter`/`Shift+Space` (toggle Done) and `M`/`Shift+F10` (quick status menu) on SVG tree nodes, mobile `"Fit"` zoom preset, and `< sm` initial fit-to-width.
- `ErrorBoundary` fallback screen, `React.lazy` route code-splitting, and Vite vendor `manualChunks`.
- GitHub Pages deployment support (`base: '/Courser/'`, `public/404.html`, SPA path restoration in `index.html`), root `README.md`, `LICENSE` (MIT), and `npm run lint` (ESLint).
- Storage resilience: corrupt `localStorage` catalog backup and per-course recovery, `QuotaExceededError` / persistence alert banners, multi-tab IndexedDB GC editor lease guard, and 50 MB JSON import size guard.
- Unsaved-changes guards (`beforeunload`, router navigation, and `SearchModal` navigation) in `CourseEditorPage`, plus `ConfirmDialog` prompts before deleting populated chapters/lessons, overwriting populated assessment/file rows on mode switch, or restoring progress.

### Changed
- Rebranded user-facing UI to **Courser** with bold **`c.`** monogram, while keeping storage keys, IndexedDB names, and export format identifiers unchanged.
- Standardized the semantic CSS variable palette in `src/index.css`: warm Light neutrals, Oxford Blue Dark surfaces with cool slate-gray muted tokens, brighter Violet-Purple primary/Navbar/bookmark/notes/progress accents, **Burnt Peach** (`--tag-peach-*`) lesson tags, **Amber** chapter SVG nodes + **Burnt Peach** lesson SVG nodes with crisp black borders and Violet-Purple connectors, unified `1.5px dashed` Recommended containers, borderless ghost delete icon on `CourseCard`, neutral `course.code` badge on `CourseCard`, and WCAG 2.1 AA contrast fixes across `RESOURCE_BADGE_STYLES`, `Navbar`, and `ROADMAP_COLORS`.
- Updated `ProgressStrip` to show `{percentDone}% Done` (neutral at `0%`, orange `1%–99%`, green `100%`), adaptively keep desktop on a single line, and compact mobile into 2 rows; moved the `"Click to study · Right-click or Shift+Click to mark"` hint to the `CourseTreeCanvas` toolbar; redesigned `CourseCard` on mobile with a dedicated bottom action bar; aligned `ChapterDrawer` `Link2` icon to `--accent-purple`; updated `CourseHeader` mobile expanded actions to scrollable icon-only controls; and fixed `CourseTreeCanvas` to default to `100%` centered zoom and center mathematically on the first click of `Fit` or `100%`.
- Redesigned `AssessmentRunnerModal`: added Pre-Start Overview screen, 2-column Active view with color-coded question navigator, `A/B/C` option keycaps, hints hidden by default behind a toggle directly under the question header, icon-only Flag button, Pre-Submit Review screen, Results filter pills (`All`, `Incorrect`, `Unanswered`, `Flagged`), and `ConfirmDialog` guards for unanswered submissions and mid-attempt exit.
- Standardized drawer tabs and material counts to `"Materials"` / `"Notes"` and `"materials"` counts (`"Overview"` kept for multi-lesson chapters without chapter materials), made `ChecklistView` chapters collapsible (expanded by default), expanded Chapter 1 & starter Lesson 1 by default on `/editor/new`, and capped in-app text file previews at 1 MB / 10,000 lines with a Download fallback.

### Fixed
- Course edit mode validation: enforced `>= 2` char min-length, slug regex, duplicate-slug checks, `To >= From` week range validation, and isolated store errors from live validation.
- Security & viewer hardening: restricted `LessonResourceSchema.url` to `http(s)://`, dropped `allow-same-origin` from external iframe `sandbox`, added `referrerPolicy="no-referrer"`, routed `http://` links to the new-tab fallback card, and added a 3-second loading fallback prompt in `MaterialViewerModal`.
- Schema strictness: removed `.catch('Preparatory')` from strict `CourseTreeSchema.department` (default `'Preparatory'` preserved only in lenient import pre-pass).

## [0.9.0]

### Added
- Course edit mode: added Move material up and Move material down arrow buttons on material rows to reorder materials with persisted order.
- Chapter and lesson overviews: added the Link2 icon before materials headings and a Layers icon before the Sub-Lessons heading in Chapter Overview.
- Material rows: external links now display a truncated URL with full-URL tooltip on the right alongside the external-link icon; uploaded files display File badge, filename, and size inline on the right with an Eye icon at the far right end.
- In-app Material Viewer: clicking any external URL resource now opens inside the native viewer (native preview for supported types, or a sandboxed embedded webpage with an inline warning beside the header URL).
- Tree view: added two-finger pinch-to-zoom support on touchscreens alongside the zoom buttons.

### Changed
- Chapter and lesson overviews: renamed headings to **CHAPTER MATERIALS & RESOURCES** and **LESSON MATERIALS & RESOURCES**, unified materials into a single bordered divider-row card with recommended materials grouped inside under a purple star **RECOMMENDED** subtitle with a shared dashed purple outline and mild purple tint, matched the uploaded-file Eye icon's default and hover colors to the external-link icon, and updated active overview/notes tabs to use the shared `--solid-bg`/`--solid-text` tokens in both Light and Dark modes.
- Course edit mode: removed divider lines between sub-lesson cards, grouped added materials inside a single bordered container (with pinned resources grouped inside the shared dashed purple "Recommended" container with a purple star icon), matched material delete buttons to chapter and sub-lesson delete buttons, and styled Semester radio buttons in amber in both Light and Dark modes.
- Course page: aligned the Tree View and Syllabus Checklist container max widths (`max-w-5xl`) to match the Progress Strip, and centered Progress Strip stats and filters on mobile screens.
- Data formats page: updated `weekRange` examples to `"Week 1"` / `"Week 1-3"`, `SubLesson.notes` reference to the Study Notes tab, and `timeLimitMinutes` schema constraint to positive integers (`int > 0`).
- Tree view: restored the centered floating Done / Learning / Skip status toolbar (keeping hover + right-click triggers and conditional Reset to Todo button) and kept it open after selecting a status until pointer-leave (hover) or click/focus-out (right-click).

### Fixed
- Course edit mode: validation errors (both inline field errors and the sticky error banner) now clear automatically as soon as the offending field becomes valid.
- Tree view: centered the tree spine by default on smaller/mobile screens, centered the floating Done / Learning / Skip toolbar accurately over its node, kept it synchronized with the node while scrolling, and prevented hovering other nodes from dismissing or replacing a right-click-opened toolbar.

## [0.8.0]

### Added
- Course edit mode: clicking any chapter or sub-lesson in the Live Tree Preview tab switches back to the editor, expands the target entry (and its parent chapter if collapsed), scrolls it into view, and focuses its title field.
- Tree view: hovering over a sub-lesson node now shows the Done / Learning / Skip status toolbar above it with a hover bridge and grace delay, alongside the existing right-click trigger.
- Shared Light/Dark CSS theme tokens for purple recommended containers, high-contrast solid fills, and WCAG AA amber/light-blue tags.

### Changed
- Chapter and lesson overviews: recommended resources are now grouped inside a purple-accented container labeled "Recommended" instead of displaying individual amber "Recommended" tags.
- Course edit mode: the "Prerequisites (click to toggle)" section now starts collapsed by default and displays a selected-count badge when prerequisites are linked.
- Course edit mode: the sticky toolbar breadcrumb now renders the amber `Ch[number]` tag beside the chapter title instead of plain `Ch [number]:` text.
- Course edit mode: clicking anywhere on a chapter or sub-lesson header row (including side padding) now toggles expand/collapse, while interactive buttons inside the header retain their own actions.
- Course edit mode: empty chapter notice text changed from "No sub-lessons — students can check off this chapter directly." to "No sub-lessons are added yet".
- Dark mode: solid-filled tags and primary buttons now use high-contrast light fills with dark text so they stand out clearly against dark surfaces (WCAG AA+).
- Light mode: amber chapter tags and light-blue sub-lesson tags now use darker text, stronger fills, and visible borders for WCAG AA+ contrast while leaving dark mode styling unchanged.

### Removed
- Chapter and lesson overviews: removed individual per-item amber "Recommended" badges (replaced by the purple-accented Recommended container).

## [0.7.0]

### Changed
- Course edit mode: prerequisite options now display only an amber `Ch[number]` tag (chapters) or light-blue `Ch[number] / L[number]` tag (sub-lessons) beside each title, with amber fill for selected chapters and light-blue fill for selected sub-lessons, while keeping `Ch[number]: [Chapter title]` group headings.
- Light mode: chapter `Ch[number]` tags and sub-lesson `Ch[number] / L[number]` tags now use consistent amber and light-blue fills across Chapter Overview, Lesson Overview, and Course Edit Mode instead of dark slate pills.

### Fixed
- Course edit mode: sticky chapter and sub-lesson headers now offset dynamically below the sticky error banner when validation errors are visible, preventing overlap.
- Course edit mode: chapter and sub-lesson sticky headers now drop their top rounded corners while stuck and restore them when unstuck.

### Removed
- Course edit mode: removed the duplicate page-top validation error summary banner (keeping inline field errors and the sticky error banner).
- Syllabus checklist view: removed the redundant `Open →` link on chapter and sub-lesson rows since clicking any entry opens its overview drawer.

## [0.6.0]

### Added
- Course edit mode: replaced the single week-range text input with two optional positive-integer ($\ge 1$) **From** and **To** number inputs separated by a right-pointing arrow (`To` stays disabled until `From` has a value); displays nothing when empty, `Week 1` when `From` is set alone or equals `To`, and `Week 1-2` when `From` and `To` differ.
- Course edit mode: sub-lessons now show a live light-blue resource-count tag immediately after the derived sub-lesson ID, and chapters show a live amber resource-count tag beside the lessons-count tag whenever the chapter has at least one resource.

### Changed
- Sample courses: reworked `DEMO201` (Course A) into a full-application feature overview and `GUIDE101` (Course B) into a step-by-step usage tutorial reflecting the current feature set and `Week X` / `Week X-Y` format.
- Course edit mode: optional fields now start empty with placeholders only, while required fields start with default values and also include placeholders when cleared.
- Course edit mode: existing chapters and sub-lessons now load collapsed by default, while newly added chapters and sub-lessons open expanded immediately.

### Fixed
- Syllabus checklist view: chapter tags now stack vertically on smaller/mobile screens so chapter titles have room, while keeping the horizontal layout on desktop.

### Removed
- Removed the special case that hid `Part [number]` / `Ch [number]` week ranges from syllabus views and displayed "Hidden on syllabus views since it duplicates Ch [num]." (behavior was never intended).

## [0.5.0]

### Added
- Tree view: added 2D free panning with mouse drag on desktop and touch-swipe gestures on mobile.
- Course edit mode: chapters can now be manually collapsed and expanded individually, and **Collapse all** collapses both chapters and sub-lessons.
- Course edit mode: sub-lesson entries now display a light-blue left accent bar matching the chapter amber accent pattern, with matching blue sub-lesson tag text.

### Changed
- Standardized lesson position tags across the app to the compact `Ch2 / L1` format (replacing `Ch 2 - L 1`).
- Chapter and lesson overviews: moved the `Ch1` chapter tag and added the `Ch2 / L1` sub-lesson tag to the top-right corner of the drawer header.

### Fixed
- Tree view: clamped 2D panning to the viewport and tree bounds so the canvas can no longer be panned endlessly off-screen.

## [0.4.0]

### Added
- Materials: added the `audio` resource kind with a centered audio player inside the in-app Material Viewer.
- Chapter overview: added independent checkmark toggles beside each sub-lesson row so lessons can be marked Done directly from the chapter drawer without navigating away.
- Course edit mode: added unsaved-changes confirmation modal before leaving with unsaved edits, plus field-highlighted validation errors in the sticky bar.

### Changed
- Tree view: tuned mobile/small-viewport sizing and increased maximum zoom from 140% to 250% with smooth animated zoom transitions.
- Chapter and lesson overviews: hid the Notes / Study Notes tab automatically when no notes exist, and hid the empty Chapter Materials box on multi-lesson chapters.
- Course edit mode: temporarily added suppression of `Part [number]` / `Ch [number]` week ranges on syllabus views with an inline editor note (later removed in `0.6.0`).

### Fixed
- Course header and navbar: refined mobile responsive layout and expandable action buttons.
- Material Viewer: centered native PDF, image, video, and audio previews cleanly across viewport sizes.

### Removed
- Data formats page: removed decorative `Sparkles` icon from the documentation header.

## [0.3.0]

### Added
- Interactive Assessments: added visual Assessment Builder modal and interactive Exam & Assignment Runner modal supporting MCQ, multi-select, true/false, short-answer, KaTeX LaTeX math rendering, question header images, hints, timers, weighted scoring, and `.assessment.json` import/export.
- Native Material Viewer modal: in-app viewer for uploaded PDFs, videos, zoomable images, line-numbered code/text files, YouTube/Vimeo, Google Drive/Docs/Slides/Sheets, and OneDrive/SharePoint links (with open-in-new-tab fallback).
- Progress persistence: added per-course interactive assessment score tracking (`Best: X%` badges) alongside statuses and bookmarks.
- Materials: added a "Pin as Recommended" toggle in the editor and pinned recommended resources to the top of material lists (initially styled with amber badges, later replaced by a purple container in `0.8.0`).
- Brand configuration: centralized user-facing brand copy in `BRAND` while keeping storage keys and export formats decoupled.

### Changed
- Standardized Light and Dark mode styling across the catalog, course header, tree, checklist, drawers, dialogs, and course editor while keeping the sticky top Navbar persistently dark.
- Course metadata: replaced free-text semester options with structured numeric `Year` (1–10) and `Semester` (`1st` / `2nd`) inputs, with inline year validation.
- Course edit mode: moved `+ Add Chapter` into the sticky editor bar with smooth scrolling to newly added chapters, and added 3-way Link / Upload / Interactive material mode toggling.
- Data Formats documentation page: expanded with structured Table of Contents, `.course.json` and `.assessment.json` schemas, KaTeX syntax guide, copyable examples, and LLM authoring prompts.

### Removed
- Removed the `'reading'` resource kind (replaced by `'document'`).
- Removed string `semester` options and legacy v1 catalog storage compatibility fallbacks in favor of a strict clean schema.

## [0.2.0]

### Added
- Chapter Overview drawer: clicking a chapter spine node opens a dedicated chapter overview with progress stats, prerequisites, chapter-level materials, notes, and sub-lesson list.
- Direct milestone chapters: chapters with 0 sub-lessons can be tracked directly as Todo, Learning, Done, or Skipped in both Tree View and Checklist View.
- Local file uploads: attach study files stored in browser IndexedDB (with extension safety checks, kind auto-suggestion, and no file-size cap).
- Portable course exchange: export courses as `.course.json` (optionally embedding uploaded files as base64) and import them into new editor drafts with automatic slug conflict resolution.
- Dark mode: added Light / Dark / System theme toggle in the navbar with pre-paint FOUC prevention.
- Course edit mode: added sticky editing context bar, collapsible sub-lesson cards, prerequisite picker, and **Collapse all** action.
- Data Formats documentation page (`/docs/data-formats`) and new seed courses (`GUIDE101: Quick Start` and `DEMO201: Feature Showcase`).

### Changed
- Progress math: marking an item as Skipped styles it in slate gray (replacing teal) and reduces the required denominator in chapter and course completion fractions.
- Course deletion: deleting a course from the catalog or editor now also clears its saved progress and bookmarks.

### Fixed
- Tree view: wrapped long chapter and sub-lesson node labels cleanly within clamped node widths and added an inline favicon.
- Import validation and skipped prerequisite chips: hardened course import validation and rendered skipped leaf-chapter prerequisite chips in slate gray with a Ban icon instead of green Done.

### Removed
- Removed original sample courses `CS201: Data Structures` and `CS301: Operating Systems` (replaced by `GUIDE101` and `DEMO201`).
- Removed estimated time / duration (`estimatedMinutes`) fields from course data and the course editor.

## [0.1.0]

### Added
- Initial local-first **College Course Trees** web application (reconstructed from baseline commit `0e92b1e`):
  - Homepage course catalog grouped by department with Course Trees, Bookmarked, and In Progress tabs, plus `Ctrl+K` global search modal.
  - Interactive SVG roadmap.sh-style Tree View with central chapter spine, left/right sub-lesson branches, zoom controls, Shift+Click Done toggle, and right-click Quick Status Pill.
  - Linear Syllabus Checklist View with chapter sections, material counts, and status filters (`All`, `Todo`, `Learning`, `Done`, `Skipped`).
  - Slide-over Lesson Drawer with Resources and Study Notes tabs, prerequisite chips, `L`/`D`/`S`/`←`/`→`/`Esc` keyboard shortcuts, and URL query sync.
  - Course Editor (`/editor/new` and `/course/:slug/edit`) with auto-derived chapter/lesson IDs, progress remapping on rename, and Live Tree Preview tab.
  - Local `localStorage` persistence for custom courses, bookmarks, and lesson statuses, plus JSON Progress Backup/Restore and SVG tree download.
