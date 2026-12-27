# Out of Order

**Restore the server before the clock runs out — and prove it actually works.**

Out of Order is a single-page restore-order drill for backup and recovery practice. A fictional company's production host has been encrypted by ransomware, every service is down, and you have ten minutes: choose a backup snapshot, bring eight services back in dependency order, and smoke-test each one before you call it recovered. At the end you get a score with its evidence, a debrief, and a gap checklist to download.

**Play it: <https://out-of-order.botchan.tech/>** — nothing to install.

It is a **simulated scenario**: all data is fictional, nothing connects to a real system, and completing it does not prove that any real backup is ready.

## The problem

Most teams have backups. Far fewer know whether they could restore from them, in what order, and whether a snapshot can be trusted. Restore order and snapshot integrity usually go untested until an incident. Out of Order turns that into a ten-minute exercise about three things: **order** (a service only starts once what it depends on is running), **proof** (a service that starts is not a service that works), and **trust in backups** (the newest snapshot is not automatically the cleanest one).

## Run it

**Play online:** <https://out-of-order.botchan.tech/> (GitHub Pages). Or open `index.html` in any modern browser — double-clicking the file works. No build step, no server, no account, and no network calls by default (optional BYOK Live AI only sends requests if you explicitly connect an API key). To host it yourself, serve the single file from any static host.

**Seeds.** Open `index.html?seed=<any text>` for a specific scenario variant: the same seed always gives the same layout (which snapshot is poisoned, which service is the false green). The seed is shown on screen and recorded in the log and the exported checklist. Only letters, digits, `-` and `_` are kept, up to 32 characters. **Play again** (on the result screen) starts a fresh random seed, so the layout cannot be memorised.

## Guidance levels

Pick a level in the top bar before you press Start; it is locked once the drill runs. The scenario, the rules and the scoring formula are the same at every level. Only the guidance and the time cost of a blocked restore change.

| Level | Guidance | Blocked restore |
|---|---|---|
| **Tutorial** (default) | Names the next click and highlights the card to press | No time lost, −50 points |
| **Guided** | Shows the current phase, never which card to press | 30 seconds lost, −50 points |
| **Simulation** | None: the official scored run | 30 seconds lost, −50 points |

## How to play

1. Set your **opening hypothesis**: which snapshot you believe is clean and how much data loss you accept. Both start **empty** — nothing is pre-selected for you. It is written to the log when you press Start and never changes the score; the debrief compares it with what happened. An empty hypothesis is logged as "no belief was chosen".
2. Press **Start drill**. The 10:00 clock starts. Clicks before Start get a message, not a silent no-op.
3. Click a service card to restore it (each card names the action and its cost, e.g. **Restore 45s**). A service only starts once everything it depends on is running. A blocked attempt wastes 30 seconds (no time in Tutorial) and names the missing dependencies.
4. Select a backup snapshot as the restore source. Nothing restores until you do. All four cards show the same **UNVERIFIED** badge with raw evidence (unreadable blocks, unknown routines in the backup agent, checksum results) — enough to weigh the risk, not a verdict. A snapshot that fails verification costs 20 seconds and is quarantined. After the first successful restore the source is locked.
5. A restored service is **STARTED · NOT TESTED**. Click it again to test it (5s). Only a passed smoke test makes it **BACK IN SERVICE**. One service per run is a false green: it starts fine and fails its first smoke test, with evidence in the log. Repair it (20s), then test again.
6. Press **Finish drill** once every CRITICAL service is back in service. When that happens the message says how many services are still untested and how many points they are worth ("Shop is live. 4 services untested: up to 125 points left."). The drill also ends when the clock reaches 00:00 or when every service is tested.
7. Read the result: score, your costliest decision, the download, the per-service verdicts and the debrief. Press **Download gap checklist (.md)** — the file is named `out-of-order-gap-checklist.md`.

## Scores you can reproduce (seed `demo`, level Simulation)

Select **Simulation** before you start. Guided gives the same numbers. In Tutorial, the default, the demo path scores 36 points more (834 and 766) because its blocked restore costs no time; the careful path is unchanged.

The clock counts simulated time **plus real time**, so the score depends on how fast you click. Two paces are given so the numbers can be checked. "Zero pace" means clicks take no real time; "one-minute pace" spreads the same clicks over about a minute (one click every 2.7 seconds).

