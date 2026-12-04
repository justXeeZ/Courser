# Design System & UI Rules

For the complete list of shared components, hooks, utilities, and CSS/JS tokens, see [`COMPONENTS.md`](./COMPONENTS.md). For schema invariants and non-goals, see [`DATA_MODEL.md`](./DATA_MODEL.md).

## 1. Palette Intent & Theme Sources
- **Reuse pre-existing tokens first:** Always build with the **88** semantic CSS variable pairs in `src/index.css` and `ROADMAP_COLORS` / `DARK_ROADMAP_SVG_COLORS` / `RESOURCE_BADGE_STYLES` in `src/lib/theme.ts` instead of hardcoding `slate-*`, `dark:bg-[#...]`, or one-off hex colors. Keep inline `style={{}}` restricted strictly to dynamic runtime geometry/CSS variables (pan/zoom transforms, filter opacity, progress widths, popover clamping, image zoom widths, and editor sticky CSS variables).
- **Sources of truth (inspect code; do not duplicate literals in docs):**
  - Surface/border/text CSS variables, `.dark` overrides, `.roadmap-svg` rules, `.link-dotted`, `.dark .katex` rules, and global `--scrollbar-*` custom scrollbar rules: `src/index.css`
  - Pre-paint `.dark` FOUC guard and body base classes: `index.html`
  - Theme mode store (`'light' | 'dark' | 'system'`): `src/store/useThemeStore.ts` & `src/store/ThemeProvider.tsx`
  - SVG palette (`ROADMAP_COLORS`, `DARK_ROADMAP_SVG_COLORS`) and material kind badge classes (`RESOURCE_BADGE_STYLES`): `src/lib/theme.ts`
  - SVG tree geometry and label-wrapping constants: `src/lib/layoutTree.ts`
- **4-tier neutral surface hierarchy (Light & Dark):**
  - **Canvas (`--surface-canvas`):** Page background (`<main>` and `<body>`). Note: keep `index.html` `<body>` pre-CSS classes (`bg-[#efede8]` / `dark:bg-[#0b0f17]`) synced with `--surface-canvas` and `--text-primary` in both modes.
  - **Surface-1 (`--surface-1`):** Primary cards, `CourseHeader`, `ProgressStrip`, `EditorStickyBar`, drawers (`DrawerShell`), and modal dialogs (`ModalShell`). `ProgressStrip` stays neutral Surface-1 in Dark mode—never a warm/reddish warning tint.
  - **Surface-2 / Elevated headers (`--surface-2`, `--surface-chapter-header`, `--surface-editor-header`):** `ChecklistSpineCard` / `ChecklistView` chapter and spine-supplement headers use `--surface-chapter-header`, `EditorCardHeader` (across `ChapterEditorCard`, `LessonEditorCard`, `SupplementEditorCard`) uses `--surface-editor-header`, and secondary chips/bars use `--surface-2`.
  - **Inset controls (`--surface-inset`):** Form inputs (`fieldInputClass` in `FormField`/editor/modals), filter pill containers, file dropzones, and `CodeBlock` / code previews (`--syntax-*` token pairs) use `--surface-inset` with `--border-strong` / `--border-subtle` so controls never blend into Surface-1 in Dark mode. Global custom scrollbars (`--scrollbar-track`, `--scrollbar-thumb`, `--scrollbar-thumb-hover`, `--scrollbar-thumb-active`, paired with `color-scheme: light` / `dark`) keep scrollable containers cohesive across Chromium/WebKit and Firefox.
