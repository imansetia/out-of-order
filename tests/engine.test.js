// Engine test for Out of Order: runs the page script of ../index.html in a
// fake DOM at a fixed click pace, and checks the scores the README promises.
// Run from the repository root:  node tests/engine.test.js
// No dependencies. The score is computed from the event log, so these numbers
// are the same ones a browser shows for the same clicks and the same pace.
"use strict";
const fs = require("fs"), path = require("path"), vm = require("vm");

/* Minimal DOM: enough for the script to load and for the game API to run. */
class El {
  constructor(tag) {
    this.tagName = (tag || "div").toUpperCase(); this.children = []; this.attrs = {};
    this._text = ""; this._html = ""; this.dataset = {};
    this.classList = { add() {}, remove() {}, toggle() {}, contains() { return false; } };
    this.listeners = {}; this.disabled = false; this.hidden = false; this.value = "";
    this.options = []; this.selectedIndex = 0;
  }
  set textContent(v) { this._text = String(v); this.children = []; }
  get textContent() { return this._text + this.children.map(c => c.textContent).join(""); }
  set innerHTML(v) { this._html = String(v); if (!v) this.children = []; }
  get innerHTML() { return this._html; }
  set className(v) { this._class = v; }
  get className() { return this._class || ""; }
  setAttribute(k, v) { this.attrs[k] = String(v); if (k === "id") this.id = v; }
  getAttribute(k) { return this.attrs[k] ?? null; }
  appendChild(c) { this.children.push(c); if (c.tagName === "OPTION") this.options.push(c); return c; }
  append(...cs) { cs.forEach(c => this.appendChild(c)); }
  replaceChildren(...cs) { this.children = []; this.append(...cs); }
  addEventListener(t, f) { (this.listeners[t] ||= []).push(f); }
  removeEventListener() {}
  focus() {}
  scrollIntoView() {}
  querySelector() { return new El("div"); }
  querySelectorAll() { return []; }
  closest() { return null; }
  remove() {}
}

function load(search = "") {
  const html = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");
  const m = html.match(/<script>([\s\S]*)<\/script>/);
  if (!m) throw new Error("no script found in index.html");
  const byId = {};
  const document = {
    getElementById(id) { return byId[id] ||= Object.assign(new El("div"), { id }); },
    createElement(t) { return new El(t); },
    createElementNS(ns, t) { return new El(t); },
    querySelector() { return new El("div"); },
    querySelectorAll() { return []; },
    body: new El("body"), documentElement: new El("html"),
    addEventListener() {},
  };
  let now = 0;
  const sandbox = {
    console, URLSearchParams, URL, JSON, Math, Date, Promise, setTimeout, clearTimeout, AbortController,
    setInterval: () => 1, clearInterval: () => {},
    performance: { now: () => now },
    document,
    location: { search, href: "file:///index.html" + search, pathname: "/index.html", reload() {} },
    navigator: {},
    Blob: class {}, URL: Object.assign(URL, { createObjectURL: () => "blob:x", revokeObjectURL() {} }),
    __advance: ms => { now += ms; },
  };
  sandbox.window = sandbox; sandbox.globalThis = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(m[1] + "\n;globalThis.__api = {ENGINE, SERVICES, SNAPSHOTS, SEED, computeScore, startDrill, clickService, selectSnapshot, finishDrill, updateClock, renderScore, buildDebrief, debriefLines, buildChecklistMarkdown, buildHypothesisReport, scoreEvidence, computeVerdicts, costliestDecision, validateHttpsUrl, resolvePendingChoice, setLevel, getLevel: () => LEVEL};", sandbox);
  sandbox.__api.__advance = ms => { now += ms; }; // moves the fake clock
  sandbox.__api.__byId = byId; // fake elements, e.g. the Finish button
  sandbox.__api.__engine = vm.runInContext("ENGINE", sandbox); // const bindings are not sandbox properties
  return sandbox.__api;
}

const ORDER = ["network", "auth", "database", "cache", "app", "queue", "cdn", "web"];
const bestIntact = a => a.SNAPSHOTS.filter(x => x.integrity === "intact").sort((x, y) => x.dataLossHours - y.dataLossHours)[0];
const status = a => a.__engine.serviceStatus;
/* `ms` of real time per click; 0 is the README's "zero pace". The same card
   clicked twice keeps the 400 ms double-click guard. */
function pacer(ms) {
  let last = null;
  return (a, id) => { a.__advance(id === last ? Math.max(ms, 401) : ms); last = id; a.clickService(id); };
}
/* README demo path: App Server first (blocked), try the poisoned snapshot,
   commit the best intact one, restore all eight, then test them (repair and
   retest any false green). */
