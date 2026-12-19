# jobmedaddy

## Purpose

JobMeDaddy is a personal Chrome extension (Manifest V3) for job applications. It parses your PDF or DOCX resume once and keeps it in the browser. On job pages (Greenhouse, Lever, Naukri, Indeed, and a generic fallback) it reads the posting, scores how well you match, and shows the result in a side panel. It also ranks and filters job search results, tracks the applications you submit, and autofills application forms. It never clicks Submit, and no data is sent to a server.

## Stack

<!-- devkit:begin stack -->
- Languages: JavaScript
- Frameworks: none detected
- Package manager: npm
- Manifests: package.json
- Scripts: build, test
<!-- devkit:end stack -->

## Structure

<!-- devkit:begin structure -->
- `brag-output/`
- `design-system/`
- `docs/`
- `extension/`
- `src/`
- `supabase/`
- `test/`
- `web/`
<!-- devkit:end structure -->

## Important files

<!-- devkit:begin important-files -->
- Entry points: none detected
- Documentation: README.md, docs/phase-2.md
<!-- devkit:end important-files -->

## Conventions

- Plain JavaScript ES modules with no framework. `npm run build` bundles with esbuild into `dist/`, and `dist/` is loaded unpacked in Chrome (`build.mjs`).
- Pure logic goes in `src/core/`. DOM code lives in `src/content/`, `src/panel/`, `src/options/`, and the page readers in `src/adapters/`. Tests cover the pure logic modules, and DOM modules are untested (`PROGRESS.md` Tests section).
- Run tests with `npm test`, which uses the Node built-in runner on `test/*.test.js`.
- Build panel DOM with text nodes. Dynamic content goes through `textContent` (`src/panel/render.js:1`), and `innerHTML` is used only for the static panel template (`src/panel/panel.js:41`).
- Autofill never clicks buttons, so submitting stays with the user (`src/content/dom-fill.js:167`).
- Storage keys live in `src/shared/` (`storage.js`, `learned-store.js`, `applications-store.js`).
- Project tracking uses DevKit (`.project-memory/`).
- Marketing video generation uses the `brag` skill (`https://github.com/latent-spaces/brag`).
- Phase 2 specification lives in `docs/phase-2.md` (branch `phase-2`).
