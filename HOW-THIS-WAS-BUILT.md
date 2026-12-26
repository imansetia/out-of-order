# How this was built

**Out of Order** is a single HTML file: the engine (rules, clock, event log, score, verdicts), the rendering, the optional on-device AI debrief, and the optional BYOK Live AI adapter all live in `index.html`. There is no build step and no required server.

## Who decided what

The mechanics were designed by people: the dependency graph, the snapshot choice, the smoke-test rule and the false green, the behaviour-triggered injects, and the scoring formula. People also set the rule that no model may change a rule, a score or a verdict.

## Use of AI coding tools

- **Code.** Most of the code was written by AI coding agents (ZCode, running the GLM model from Z.ai) from human-written task briefs, and reviewed task by task by the project owner.
- **Reviews.** Independent reviews were run with other AI assistants (Claude through Flowith, plus Codex and Gemini for selected tests). Their findings drove several rounds of fixes — the scoring formula, seed sanitisation, time-budget limits, inject triggers and the layout.
- **The on-device debrief in the game** is the Chrome Prompt API and is optional; see the README. It is not used at build time.
- **Verification.** The engine is checked by `tests/engine.test.js` (published in this repository and run in CI on every push), which loads the page's script in a fake DOM and plays full runs at a stated pace. Numbers quoted in the README come from that suite. Layout and screenshots in `docs/` were verified in real Chromium across desktop (`1093×560`, `1280×600`, `1280×720`, `1366×625`) and mobile (`390×844`).

## Known limits

- The scenario is fictional. The drill begins after containment and has no isolation or credential-rotation stage.
- The Chrome Prompt API path was tested with a fake `LanguageModel` only, on a machine without that browser.
- No mobile-specific testing beyond CSS breakpoints.