- **Persistent sticky dark `Navbar` exception:** `src/components/Navbar.tsx` stays sticky at the top (`sticky top-0 z-40`) and dark (`bg-slate-900 text-white`) in **both** Light and Dark modes, with a Violet-Purple (`from-violet-600 to-purple-600`) `+ New Course` CTA and `text-violet-400` Bookmark icon; all other routes, drawers, and modals support both Light and Dark themes.
- **Semantic accents:**
  - **Violet-Purple (`--cta-bg`, `--accent-purple`, `--recommended-*`):** Primary CTAs, bookmarks, `CourseCard` progress bars (`1%–99%`), and Recommended containers (`1.5px dashed var(--recommended-border)` + `--recommended-bg` + purple star header in `RecommendedGroupBox`).
  - **Amber (`--tag-amber-*`, `--accent-amber`):** Chapter tags, chapter drawer accents & `<100%` progress bar, and `.editor-entry-amber` focus borders.
  - **Burnt Peach (`--tag-peach-*`, `--accent-peach`):** Sub-lesson tags, lesson drawer accents, and `.editor-entry-peach` focus borders.
  - **Teal (`--tag-teal-*`, `--accent-teal`):** Supplement tags, supplement drawer accents, and `.editor-entry-teal` focus borders.
  - **Semantic Status:** Green `Done` / `Passed` / `100%` (`--status-done-*`, `--accent-done`), Purple `Learning` (`--status-learning-*`), Slate `Skipped` (`--status-skipped-*`), Orange `Warning` / `Flag` / `1%–99%` ProgressStrip badge (`--status-warning-*`), Blue `Info` (`--status-info-*`), and Red `Danger` / `Not Passed` (`--status-danger-*`, `--danger-solid-*`).
- **Light/Dark rules:** Tailwind CSS v4 `@custom-variant dark (&:where(.dark, .dark *));` in `src/index.css` plus the synchronous `index.html` script reading `THEME_STORAGE_KEY` (`college_course_trees_theme`) prevent FOUC across `'light' | 'dark' | 'system'`.

## 2. Anti-Drift Scales (Spacing, Typography, Shape, Depth & States)

### Typography Scale & Math/Icon Rules
- **Font families:** System sans-serif body stack (`src/index.css`); `.font-roadmap` (`Balsamiq Sans` via `@fontsource/balsamiq-sans`, no external Google Fonts) for SVG tree labels and checklist/drawer roadmap titles; `font-mono` for course codes, slugs, derived IDs, position tags (`Ch1`, `Ch1 / L3`, `Ch1 · L3`, `S1`), percentages, file sizes, `<kbd>` shortcuts, and JSON blocks.
- **Type scale:**
  - `text-[11px]` (uppercase `tracking-wider` micro-labels, `<kbd>` keycaps, position/status tags, inline error messages — keep `>= 11px`; reserve `text-[10px]` only for tight option/prerequisite keycaps).
  - `text-xs` (`12px`, form inputs/labels, secondary metadata, dense toolbar actions).
  - `text-sm` (`14px`, standard body copy, tabs, drawer/checklist rows).
  - `text-base` (`16px`) / `text-lg` (`18px`, card/drawer section headings).
  - `text-xl`–`text-3xl` (page titles) and `text-3xl sm:text-5xl` (`CatalogPage` hero `h1`).
- **Math & Icons:** Render inline (`$...$`, `\(...\)`) and display (`$$...$$`, `\[...\]`) LaTeX everywhere exam/assignment questions, choices, hints, or explanations appear using `RichMathText` (including `AssessmentReviewPhase` and `AssessmentSettingsBar` preview). Use `lucide-react` exclusively (`Info` / `Layers` for supplements rather than `Sparkles`).

