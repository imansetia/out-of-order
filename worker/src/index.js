/**
 * Out of Order — Cloudflare Worker AI Proxy
 *
 * Keeps ADAPTION_API_KEY as a Cloudflare Worker secret (never exposed in the
 * browser or committed to GitHub), restricts origins to imansetia.page (plus
 * local dev), locks the model ID, caps token/body sizes, and applies per-IP
 * edge rate limiting via the Workers Cache API.
 */

const UPSTREAM_URL = "https://api.prod.adaptionlabs.ai/api/v1/chat/completions";
const MAX_BODY_BYTES = 32 * 1024;
const MAX_TOKENS_CAP = 500;
const RATE_LIMIT_WINDOW_SEC = 600; // 10 minutes
const RATE_LIMIT_MAX_REQ = 24;

function parseAllowedOrigins(env) {
  return String(env.ALLOWED_ORIGINS || "https://imansetia.page")
    .split(",")
    .map(s => s.trim())
    .filter(Boolean);
}

function corsHeaders(origin, allowedOrigins) {
  const allowed = origin && allowedOrigins.includes(origin) ? origin : allowedOrigins[0] || "https://imansetia.page";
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

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const origin = request.headers.get("Origin");
    const allowedOrigins = parseAllowedOrigins(env);
    const cors = corsHeaders(origin, allowedOrigins);
    const model = env.ADAPTION_MODEL || "deepseek-v4.1-flash-1017";

    if (request.method === "OPTIONS") {
      if (origin && !allowedOrigins.includes(origin)) {
        return new Response(null, { status: 403 });
      }
      return new Response(null, { status: 204, headers: cors });
    }

    if (request.method === "GET" && url.pathname === "/health") {
      return jsonResponse({
        ok: true,
        provider: "Adaption Labs",
        model,
        configured: Boolean(env.ADAPTION_API_KEY)
      }, 200, cors);
    }

    if (request.method !== "POST" || url.pathname !== "/api/chat") {
      return jsonResponse({ error: { message: "Not found" } }, 404, cors);
    }

    if (origin && !allowedOrigins.includes(origin)) {
      console.log(JSON.stringify({ event: "origin_rejected", origin }));
      return jsonResponse({ error: { message: "Origin not allowed" } }, 403, cors);
    }

    if (!env.ADAPTION_API_KEY) {
      return jsonResponse(
        { error: { message: "Hosted AI proxy is deployed but ADAPTION_API_KEY secret is not configured yet." } },
        503,
        cors
      );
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

    const prompt = typeof body.prompt === "string" ? body.prompt.trim() : "";
    if (!prompt || prompt.length > 16000) {
      return jsonResponse({ error: { message: "Invalid prompt length" } }, 400, cors);
    }

    const wantJson = Boolean(body.json);
    const maxTokens = Math.min(MAX_TOKENS_CAP, Math.max(16, Number(body.maxTokens) || 450));

    const upstreamBody = {
      model,
      messages: [{ role: "user", content: prompt }],
      temperature: wantJson ? 0.2 : 0.4,
      max_tokens: maxTokens,
      reasoning_effort: "none"
    };
    if (wantJson) {
      upstreamBody.response_format = { type: "json_object" };
    }

    try {
      const upstream = await fetch(UPSTREAM_URL, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${env.ADAPTION_API_KEY}`
        },
        body: JSON.stringify(upstreamBody)
      });
      const data = await upstream.json().catch(() => ({}));
      if (!upstream.ok) {
        console.log(JSON.stringify({ event: "upstream_error", status: upstream.status }));
        return jsonResponse(
          { error: { message: data?.error?.message || `Upstream HTTP ${upstream.status}` } },
          upstream.status,
          cors
        );
      }
      const text = data?.choices?.[0]?.message?.content;
      if (!text) {
        return jsonResponse({ error: { message: "Empty response from upstream model" } }, 502, cors);
      }
      console.log(JSON.stringify({ event: "chat_ok", model, wantJson, remainingQuota: rl.remaining }));
      return jsonResponse({ text: String(text).trim(), model, provider: "Adaption Labs" }, 200, cors);
    } catch (err) {
      console.log(JSON.stringify({ event: "upstream_exception", error: String(err?.message || err) }));
      return jsonResponse({ error: { message: "Failed to reach upstream model" } }, 502, cors);
    }
  }
};
