# Out of Order

**Restore the server before the clock runs out — and prove it actually works.**

Out of Order is a single-page restore-order drill for backup and recovery practice. A fictional company's server has been encrypted by ransomware, every service is down, and you have ten minutes on the clock: commit to an opening hypothesis, choose a backup snapshot, bring the services back in the right dependency order, and smoke-test each one before you call it recovered.

It is a **simulated scenario**: all data is fictional, nothing connects to a real system, and completing it does not prove that any real backup is ready.

## The problem

Most teams have backups. Far fewer know whether they could actually restore from them, in what order, and whether the newest snapshot can be trusted. Restore order and snapshot integrity usually go untested until an incident. Out of Order turns that gap into a ten-minute exercise and hands you a checklist at the end.

## How to play

1. Open `index.html`. There is nothing to install, no build step, no account and no server.
2. Set your **opening hypothesis**: which snapshot you believe is clean, and how much data loss you accept. Sensible defaults are pre-selected, so you can skip this. It is written to the log when you press Start, locked for the run, and never changes the score — the debrief compares it with what actually happened.
3. Press **Start drill**. The 10:00 clock begins.
4. Click a service card to restore it. A service only starts once everything it depends on is already restored. A blocked attempt wastes 30 seconds and names the dependencies that are missing.
5. Select a backup snapshot as the restore source. Nothing restores until you do. Snapshots that fail verification cost 20 seconds and are quarantined.
6. A restored service is only **restored — unverified**. Click its card again to run a smoke test (5 seconds). Only a passed smoke test makes it **verified**. One service is a false green: it reports ready but fails its first smoke test with evidence in the log; click it to repair (20 seconds), then smoke-test it again.
7. Press **Finish drill** once all services marked CRITICAL are **verified** — restored is not enough. The drill also ends when the clock reaches 00:00 or when every service is verified.
8. Read the debrief and press **Download gap checklist (.md)**.

The scripted demo path (seed `demo`, the default) takes about a minute: click **App Server** first (it fails and names Auth Service), select the newest snapshot (it turns out to be poisoned), roll back to the 23 December snapshot, restore edge network → auth → database → cache → app → queue → CDN → web, then smoke-test every service — the Job Queue fails its first smoke test (stale backlog), so repair it and smoke-test it again. That path scores **552 / 1000** with 03:20 left on the clock.

**Seeds.** The seed is shown on screen and recorded in the log and the exported checklist. Open `index.html?seed=<any text>` to replay a specific run: the same seed always produces the same layout. **Play again** reloads with a fresh random seed, so the poisoned snapshot and the false-green service move around and the layout cannot be memorised.

## Mechanics

- **Dependency graph.** Eight services with real branches. The required chain is network → auth → database → app → queue → web; the app also needs the cache, and the web frontend also needs the CDN. Arrows read "B depends on A".
- **Snapshots and integrity.** Four nightly snapshots with a date, a data-loss consequence and an evidence hint (checksums, scan notes, restore-test results). The poisoned snapshot is shown as *unverified* until you try it; its position varies by seed, but the evidence is always there before the verdict.
- **Opening hypothesis.** Before Start you commit to which snapshot you believe is clean and the data loss you accept. The debrief states whether the belief held (with the snapshot's evidence) and whether the actual rollback stayed within your limit.
- **Smoke tests and the false green.** Restore only reaches *unverified*. A 5-second smoke test verifies a service; one service per run (Job Queue, Cache / KV, App Server or Database, by seed) fails its first smoke test with concrete evidence — stale backlog, stale cache keys, failing instances, incomplete WAL replay — and needs a 20-second repair plus a second smoke test. Critical services only count as recovered once verified, so skipping verification costs real points.
- **Simulated time.** Every successful restore costs simulated seconds (10–60 per service). A restore blocked by missing dependencies wastes 30 seconds. A failed snapshot verification costs 20 seconds. Smoke tests cost 5 seconds, a repair 20 seconds.
- **Inject library.** Five allowed injects, each tied to a trigger and to a gap planted in the scenario: the encoder in the poisoned snapshot, expired auth tokens, disk pressure, queue backlog and a stale CDN cache. Each fires at most once, at most three per drill, and every firing is logged with the reason it fired.
- **Scoring (0–1000), calculated by the game engine from the event log.** The final panel shows each component with one evidence line taken from that run's log (for example "App Server failed 1×: Auth Service, Database and Cache / KV still down −30s"):

  | Component | Points | Formula |
  |---|---|---|
  | Time to critical verified | 350 | 350 × (1 − t / 600), t = simulated seconds until all critical services are verified; 0 if they never are |
  | Data lost | 250 | 250 × (1 − h / 96), h = hours of orders lost by the committed snapshot; 0 if no snapshot was committed |
  | Order mistakes | 150 | 150 − 50 × failed restores |
  | Verification | 150 | 150 × services with a passed smoke test / 8 |
  | Gaps found | 100 | 100 × gaps exposed / 5 planted (a bonus, never a penalty) |

- **Verdicts.** Every service gets exactly one verdict at the end: **VERIFIED** (smoke test passed, no surcharge), **DEGRADED** (verified but an inject surcharge was paid, or non-critical and down / restored but never verified) or **FAILED** (critical service down, unverified or smoke-failed when the drill ended). The debrief names anything left unverified.

## What this drill borrows from crisis exercises

The mechanics above follow how serious tabletop and recovery exercises are run: commit to an assumption before the facts arrive, so the debrief can show where your mental model was wrong; never trust a green dashboard — a service is recovered when a check proves it, not when it starts; score in decomposed components with evidence, so a number can be argued with; and vary the scenario by seed, so the second run tests judgement instead of memory.

## The role of AI

The engine holds every rule, the clock, the log, the score and the verdicts. AI never decides any of them. It has two optional roles, and both are off unless a hook is provided:

- **AI inject director** — `window.FIRE_DRILL_AI(request)`. When several allowed injects could fire next, the hook may pick one from the candidates it is given and give a short reason. The reply is schema-checked (the ID must be in the allowed list, the reason 1–200 characters). An invalid, late or failing reply falls back to the scripted choice. The request runs in the background with a timeout, so model latency never pauses play.
- **AI debrief** — `window.FIRE_DRILL_DEBRIEF_AI(payload)`. The hook receives the event log, score, verdicts and gaps found, and may return a 50–4000 character narrative. The template debrief is shown immediately and the AI text is added only if it validates.

Without a model, the scripted director and the template debrief produce a complete drill from start to checklist. Because injects and scoring are held by the engine, swapping or removing the model does not change the rules. There is no API key in the file and no external endpoint is called. The header always shows which director is active: *scripted fallback* or *AI-assisted*.

## Limits

- Everything is a fictional, simulated scenario. It is security education plus a gap checklist, not an assessment of real-world readiness.
- There is no integration with real backup tools, real infrastructure or real data.
- Single player, single page, no accounts, no database, no leaderboard.

## Run it

Open `index.html` in any modern browser — double-clicking the file works. No build step, no server, no account, no network calls. To host it, serve the single file from any static host. Add `?seed=<text>` to the URL for a specific scenario variant.
