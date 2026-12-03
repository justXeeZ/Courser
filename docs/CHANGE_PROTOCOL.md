# Change Protocol

Match your verification effort to the scope of the change to avoid burning tokens.

## 0. Reuse-First Gate Checklist
Before adding or substantially modifying a UI component, hook, helper, or style pattern:
1. **Check the registry:** Inspect [`COMPONENTS.md`](./COMPONENTS.md) for an existing shared component, hook, or listed expected-component gap.
2. **Check tokens & design rules:** Inspect [`DESIGN.md`](./DESIGN.md) and `src/index.css` / `src/lib/theme.ts` — never introduce hardcoded `slate-*`, `dark:bg-[#...]`, or one-off hex colors where semantic tokens exist.
3. **Check domain/browser utilities:** Inspect `src/lib/` and `src/hooks/` (e.g., `isSafeHttpUrl` in `src/lib/materialValidation.ts`, `useDialogFocus`, `useStickyHeader`, `useEditorScrollJump`) before writing a new helper.
4. **Extract at threshold:** Follow the >= 2–3 non-trivial occurrences rule in [`CODE_QUALITY.md`](./CODE_QUALITY.md); when sibling entry types (chapters, sub-lessons, supplements) share behavior, extend or extract a shared primitive instead of copying markup.
5. **Verify quality standards:** Confirm compliance with [`CODE_QUALITY.md`](./CODE_QUALITY.md) (file size, hooks, strict TypeScript, local-first security, tests).

## 1. Localized Fixes (Styling, Copy, Single-Component Bugs)
- Edit only the target file(s). Do **not** search the whole repo or read unrelated files.
- Run `npm run typecheck` and only the relevant test file (`npx vitest run <test-path>`).
- Update [`CHANGELOG.md`](./CHANGELOG.md) with the fix.

## 2. Renaming or Modifying a Shared Symbol / Internal Option
- Grep `src/` for the exact symbol or string being changed and update callers + affected tests.
- Run `npm run typecheck` and affected tests.
- Update [`CHANGELOG.md`](./CHANGELOG.md) with the modification.

## 3. Schema Field, Resource Kind, Storage/Export Format, Route, or Feature Changes
Only when changing data contracts or user-facing features, grep for the changed key/kind and update the affected layers:
1. **Schemas & libs:** `src/types/course.ts` and affected modules in `src/lib/` or `src/config/brand.ts`.
2. **Stores & UI:** Affected files in `src/store/`, `src/components/`, `src/pages/` (keep storage keys and format IDs decoupled from `BRAND`).
3. **Seeds, guides & docs (only if affected):** `src/data/`, `src/pages/DataFormatsPage.tsx`, [`CONTRIBUTING_COURSES.md`](./CONTRIBUTING_COURSES.md), and the matching reference file ([`DESIGN.md`](./DESIGN.md), [`COMPONENTS.md`](./COMPONENTS.md), [`DATA_MODEL.md`](./DATA_MODEL.md), [`CODE_QUALITY.md`](./CODE_QUALITY.md), [`SPEC.md`](./SPEC.md)). Update the root [`README.md`](../README.md) when commands or setup change, do not alter previously submitted [`CHANGELOG.md`](./CHANGELOG.md) entries, never submit a change under `[unreleased]` or without a version heading matching `CHANGELOG.md` conventions, and keep `package.json` / `package-lock.json` `"version"` synced to the `[MAJOR.MINOR.PATCH]` base of `CHANGELOG.md` (omitting `.a-z` doc/metadata suffixes so `package.json` remains valid SemVer).
4. **Verify:** Run `npm run typecheck`, `npm run lint`, `npm run test`, and `npm run build`. For UI or responsive layout changes, verify across **mobile (`375px`)**, **tablet (`768px`)**, and **desktop (`1280px`)** viewports in both **Light** and **Dark** modes.

## 4. Handoff & Decision-Record Template
- First line: list only the files or areas touched.
- Next: give a short organized feature/change list and a brief **Reuse Decision Record** when adding UI or helpers:
  - **Reused primitives/tokens:** list existing components, hooks, libs, or CSS variables reused.
  - **New shared abstractions (if any):** name, path, and why extraction met the threshold.
  - **Intentional one-offs (if any):** why an existing primitive did not fit.
- **End-User Verification Checklist (when relevant):** Ask the user to verify any changed, added, or removed behavior, designs, features, or areas (including *potentially* affected ones) by providing an organized markdown checklist (`- [ ] ...`).
  - Write every item from a **normal end-user perspective** — concrete UI actions and expected visible/interactive outcomes in the app, without code inspections, internal symbol/file names, browser dev tools, or console/terminal outputs.
  - Group items clearly (e.g., **Changed / Added / Removed** and **Potentially Affected Areas**) so the user can test each flow directly in the app.
