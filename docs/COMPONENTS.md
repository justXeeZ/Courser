# Component, Hook & Token Registry

Check this registry during the **Reuse-First Gate** ([`CHANGE_PROTOCOL.md`](./CHANGE_PROTOCOL.md)) before creating new UI components, hooks, utility helpers, or CSS tokens.

---

## 1. Shared UI Components

### UI Primitives (`src/components/ui/`)
| Component / Module | Path | Purpose & Usage Notes |
|---|---|---|
| `Button` | `src/components/ui/Button.tsx` | Semantic button primitive (`primary`, `secondary`, `solid`, `danger-solid`, `dashed`; optional `tone`: `neutral`, `amber`, `peach`, `teal`; sizes `xs`, `sm`, `md`; optional `touchTarget44`, `touchTargetCompact`). |
| `DangerButton` | `src/components/ui/DangerButton.tsx` | Semantic danger-outline delete/remove button (`--status-danger-*` / `--danger-solid-*`; sizes `xs`, `sm`, `md`; optional `touchTarget44`, `touchTargetCompact`). |
| `DialogHeader` | `src/components/ui/DialogHeader.tsx` | Shared compact modal header with circular (`rounded-full`) semantic icon badge (`accent` / `warning` / `danger`), title, optional subtitle, and optional `X` close button (`TOUCH_TARGET_44_CLASS`). |
| `FilePickerButton` | `src/components/ui/FilePickerButton.tsx` | Shared accessible file-picker trigger (`buttonClass` + `sr-only` `<input type="file">`) that resets `value` after selection; used across `MaterialUploadPanel`, `MaterialInteractivePanel`, `ImportCourseDialog`, `ProgressBackupDialog`, `AssessmentSettingsBar`, and `QuestionEditorPane`. |
| `EmptyState` | `src/components/ui/EmptyState.tsx` | Shared `.dashed-box` empty-state container (`text-[var(--text-muted)]`, optional `role="status"`), used in `MaterialList` and `AssessmentResultsPhase`. |
| `CodeBlock` | `src/components/ui/CodeBlock.tsx` | Syntax-highlighted `<pre><code>` viewer backed by `syntaxHighlight.ts` and `--syntax-*` tokens (`--surface-inset`, `--border-subtle`), used in `DataFormatsSections`. |
| `FormField` | `src/components/ui/FormField.tsx` | Standard form field wrapper (`<label>`, optional `headerRight`, hint, and `role="alert"` inline error). |
| `buttonStyles` | `src/components/ui/buttonStyles.ts` | Exports `TOUCH_TARGET_44_CLASS` (`44×44px` `< sm` `::after` hit area), `TOUCH_TARGET_COMPACT_CLASS` (`-inset-x-0.5` × `44px` `< sm` compact hit strip), `buttonClass`, `dangerButtonClass`, `ghostIconButtonClass` (`neutral` / `danger` / `purple` icon-only actions without hover background fills), and variant/size/tone types (`ButtonTone` for `dashed`). |
| `formFieldStyles` | `src/components/ui/formFieldStyles.ts` | Exports `fieldInputClass` (`xs` / `sm`, `hasError` state, `--surface-inset` / `--border-strong` / `--border-focus`). |