### Spacing, Radius, Shadow & Z-Index Scales
- **Spacing:** Use standard Tailwind 4px grid (`gap-1.5`/`2`/`3`/`4`, `px-3`/`4`/`6`, `py-1.5`/`2`/`3`, section stacks `space-y-5`/`6`/`8`). On `< sm` viewports where `TOUCH_TARGET_44_CLASS` expands `::after` hit boxes, widen adjacent toolbar gaps (`max-sm:gap-4` on `MaterialViewerModal` header actions); for tight reorder/header button rows (`ReorderButtons`, `EditorCardHeader`, `CustomFieldsEditor`, `MaterialRow`, `QuestionListSidebar`, and `CourseHeader` extra actions), use `TOUCH_TARGET_COMPACT_CLASS` (`-inset-x-0.5` × `44px`) with `max-sm:gap-1.5` so controls stay compact without overlapping adjacent hit areas.
- **Border Radii:** `rounded-sm` (`ResourceBadge`, `ResourceKindSelect`), `rounded` (`4px`, position tags, inline badges, `<kbd>`, `DangerButton`), `rounded-md` (`6px`, inputs, `Button`, segmented controls), `rounded-lg` (`8px`, cards, `ModalShell`, `ConfirmDialog`, collapsible sections), `rounded-xl` (`12px`, `.roadmap-canvas-frame`, `AssessmentBuilderModal`, `AssessmentRunnerModal`, `MaterialViewerModal`, `DataFormatsPage` sections), `rounded-full` (pill CTAs, filter/score badges, status circles).
- **Shadows:** `shadow-xs` (surface cards & checklist containers), `shadow-lg` (`QuickStatusPill`, `EditorStickyBar` menu, `ErrorBoundary`, `ModalLoadingFallback`), `shadow-2xl` (`ModalShell` modals and `DrawerShell`).
- **Z-Index Layers:**
  - `z-[5]`: Lesson-nested `SupplementEditorCard` sticky header (`SupplementEditorCard.tsx`).
  - `z-10`: `LessonEditorCard` & chapter-nested `SupplementEditorCard` sticky headers; `CourseCard` top action row.
  - `z-20`: `ChapterEditorCard` & spine `SupplementEditorCard` sticky headers.
  - `z-30`: `EditorStickyBar` (`sticky top-16 z-30`).
  - `z-40`: Global sticky `Navbar`, `EditorStickyBar` `+ Add` dropdown, and `DrawerShell` backdrop.
  - `z-[45]`: `DrawerShell` slide-over panel (sits cleanly above `Navbar` `z-40` and below `z-50` modals).
  - `z-50`: `ModalShell` / `ModalLoadingFallback` overlays (`--backdrop-modal`), `QuickStatusPill`, and `Skip to main content` focus link.

### Interactive State Matrix & Touch Targets
| State | Required Treatment |
|---|---|
| **Default** | Semantic `--surface-*` / `--text-*` / `--border-*` meeting WCAG 2.1 AA contrast in both Light and Dark modes. |
| **Hover** | Subtle `--surface-hover` for neutral controls; `--cta-bg-hover` / `--solid-bg-hover` / `--danger-solid-bg` + `--danger-solid-text` for action/delete controls; `ghostIconButtonClass` icon-only color shifts without hover backgrounds (`CourseCard`); `.link-dotted` dotted underlines on hover (`a.link-dotted` adds `cursor: pointer`, while `<button>` triggers like `CatalogPage` `"Backup & Restore Progress"` keep default cursor; `CourseItemDrawer` custom link fields use `cursor-pointer` + URL-only dotted hover underline); `--svg-*-hover` (`--svg-supplement-hover` darkened to match chapter/lesson transitions) for SVG nodes. |
| **Focus-visible** | Visible keyboard focus ring via `--border-focus` (or scoped `--accent-amber`/`peach`/`teal` inside `.editor-entry-*`); `.link-dotted` also reveals dotted underlines on `:focus-visible`; `ModalShell` / `DrawerShell` pass `initialFocusRef` so top-right `X` close buttons do not flash an unintended ring on mouse open. |
| **Disabled** | `disabled:opacity-35` / `disabled:opacity-40` / `disabled:opacity-50` + `disabled:cursor-not-allowed`. |
| **Active / Selected** | Underline (`border-[var(--accent-purple)]`) for page tabs; `--solid-bg` + `--solid-text` for segmented pills; `.node-highlighted` (`--svg-edge-color`) on SVG nodes. |
| **Touch hit targets** | Keep mobile (`< sm`) interactive icon buttons and compact controls at `>= 44px` vertical hit height without breaking desktop density: use `TOUCH_TARGET_44_CLASS` (`44×44px` `::after`) for standalone controls and `TOUCH_TARGET_COMPACT_CLASS` (`-inset-x-0.5` × `44px`) for tightly spaced reorder/header action rows. |

