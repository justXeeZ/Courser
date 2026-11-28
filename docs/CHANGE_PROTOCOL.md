# Change Protocol

Match your verification effort to the scope of the change to avoid burning tokens.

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
3. **Seeds, guides & docs (only if affected):** `src/data/`, `src/pages/DataFormatsPage.tsx`, [`CONTRIBUTING_COURSES.md`](./CONTRIBUTING_COURSES.md), and the matching reference file ([`DESIGN.md`](./DESIGN.md), [`DATA_MODEL.md`](./DATA_MODEL.md), [`SPEC.md`](./SPEC.md), [`ISSUES.md`](./ISSUES.md)). Update the root [`README.md`](../README.md) when commands or setup change and do not change previously submitted changes [`CHANGELOG.md`](./CHANGELOG.md) or submit a changue under [unreleased] or without an appropriate version number.
4. **Verify:** Run `npm run typecheck`, `npm run lint`, `npm run test`, and `npm run build`.

## 4. Handoff & User Testing
- First line: list only the files or areas touched.
- Next: give a short organized feature/change list.
- Last line when relevant: give the user an organized list of features that need manual checking and ask the user to test the behavior themselves.