function demoPath(a, ms) {
  const K = pacer(ms);
  a.setLevel("simulation"); a.startDrill(); K(a, "app");
  a.__advance(ms); a.selectSnapshot(a.SNAPSHOTS.find(x => x.integrity === "poisoned").id);
  a.__advance(ms); a.selectSnapshot(bestIntact(a).id);
  for (const id of ORDER) K(a, id);
  for (const id of ORDER) for (let g = 0; g < 4 && status(a)[id] !== "verified"; g++) K(a, id);
}
/* README careful path: test each service before restoring the next one. */
function carefulPath(a, ms) {
  const K = pacer(ms);
  a.setLevel("simulation"); a.startDrill(); a.__advance(ms); a.selectSnapshot(bestIntact(a).id);
  for (const id of ORDER) for (let g = 0; g < 4 && status(a)[id] !== "verified"; g++) K(a, id);
}
/* Clicks per path, used to spread a path over about one minute. */
const CLICKS = { demo: 22, careful: 19 };
const pace = minutes => Math.round(minutes * 60000); // per path, split over its clicks

let failed = 0;
function check(name, actual, expected) {
  const ok = actual === expected;
  if (!ok) failed += 1;
  console.log((ok ? "PASS" : "FAIL") + "  " + name + "  " + actual + (ok ? "" : "  (expected " + expected + ")"));
}
function expectScore(label, path, ms, clicks, total, parts) {
  const a = load(""); // seed "demo"
  path(a, ms ? Math.round(ms / clicks) : 0);
  const s = a.computeScore();
  check(label + " score", s.total, total);
  check(label + " parts (time/backup/order/proven)", [s.timePts, s.dataPts, s.mistakePts, s.verifyPts].join("/"), parts);
}

expectScore("demo path, zero pace: 798", demoPath, 0, CLICKS.demo, 798, "198/250/100/250");
expectScore("careful path, zero pace: 1000", carefulPath, 0, CLICKS.careful, 1000, "350/250/150/250");
expectScore("demo path, one-minute pace: 730", demoPath, pace(1), CLICKS.demo, 730, "130/250/100/250");
expectScore("careful path, one-minute pace: 946", carefulPath, pace(1), CLICKS.careful, 946, "296/250/150/250");

// Doing nothing: Start the drill and let the ten-minute clock run out.
{
  const a = load("");
  a.startDrill();
  a.__advance(10 * 60 * 1000 + 1000);
  a.updateClock();
  check("idle drill (clock runs out) score", a.computeScore().total, 0);
}

// D1: a failed smoke test invalidates the verified services built on it.
{
  const a = load(""); const K = pacer(0);
  const sel = s => s.filter(x => x.integrity === "intact").sort((x, y) => x.dataLossHours - y.dataLossHours)[0].id;
  a.startDrill(); a.selectSnapshot(sel(a.SNAPSHOTS));
  for (const id of ORDER) K(a, id);
  for (const id of ORDER.filter(x => x !== "queue")) K(a, id);
  const before = a.computeScore();
  check("D1 web verified before queue test", status(a).web, "verified");
  K(a, "queue"); // the false green fails
  const after = a.computeScore();
  check("D1 web unverified after queue failed", status(a).web, "unverified");
  check("D1 score drops when web is invalidated", after.total < before.total && after.verifyPts === 188 && !after.inputs.criticalVerified, true);
  check("D1 Finish button disabled", a.__byId.finishBtn.disabled, true);
  const msg = a.__byId.graphMsg.textContent;
  check("L-fix graph message names the failure, the repair and the invalidated dependent",
    /Job Queue SMOKE TEST FAILED/.test(msg) && /Click the card to repair/.test(msg) && /Web Frontend is no longer verified/.test(msg), true);
  // The pacer holds the fake clock still, so the live time is read before and after moving it on 10s.
  a.__advance(10 * 1000);
  const later = a.computeScore();
  check("L-fix tCritical cleared and the live clock ticks after invalidation",
    String(after.inputs.tCritical) + "/" + (before.inputs.tCritical !== null) + "/" + (later.inputs.timeScored === after.inputs.timeScored + 10) +
      "/" + (later.timePts < after.timePts) + "/" + String(after.inputs.criticalEverAt === before.inputs.tCritical),
    "null/true/true/true/true");
  check("L-fix verdict says verified then invalidated",
    /verified, then invalidated because Job Queue failed its smoke test, and not tested again since/.test(
      a.computeVerdicts().find(v => v.serviceId === "web").reason), true);
  a.finishDrill("player");
  check("D1 finishDrill('player') rejected", a.__engine.phase, "running");
  const inv = a.__engine.log.filter(e => e.type === "SERVICE_INVALIDATED");
  check("D1 SERVICE_INVALIDATED logged for web, caused by queue",
    inv.length === 1 && inv[0].serviceId === "web" && inv[0].causedBy === "queue", true);
  K(a, "web"); // still blocked while queue is smoke-failed
  check("D1 web test blocked while queue is smoke-failed", status(a).web + "/" + a.computeScore().inputs.restored, "unverified/8");
  K(a, "queue"); K(a, "queue"); // repair, then the retest passes
  check("D1 finish still disabled until web is retested", a.__byId.finishBtn.disabled, true);
  K(a, "web");
  check("D1 web verified again after recheck", status(a).web, "verified");
  const rec = a.computeScore();
  check("D1 proven-working points and Finish recover after recheck", rec.verifyPts > after.verifyPts && rec.inputs.criticalVerified, true);
  check("D1 drill ends by itself once all 8 are verified again", a.__engine.phase, "ended");
  check("D1 CRITICAL_SERVICES_VERIFIED logged twice", a.__engine.log.filter(e => e.type === "CRITICAL_SERVICES_VERIFIED").length, 2);
  a.finishDrill("player");
  check("D1 finish accepted after recheck", a.__engine.phase, "ended");
}