## 3. Layout & View Behavior Rules
- **Page shell (`src/App.tsx`):** Persistent sticky top `Navbar` (`h-16`) above `<main className="min-h-[calc(100vh-64px)] ...">` (`bg-[var(--surface-canvas)] text-[var(--text-primary)]`). Unmatched routes (`*`) render `NotFoundPage` (`CourseNotFoundView`).
- **Container widths per layout type:**
  - `max-w-5xl`: Standard pages and study views (`Navbar`, `CatalogPage`, `CourseHeader`, `CoursePage` including `ProgressStrip`, `CourseTreeCanvas`, `ChecklistView`, `CourseEditorPage`, `EditorStickyBar`).
  - `max-w-6xl`: Multi-column documentation layout (`DataFormatsPage`, with a `sticky top-16 z-30 lg:hidden` current-section breadcrumb bar on mobile/tablet, desktop sticky TOC at `sticky top-20` inside a stretched flex sidebar with a neutral `rounded-md` sliding active indicator, and `scroll-mt-28 lg:scroll-mt-20` on sections).
- **Responsive `CourseHeader` & `Navbar`:** Keep `Bookmark` separate in `CourseHeader` and keep the top header row `flex-nowrap`. On `sm:`+, action buttons expand labels on hover/focus (`duration-300 ease-out`); on `< sm`, collapse extra actions behind `ChevronLeft` at uniform `h-8 min-w-8 px-2!` widths (`32px`, matching `ChevronLeft` and `Bookmark`) using `touchTargetCompact` in a single-line tray (`justify-end gap-0.5 max-w-48 overflow-x-clip`) that expands to the left of `ChevronLeft` without scrollbars or wrapping. In `Navbar`, hide the `"Bookmarked"` label below `sm:` (keeping icon + count badge) and compact gaps so right-side controls never collide at `375px`.
- **Sticky editor stack (below `h-16` `Navbar`):** `EditorStickyBar` (`sticky top-16 z-30`, showing breadcrumbs such as `Ch1 › Ch1 / L1` or `S1 › S1 / S1`, `+ Add` menu with `Add Chapter` / `Add Supplement`, `Collapse all`, `Save`, and validation alert) → `ChapterEditorCard` / spine `SupplementEditorCard` (`--editor-chapter-sticky-top`, `z-20`) → `LessonEditorCard` / chapter supplement (`--editor-lesson-sticky-top`, `z-10`) → lesson supplement (`--editor-lesson-supplement-sticky-top`, `z-[5]`), measured dynamically via `useMeasuredHeight` (`ResizeObserver`) and matched with CSS-var `scroll-mt-*` offsets for Live Tree Preview jumps.
- **Tree canvas (`CourseTreeCanvas.tsx`):** Center at `100%` zoom on desktop and fit-to-width on `< sm` initial mount, supporting smooth zoom up to `250%`, pinch-to-zoom, and clamped 2D panning. Dim (`opacity: 0.3`) non-matching nodes (including multi-lesson chapters with zero matching sub-lessons or supplements, and non-trackable supplements when filtering by status), hide `'todo'` corner badges on leaf nodes, and style all-skipped `0/0` chapter/spine-supplement pills via `renderContainerProgressBadge` (`statusSkippedFill`).
- **Checklist (`ChecklistView.tsx` + `ChecklistSpineCard.tsx`):** Render interactive status toggles directly on leaf chapter / leaf spine-supplement headers; strike through parent titles when all required children are done; dim non-matching items under active filters.
- **Course Item Drawer (`CourseItemDrawer.tsx` + `DrawerShell.tsx` + `RecommendedPrerequisites.tsx`):**
  - Standardize on `Materials` and `Notes` tabs across chapters, sub-lessons, and supplements; use `Overview` when a multi-lesson chapter or spine parent supplement has zero `resources` (hiding empty parent materials; keeping empty states on leaf items).
  - Hide the `Notes` tab whenever `notes` is empty; allow inline `done` checkmark toggles in `DrawerChildList` without navigating; display `weekRange` unconditionally when present; render `customFields` borderlessly below the summary (with `ConfirmDialog` `variant="external"` before opening custom links).
  - Style neutral `RecommendedPrerequisites` chips with subtle target-kind accent tints (`--tag-*-bg/45` + `--tag-*-border`) and compact `ChX` / `ChX · LY` position tags.