### App Shell, Navigation & Catalog
| Component | Path | Purpose & Usage Notes |
|---|---|---|
| `Navbar` | `src/components/Navbar.tsx` | Global sticky always-dark top bar (`BRAND.mark`, `BRAND.shortName`, bookmarks count, search trigger, theme cycler, `+ New Course`), compact on `< sm` to avoid 375px collisions. |
| `ErrorBoundary` | `src/components/ErrorBoundary.tsx` | Root React error fallback wrapping `<App />` in `src/main.tsx`. |
| `CourseNotFoundView` | `src/components/CourseNotFoundView.tsx` | Shared semantic not-found state used by `CoursePage`, `CourseEditorPage`, and `NotFoundPage` (`*` route). |
| `NotFoundPage` | `src/pages/NotFoundPage.tsx` | 404 fallback route (`*` in `src/App.tsx`) wrapping `CourseNotFoundView`. |
| `CourseCard` | `src/components/CourseCard.tsx` | Catalog card with neutral `course.code` badge, `formatCourseTerm`, counts, progress bar (`1%–99%` purple, `100%` green), and icon-only `ghostIconButtonClass` Edit/Delete/Bookmark actions in the top row. |
| `SearchModal` | `src/components/SearchModal.tsx` | Global `Ctrl/Cmd+K` and `/` command palette searching courses, departments, chapters, lessons, and supplements inside `ModalShell`. |
| `ModalShell` | `src/components/ModalShell.tsx` | Shared modal backdrop (`--backdrop-modal`), surface card, `useDialogFocus` wiring, and `center`/`top` alignment. |
| `ModalLoadingFallback` | `src/components/ModalLoadingFallback.tsx` | `<Suspense>` fallback overlay for lazy-loaded modals (`MaterialViewerModal`, `AssessmentRunnerModal`, `AssessmentBuilderModal`, `ImportCourseDialog`). |
| `ConfirmDialog` | `src/components/ConfirmDialog.tsx` | Shared confirmation modal built on `ModalShell` and `DialogHeader`; supports `variant="danger"` (destructive actions) and `variant="external"` (leaving-app confirmation with target hostname/URL preview). |
| `ProgressBackupDialog` | `src/components/ProgressBackupDialog.tsx` | Per-course (`CoursePage`) and all-courses (`CatalogPage`) progress JSON download & restore modal (`ModalShell`, `DialogHeader`, `FilePickerButton`, `"Remove file"` reset, 50 MB pre-read guard, `downloadBlob`). |

### Course Study Views & Drawers
| Component | Path | Purpose & Usage Notes |
|---|---|---|
| `CourseHeader` | `src/components/CourseHeader.tsx` | Course page header with `.link-dotted` `All Courses` link, metadata pills, `Course Tree` / `Syllabus Checklist` tabs, `flex-nowrap` single-line mobile top row, and responsive action controls (`touchTargetCompact` on extra actions; `touchTarget44` / `TOUCH_TARGET_44_CLASS` on mobile toggle & bookmark). |
| `ProgressStrip` | `src/components/ProgressStrip.tsx` | Completion summary (`% Done`: neutral `0%`, orange `1%–99%`, green `100%`), `ItemStatusBadge` counts, and status filter pills (`ProgressStatsBadges`, `StatusFilterPills`). |
| `CourseTreeCanvas` | `src/components/CourseTreeCanvas.tsx` | Interactive memoized SVG roadmap (`EdgesLayer`, `ChapterNode`, `LessonNode`, `SupplementNode`, `renderContainerProgressBadge`) with zoom (`50%–250%`), `< sm` fit-to-width, pinch-to-zoom, 2D pointer panning, filter dimming, hover highlight, and status triggers. |
| `ChecklistView` | `src/components/ChecklistView.tsx` | Linear collapsible syllabus checklist grouped by `ChecklistSpineCard` entries (chapters & spine supplements expanded by default). |
| `ChecklistSpineCard` | `src/components/ChecklistSpineCard.tsx` | Shared collapsible spine entry card (`amber` / `teal`) used by `ChecklistView` for chapters and spine supplements. |
| `ItemStatusBadge` | `src/components/ItemStatusBadge.tsx` | Exports `ItemStatusIcon` (`done` / `learning` / `skipped` / `todo`) and `ItemStatusBadge` (`Learning` / `Skipped` pills) shared across `ChecklistView`, `ChecklistSpineCard`, `DrawerChildList`, and `ProgressStrip`. |
| `DrawerShell` | `src/components/DrawerShell.tsx` | `sm:max-w-[600px]` right slide-over dialog shell (`z-40` backdrop, `z-[45]` panel, `--backdrop-drawer`, `h-dvh`, header/body/footer slots, and `useDialogFocus`). |
| `CourseItemDrawer` | `src/components/CourseItemDrawer.tsx` | Unified drawer for parent/leaf chapters, sub-lessons, spine parent supplements, and child/leaf supplements (`Materials` / `Overview` / `Notes` tabs, `.link-dotted` breadcrumbs, `cursor-pointer` + URL-only dotted hover underline on external custom links). |
| `DrawerChildList` | `src/components/DrawerChildList.tsx` | Sub-lesson and child-supplement list inside `CourseItemDrawer` with inline `done` checkmark toggles and `ItemStatusIcon`. |
| `DrawerNavFooter` | `src/components/DrawerNavFooter.tsx` | Sticky Prev/Next drawer footer and keyboard shortcut legend (`L`/`D`/`S`/`←`/`→`/`Esc`). |
| `RecommendedPrerequisites` | `src/components/RecommendedPrerequisites.tsx` | Prerequisite navigation chips styled with the target item's accent tint (`--tag-*-bg/45` + `--tag-*-border`), `ChX` / `ChX · LY` tags, and status icon. |
| `StatusSegmentedControl` | `src/components/StatusSegmentedControl.tsx` | Segmented toggle for `learning` / `done` / `skipped` (+ optional `Reset`). Use `itemRole="menuitem"` in popovers, `"button"` in drawers. |
| `QuickStatusPill` | `src/components/QuickStatusPill.tsx` | Floating status popover anchored to right-clicked / `M` / `Shift+F10` / hovered SVG nodes. |
| `ExportCourseDialog` | `src/components/ExportCourseDialog.tsx` | `.course.zip` / `.course.json` export modal (`ModalShell`, `downloadBlob`) with uploaded-file bundling toggle and size summary. |

