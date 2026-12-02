# Agent Instructions — Courser

**Courser** (`c.`) is a local-first React + TypeScript web app for building and studying college course syllabi as interactive roadmap.sh-style chapter, sub-lesson, and supplement prerequisite trees.

## 1. Repository Commands
Run from the repository root:
- `npm run dev` — start local Vite dev server (stop any dev server you started before finishing)
- `npm run typecheck` — run `tsc --noEmit`
- `npm run lint` — run ESLint (`eslint .`)
- `npm run test` — run Vitest test suite (`vitest run`)
- `npm run build` — run `tsc -b && vite build`

## 2. Core Guardrails
- **Tailwind CSS v4 dark mode:** Keep `@custom-variant dark (&:where(.dark, .dark *));` in `src/index.css` (no `tailwind.config.*`) and the pre-paint `.dark` FOUC script in `index.html`.
- **Persistent sticky dark `Navbar`:** Keep `src/components/Navbar.tsx` sticky and dark in both Light and Dark modes; all other views must support both themes.
- **Reuse-First Gate:** Before creating any new UI component, hook, helper, or style pattern, check [`COMPONENTS.md`](./COMPONENTS.md), [`DESIGN.md`](./DESIGN.md), `src/lib/`, and `src/hooks/`, and follow the checklist in [`CHANGE_PROTOCOL.md`](./CHANGE_PROTOCOL.md).
- **Strict clean schema & decoupled brand:** Keep schemas strict in `src/types/course.ts` (see [`DATA_MODEL.md`](./DATA_MODEL.md)) and keep `BRAND` (`src/config/brand.ts`) decoupled from persistence/export identifiers.
- **Clean React Refresh & modular boundaries:** Keep `.tsx` component/provider files (`CourseProvider.tsx`, `ProgressProvider.tsx`, `ThemeProvider.tsx`, `NavigationGuardContext.tsx`) separated from `.ts` hook/store/helper exports (`useCourseStore.ts`, `useProgressStore.ts`, `useThemeStore.ts`, `navigationGuardContext.ts`) and keep `src/types/` free of `courseIds.ts` circular imports (`coursePrefix.ts`).
- **Workspace hygiene & changelog:** Never create `.agents/teamwork/` folders inside the repository (use external scratch directories only). Update [`CHANGELOG.md`](./CHANGELOG.md) under a numeric/lettered version heading before finishing behavior or doc changes, and ask the user to verify changed features organized in a list when appropriate.

## 3. Documentation Routing Table
Read only the document(s) that match your task:

| Task Area | Document to Read |
|---|---|
| UI, theming, layout scales, accessibility, or new pages | [`DESIGN.md`](./DESIGN.md) |
| Shared components, hooks, providers, utilities, or CSS/theme tokens | [`COMPONENTS.md`](./COMPONENTS.md) |
| Data schemas, IDs, progress math, file validation/GC, storage keys, or non-goals | [`DATA_MODEL.md`](./DATA_MODEL.md) |
| Code size limits, hooks, TypeScript strictness, security, testing, or Definition of Done | [`CODE_QUALITY.md`](./CODE_QUALITY.md) |
| Reuse-First Gate, verification scope, or handoff decision-record format | [`CHANGE_PROTOCOL.md`](./CHANGE_PROTOCOL.md) |
| Bundled course authoring examples or seed-course registration | [`CONTRIBUTING_COURSES.md`](./CONTRIBUTING_COURSES.md) |
| Repository setup, deploy base path, or quick command overview | [`../README.md`](../README.md) |
| Reviewing completed behavior history | [`CHANGELOG.md`](./CHANGELOG.md) |
| Resolved audit status, test-only exports (`#7`), or historical audit baseline | [`ISSUES.md`](./ISSUES.md), [`AUDIT_REPORT.md`](./AUDIT_REPORT.md) |
| Full documentation map | [`SPEC.md`](./SPEC.md) |

**Do not read the other docs unless the task needs them.**
**Exception:** Full-repository audits or cross-cutting refactors must read all docs before judging or editing.