- **Modals & Drawers:** Use `ModalShell` (`--backdrop-modal`) / `DrawerShell` (`--backdrop-drawer`, `h-dvh`), `ModalLoadingFallback` for lazy-loaded modals, `DialogHeader` (circular `h-9 w-9 rounded-full` semantic icon badge: `--accent-purple-*` for utility dialogs `ExportCourseDialog` / `ImportCourseDialog` / `ProgressBackupDialog`, `--status-warning-*` for `UnsavedChangesDialog` / external `ConfirmDialog`, `--status-danger-*` for destructive `ConfirmDialog`), `ConfirmDialog` (`variant="danger" | "external"`), `dvh` sizing (fixed height `h-[92dvh] sm:h-[min(90dvh,780px)]` with internal scrolling and pinned footers on `AssessmentRunnerModal` and `AssessmentBuilderModal`; `MaterialViewerModal` `h-dvh` in fullscreen / `h-[92vh]` windowed), and `useDialogFocus` (`Tab` trap, focus restore, topmost `Escape`, exiting native/modal fullscreen before closing `MaterialViewerModal`).
- **Media control bar (`MediaControlBar`):** Unified custom control bar (`rounded-lg border-[var(--border-subtle)] bg-[var(--surface-2)]`) placing the seek slider on its own full-width top row on `< sm` (`flex-wrap`) and inline on `sm:+`, with `touchTarget44` buttons, speed menu, and shortcuts popover.
- **Upload dropzone card (`MaterialUploadDropzone` + `MaterialRow`):** Uses `.dashed-box` with `--surface-inset` (`border-[var(--border-focus)] bg-[var(--surface-hover)]` while dragging) across all viewports containing the `Choose File` trigger and `"Expected for <kind>"` format tip while no file is attached (moving the tip to `MaterialUploadPanel` once a file is attached).
- **Dashed containers:** Standardized across three canonical types built on `.dashed-box` (`1.5px dashed var(--border-strong)` in `src/index.css`), separate from the purple `.recommended-group-box` accent container:
  1. **Empty-state:** `EmptyState` (`.dashed-box rounded-lg p-4 text-sm text-[var(--text-muted)]`) for empty material/result lists (`MaterialList`, `AssessmentResultsPhase`) and `.dashed-box` muted inline notes (`AssessmentSettingsBar`).
  2. **Dropzone / staged-file bar:** `.dashed-box rounded-md bg-[var(--surface-inset)]` for file upload dropzones (`MaterialUploadDropzone`, adding `--border-focus` / `--surface-hover` on drag), loaded file bars (`ImportCourseDialog`, `ProgressBackupDialog`), and unconfigured interactive material prompts (`MaterialInteractivePanel`).
  3. **Dashed action button:** `Button` `variant="dashed"` with `tone="amber" | "peach" | "teal"` (`.dashed-box bg-[var(--surface-2)]` + target tag accent text/hover tokens) for inline child-item creation (`Add Sub-Lesson`, `Add Child Supplement` in `ChapterEditorCard`, `LessonEditorCard`, `SupplementEditorCard`).