### Materials, Math, Viewer & Assessments
| Component | Path | Purpose & Usage Notes |
|---|---|---|
| `ResourceBadge` | `src/components/ResourceBadge.tsx` | Category pill for `LessonResource.kind` backed by `RESOURCE_BADGE_STYLES` (used in lists, modals, and `DataFormatsSections`). |
| `RecommendedGroupBox` | `src/components/RecommendedGroupBox.tsx` | Shared `.recommended-group-box` + purple star container used in `MaterialList` and `MaterialsEditor`. |
| `MaterialList` | `src/components/MaterialList.tsx` | Renders resource rows (`cursor-pointer`, dotted title hover underlines) or `EmptyState`; pins `recommended: true` inside `RecommendedGroupBox`, shows `Best: XX%` scores, launches `ConfirmDialog` (`variant="external"`) for external links, and lazy-loads `MaterialViewerModal` / `AssessmentRunnerModal`. |
| `RichMathText` | `src/components/RichMathText.tsx` | Safe mixed prose + KaTeX renderer using `tokenizeMathText`, `renderMathToHtml` (`trust: false`), and lazy-loaded `katex/dist/katex.min.css`. |
| `MaterialViewerModal` | `src/components/viewer/MaterialViewerModal.tsx` | Lazy-loaded modal shell (`ModalShell`, `Fullscreen` `Escape` guard, `max-sm:gap-4` header toolbar) delegating to `ViewerEmbedContent` and `ViewerMediaContent`. |
| `ViewerMediaContent` | `src/components/viewer/ViewerMediaContent.tsx` | Subcomponents `ImageViewerView` (zoom controls, `no-referrer`) and `TextFileView` (1 MB / 10k-line limit, wrap, copy, syntax highlighting via `syntaxHighlight.ts`). |
| `UnsupportedFileCard` | `src/components/viewer/UnsupportedFileCard.tsx` | Shared unsupported-format and media-playback-error download card (`fileName`, `mimeType · sizeBytes`, customizable `message`, `Download` CTA). |
| `VideoPlayerView` | `src/components/viewer/player/VideoPlayerView.tsx` | Custom `<video>` player (`bg-black`, `playsInline`, no native `controls`) paired with `MediaControlBar`, `UnsupportedFileCard`/external fallback on `error`, and `videoWidth === 0` handoff to `AudioPlayerView`. |
| `AudioPlayerView` | `src/components/viewer/player/AudioPlayerView.tsx` | Audio player card (`--accent-purple-*` badge, `<AudioVisualizer>`, `<audio preload="metadata">` without native `controls`, `MediaControlBar`, error fallback). |
| `AudioVisualizer` | `src/components/viewer/player/AudioVisualizer.tsx` | 32-bar DPR-scaled `<canvas>` frequency visualizer using `--accent-purple` (`ThemeContext`), `requestAnimationFrame` while playing, and static idle bars when paused or under `prefers-reduced-motion`. |
| `MediaControlBar` | `src/components/viewer/player/MediaControlBar.tsx` | Shared video/audio control bar (`--surface-2`, `--border-subtle`) with play/pause, `m:ss / m:ss` readout, `MediaSeekBar` (full-width top row on mobile), mute/volume (`max-sm:hidden`), `PlaybackSpeedMenu`, video-only fullscreen toggle, and shortcuts popover. |
| `MediaSeekBar` | `src/components/viewer/player/MediaSeekBar.tsx` | Accessible `<input type="range">` seek slider (`aria-label="Seek"`, `aria-valuetext`, `step=1`) styled with `--accent-purple` and `--border-strong` progress tracks. |
| `PlaybackSpeedMenu` | `src/components/viewer/player/PlaybackSpeedMenu.tsx` | Speed selector (`SPEED_OPTIONS`) using `role="menu"` / `role="menuitemradio"` (`aria-checked`), closing on Escape, outside click, or selection. |
| `useMediaPlayback` | `src/components/viewer/player/useMediaPlayback.ts` | Media element playback state & actions hook (`playing`, `currentTime`, `duration`, `buffered`, `volume`, `muted`, `hasError`, `togglePlay`, `seek`, `seekBy`, `setVolume`, `toggleMute`). |
| `useAudioAnalyser` | `src/components/viewer/player/useAudioAnalyser.ts` | Lazy Web Audio `AudioContext` + single-source `AnalyserNode` (`fftSize = 128`) wired on first `play` event with unmount disconnect/close cleanup and safe no-op when `AudioContext` is absent. |
| `formatMediaTime` | `src/components/viewer/player/formatMediaTime.ts` | Formats seconds to `m:ss` or `h:mm:ss` (`0:00` for non-finite or negative inputs). |
| `ViewerEmbedContent` | `src/components/viewer/ViewerEmbedContent.tsx` | Subcomponents `StoredFileView` (`sandbox="allow-downloads"` on PDFs) and `ExternalEmbedView` (YouTube/Vimeo `bg-black` letterbox + `allow=`, sandboxed Drive/Docs/OneDrive/SharePoint, non-embeddable `noopener noreferrer` fallback card). |
| `QuestionHeaderImage` | `src/components/assessment/QuestionHeaderImage.tsx` | Shared IndexedDB image blob loader (`URL.revokeObjectURL` cleanup) + safe `http(s)://` `<img>` (`referrerPolicy="no-referrer"`) used by `QuestionEditorPane` and assessment runner phases. |
| `AssessmentBuilderModal` | `src/components/assessment/AssessmentBuilderModal.tsx` | Lazy-loaded visual builder shell (`ModalShell` fixed height `h-[92dvh] sm:h-[min(90dvh,780px)]`) coordinating `AssessmentSettingsBar`, `QuestionListSidebar`, and `QuestionEditorPane`. |
| `AssessmentSettingsBar` | `src/components/assessment/AssessmentSettingsBar.tsx` | Builder inline JSON import panel, Mode / TimeLimit / PassingScore / Shuffle controls, and instructions + live KaTeX preview. |
| `QuestionListSidebar` | `src/components/assessment/QuestionListSidebar.tsx` | Left pane question list with Add, `ReorderButtons` (`max-sm:gap-1.5` row toolbar), Duplicate, and Delete. |
| `QuestionEditorPane` | `src/components/assessment/QuestionEditorPane.tsx` | Right pane active question editor (Type/Points/ID, Prompt + Preview, Header Image + `QuestionHeaderImage`, `QuestionAnswerOptionsEditor`, Hint & Explanation + Previews). |
| `QuestionAnswerOptionsEditor` | `src/components/assessment/QuestionAnswerOptionsEditor.tsx` | Answer options editor for `mcq`, `multi-select`, `true-false`, and `short-answer` questions. |
| `AssessmentRunnerModal` | `src/components/assessment/AssessmentRunnerModal.tsx` | Lazy-loaded interactive exam/assignment player shell (`ModalShell` fixed height `h-[92dvh] sm:h-[min(90dvh,780px)]`) coordinating Overview, Active, Review, and Results phases. |
| `AssessmentOverviewPhase` | `src/components/assessment/AssessmentOverviewPhase.tsx` | Phase 1 Pre-Start Overview (mode, question count, points, time limit, passing threshold, instructions) with scrollable body and pinned footer inside fixed-height modal. |
| `AssessmentActivePhase` | `src/components/assessment/AssessmentActivePhase.tsx` | Phase 2 Active Question View, progress bar, question navigator pills, `A`/`B`/`C` keycaps, Hint toggle, Flag, and sticky footer. |
| `AssessmentReviewPhase` | `src/components/assessment/AssessmentReviewPhase.tsx` | Phase 3 Pre-Submit Review Screen rendering `RichMathText` on prompts and chosen answers. |
| `AssessmentResultsPhase` | `src/components/assessment/AssessmentResultsPhase.tsx` | Phase 4 Submitted Results Screen with score badge, `All`/`Incorrect`/`Unanswered`/`Flagged` filter pills, `EmptyState` (`"No <filter> questions"`) on empty filter results, and detailed question review. |

