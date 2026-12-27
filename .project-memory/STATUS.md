# Status

## Current state

The extension is v1.0.2, and current development is on `phase-3-automation`. The web app and sync were removed. The latest committed changes are through `5ab3614`; the generic-site access, AI autofill reliability, and Apply checklist accuracy work is currently uncommitted. `npm test` passes 162 tests and `npm run build` succeeds.

In progress or blocked:
- Glassdoor scoring, generic form detection, outreach batching, drag-and-drop memory and paginated form navigation still have live checks outstanding (T-036 to T-039, T-046).
- Generic HTTPS permissions and AI autofill field handling are implemented and covered by tests, but still need a live Chrome check on an unlisted application site (T-047).
- The Apply checklist now marks prefilled fields complete, restricted fields skipped with a reason, and animates pending rows only while autofill is running (T-048).
- Meaningful native select options with empty HTML values are recognized, selectable, and available to AI option context instead of being mistaken for placeholders (T-049).
- Gemini key, quota, network, timeout, server, and empty-response errors now produce recovery guidance in the Apply report while other fields continue filling (T-050).
- Long dropdown lists now prioritize candidate-supported options within a 40-choice AI prompt, custom option lookup crosses open shadow roots, delayed commits are polled for up to 1.2 seconds, and plain buttons are guarded (T-051). All 166 tests pass and the extension builds.
- Unresolved custom dropdowns are briefly inspected before AI runs, including plain-button listbox options; choices are added to the bounded prompt and the selected option is reopened and verified. Work-history evidence now helps rank responsibility choices (T-052). All 169 tests pass and the extension builds; live Indeed verification remains blocked by the shared browser's offline page.
- Live browser checks are not done: loading `dist/` unpacked in Chrome, Greenhouse and Lever autofill, Indeed and Naukri listing checks, and the toolbar icon on non-job pages (T-013, T-014, T-016).
- Naukri chat-box selectors are blocked until the live drawer's markup is provided (T-015).
- Product decisions still need confirmation (T-017).
- The v1.0.2 release zip is built with `npm run release`.

## Git snapshot

<!-- devkit:begin git-snapshot -->
- Branch: phase-3-autoapply-engine
- Latest commit: a439526
- Uncommitted changes: 9
- Recent commits:
  - a439526 feat: add 2-agent planner and verifier pipeline backed by OpenRouter/Gemini
  - 464b421 fix: update OpenRouter model to nvidia/nemotron-3.5-super-vl:free
  - 2bdadb7 fix: wire memoryId pointer, allow readonly dropdown triggers, let confirmed memory override skip rules, and fix OpenRouter status
  - 506790d feat: add OpenRouter provider with NVIDIA Nemotron 3.5 Super VL (free)
  - b20eb15 fix: guide AI on single vs multi-select dropdowns and harden custom multi-select
<!-- devkit:end git-snapshot -->
