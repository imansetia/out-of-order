/**
 * Out of Order — Cloudflare Worker AI Proxy
 *
 * POST /api/chat writes text with a model on Workers AI (AI binding, no key).
 * POST /api/pick lets Bivia (Articul8) choose an inject; its key is the
 * Worker secret BIVIA_API_KEY. Restricts browser origins to out-of-order.botchan.tech
 * (plus local dev), locks the model ID, caps token/body sizes, and applies
 * per-IP edge rate limiting via the Workers Cache API.
 */

const MODEL = "@cf/qwen/qwen3.8-27b";
const BIVIA_URL = "https://api.articul8.ai/bivia/choice";
const BIVIA_TIMEOUT_MS = 4000; // the game waits 8 s in total and falls back to /api/chat
const MAX_BODY_BYTES = 32 * 1024;
const MAX_TOKENS_CAP = 500;
const RATE_LIMIT_WINDOW_SEC = 600; // 10 minutes
const RATE_LIMIT_MAX_REQ = 24;

function parseAllowedOrigins(env) {
  return String(env.ALLOWED_ORIGINS || "https://out-of-order.botchan.tech")
    .split(",")
    .map(s => s.trim())
    .filter(Boolean);
}

function corsHeaders(origin, allowedOrigins) {
  const allowed = origin && allowedOrigins.includes(origin) ? origin : allowedOrigins[0] || "https://out-of-order.botchan.tech";
  return {
    "Access-Control-Allow-Origin": allowed,
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    "Vary": "Origin"
  };
}

function jsonResponse(payload, status, headers = {}) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      ...headers
    }
  });
}

async function checkRateLimit(request) {
  const ip = request.headers.get("CF-Connecting-IP") || "unknown";
  const bucket = Math.floor(Date.now() / (RATE_LIMIT_WINDOW_SEC * 1000));
  const cacheKey = new Request(`https://rate-limit.internal/ooo/${encodeURIComponent(ip)}/${bucket}`);
  const cache = caches.default;
  const cached = await cache.match(cacheKey);
  const count = cached ? Number(await cached.text()) || 0 : 0;
  if (count >= RATE_LIMIT_MAX_REQ) {
    return { allowed: false, remaining: 0 };
  }
  await cache.put(
    cacheKey,
    new Response(String(count + 1), {
      headers: { "Cache-Control": `public, max-age=${RATE_LIMIT_WINDOW_SEC}` }
    })
  );
  return { allowed: true, remaining: Math.max(0, RATE_LIMIT_MAX_REQ - (count + 1)) };
}