### Course Editor (`src/components/editor/`) & Data Formats (`src/components/formats/`)
| Component | Path | Purpose & Usage Notes |
|---|---|---|
| `EditorStickyBar` | `src/components/editor/EditorStickyBar.tsx` | Sticky top bar (`--surface-1`) with live breadcrumb (`Ch1 › Ch1 / L1`), `+ Add` dropdown (`Add Chapter` / `Add Supplement`), `Collapse all`, `Save`, and validation alert. |
| `EditorCardHeader` | `src/components/editor/EditorCardHeader.tsx` | Shared sticky header (`--surface-editor-header`) for `primary` and `nested` cards across `amber`, `peach`, and `teal` accents (`max-sm:gap-1.5` mobile toolbar, `touchTargetCompact` delete button). |
| `CourseMetadataSection` | `src/components/editor/CourseMetadataSection.tsx` | Course Metadata card (`data-edit-metadata="true"`, Code, Title, Department, Year, Semester radios, Credits, Slug, Description). |
| `EditorPreviewPanel` | `src/components/editor/EditorPreviewPanel.tsx` | Live SVG preview card wrapping `<CourseTreeCanvas framed={false} ... />` with lazy rekeyed layout. |
| `UnsavedChangesDialog` | `src/components/editor/UnsavedChangesDialog.tsx` | Unsaved changes `ModalShell` + `DialogHeader` (`Keep Editing`, `Discard Edits`, and `Save` on mobile / `<Save /> Save & Leave` on desktop `sm:+`, fitting one line at `375px`). |
| `ChapterEditorCard` | `src/components/editor/ChapterEditorCard.tsx` | Chapter form card (metadata, `From → To` week range via `weekRange.ts`, lessons, chapter supplements, materials, prerequisites). |
| `LessonEditorCard` | `src/components/editor/LessonEditorCard.tsx` | Sub-lesson form card (title, summary, side, notes, materials, prerequisites, lesson child supplements). |
| `SupplementEditorCard` | `src/components/editor/SupplementEditorCard.tsx` | Unified supplement editor supporting all 4 placements (`spine`, `spine-child`, `chapter`, `lesson`). |
| `CustomFieldsEditor` | `src/components/editor/CustomFieldsEditor.tsx` | Typed custom fields (`text`, `link`, `badge`, `date`) editor for supplements (`max-sm:gap-1.5` mobile toolbar, CSS `order-*`/`sm:contents` preserving visual layout with logical `Tab` order). |
| `DateFieldInput` | `src/components/editor/DateFieldInput.tsx` | Segmented auto-advancing `DD/MM/YYYY` date input. |
| `MaterialsEditor` | `src/components/editor/MaterialsEditor.tsx` | Container for `RecommendedGroupBox` + regular material rows powered by `useMaterialsEditorState`, plus `ConfirmDialog` and lazy `AssessmentBuilderModal`. |
| `MaterialRow` | `src/components/editor/MaterialRow.tsx` | Single material row UI (`max-sm:gap-1.5` toolbar opposite `Kind` on mobile row 1, full-width `Title` on mobile row 2, Link/Upload/Interactive + URL/upload payload below, logical DOM `Tab` order via CSS `order-*`/`sm:contents`). |
| `MaterialUploadPanel` | `src/components/editor/MaterialUploadPanel.tsx` | Exports `MaterialUploadDropzone` (`.dashed-box` + drag highlight, `FilePickerButton`, `"Remove file"`) and `MaterialUploadPanel` (file metadata, extension hint, upload validation feedback). |
| `MaterialInteractivePanel` | `src/components/editor/MaterialInteractivePanel.tsx` | Interactive exam/assignment summary (`.dashed-box` empty prompt), Builder trigger, inline `.assessment.json` import, and export trigger. |
| `PrerequisitePicker` | `src/components/editor/PrerequisitePicker.tsx` | Collapsible grouped same-course prerequisite selector. |
| `ReorderButtons` | `src/components/editor/ReorderButtons.tsx` | Up/Down square icon button pair (`TOUCH_TARGET_COMPACT_CLASS`, `max-sm:gap-1.5`) used across `EditorCardHeader`, `CustomFieldsEditor`, `MaterialRow`, and `QuestionListSidebar`. |
| `ResourceKindSelect` | `src/components/editor/ResourceKindSelect.tsx` | Tag-colored `<select>` for `ResourceKind` using `RESOURCE_BADGE_STYLES`. |
| `ImportCourseDialog` | `src/components/editor/ImportCourseDialog.tsx` | Lazy-loaded `.course.zip` / `.course.json` file upload (`DialogHeader`, `FilePickerButton`, unified `Loaded:` + `"Remove file"` bar) or JSON paste modal (`ModalShell`, 50 MB JSON guard) on `/editor/new`. |
| `DataFormatsShared` | `src/components/formats/DataFormatsShared.tsx` | `CopyJsonButton` (`useCopyToClipboard`) and `SchemaTable` (`FieldRow[]`) for `DataFormatsPage`. |
| `DataFormatsSections` | `src/components/formats/DataFormatsSections.tsx` | `OverviewSection`, `CourseJsonSection` (using `ResourceBadge`), `AssessmentJsonSection`, `ProgressBackupSection`, `ExamplesSection` (using `CodeBlock`), and `LlmPromptsSection`. |

