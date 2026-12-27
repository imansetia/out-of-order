// Tests POST /api/pick of the Cloudflare Worker with a fake Bivia: no network, no key.
// Run from the repository root:  node tests/worker.test.js
"use strict";
const fs = require("fs"), path = require("path");
const src = fs.readFileSync(path.join(__dirname, "..", "worker", "src", "index.js"), "utf8");
const KEY = "test-key", ORIGIN = "https://out-of-order.botchan.tech";
const BODY = { candidates: [{ injectId: "a", trigger: "A" }, { injectId: "b", trigger: "B" }], state: {} };
globalThis.caches = { default: { match: async () => undefined, put: async () => {} } };

let failed = 0;
(async () => {
  const worker = (await import("data:text/javascript," + encodeURIComponent(src))).default;
  const print = console.log;
  async function pick(name, bivia, expected, { env = { BIVIA_API_KEY: KEY }, body = BODY, origin = ORIGIN } = {}) {
    let logs = "";
    console.log = x => { logs += x; };
    globalThis.fetch = async (url, init) => bivia(JSON.parse(init.body));
    const res = await worker.fetch(new Request("https://proxy/api/pick", {
      method: "POST", headers: { Origin: origin }, body: JSON.stringify(body) }), env, {});
    const text = await res.text();
    console.log = print;
    const actual = res.status + " " + (JSON.parse(text).injectId || "-");
    const ok = actual === expected && !(text + logs).includes(KEY);
    if (!ok) failed += 1;
    print((ok ? "PASS" : "FAIL") + "  " + name + "  " + actual + (ok ? "" : "  (expected " + expected + ")"));
  }
  const reply = (status, data) => () => new Response(typeof data === "string" ? data : JSON.stringify(data), { status });
  await pick("returns Bivia's choice", sent => reply(200, { value: sent.choices[1], probability: 0.8 })(), "200 b");
  await pick("no key: 503, so the game falls back", reply(200, { value: "a" }), "503 -", { env: {} });
  await pick("Bivia error: 502", reply(429, { error: "overloaded" }), "502 -");
  await pick("Bivia is not reachable: 502", () => { throw new Error("down"); }, "502 -");
  await pick("Bivia reply is not JSON: 502", reply(200, "<html>"), "502 -");
  await pick("choice outside the list: 502", reply(200, { value: "z" }), "502 -");
  await pick("one candidate: 400", reply(200, { value: "a" }), "400 -", { body: { candidates: [{ injectId: "a" }] } });
  await pick("null body: 400", reply(200, { value: "a" }), "400 -", { body: null });
  await pick("foreign origin: 403", reply(200, { value: "a" }), "403 -", { origin: "https://example.com" });
  print(failed ? failed + " check(s) FAILED" : "All checks passed.");
  process.exit(failed ? 1 : 0);
})();
