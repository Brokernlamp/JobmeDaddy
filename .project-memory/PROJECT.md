# jobmedaddy

## Purpose

JobMeDaddy is a Chrome extension (Manifest V3) for job applications. It parses your PDF or DOCX resume once and keeps it in your browser. On job pages (Greenhouse, Lever, Naukri, Indeed, LinkedIn, and a generic fallback) it reads the posting, scores how well you match, and shows the result in a side panel. It also ranks and filters job search results, tracks the applications you mark as applied, autofills application forms, and drafts outreach emails in Gmail. It never clicks Submit. Data stays in `chrome.storage.local`; Gemini requests are optional and use the user's key for unresolved autofill answers or outreach.

## Stack

<!-- devkit:begin stack -->
- Languages: JavaScript
- Frameworks: none detected
- Package manager: npm
- Manifests: package.json
- Scripts: build, test, release
<!-- devkit:end stack -->

## Structure

<!-- devkit:begin structure -->
- `brag-output-2026-12-21-124857/`
- `extension/`
- `reference/`
- `release/`
- `scripts/`
- `src/`
- `test/`
- `untitled folder/`
<!-- devkit:end structure -->

## Important files

<!-- devkit:begin important-files -->
- Entry points: none detected
- Documentation: README.md
<!-- devkit:end important-files -->

## Conventions

- Plain JavaScript ES modules with no framework. `npm run build` bundles with esbuild into `dist/`, and `dist/` is loaded unpacked in Chrome (`build.mjs`).
- Pure logic goes in `src/core/`. DOM code lives in `src/content/`, `src/panel/`, `src/options/`, and the page readers in `src/adapters/`. Tests cover the pure logic modules, and DOM modules are untested.
- Run tests with `npm test`, which uses the Node built-in runner on `test/*.test.js`.
- Build a release with `npm run release`, which writes `release/JobMeDaddy-v1.0.0.zip` (`scripts/package.mjs`).
- Build panel DOM with text nodes. Dynamic content goes through `textContent` (`src/panel/render.js:1`), and `innerHTML` is used only for the static panel template (`src/panel/panel.js:41`).
- Autofill never clicks buttons, so submitting stays with the user (`src/content/dom-fill.js:167`).
- Storage keys live in `src/shared/` (`storage.js`, `learned-store.js`, `applications-store.js`).
- Project tracking uses DevKit (`.project-memory/`).