// D2: choosing another intact snapshot replaces the chosen one.
{
  const a = load(""); a.startDrill();
  const intact = a.SNAPSHOTS.filter(x => x.integrity === "intact").map(x => x.id);
  a.selectSnapshot(intact[0]); a.selectSnapshot(intact[1]); a.selectSnapshot(intact[0]);
  const snaps = a.__engine.snapshots;
  check("D2 A -> B -> A ends with A chosen", a.__engine.chosenSnapshotId, intact[0]);
  check("D2 exactly one selected", Object.values(snaps).filter(x => x === "selected").length, 1);
}

// D3: a chosen snapshot is not a rollback, so nothing may claim data was lost.
{
  const a = load(""); a.startDrill();
  a.selectSnapshot(bestIntact(a).id);
  a.__advance(10 * 60 * 1000 + 1000); a.updateClock();
  const d = a.buildDebrief();
  const texts = [a.debriefLines(d).join(" "), d.slow.map(x => x.text).join(" "), a.buildHypothesisReport().lines.join(" "),
    a.scoreEvidence().dataPts, a.buildChecklistMarkdown().split("## Data lost")[1].split("##")[0]];
  check("D3 nothing restored", a.computeScore().inputs.restored, 0);
  check("D3 no text claims a rollback / loss happened", texts.some(t => /rolled back|Rolling back|of orders lost/i.test(t)), false);
  check("D3 texts say what restoring would lose", texts.every(t => /would lose/i.test(t)), true);
  const h = a.buildHypothesisReport();
  check("D3 hypothesis has no actual loss yet", String(h.actualLossHours) + "/" + String(h.withinLimit), "null/null");
  check("D3 dataPts stays 0", a.computeScore().dataPts, 0);
  // After a real restore the wording is the actual one again.
  const b = load(""); b.startDrill(); b.selectSnapshot(bestIntact(b).id); pacer(0)(b, "network");
  check("D3 after a restore the debrief says rolled back", /Rolled back to a snapshot that loses/.test(b.debriefLines(b.buildDebrief()).join(" ")), true);
}

// M1: a rejected or blocked restore must NEVER auto-defer a pending inject.
{
  const a = load(""), K = pacer(0);
  a.startDrill(); a.selectSnapshot(bestIntact(a).id);
  // Restore network, auth, database without smoke-testing so disk-pressure inject fires on database.
  K(a, "network"); K(a, "auth"); K(a, "database");
  const pendBefore = a.__engine.pendingChoice && a.__engine.pendingChoice.injectId;
  check("M1 inject pending after untested restores", Boolean(pendBefore), true);
  // Attempt a blocked restore (web missing deps): must NOT consume pendingChoice.
  K(a, "web");
  check("M1 blocked restore preserves pendingChoice", a.__engine.pendingChoice && a.__engine.pendingChoice.injectId, pendBefore);
  // Advance clock so restoring app (45s + deferred surcharge) is unaffordable: must NOT consume pendingChoice.
  a.__advance(500 * 1000);
  K(a, "cache"); // cache is 15s + surcharge; first test with almost no time left
  const b = load(""), Kb = pacer(0);
  b.startDrill(); b.selectSnapshot(bestIntact(b).id);
  Kb(b, "network"); Kb(b, "auth"); Kb(b, "database");
  const pendB = b.__engine.pendingChoice && b.__engine.pendingChoice.injectId;
  b.__advance(475 * 1000); // ~10s left, cache (15s) is unaffordable
  Kb(b, "cache");
  check("M1 unaffordable restore preserves pendingChoice", b.__engine.pendingChoice && b.__engine.pendingChoice.injectId, pendB);
}

