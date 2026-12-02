# Courser

**`c.`**

Local-first interactive course roadmaps: chapter-and-lesson study trees, progress tracking, and exam packs, stored in your browser.

Live: https://justXeeZ.github.io/Courser/

## Develop

```bash
npm install
npm run dev
npm run typecheck
npm run test
npm run lint
npm run build
```

Documentation lives in [`docs/`](./docs/); the complete map starts in [`docs/SPEC.md`](./docs/SPEC.md) (see also [`docs/COMPONENTS.md`](./docs/COMPONENTS.md), [`docs/CODE_QUALITY.md`](./docs/CODE_QUALITY.md), [`docs/ISSUES.md`](./docs/ISSUES.md), and [`docs/CHANGELOG.md`](./docs/CHANGELOG.md)).

## Deploy (GitHub Pages)

The build uses base path `/Courser/` (override with `VITE_BASE_PATH`). `public/404.html` redirects deep links to the SPA and hardcodes `keep = 1` (`pathSegmentsToKeep = 1` for `/Courser/`)—update `keep` in `public/404.html` if you deploy at `/` (`keep = 0`) or a deeper subpath. Publish `dist/` to GitHub Pages.

## License

MIT