---

## 2. Hooks, Contexts, Providers, Stores & Domain Libraries

- **Hooks (`src/hooks/`):**
  - `useDialogFocus` (`useDialogFocus.ts`): Focus trap, focus restore, and topmost `Escape` via `src/lib/dialogStack.ts`. Used by `ModalShell` and `DrawerShell`.
  - `useDrawerNavigation` (`useDrawerNavigation.ts`): Prev/Next spine traversal and `L`/`D`/`S`/`ArrowLeft`/`ArrowRight` shortcuts for `CourseItemDrawer` (using `isTypingTarget`).
  - `useEditorScrollJump` (`useEditorScrollJump.ts`): Cross-tab Live Tree Preview → Editor expand, scroll, and focus jump via single `trigger` dependency (`0` `exhaustive-deps` suppressions).
  - `useStickyHeader` (`useStickyHeader.ts`): Sticky header `isStuck` detection for `EditorCardHeader`.
  - `useMeasuredHeight` (`useMeasuredHeight.ts`): Shared `ResizeObserver` + window resize height measurement for `EditorStickyBar` and editor cards.
  - `useCopyToClipboard` (`useCopyToClipboard.ts`): Clipboard copy with timed `"Copied"` state and unmount timer cleanup (`DataFormatsShared`, `MaterialViewerModal`).
  - `useCourseEditorDraft` (`useCourseEditorDraft.ts`): Draft/baseline state, structural dirty comparison, event-driven `storeErrorMsg` clearing, validation trigger, and chapter/lesson/supplement CRUD with descendant prerequisite pruning.
  - `useEditorNavigationGuards` (`useEditorNavigationGuards.ts`): Registers `NavigationGuard` and handles `beforeunload`, `popstate`, and guarded link clicks.
  - `useMaterialsEditorState` (`useMaterialsEditorState.ts`): Material row keys, mode switching, drag-and-drop/file upload validation, and inline `.assessment.json` import/export state.