// L1 & L3: unresolved inject on Finish is logged; unpaid defer never yields null costliestDecision.
{
  const a = load(""), K = pacer(0);
  a.startDrill(); a.selectSnapshot(bestIntact(a).id);
  K(a, "network"); K(a, "auth"); K(a, "database");
  check("L1 pending inject exists before timeout finish", Boolean(a.__engine.pendingChoice), true);
  a.__advance(10 * 60 * 1000); a.updateClock();
  check("L1 INJECT_UNRESOLVED logged on finish", a.__engine.log.some(e => e.type === "INJECT_UNRESOLVED"), true);
  check("L1 pendingChoice cleared on finish", a.__engine.pendingChoice, null);

  const b = load(""), Kb = pacer(0);
  b.startDrill(); b.selectSnapshot(bestIntact(b).id);
  Kb(b, "network"); Kb(b, "auth"); Kb(b, "database");
  b.resolvePendingChoice("defer");
  const cd = b.costliestDecision();
  check("L3 costliestDecision text is non-null string after unpaid defer", typeof cd.text === "string" && cd.text.length > 0, true);
}

// L5: finishing at exact 00:00 with all services verified uses "all services verified", not "timeout".
{
  const a = load(""), K = pacer(0);
  a.startDrill(); a.selectSnapshot(bestIntact(a).id);
  for (const id of ORDER) for (let g = 0; g < 4 && status(a)[id] !== "verified"; g++) {
    if (id === "web" && status(a).web === "unverified") {
      // Account for pacer(0)'s 401ms repeat-click guard so smokeTest(web) lands at exact 0.000s remaining.
      const rem = a.__engine.remaining;
      a.__advance(Math.round((rem - 5) * 1000) - 401);
    }
    K(a, id);
  }
  const fin = a.__engine.log.find(e => e.type === "DRILL_FINISHED");
  check("L5 exact 00:00 all-verified uses all services verified reason", fin && fin.reason, "all services verified");
}

// M4: BYOK Base URL validation requires https://.
{
  const a = load("");
  check("M4 accepts https:// URL", a.validateHttpsUrl("https://api.prod.adaptionlabs.ai/api/v1/"), "https://api.prod.adaptionlabs.ai/api/v1");
  check("M4 rejects http:// URL", a.validateHttpsUrl("http://example.com/v1"), null);
  check("M4 rejects invalid URL", a.validateHttpsUrl("not-a-url"), null);
}

/* Guidance levels: tutorial is the default and wrong clicks cost no time. */
{
  const a = load("");
  check("default level is tutorial", a.getLevel(), "tutorial");
  a.startDrill();
  const before = a.__engine.timeUsed;
  a.clickService("app"); // blocked: dependencies down
  check("tutorial blocked click costs no time", a.__engine.timeUsed - before, 0);
}

/* A blocked restore is reported with the time it really cost, at every level. */
for (const [level, seconds] of [["tutorial", 0], ["simulation", 30]]) {
  const a = load("");
  a.setLevel(level); a.startDrill(); a.clickService("app");
  const logged = a.__engine.log.find(e => e.type === "RESTORE_FAILED").detail;
  check(level + " blocked restore log names the service and the cost",
    logged.startsWith("App Server cannot start: ") && logged.endsWith(seconds ? "Wasted 30s." : "No time wasted (tutorial)."), true);
  const d = a.buildDebrief();
  const reports = [a.costliestDecision().text, a.scoreEvidence().mistakePts, d.slow[0].text, a.debriefLines(d)[0]];
  check(level + " reports " + (seconds ? "the 30s" : "no wasted seconds"),
    reports.every(t => /30s/.test(t) === Boolean(seconds)), true);
  check(level + " seconds on the costliest decision", a.costliestDecision().seconds, seconds);
}

console.log(failed ? failed + " check(s) FAILED" : "All checks passed.");
process.exit(failed ? 1 : 0);
