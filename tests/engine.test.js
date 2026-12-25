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
  vm.runInContext(m[1] + "\n;globalThis.__api = {ENGINE, SERVICES, SNAPSHOTS, SEED, computeScore, startDrill, clickService, selectSnapshot, finishDrill, updateClock};", sandbox);
  sandbox.__api.__advance = ms => { now += ms; }; // moves the fake clock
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
  a.startDrill(); K(a, "app");
  a.__advance(ms); a.selectSnapshot(a.SNAPSHOTS.find(x => x.integrity === "poisoned").id);
  a.__advance(ms); a.selectSnapshot(bestIntact(a).id);
  for (const id of ORDER) K(a, id);
  for (const id of ORDER) for (let g = 0; g < 4 && status(a)[id] !== "verified"; g++) K(a, id);
}
/* README careful path: test each service before restoring the next one. */
function carefulPath(a, ms) {
  const K = pacer(ms);
  a.startDrill(); a.__advance(ms); a.selectSnapshot(bestIntact(a).id);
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

console.log(failed ? failed + " check(s) FAILED" : "All checks passed.");
process.exit(failed ? 1 : 0);