| How the demo seed is played | Zero pace | One-minute pace | Injects |
|---|---|---|---|
| **Demo path**: App Server first (blocked, 30s), try the newest snapshot (poisoned, 20s), commit the 23 December snapshot, restore all eight in order, then test them all; the Job Queue fails its first test and is repaired and retested | **798** (time 198 · backup 250 · order 100 · proven 250), 02:44 left | **730** (130 · 250 · 100 · 250), 01:48 left | 4: the snapshot reveal plus 3 behaviour injects |
| **Careful path**: same snapshot, test each service before restoring the next one | **1000** (350 · 250 · 150 · 250), 05:01 left | **946** (296 · 250 · 150 · 250), 04:05 left | 0 |

The numbers in this table are checked by the engine's Node test (the page script run in a fake DOM at a fixed pace), not in a browser; run it yourself with `node tests/engine.test.js` (see **Files**); a real run at the same level, with the same clicks and the same real-time pace, gives the same numbers because the score is computed from the event log.

## Mechanics

- **Dependency graph.** Eight services with real branches. Web Frontend needs everything; App Server needs Auth Service, Database and Cache / KV. Arrows read "B depends on A". A direct dependency that is down or failed its smoke test blocks restoring the service above it until it is up/repaired and tested (building on an untested service is allowed and can trigger behaviour injects).
- **Snapshots and integrity.** Four nightly snapshots with a date, a data-loss figure (the largest number on the card) and raw telemetry evidence (block counts, restore probe status, and backup-agent change ticket). Compare the evidence against the approved agent change ticket (`CR-4471`, 02:10 UTC) in Scenario Facts before trusting a date. The poisoned snapshot's position varies by seed.
- **Smoke tests and the false green.** Restore only reaches *started, not tested*. A 5-second test proves a service; one service per run (Job Queue, Cache / KV, App Server or Database, by seed) fails its first test with concrete evidence and needs a 20-second repair plus a second test. Critical services only count as recovered once tested.
- **Simulated time.** Restore costs 10–60s per service, a blocked restore 30s (0s in Tutorial), a failed snapshot verification 20s, a test 5s, a repair 20s. An action that costs more than the time left is refused and logged; nothing is charged.
- **Injects.** Five allowed injects, each tied to a gap planted in the scenario. One is scripted: selecting the poisoned snapshot reveals the encoder. The other four are caused by **how** you restore — building on a service that is not tested yet, or restoring several services in a row without tests — never by a step every run must take, so a careful run fires none. Each is a choice: pay its cost now, or defer it at +10s to a later restore (it costs nothing if no restore follows). At most three fire per drill, plus the snapshot reveal. The banner states the behaviour that caused each one and who chose it.
- **Scoring (0–1000), computed by the engine from the event log.** The result panel shows each component with one evidence line from that run.

  | Component | Points | Formula |
  |---|---|---|
  | Time to live | 350 | 350 × (1 − (t − par) / (600 − par)), full marks at t ≤ par; par is 310s, or 335s when the false green is App Server or Database; 0 if the critical services are not all verified at the end |
  | Backup choice | 250 | 250 × (1 − (h − best) / (96 − best)), h = hours of orders lost by the committed snapshot, best = least loss an intact snapshot allows on this seed; 0 without a successful restore, and also 0 when the critical services never pass their tests |
  | Restore order | 150 | 150 × restored / 8 − 50 × blocked restores, minimum 0 |
  | Proven working | 250 | 250 × services verified at the end / 8 |

  A dependency that fails its smoke test also drops every verified service built on it back to untested (each one is logged as `SERVICE_INVALIDATED`) until it is tested again, and **Finish drill** follows that current state: it is only available while every critical service is verified right now. **Proven working** counts services that are verified when the drill ends, not ones that passed at some point.

  Gaps found are listed in the debrief and never scored, so picking a poisoned snapshot cannot raise a score. Doing nothing scores 0.

- **Verdicts.** Every service gets one verdict: **VERIFIED** (smoke test passed; a paid inject cost is noted next to it), **DEGRADED** (non-critical and still down, untested or broken when the drill ended) or **FAILED** (critical and down, untested or broken). A clean run ends with eight VERIFIED.

## What this drill borrows from crisis exercises

Commit to an assumption before the facts arrive, so the debrief can show where your mental model was wrong; never trust a green dashboard — a service is recovered when a check proves it; score in decomposed components with evidence, so a number can be argued with; vary the scenario by seed, so the second run tests judgement instead of memory.

## The role of AI

The engine holds every rule, the clock, the log, the score and the verdicts. No model ever decides any of them.