## 4. Copy Tone, Accessibility & Keyboard Shortcuts
- **Tone of voice:** Concise, student-focused, action-first labels (`"All Courses"`, `"Course Tree"`, `"Syllabus Checklist"`, `"Edit Course"`, `"Export Course"`, `"Backup Progress"`, `"Download SVG"`, `"Delete Course"`, `"Data formats"`). Validation errors must name the exact chapter, lesson, supplement, or material and explain how to fix it.
- **Semantics:** Use `<header>`, `<nav>`, `<main>`, `<footer>` (avoid nesting `<header>` inside `<main>`), `role="tablist"` / `role="tab"` / `aria-selected`, `role="dialog" aria-modal="true"` with `aria-label` or `aria-labelledby`, `role="alert"` for errors, and `aria-label` on all icon-only buttons.
- **Keyboard shortcuts:**
  - Global (`src/App.tsx`): `Ctrl/Cmd+K` toggles `SearchModal`; `/` opens `SearchModal` when focus is outside editable controls (`isTypingTarget`: `INPUT`, `TEXTAREA`, `SELECT`, `contentEditable`).
  - Modals & drawers: `Escape` closes only the topmost layer (`dialogStack`), or exits fullscreen first in `MaterialViewerModal`.
  - `CourseItemDrawer` (`useDrawerNavigation.ts`): `L` (Learning), `D` (Done), `S` (Skip) on trackable items; `ArrowLeft` / `ArrowRight` (previous/next spine item) when not typing.
  - `CourseTreeCanvas`: `<g role="button" tabIndex={0}>` (`Enter` / `Space` to open, `Shift+Enter` / `Shift+Space` to toggle `done`, `M` / `Shift+F10` for `QuickStatusPill`), plus `Shift+Click` and right-click.
  - `MaterialViewerModal` video player: `Space` play/pause, `ArrowLeft` / `ArrowRight` seek 5s, `F` fullscreen, `Escape` close/exit fullscreen.

## 5. Checklist: When Building a New Page or Component
1. **Run the Reuse-First Gate:** Check [`COMPONENTS.md`](./COMPONENTS.md) and [`CHANGE_PROTOCOL.md`](./CHANGE_PROTOCOL.md) §0 before writing new primitives, hooks, or helpers.
2. **Use the 4-tier CSS variable palette:** Wrap pages in `<main className="min-h-[calc(100vh-64px)] bg-[var(--surface-canvas)] text-[var(--text-primary)]">` and verify Light + Dark contrast (`>= 4.5:1` text, `>= 3:1` UI). Never hardcode `slate-*` or `#121926`/`#1b2436`/`#0d131f` surfaces.
3. **Keep `Navbar` sticky and dark** in both modes; clear `h-16` (`top-20`) on any sticky page sidebar.
4. **Match container width & responsive rules:** `mx-auto max-w-5xl px-4 sm:px-6` (`max-w-6xl` for wide docs), `>= 44×44px` mobile touch hit areas (`TOUCH_TARGET_44_CLASS`), and verify `0` horizontal overflow at `375px`, `768px`, `1280px`, and `1920px` plus `200%` zoom.
5. **Use `BRAND` (`src/config/brand.ts`)** for product copy, never persistence/export keys (`DATA_MODEL.md`).
6. **Wire routing, GC & accessibility:** Register routes in `src/App.tsx`, respect unsaved editor GC rules, use semantic landmarks/headings, `useDialogFocus` for overlays, `RichMathText` for math-capable fields, and `prefers-reduced-motion` safety.
7. **Add Vitest + Testing Library tests** under `__tests__/` and update [`COMPONENTS.md`](./COMPONENTS.md) / [`CHANGELOG.md`](./CHANGELOG.md).