- **Context & Providers/Stores (`src/context/`, `src/store/`):**
  - `navigationGuardContext.ts` & `NavigationGuardContext.tsx`: Pure context/hook (`useNavigationGuard`) separated from `NavigationGuardProvider` component for clean `react-refresh` boundaries.
  - `useCourseStore.ts` & `CourseProvider.tsx`: Course catalog CRUD, rekeying, cross-tab `storage` sync, corrupt backup/recovery, and `PersistResult` error surfacing.
  - `useProgressStore.ts` & `ProgressProvider.tsx`: Statuses, skip math (`computeChapterStats`, `computeSpineSupplementStats`, `computeCourseStats`), bookmarks, assessment scores, prototype-safe record helpers, corrupt backup/recovery, and JSON backup/restore.
  - `useThemeStore.ts` & `ThemeProvider.tsx`: `'light' | 'dark' | 'system'` theme state synced with `THEME_STORAGE_KEY`.
- **Domain Libraries (`src/lib/`, `src/data/`):**
  - `coursePrefix.ts`: Zero-dependency leaf `deriveCoursePrefix` (breaks `types/course.ts` ↔ `courseIds.ts` circular dependency).
  - `courseIds.ts`: Slug/ID derivation, position tags, generic `rekeyCourseContentIdsWithMap`, `validateRawCourseReferences`, and `pruneDanglingPrerequisites`.
  - `courseItems.ts`: `getOrderedSpineEntries`, `getOrderedCourseItems`, `findCourseItem`, `isLeafChapter`, `isSupplementTrackable`.
  - `courseValidation.ts`: `validateCourseDraft`, `createBlankCourse`, `buildCollapsedChaptersMap`, `buildEditorBreadcrumbs`, `validateYearInput`, `isChapterPopulated`, `isLessonPopulated`.
  - `weekRange.ts`: `parseWeekRangeBounds` and `formatWeekRangeBounds` for `ChapterEditorCard`.
  - `layoutTree.ts`: SVG geometry, label wrapping, and `resolveLessonChildSide`.
  - `embedResolver.ts`: URL embed classification (`youtube-nocookie.com`, `player.vimeo.com/?dnt=1`, Google Drive/Docs, OneDrive/SharePoint, direct media, `external`).
  - `materialValidation.ts`: `validateMaterialFile` (0-byte rejection, expanded `DANGEROUS_EXTENSIONS`/`DANGEROUS_MIME_TYPES`), `BLOCKED_INLINE_EXTENSIONS`/`MIME_TYPES`, `isAllowedRasterImage`, `suggestResourceKind`, `isSafeHttpUrl`, `normalizeSafeHttpUrl`, `MAX_IMPORT_FILE_BYTES`, `formatBytes`.
  - `mathRender.ts`: `tokenizeMathText`, `renderMathToHtml` (`trust: false`, `maxSize: 20`, `maxExpand: 1000`).
  - `fileStore.ts`: IndexedDB file CRUD, `collectReferencedFileIds`, `garbageCollectFiles`, `hasActiveEditorLease` / per-tab leases, `TEXT_CODE_EXTENSIONS`.
  - `openStoredFile.ts`: DOM `openStoredFile` (`window.open(..., '_blank', 'noopener,noreferrer')`, `<a download>`, 60s URL revocation), separated from `fileStore.ts`.
  - `fileRead.ts`: Shared `readBlobAsText` (with `FileReader` JSDOM fallback) and `blobToUint8Array`.
  - `browserDownload.ts`: Shared `downloadBlob` with safe delayed `URL.revokeObjectURL` cleanup.
  - `domEvents.ts`: Shared `isTypingTarget` (`INPUT`, `TEXTAREA`, `SELECT`, `isContentEditable`).
  - `viewerFileClassifier.ts`: File category classification (`classifyStoredFile`) and preview caps (`MAX_TEXT_PREVIEW_BYTES`, `MAX_TEXT_PREVIEW_LINES`).
  - `assessmentBuilderUtils.ts`: Draft creation/normalization, question CRUD helpers, Zod issue formatting, header image upload, and JSON export/import helpers.
  - `assessmentGrading.ts`: Pure `isQuestionAnswered`, `gradeQuestion`, `gradeAssessment`, `shuffleArray`, and formatting helpers.
  - `courseZip.ts`: Streaming `.course.zip` archive builder & reader backed by lazy `@zip.js/zip.js` (`createCourseZipBlob`, `openCourseZipArchive`, `buildZipAttachmentPath`, `isSafeZipAttachmentPath`, `isSafeArchiveEntryPath`, `getZipCompressionLevel`).
  - `syntaxHighlight.ts`: Zero-dependency lossless tokenizer (`detectCodeLanguage`, `tokenizeCodeLine`, `tokenizeCodeLines`, `SYNTAX_TOKEN_CLASS`, `CodeLanguage`, `SyntaxToken`) mapping JSON/code tokens to `--syntax-*` CSS variables.
  - `courseExchange.ts`, `assessmentExchange.ts`, `dateValidation.ts`, `dialogStack.ts`, `theme.ts`, `storage/localRepositories.ts`, `storage/types.ts`, `data/dataFormatsContent.ts`.