async function pickInject(body, env, cors) {
  const fail = (message, status) => jsonResponse({ error: { message } }, status, cors);
  if (!env.BIVIA_API_KEY) return fail("The pick model is not configured", 503);
  const candidates = Array.isArray(body?.candidates) ? body.candidates : [];
  const ids = candidates.map(c => c?.injectId);
  if (ids.length < 2 || ids.length > 26 || !ids.every(id => typeof id === "string" && id)) return fail("Invalid candidates", 400);
  try {
    const res = await fetch(BIVIA_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json", "Authorization": `Bearer ${env.BIVIA_API_KEY}` },
      body: JSON.stringify({
        state: "Ransomware restore drill. Services in servicesUp but not in servicesVerified are untested.\n" +
          "The player restores one service at a time, in this order: network, auth, database, cache, app, queue, cdn, web. " +
          "The next restore is the first of these still in servicesDown.\n" +
          "Injects and their triggers:\n" + candidates.map(c => `- ${c.injectId}: ${c.trigger}`).join("\n") +
          "\nCurrent state: " + JSON.stringify(body.state),
        question: "Which inject's trigger is the player most likely to meet next?",
        choices: ids,
        think: false, // the extra reasoning on ambiguous states takes longer than BIVIA_TIMEOUT_MS
        allow_abstain: false
      }),
      signal: AbortSignal.timeout(BIVIA_TIMEOUT_MS)
    });
    const raw = await res.text();
    if (!res.ok) {
      console.log(JSON.stringify({ event: "bivia_error", status: res.status, detail: raw.slice(0, 300) }));
      return fail("The pick model is unavailable right now", 502);
    }
    const { value, probability } = JSON.parse(raw);
    if (!ids.includes(value)) return fail("The pick model returned no usable choice", 502);
    console.log(JSON.stringify({ event: "pick_ok", value, probability }));
    const odds = typeof probability === "number" ? ` (${Math.round(probability * 100)}% likely)` : "";
    return jsonResponse({ injectId: value, reason: `The model expects the player to meet this trigger next${odds}.` }, 200, cors);
  } catch (err) {
    console.log(JSON.stringify({ event: "bivia_exception", error: String(err?.message || err) }));
    return fail("The pick model is unavailable right now", 502);
  }
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const origin = request.headers.get("Origin");
    const allowedOrigins = parseAllowedOrigins(env);
    const cors = corsHeaders(origin, allowedOrigins);

    if (request.method === "OPTIONS") {
      if (origin && !allowedOrigins.includes(origin)) {
        return new Response(null, { status: 403 });
      }
      return new Response(null, { status: 204, headers: cors });
    }

    if (request.method === "GET" && url.pathname === "/health") {
      return jsonResponse({ ok: true, provider: "Cloudflare Workers AI", model: MODEL }, 200, cors);
    }

    if (request.method !== "POST" || !["/api/chat", "/api/pick"].includes(url.pathname)) {
      return jsonResponse({ error: { message: "Not found" } }, 404, cors);
    }

    if (origin && !allowedOrigins.includes(origin)) {
      console.log(JSON.stringify({ event: "origin_rejected", origin }));
      return jsonResponse({ error: { message: "Origin not allowed" } }, 403, cors);
    }

    const contentLength = Number(request.headers.get("Content-Length") || "0");
    if (contentLength > MAX_BODY_BYTES) {
      return jsonResponse({ error: { message: "Request body too large" } }, 413, cors);
    }

    const rl = await checkRateLimit(request);
    if (!rl.allowed) {
      console.log(JSON.stringify({ event: "rate_limited" }));
      return jsonResponse(
        { error: { message: "Rate limit exceeded. Try again in a few minutes." } },
        429,
        cors
      );
    }

    let body;
    try {
      const raw = await request.text();
      if (raw.length > MAX_BODY_BYTES) {
        return jsonResponse({ error: { message: "Request body too large" } }, 413, cors);
      }
      body = JSON.parse(raw);
    } catch {
      return jsonResponse({ error: { message: "Invalid JSON body" } }, 400, cors);
    }

    if (url.pathname === "/api/pick") return pickInject(body, env, cors);

    const prompt = typeof body.prompt === "string" ? body.prompt.trim() : "";
    if (!prompt || prompt.length > 16000) {
      return jsonResponse({ error: { message: "Invalid prompt length" } }, 400, cors);
    }

    const wantJson = Boolean(body.json);
    const maxTokens = Math.min(MAX_TOKENS_CAP, Math.max(16, Number(body.maxTokens) || 450));

    const input = {
      messages: [{ role: "user", content: prompt }],
      temperature: wantJson ? 0.2 : 0.4,
      max_tokens: maxTokens,
      chat_template_kwargs: { enable_thinking: false }
    };
    if (wantJson) {
      input.response_format = { type: "json_object" };
    }

    try {
      const data = await env.AI.run(MODEL, input);
      const text = data?.choices?.[0]?.message?.content;
      if (!text) {
        return jsonResponse({ error: { message: "Empty response from hosted model" } }, 502, cors);
      }
      console.log(JSON.stringify({ event: "chat_ok", model: MODEL, wantJson, remainingQuota: rl.remaining }));
      return jsonResponse({ text: String(text).trim(), model: MODEL, provider: "Cloudflare Workers AI" }, 200, cors);
    } catch (err) {
      console.log(JSON.stringify({ event: "ai_error", error: String(err?.message || err) }));
      return jsonResponse({ error: { message: "Hosted AI is unavailable right now (the daily quota may be used up)" } }, 502, cors);
    }
  }
};