- **By default no model runs.** The inject director is a **scripted adversary**: deterministic, always available, and labelled as such in the header badge. The debrief is a template built from the event log.
- **On-device AI debrief (Chrome Prompt API).** In a browser that provides `window.LanguageModel` (Chrome desktop 148+ on a device that meets the requirements), the start screen shows an **Enable on-device AI debrief** button with its status, so the model download can begin before the drill; the status is shown again on the result screen. Nothing is downloaded or created when the page loads; only your click creates the session, downloading the browser's model with visible progress if needed. After the drill the model receives this run's event log and score and writes a short debrief, shown separately and labelled "AI debrief (on-device model, Chrome Prompt API)". It has 60 seconds and a Skip button; if it fails, is too slow, or returns something invalid, the line says so and the template stays. The model runs on the device and the log is not sent to any server. Where the API is missing or unavailable, the status line says the template is used.
- **Optional Live AI (Hosted Proxy, BYOK) & hooks.** The **Brief** tab includes a collapsible **Connect Live AI** panel:
  - **Hosted Proxy (default):** Calls a rate-limited Cloudflare Worker (`worker/src/index.js`, deployed at `out-of-order-ai.imansetiahalawa.workers.dev`) with two third-party models. A decision model, which returns a choice with a probability and no prose, picks the inject. A text model writes the debrief, and also picks the inject when the decision model does not answer. The proxy sends them the drill state and this run's event log; `worker/src/index.js` shows exactly which services it calls. The browser never sees a key: any key is a Cloudflare secret. Other websites cannot call it from a browser: only `https://out-of-order.botchan.tech` and local development are allowed origins. Both run on a quota; when it is used up, the scripted adversary and the template debrief take over.
  - **BYOK (Gemini API, OpenAI / OpenAI-compatible `https://`):** Keys are masked, stored in `sessionStorage` for the current tab only (never persisted to `localStorage` or committed to the repo).
  Both modes attach cleanly to `window.FIRE_DRILL_AI(request)` and `window.FIRE_DRILL_DEBRIEF_AI(payload)`, remain off until clicked, and always label their source: "Live AI · hosted" for the proxy, or the provider and model you chose.

## Limits

- Everything is a fictional, simulated scenario. It is security education plus a gap checklist, not an assessment of real-world readiness.
- **The drill starts after containment.** It assumes the host is already isolated and credentials are rotated, and it has no isolation or credential-rotation stage of its own. Real recovery guidance starts there: see the [CISA #StopRansomware Guide](https://www.cisa.gov/stopransomware/ransomware-guide), in particular its advice on restoring from clean backups on a clean network and preventing re-infection.
- There is no integration with real backup tools, real infrastructure or real data.
- Single player, single page, no accounts, no database, no leaderboard.

## Screenshots

Captured from a real browser (Chrome; the first three at 1280×720, the last one at 390×844), seed `demo`, level Tutorial. Nothing below is a mock-up.

![Start screen at 1280×720: the level picker with Tutorial selected, the clock at 10:00, the Start drill button, the opening-hypothesis panel, and the board and topology map with every service out of order](docs/screenshot-01-start.png)

*Start screen before the drill: level picker, scenario, opening hypothesis, Start, and the board with every service out of order.*

![Mid-drill at 06:37: five services are up but untested, and the right rail shows the Expired auth tokens inject with its Pay now +25s and Defer +35s buttons](docs/screenshot-02-inject.png)

*An inject waiting for a decision. "Expired auth tokens" fired because App Server was restored on top of an untested Auth Service; the card says so and offers Pay or Defer. Two earlier injects were deferred automatically by restoring before answering.*

![Result screen: final score 910 / 1000, split into time to live 260, backup choice 250, restore order 150 and proven working 250, with the costliest decision and the verdict table](docs/screenshot-03-result.png)

*Result of the same run: score 910 / 1000 with one evidence line per component, the costliest decision, and the verdict per service. This run is not one of the reproducible paths in **Scores you can reproduce**.*

![Phone layout at 390px wide: the level picker, clock, Start drill and Finish drill buttons stacked above the next-step strip and the first service cards](docs/screenshot-04-mobile.png)

*Phone layout (390px wide): the header, level picker, clock and buttons stack above the service cards.*

## Files

`index.html` is the whole game. `tests/engine.test.js` is the engine test: run `node tests/engine.test.js` from the repository root (Node 18 or newer, no install, no network); it prints one PASS line per check and exits with code 1 if any fails. It checks the four reproducible scores, idle-0, invalidation and snapshot invariants (D1–D3), audit regression guards (M1, M4, L1, L3, L5), and the time cost of a blocked restore in Tutorial and Simulation. `tests/worker.test.js` checks the proxy's inject route with a fake model reply. `LICENSE` is MIT. `HOW-THIS-WAS-BUILT.md` says how it was made, including the use of AI coding tools.