---

## 3. CSS & Theme Token Inventory

- **`src/index.css` (`:root` and `.dark` — 88 variable pairs with exact 1:1 parity, plus `color-scheme: light` / `dark`):**
  - **Surfaces (8):** `--surface-canvas`, `--surface-1`, `--surface-2`, `--surface-inset`, `--surface-hover`, `--surface-chapter-header`, `--surface-editor-header`, `--surface-warm-muted`.
  - **Borders (3):** `--border-subtle`, `--border-strong`, `--border-focus`.
  - **Text (3):** `--text-primary`, `--text-secondary`, `--text-muted`.
  - **Solid & CTA (7):** `--solid-bg`, `--solid-bg-hover`, `--solid-text`, `--cta-bg`, `--cta-bg-hover`, `--cta-border`, `--cta-text`.
  - **Purple & Recommended (7):** `--accent-purple`, `--accent-purple-text`, `--accent-purple-soft-bg`, `--recommended-bg`, `--recommended-border`, `--recommended-accent`, `--recommended-label-bg`.
  - **Node Accents (12):** `--tag-amber-{bg,border,text}`, `--accent-amber`, `--tag-peach-{bg,border,text}`, `--accent-peach`, `--tag-teal-{bg,border,text}`, `--accent-teal`.
  - **Status (23):** `--status-done-{bg,border,text}`, `--accent-done`, `--status-learning-{bg,border,text,icon}`, `--status-skipped-{bg,border,text}`, `--status-danger-{bg,border,text}`, `--danger-solid-{bg,hover,text}`, `--status-warning-{bg,border,text}`, `--status-info-{bg,border,text}`.
  - **SVG Tree (13):** `--svg-chapter-{fill,hover}`, `--svg-lesson-{fill,hover}`, `--svg-supplement-{fill,hover}`, `--svg-node-stroke`, `--svg-edge-color`, `--svg-node-text`, `--svg-done-fill`, `--svg-learning-fill`, `--svg-skipped-fill`, `--svg-skipped-text`.
  - **Backdrops (2):** `--backdrop-modal`, `--backdrop-drawer`.
  - **Syntax Highlighting (6):** `--syntax-{key,string,number,keyword,comment,punctuation}`.
  - **Scrollbars (4):** `--scrollbar-{track,thumb,thumb-hover,thumb-active}`.
- **`src/lib/theme.ts`:**
  - `ROADMAP_COLORS`: JS constants for SVG node/badge fills and `handleDownloadSvg` (`chapterHover`, `lessonHover`, `supplementHover`, and `darkNavBg` removed).
  - `DARK_ROADMAP_SVG_COLORS`: Dark-mode SVG export constants synced with `src/index.css`.
  - `RESOURCE_BADGE_STYLES`: All 11 `ResourceKind` badge styles (`slides`, `video`, `audio`, `playlist`, `lab`, `document`, `textbook`, `course`, `official`, `exam`, `assignment`).

---

## 4. Shared Token & Primitive Status

- **UI Primitives:** `Button`, `DangerButton`, `EmptyState`, `CodeBlock`, `FormField`, `ModalShell`, `ModalLoadingFallback`, `ConfirmDialog` (`variant="external"`), `QuestionHeaderImage`, `ItemStatusIcon` & `ItemStatusBadge`, `RecommendedGroupBox`, `CourseNotFoundView`, `ChecklistSpineCard`, and `ProgressStrip` subcomponents (`ProgressStatsBadges`, `StatusFilterPills`), plus `CourseTreeCanvas` `renderContainerProgressBadge` and `DataFormatsSections` `ResourceBadge`, and `buttonStyles.ts` helpers (`TOUCH_TARGET_44_CLASS`, `TOUCH_TARGET_COMPACT_CLASS`, `ghostIconButtonClass`).
- **Hooks & Helpers:** `isSafeHttpUrl`/`normalizeSafeHttpUrl` in `materialValidation.ts`, `readBlobAsText`/`blobToUint8Array` in `fileRead.ts`, `downloadBlob` in `browserDownload.ts`, `useMeasuredHeight`, `validateSupplementFields` in `courseValidation.ts`, `isTypingTarget` in `domEvents.ts`, `syntaxHighlight.ts`, and `useCopyToClipboard`.
- **Semantic Tokens:** `88` exact `:root` / `.dark` pairs in `src/index.css` (`--status-info-{bg,border,text}`, `--danger-solid-text`, `.roadmap-svg` `--svg-*-fill`/`--svg-node-text`/`--svg-skipped-text`, `--syntax-*`, and `--scrollbar-*` wired across Light and Dark modes).
