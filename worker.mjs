// CSP script-src (CSP_SCRIPT_SRC wrangler var):
//   unset / anything else -> no script-src of either kind (the default). The
//                            enforced header still carries base-uri,
//                            object-src, frame-src, frame-ancestors and
//                            form-action on every response.
//   "enforce"             -> script-src joins the enforced header, by an
//                            explicit per-site decision.
// The default used to be Content-Security-Policy-Report-Only with no report
// endpoint: it enforced nothing, reported nowhere, and every browser logged a
// console error about it on every page, which the QA tester reported as the
// site's defect (Mashup Creator run_0a7bd2d5-2e9-infra-qa, 2026-11-14).
// Enforcing by default is not safe yet: the sites' ad and analytics tags load
// scripts the allowlist cannot foresee, and a blocked script is a broken tool
// or lost revenue that nothing on the page reports.
// The enforce allowlist comes from dist/__shipsite/csp.json (written by the
// postbuild generate-csp-manifest.mjs): per-route sha256 hashes for inline
// scripts plus the sanctioned external script hosts, with 'wasm-unsafe-eval'
// and blob: for the in-browser tools (WebAssembly decoders, blob-URL workers
// and audio worklets). A missing manifest or an unmapped route fails open: no
// script-src is sent for that response, with a console note so the gap is
// observable.
const cspManifestCache = new WeakMap();

function loadCspManifest(env, requestUrl) {
  let cached = cspManifestCache.get(env.ASSETS);
  if (!cached) {
    cached = env.ASSETS.fetch(new URL("/__shipsite/csp.json", requestUrl))
      .then(async (response) => {
        if (!response.ok) throw new Error(`status_${response.status}`);
        const manifest = await response.json();
        if (!manifest || typeof manifest !== "object" || typeof manifest.routes !== "object" || manifest.routes === null) {
          throw new Error("malformed_manifest");
        }
        return manifest;
      })
      .catch((error) => {
        console.warn(`csp-manifest-unavailable: withholding script-src (fail-open): ${error?.message ?? error}`);
        return null;
      });
    cspManifestCache.set(env.ASSETS, cached);
  }
  return cached;
}

// Request pathname -> manifest route key. Must stay behavior-identical to
// routeKeyForDistPath in scripts/generate-csp-manifest.mjs.
export function cspRouteKey(pathname) {
  let path = pathname;
  if (path.endsWith("/index.html")) path = path.slice(0, -"/index.html".length);
  else if (path.endsWith(".html")) path = path.slice(0, -".html".length);
  while (path.length > 1 && path.endsWith("/")) path = path.slice(0, -1);
  return path === "" ? "/" : path;
}

// huggingface.co answers a model download whose Referer is a *.workers.dev
// page with a 404 and no CORS header, while the same request with no Referer,
// or with a custom-domain or pages.dev Referer, gets its CDN redirect and
// Access-Control-Allow-Origin (measured 2026-11-17). Under
// strict-origin-when-cross-origin every preview's on-device model failed to
// load and the tool fell back silently (Mashup Creator HTDemucs). A page on
// workers.dev (previews, dev Workers, a site with no domain yet) therefore
// sends no Referer off its own origin; a site on its own domain keeps the
// default policy, so ad networks, partners' referral reports and API keys
// restricted by referrer still see where the visitor came from. Must stay
// behavior-identical to referrerPolicyFor in worker.backend.mjs.
export function referrerPolicyFor(requestUrl) {
  let host = "";
  try { host = new URL(requestUrl).hostname.toLowerCase(); } catch { /* unparsable: strictest */ return "same-origin"; }
  return host === "workers.dev" || host.endsWith(".workers.dev") ? "same-origin" : "strict-origin-when-cross-origin";
}

// Search hygiene the asset layer leaves out (claude-seo audit of Beat Maker,
// 2026-11-18). Must stay behavior-identical to the same functions in
// worker.backend.mjs.
// - A visitor or crawler on plain http is sent to https once, permanently.
//   HSTS only works after a first https visit, and http answered 200, so
//   every page also existed at a second, insecure URL. Local hosts
//   (wrangler dev, the local stack) keep http.
export function httpsRedirectFor(requestUrl) {
  let url;
  try { url = new URL(requestUrl); } catch { return null; }
  if (url.protocol !== "http:") return null;
  const host = url.hostname.toLowerCase();
  if (host === "localhost" || host.endsWith(".localhost") || /^[\d.]+$/.test(host) || host.startsWith("[")) return null;
  url.protocol = "https:";
  return url.toString();
}

// - A page or crawler request is moved with 301. Any other method (a
//   webhook or form POST sent to http) gets 308, because a 301 lets the
//   client resend it as a GET without its body.
export function httpsRedirectStatus(method) {
  return method === "GET" || method === "HEAD" ? 301 : 308;
}

// - The asset layer's trailing-slash redirect (/pricing -> /pricing/) is a
//   307, which says "temporary"; the slash URL is the canonical one for
//   good, so the redirect says so (308 keeps the method like 307 does).
export function permanentRedirectStatus(status) {
  return status === 307 ? 308 : status;
}

// - Next's hashed build output (/_next/static/), and the platform files
//   emit-static-assets.mjs names by their hash (/__shipsite/static/), never
//   change under their name, yet they were served max-age=0, so every page
//   view re-checked every script and stylesheet. Hashed files are cached for
//   a year, on a 304 too, since a revalidation answer replaces the cached
//   headers.
export function cacheControlFor(pathname, status) {
  return (status === 200 || status === 304) && (pathname.startsWith("/_next/static/") || pathname.startsWith("/__shipsite/static/")) ? "public, max-age=31536000, immutable" : null;
}

// The site's own API (sign-in, the metered cloud read, payments, contact):
// inlined here so the Worker itself names its /api routes.
const hex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
const sha256 = (s) => crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
const sha256Hex = async (s) => hex(await sha256(s));
const id = (p) => p + crypto.randomUUID().replace(/-/g, "").slice(0, 16);
const json = (data, status = 200, headers = {}) => new Response(JSON.stringify(data), { status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", ...headers } });
const cookieOf = (request, name) => (request.headers.get("cookie") || "").split(";").map((c) => c.trim()).find((c) => c.startsWith(name + "="))?.slice(name.length + 1) || null;

async function hmac(secret, s) {
  const k = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return hex(await crypto.subtle.sign("HMAC", k, new TextEncoder().encode(s)));
}

function safeEqual(a, b) {
  if (typeof a !== "string" || typeof b !== "string" || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

async function verifyStripeSignature(rawBody, sigHeader, secret) {
  if (!sigHeader || !secret) return false;
  const parts = {};
  for (const kv of sigHeader.split(",")) {
    const idx = kv.indexOf("=");
    if (idx <= 0) continue;
    const k = kv.slice(0, idx).trim();
    const v = kv.slice(idx + 1).trim();
    if (!parts[k]) parts[k] = [];
    parts[k].push(v);
  }
  const ts = Number(parts.t?.[0] || 0);
  const sigs = parts.v1 || [];
  if (!Number.isFinite(ts) || !sigs.length) return false;
  if (Math.abs(Math.floor(Date.now() / 1000) - ts) > 300) return false;
  const expected = await hmac(secret, `${ts}.${rawBody}`);
  return sigs.some((sig) => safeEqual(sig, expected));
}

let billingTablesReady = false;
async function ensureBillingTables(db) {
  if (billingTablesReady || !db) return;
  try {
    await db.batch([
      db.prepare("CREATE TABLE IF NOT EXISTS pass_credits (account_id TEXT PRIMARY KEY, balance INTEGER NOT NULL DEFAULT 0, updated_at TEXT NOT NULL)"),
      db.prepare("CREATE TABLE IF NOT EXISTS stripe_customers (account_id TEXT PRIMARY KEY, stripe_customer_id TEXT NOT NULL UNIQUE, email TEXT, updated_at TEXT NOT NULL)"),
      db.prepare("CREATE INDEX IF NOT EXISTS stripe_customers_cid ON stripe_customers(stripe_customer_id)"),
      db.prepare("CREATE TABLE IF NOT EXISTS stripe_events (event_id TEXT PRIMARY KEY, event_type TEXT NOT NULL, received_at TEXT NOT NULL)"),
    ]);
    billingTablesReady = true;
  } catch { /* ignore if D1 read-only or already present */ }
}

const authReady = (env) => Boolean(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET);

/** Rate limit by a counter table in D1: `limit` hits per `windowMs`. */
async function limited(db, key, limit, windowMs) {
  const now = Date.now();
  await db.prepare("DELETE FROM rate_limits WHERE seen_at < ?").bind(new Date(now - windowMs).toISOString()).run();
  const row = await db.prepare("SELECT COUNT(*) AS n FROM rate_limits WHERE k = ?").bind(key).first();
  await db.prepare("INSERT INTO rate_limits (k, seen_at) VALUES (?, ?)").bind(key, new Date(now).toISOString()).run();
  return (row?.n || 0) >= limit;
}

const clientIp = (request) => request.headers.get("cf-connecting-ip") || "local";

async function session(request, env) {
  const token = cookieOf(request, "sb_session");
  if (!token || !env.DB) return null;
  const h = await sha256Hex(token);
  const row = await env.DB.prepare(
    "SELECT s.account_id, s.expires_at, p.tier, p.renews_at FROM sessions s LEFT JOIN plans p ON p.account_id = s.account_id WHERE s.token_hash = ?"
  ).bind(h).first();
  if (!row || new Date(row.expires_at) < new Date()) return null;
  return { accountId: row.account_id, tier: row.tier || "free", renewsAt: row.renews_at || null };
}

async function allowance(env, s) {
  await ensureBillingTables(env.DB);
  const pro = Boolean(s && (s.tier === "pro" || s.tier === "pro-annual" || String(s.tier).startsWith("pro")));
  const cap = pro ? 60 : 0;
  const month = new Date().toISOString().slice(0, 7);
  const used = pro ? ((await env.DB.prepare("SELECT used FROM usage_counters WHERE account_id = ? AND month = ?").bind(s.accountId, month).first())?.used || 0) : 0;
  const passRow = s ? await env.DB.prepare("SELECT balance FROM pass_credits WHERE account_id = ?").bind(s.accountId).first().catch(() => null) : null;
  const passCredits = Math.max(0, Number(passRow?.balance || 0));
  const monthlyRemaining = Math.max(0, cap - used);
  const next = new Date(); next.setMonth(next.getMonth() + 1, 1); next.setHours(0, 0, 0, 0);
  return { pro, cap, used, monthlyRemaining, passCredits, remaining: monthlyRemaining + passCredits, renewsAt: s?.renewsAt || next.toISOString() };
}

async function consumePaidCredit(db, accountId, a) {
  if (a.pro && a.monthlyRemaining > 0) {
    const month = new Date().toISOString().slice(0, 7);
    await db.prepare("INSERT INTO usage_counters (account_id, month, used) VALUES (?, ?, 1) ON CONFLICT(account_id, month) DO UPDATE SET used = used + 1").bind(accountId, month).run();
    return "monthly";
  }
  if (a.passCredits > 0) {
    await db.prepare("UPDATE pass_credits SET balance = MAX(0, balance - 1), updated_at = ? WHERE account_id = ? AND balance > 0").bind(new Date().toISOString(), accountId).run();
    return "pass";
  }
  return null;
}

async function fileToBase64(file) {
  const bytes = new Uint8Array(await file.arrayBuffer());
  const b64 = btoa(Array.from({ length: Math.ceil(bytes.length / 8192) }, (_, i) => String.fromCharCode(...bytes.subarray(i * 8192, (i + 1) * 8192))).join(""));
  const mime = b64.startsWith("/9j/") ? "image/jpeg" : b64.startsWith("iVBOR") ? "image/png" : "image/webp";
  return { b64, mime };
}

/** A JSON body capped at 9 MB (the photo is base64 inside). */
async function readJson(request) {
  const buf = await request.arrayBuffer();
  if (buf.byteLength > 9 * 1024 * 1024) return null;
  try { return JSON.parse(new TextDecoder().decode(buf)); } catch { return null; }
}

async function readPhoto(request) {
  const type = request.headers.get("content-type") || "";
  let b64 = "", goal = "space", constraint = "none", consent = false, extra = "";
  if (type.includes("application/json")) {
    const body = await readJson(request);
    if (!body || typeof body !== "object") return { error: ["photo_invalid", 400] };
    b64 = String(body.photo_base64 || "");
    goal = String(body.goal || "space"); constraint = String(body.constraint || "none"); consent = body.consent === true;
  } else {
    const form = await request.formData();
    const file = form.get("photo");
    if (!file || typeof file === "string") return { error: ["photo_invalid", 400] };
    const bytes = new Uint8Array(await file.arrayBuffer());
    if (bytes.byteLength > 8 * 1024 * 1024) return { error: ["photo_invalid", 400] };
    b64 = btoa(Array.from({ length: Math.ceil(bytes.length / 8192) }, (_, i) => String.fromCharCode(...bytes.subarray(i * 8192, (i + 1) * 8192))).join(""));
    goal = String(form.get("goal") || "space").slice(0, 64);
    constraint = String(form.get("constraint") || "none").slice(0, 64);
    consent = form.get("consent") === "true"; extra = String(form.get("prompt") || "").slice(0, 300);
  }
  if (!/^[A-Za-z0-9+/=\r\n]+$/.test(b64) || b64.length < 200) return { error: ["photo_invalid", 400] };
  const mime = b64.startsWith("/9j/") ? "image/jpeg" : b64.startsWith("iVBOR") ? "image/png" : "image/webp";
  return { b64, mime, goal, constraint, consent, extra };
}

async function handleApi(request, env, url) {
  const { pathname } = url;

  if (pathname === "/api/health" && request.method === "GET") {
    return json({ ok: true });
  }

  if (pathname === "/api/capabilities" && request.method === "GET") {
    return json({
      ai_ready: Boolean(env.LLM_API_KEY),
      auth_ready: authReady(env),
      checkout_ready: Boolean(env.STRIPE_SECRET_KEY && (env.STRIPE_PRICE_PASS || env.STRIPE_PRICE_PRO_MONTHLY)),
      webhook_ready: Boolean(env.STRIPE_WEBHOOK_SECRET),
      provider: "gemini",
    });
  }

  const db = env.DB;
  if (!db) return json({ error: "database_missing" }, 503);
  const ip = clientIp(request);
  const isScript = (request.headers.get("accept") || "").includes("application/json") || request.headers.get("sec-fetch-mode") === "cors" || request.method === "POST";
  const page = (path, status) => new Response(null, { status: 302, headers: { Location: path + (status ? `?notice=${status}` : "") } });

  if (pathname === "/api/_site/events" && request.method === "POST") {
    // The deployment selects the environment and database, never the payload.
    const mode = env.SHIPSITE_ENVIRONMENT;
    // Local Workers also write to their own DB. Only an explicit preview
    // deployment can select the preview rate-limit namespace below.
    const origin = request.headers.get('origin'), site = request.headers.get('sec-fetch-site');
    if ((site && site !== 'same-origin') || (origin && origin !== url.origin && !(origin === 'null' && site === 'same-origin'))) return json({ error: 'origin' }, 403);
    if (request.headers.get('content-type')?.split(';')[0] !== 'application/json') return json({ error: 'media_type' }, 415);
    if (Number(request.headers.get('content-length')) > 1024) return json({ error: 'event_too_large' }, 413);
    const reader = request.body?.getReader();
    if (!reader) return json({ error: 'missing_event' }, 400);
    const decoder = new TextDecoder();
    let text = '', bytes = 0;
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      bytes += value.byteLength;
      if (bytes > 1024) { await reader.cancel(); return json({ error: 'event_too_large' }, 413); }
      text += decoder.decode(value, { stream: true });
    }
    let event;
    try { event = JSON.parse(text + decoder.decode()); } catch { return json({ error: 'invalid_event' }, 400); }
    const pages = ['/', '/pricing/', '/privacy/', '/terms/', '/refund/', '/contact/'];
    if (typeof event?.path !== 'string') return json({ error: 'unknown_page' }, 422);
    const path = event.path.endsWith('/') ? event.path : event.path + '/';
    if (!pages.includes(path)) return json({ error: 'unknown_page' }, 422);
    let name, props, eventId;
    if (event.name === 'page_view' && typeof event.props?.entrance === 'boolean') {
      name = 'page_view'; props = { entrance: event.props.entrance }; eventId = id('evt_');
    } else if (['tool_start', 'result', 'task_start', 'task_complete', 'export'].includes(event.name) && ['/', '/contact/'].includes(path)) {
      const attempt = event.props?.attempt_id;
      if (typeof attempt !== 'string' || !/^[0-9a-f]{16}$/.test(attempt)) return json({ error: 'invalid_attempt' }, 422);
      const test = event.props.test === true || request.headers.has('x-shipsite-qa-visit') || /HeadlessChrome|Playwright/i.test(request.headers.get('user-agent') || '');
      if ((test && mode !== 'preview') || request.headers.get('dnt') === '1' || request.headers.get('sec-gpc') === '1') return json({ ok: true });
      name = ({tool_start: 'task_start', result: 'task_complete'})[event.name] ?? event.name;
      props = { attempt_id: attempt, ...(test ? {test: true} : {}), ...(name === 'export' && event.props.format === 'png' ? {format: 'png'} : {}) }; eventId = name === 'export' ? id('evt_') : 'evt_' + hex(await sha256(`${name}:${attempt}`)).slice(0, 16);
    } else return json({ error: 'unsupported_event' }, 422);
    const now = Date.now(), minute = Math.floor(now / 60000);
    const source = (mode === 'preview' && request.headers.get('x-shipsite-qa-visit')) || ip;
    const visitor = hex(await sha256(`${minute}:${source}`));
    async function record() {
      const [, counter] = await db.batch([
        db.prepare('DELETE FROM page_view_limits WHERE minute < ?').bind(minute),
        db.prepare('INSERT INTO page_view_limits VALUES (?, ?, 1) ON CONFLICT(minute, visitor) DO UPDATE SET hits = hits + 1 RETURNING hits').bind(minute, visitor),
      ]);
      if (counter.results[0].hits > 60) return json({ error: 'rate_limited' }, 429);
      await db.batch([
        db.prepare('DELETE FROM shipsite_events WHERE occurred_at < ?').bind(new Date(now - 90 * 86400000).toISOString()),
        db.prepare("INSERT INTO shipsite_events (id,name,path,props,occurred_at,sid) VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT(id) DO NOTHING").bind(eventId, name, path, JSON.stringify(props), new Date(now).toISOString(), typeof event.sid === 'string' && /^[0-9a-f]{16}$/.test(event.sid) ? event.sid : ''),
      ]);
      return json({ ok: true });
    }
    try {
      return await record();
    } catch (error) {
      // A fresh local D1 may not have run migrations yet. Initialize the same
      // schema there; a deployed DB must have been migrated before release.
      if (!mode && /no such table/i.test(String(error))) {
        try {
          await db.batch([
            db.prepare("CREATE TABLE IF NOT EXISTS shipsite_events (id TEXT PRIMARY KEY, name TEXT NOT NULL, path TEXT NOT NULL, props TEXT NOT NULL, occurred_at TEXT NOT NULL, sid TEXT NOT NULL DEFAULT '')"),
            db.prepare('CREATE INDEX IF NOT EXISTS shipsite_events_occurred_at ON shipsite_events(occurred_at)'),
            db.prepare('CREATE TABLE IF NOT EXISTS page_view_limits (minute INTEGER NOT NULL, visitor TEXT NOT NULL, hits INTEGER NOT NULL, PRIMARY KEY (minute, visitor))'),
          ]);
          return await record();
        } catch { /* A storage failure is never a successful event. */ }
      }
      return json({ error: 'event_store_unavailable' }, 503);
    }
  }

  if (pathname === "/api/auth/config" && request.method === "GET") {
    return json({ sign_in_ready: authReady(env) });
  }

  if (pathname === "/api/auth/google/start" && request.method === "GET") {
    if (await limited(db, "ip:google:start:" + ip, 10, 60_000)) return json({ error: "rate_limited" }, 429);
    if (!authReady(env)) return isScript ? json({ error: "google_auth_not_configured" }, 409, { "Retry-After": "3600" }) : page("/contact/", "signin_not_ready");
    const back = url.searchParams.get("back") || "/pricing/";
    const state = (await id("st")) + "." + (await hmac(env.GOOGLE_CLIENT_SECRET, back)).slice(0, 16);
    await db.prepare("INSERT OR REPLACE INTO oauth_states (state, back, created_at) VALUES (?, ?, ?)").bind(state, back, new Date().toISOString()).run();
    const redirect = new URL("https://accounts.google.com/o/oauth2/v2/auth");
    redirect.search = new URLSearchParams({ client_id: env.GOOGLE_CLIENT_ID, redirect_uri: url.origin + "/api/auth/google/callback", response_type: "code", scope: "openid email", state, prompt: "select_account" }).toString();
    return isScript ? json({ redirect: redirect.toString() }) : new Response(null, { status: 302, headers: { Location: redirect.toString() } });
  }

  if (pathname === "/api/auth/google/callback" && request.method === "GET") {
    const code = url.searchParams.get("code"), state = url.searchParams.get("state") || "";
    if (!authReady(env)) return json({ error: "auth_not_connected" }, 503);
    if (!code || !state) return page("/", "signin_cancelled");
    const row = await db.prepare("SELECT back FROM oauth_states WHERE state = ?").bind(state).first();
    await db.prepare("DELETE FROM oauth_states WHERE state = ? OR created_at < ?").bind(state, new Date(Date.now() - 600_000).toISOString()).run();
    if (!row) return page("/", "signin_state_expired");
    const token = await fetch("https://oauth2.googleapis.com/token", { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, body: new URLSearchParams({ code, client_id: env.GOOGLE_CLIENT_ID, client_secret: env.GOOGLE_CLIENT_SECRET, redirect_uri: url.origin + "/api/auth/google/callback", grant_type: "authorization_code" }) }).then((r) => r.json()).catch(() => ({}));
    if (!token.id_token) return page(row.back, "signin_failed");
    const claims = JSON.parse(atob(token.id_token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/")));
    const email = String(claims.email || "").toLowerCase();
    if (!email) return page(row.back, "signin_failed");
    const accountId = "acc_" + (await sha256Hex(email)).slice(0, 24);
    await db.prepare("INSERT OR IGNORE INTO accounts (account_id, email, created_at) VALUES (?, ?, ?)").bind(accountId, email, new Date().toISOString()).run();
    await db.prepare("INSERT OR IGNORE INTO plans (account_id, tier, renews_at) VALUES (?, 'free', NULL)").bind(accountId).run();
    const sessionToken = id("ses") + id("ses");
    const expires = new Date(Date.now() + 30 * 86400_000).toISOString();
    await db.batch([
      db.prepare("DELETE FROM sessions WHERE expires_at < ?").bind(new Date().toISOString()),
      db.prepare("INSERT INTO sessions (token_hash, account_id, expires_at) VALUES (?, ?, ?)").bind(await sha256Hex(sessionToken), accountId, expires),
    ]);
    return new Response(null, { status: 302, headers: { Location: row.back, "Set-Cookie": `sb_session=${sessionToken}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=2592000` } });
  }

  if (pathname === "/api/auth/me" && request.method === "GET") {
    const s = await session(request, env);
    if (!s) return json({ signed_in: false, email: null, plan: "free", pass_credits: 0, remaining: 0 });
    const acc = await db.prepare("SELECT email FROM accounts WHERE account_id = ?").bind(s.accountId).first().catch(() => null);
    const a = await allowance(env, s);
    return json({
      signed_in: true,
      email: acc?.email || null,
      plan: a.pro ? (s.tier === "pro-annual" ? "pro_annual" : "pro_monthly") : a.passCredits > 0 ? "room_pass" : "free",
      pass_credits: a.passCredits,
      remaining: a.remaining,
    });
  }

  if (pathname === "/api/auth/logout" && request.method === "POST") {
    const token = cookieOf(request, "sb_session");
    if (token) await db.prepare("DELETE FROM sessions WHERE token_hash = ?").bind(await sha256Hex(token)).run();
    return new Response(JSON.stringify({ ok: true }), { status: 200, headers: { "content-type": "application/json", "Set-Cookie": "sb_session=; Path=/; Max-Age=0; Secure; SameSite=Lax" } });
  }

  if (pathname === "/api/results/week" && request.method === "GET") {
    try {
      const cutoff = new Date(Date.now() - 7 * 86400000).toISOString();
      const row = await db.prepare("SELECT COUNT(*) AS completed FROM shipsite_events WHERE name = 'task_complete' AND occurred_at >= ? AND COALESCE(json_extract(props,'$.test'),0) = 0").bind(cutoff).first();
      if (!Number.isSafeInteger(row?.completed)) throw new Error();
      return json({ completed: row.completed });
    } catch { return json({ error: "count_unavailable" }, 503); }
  }

  if (pathname === "/api/analyze" && request.method === "POST") {
    const s = await session(request, env);
    if (!s) return json({ error: "unauthorized" }, 401);
    if (await limited(db, "ip:analyze:" + ip, 6, 60_000) || await limited(db, "acc:analyze:" + s.accountId, 6, 60_000)) return json({ error: "rate_limited" }, 429);
    const photo = await readPhoto(request);
    if (photo.error) return json({ error: photo.error[0] }, photo.error[1]);
    if (!photo.consent) return json({ error: "consent_required" }, 400);
    if (!env.LLM_API_KEY) return json({ error: "api_key_missing" }, 503);
    const a = await allowance(env, s);
    if (a.remaining <= 0) return json({ error: "allowance_exceeded", remaining: a.remaining, renews_at: a.renewsAt }, 429);
    const key = request.headers.get("Idempotency-Key");
    if (key) {
      const hit = await db.prepare("SELECT answer FROM analyze_results WHERE account_id = ? AND idem = ? AND created_at > ?").bind(s.accountId, "gemini:" + key.slice(0, 64), new Date(Date.now() - 600_000).toISOString()).first();
      if (hit) return json({ ...JSON.parse(hit.answer), remaining: a.remaining });
    }
    const prompt = `Review this room photo. Goal: ${photo.goal}. Constraint: ${photo.constraint}. ${photo.extra ? "Visitor question: " + photo.extra : ""} Return only a JSON object with keys keep, move, measure and buy. Write each value in English, in one to three actionable sentences. Do not include brands or links.`;
    const visionModel = env.LLM_MODEL || "gemini-2.5-flash";
    const upstream = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${visionModel}:generateContent?key=${encodeURIComponent(env.LLM_API_KEY)}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }, { inline_data: { mime_type: photo.mime, data: photo.b64 } }] }],
        generationConfig: { responseMimeType: "application/json" },
      }),
    });
    if (!upstream.ok) { console.error("vision_error", upstream.status); return json({ error: "vision_error" }, 502); }
    const out = await upstream.json().catch(() => ({}));
    const text = out?.candidates?.[0]?.content?.parts?.map((p) => p.text || "").join("") || "";
    const m = text.match(/\{[\s\S]*\}/);
    const answer = m ? JSON.parse(m[0]) : {};
    if (!answer || typeof answer !== "object" || !answer.keep) { console.error("vision_error shape"); return json({ error: "vision_error" }, 502); }
    for (const k of ["keep", "move", "measure", "buy"]) answer[k] = String(answer[k] ?? "").slice(0, 1200);
    await consumePaidCredit(db, s.accountId, a);
    if (key) {
      await db.prepare("INSERT INTO analyze_results (account_id, idem, answer, created_at) VALUES (?, ?, ?, ?)").bind(s.accountId, "gemini:" + key.slice(0, 64), JSON.stringify(answer), new Date().toISOString()).run();
    }
    const after = await allowance(env, s);
    const lines = [`Keep: ${answer.keep}`, `Move: ${answer.move}`, `Measure: ${answer.measure}`, `Add: ${answer.buy}`];
    return json({ ...answer, text: lines.join("\n"), remaining: after.remaining, pass_credits: after.passCredits });
  }

  if (pathname === "/api/redesign" && request.method === "POST") {
    const s = await session(request, env);
    let paidAllowance = null;
    let usingFreePreview = false;

    if (s) {
      if (await limited(db, "acc:redesign:" + s.accountId, 6, 60_000)) return json({ error: "rate_limited" }, 429);
      paidAllowance = await allowance(env, s);
      if (paidAllowance.remaining <= 0) {
        if (await limited(db, "ip:redesign:day:" + ip, 2, 86_400_000)) {
          return json({ error: "allowance_exceeded", remaining: 0, pass_credits: 0, renews_at: paidAllowance.renewsAt }, 429);
        }
        usingFreePreview = true;
      }
    } else {
      if (await limited(db, "ip:redesign:day:" + ip, 2, 86_400_000)) {
        return json({ error: "free_limit_reached" }, 429);
      }
      usingFreePreview = true;
    }

    const form = await request.formData().catch(() => null);
    if (!form) return json({ error: "photo_invalid" }, 400);
    const f = form.get("photo");
    if (!(f instanceof File) || f.size < 100 || f.size > 8 * 1024 * 1024) return json({ error: "photo_invalid" }, 400);
    const { b64, mime } = await fileToBase64(f);

    if (!env.LLM_API_KEY) return json({ error: "api_key_missing" }, 503);

    const mode = String(form.get("mode") || "rearrange").slice(0, 32);
    const style = String(form.get("style") || "warm-minimal").slice(0, 48);
    const budget = String(form.get("budget") || "500").slice(0, 32);
    const keepSofa = form.get("keep_sofa") !== "false";
    const rental = form.get("rental") === "true";
    const extra = String(form.get("prompt") || "").slice(0, 300);

    // Optional brush inpainting mask PNG
    let maskB64 = null;
    const maskFile = form.get("mask");
    if (maskFile instanceof File && maskFile.size > 50 && maskFile.size <= 4 * 1024 * 1024) {
      maskB64 = (await fileToBase64(maskFile)).b64;
    }

    // Optional reference product photo ("Try a Product in My Room")
    let productImg = null;
    const productFile = form.get("product_photo");
    if (productFile instanceof File && productFile.size > 50 && productFile.size <= 6 * 1024 * 1024) {
      productImg = await fileToBase64(productFile);
    }

    const modeRule =
      mode === "stage"
        ? `Virtually stage this empty or sparsely furnished room in a realistic ${style} aesthetic. Keep every wall, window, floor plank, door frame, ceiling fixture, and camera angle strictly identical while adding proportionate, lived-in furniture with clear walkways.`
        : mode === "product" && productImg
          ? "Naturally place the furniture or decor item shown in the second reference product photo into this exact room photo, replacing any conflicting old piece in that spot. Match the room's exact lighting, perspective, scale, and shadows while keeping walls, flooring, and other furniture unchanged."
          : mode === "declutter"
            ? "Remove clutter, boxes, loose cables, messy papers, and small stray items while keeping major furniture and exact room architecture identical."
            : mode === "mask" && maskB64
              ? "Edit ONLY the white highlighted region in the accompanying mask image. Keep all unmasked areas strictly pixel-identical to the original photo."
              : mode === "rearrange"
                ? "Rearrange the existing furniture to open walkways and improve flow while keeping walls, windows, doors, and flooring strictly identical."
                : `Restyle this exact room into a cohesive ${style} interior while strictly keeping the walls, windows, ceiling, and camera angle unchanged.`;

    const rules = [
      modeRule,
      keepSofa && mode !== "mask" && mode !== "stage" && mode !== "product"
        ? "Keep the main existing sofa / largest seating piece recognizable."
        : "",
      rental ? "Renter-friendly changes only: no drilling, no permanent renovations." : "",
      budget === "0" && mode !== "stage" && mode !== "product"
        ? "Zero-cost rearrangement only."
        : `Target soft-furnishing budget tier: ${budget}.`,
      extra ? `Visitor request: ${extra}` : "",
    ].filter(Boolean).join(" ");

    const visionModel = env.LLM_MODEL || "gemini-2.5-flash";
    const imageModel = env.IMAGE_MODEL || "gemini-2.5-flash-image";
    const keyParam = encodeURIComponent(env.LLM_API_KEY);

    const critiquePrompt = `Review this real room photo as an interior layout specialist. ${rules} Return ONLY valid JSON with keys "furniture" (array of 3-8 visible furniture names), "keep", "move", "measure", "buy" (each 1-2 actionable English sentences referring to this exact photo), and "shortlist" (array of 2-4 objects { "item", "size", "estBudget", "reason" }).`;

    const visionParts = [
      { text: critiquePrompt },
      { inline_data: { mime_type: mime, data: b64 } },
    ];
    if (productImg) visionParts.push({ inline_data: { mime_type: productImg.mime, data: productImg.b64 } });

    const imgParts = [
      { text: `Edit this real room photo realistically. ${rules} Maintain natural shadows, realistic proportions, and exact perspective.` },
      { inline_data: { mime_type: mime, data: b64 } },
    ];
    if (productImg) imgParts.push({ inline_data: { mime_type: productImg.mime, data: productImg.b64 } });
    if (maskB64) imgParts.push({ inline_data: { mime_type: "image/png", data: maskB64 } });

    const [visionRes, imageRes] = await Promise.all([
      fetch(`https://generativelanguage.googleapis.com/v1beta/models/${visionModel}:generateContent?key=${keyParam}`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          contents: [{ parts: visionParts }],
          generationConfig: { responseMimeType: "application/json" },
        }),
      }),
      fetch(`https://generativelanguage.googleapis.com/v1beta/models/${imageModel}:generateContent?key=${keyParam}`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          contents: [{ parts: imgParts }],
          generationConfig: { responseModalities: ["IMAGE", "TEXT"] },
        }),
      }),
    ]);

    let critique = {};
    if (visionRes.ok) {
      const vJson = await visionRes.json().catch(() => ({}));
      const rawText = vJson?.candidates?.[0]?.content?.parts?.map((p) => p.text || "").join("") || "";
      const match = rawText.match(/\{[\s\S]*\}/);
      if (match) {
        try { critique = JSON.parse(match[0]); } catch { critique = {}; }
      }
    }

    let imageUrl = null;
    if (imageRes.ok) {
      const iJson = await imageRes.json().catch(() => ({}));
      const parts = iJson?.candidates?.[0]?.content?.parts || [];
      for (const part of parts) {
        const inline = part.inlineData || part.inline_data;
        if (inline?.data) {
          imageUrl = `data:${inline.mimeType || inline.mime_type || "image/png"};base64,${inline.data}`;
          break;
        }
      }
    }

    if (!imageUrl && !critique.keep) return json({ error: "vision_error" }, 502);

    let afterAllowance = null;
    if (s && paidAllowance && !usingFreePreview) {
      await consumePaidCredit(db, s.accountId, paidAllowance);
      afterAllowance = await allowance(env, s);
    }

    return json({
      image_url: imageUrl,
      furniture: Array.isArray(critique.furniture) ? critique.furniture.slice(0, 10).map(String) : [],
      shortlist: Array.isArray(critique.shortlist) ? critique.shortlist.slice(0, 4) : [],
      keep: String(critique.keep || "").slice(0, 1200),
      move: String(critique.move || "").slice(0, 1200),
      measure: String(critique.measure || "").slice(0, 1200),
      buy: String(critique.buy || "").slice(0, 1200),
      ...(afterAllowance ? { remaining: afterAllowance.remaining, pass_credits: afterAllowance.passCredits } : {}),
    });
  }

  if (pathname === "/api/pay/plan" && request.method === "GET") {
    const s = await session(request, env);
    if (!s) return json({ tier: "free", monthly_allowance: 0, used: 0, pass_credits: 0, remaining: 0, renews_at: null });
    const a = await allowance(env, s);
    return json({
      tier: a.pro ? (s.tier === "pro-annual" ? "pro_annual" : "pro_monthly") : a.passCredits > 0 ? "room_pass" : "free",
      monthly_allowance: a.cap,
      used: a.used,
      pass_credits: a.passCredits,
      remaining: a.remaining,
      renews_at: s.renewsAt,
    });
  }

  if (pathname === "/api/pay/checkout" && request.method === "GET") {
    const plan = url.searchParams.get("plan") || "room-pass";
    const priceMap = {
      "room-pass": { price: env.STRIPE_PRICE_PASS, mode: "payment", credits: 30 },
      pro: { price: env.STRIPE_PRICE_PRO_MONTHLY, mode: "subscription", credits: 0 },
      "pro-annual": { price: env.STRIPE_PRICE_PRO_ANNUAL, mode: "subscription", credits: 0 },
    };
    const chosen = priceMap[plan] || priceMap["room-pass"];
    if (!env.STRIPE_SECRET_KEY || !chosen.price) {
      return isScript
        ? json({ error: "checkout_not_configured", plan }, 503)
        : page("/contact/", `checkout_pending_${plan}`);
    }
    const s = await session(request, env);
    const acc = s ? await db.prepare("SELECT email FROM accounts WHERE account_id = ?").bind(s.accountId).first().catch(() => null) : null;
    const body = new URLSearchParams({
      mode: chosen.mode,
      "line_items[0][price]": chosen.price,
      "line_items[0][quantity]": "1",
      success_url: `${url.origin}/api/pay/return?status=success&plan=${encodeURIComponent(plan)}`,
      cancel_url: `${url.origin}/pricing/?notice=checkout_cancelled`,
      allow_promotion_codes: "true",
      "metadata[plan]": plan,
      "metadata[credits]": String(chosen.credits),
    });
    if (chosen.mode === "payment") body.set("customer_creation", "always");
    if (s) {
      body.set("client_reference_id", s.accountId);
      body.set("metadata[account_id]", s.accountId);
    }
    if (acc?.email) body.set("customer_email", acc.email);

    const stripeRes = await fetch("https://api.stripe.com/v1/checkout/sessions", {
      method: "POST",
      headers: {
        authorization: `Bearer ${env.STRIPE_SECRET_KEY}`,
        "content-type": "application/x-www-form-urlencoded",
      },
      body,
    });
    const sessionData = await stripeRes.json().catch(() => ({}));
    if (!stripeRes.ok || !sessionData.url) {
      return isScript ? json({ error: "checkout_failed" }, 502) : page("/pricing/", "checkout_failed");
    }
    return isScript ? json({ url: sessionData.url }) : new Response(null, { status: 302, headers: { Location: sessionData.url } });
  }

  if (pathname === "/api/pay/webhook" && request.method === "POST") {
    if (!env.STRIPE_WEBHOOK_SECRET) return json({ error: "webhook_not_configured" }, 503);
    const rawBody = await request.text();
    const sig = request.headers.get("stripe-signature") || "";
    const valid = await verifyStripeSignature(rawBody, sig, env.STRIPE_WEBHOOK_SECRET);
    if (!valid) return json({ error: "invalid_signature" }, 400);

    let event;
    try { event = JSON.parse(rawBody); } catch { return json({ error: "invalid_json" }, 400); }
    const eventId = String(event?.id || "");
    const eventType = String(event?.type || "");
    const obj = event?.data?.object;
    if (!eventId || !eventType || !obj) return json({ error: "invalid_event" }, 400);

    await ensureBillingTables(db);
    const nowIso = new Date().toISOString();
    const dup = await db.prepare("SELECT event_id FROM stripe_events WHERE event_id = ?").bind(eventId).first().catch(() => null);
    if (dup) return json({ received: true, duplicate: true });
    await db.prepare("INSERT OR IGNORE INTO stripe_events (event_id, event_type, received_at) VALUES (?, ?, ?)").bind(eventId, eventType, nowIso).run();

    if (eventType === "checkout.session.completed") {
      const email = String(obj.customer_details?.email || obj.customer_email || "").trim().toLowerCase();
      const explicitAccountId = String(obj.client_reference_id || obj.metadata?.account_id || "").trim();
      const accountId = explicitAccountId || (email ? "acc_" + (await sha256Hex(email)).slice(0, 24) : "");
      if (accountId) {
        const plan = String(obj.metadata?.plan || (obj.mode === "payment" ? "room-pass" : "pro"));
        const customerId = String(obj.customer || "").trim();
        await db.prepare("INSERT OR IGNORE INTO accounts (account_id, email, created_at) VALUES (?, ?, ?)").bind(accountId, email || "", nowIso).run();
        await db.prepare("INSERT OR IGNORE INTO plans (account_id, tier, renews_at) VALUES (?, 'free', NULL)").bind(accountId).run();
        if (customerId) {
          await db.prepare("INSERT INTO stripe_customers (account_id, stripe_customer_id, email, updated_at) VALUES (?, ?, ?, ?) ON CONFLICT(account_id) DO UPDATE SET stripe_customer_id = excluded.stripe_customer_id, email = COALESCE(NULLIF(excluded.email, ''), stripe_customers.email), updated_at = excluded.updated_at")
            .bind(accountId, customerId, email || null, nowIso).run();
        }
        await db.prepare("INSERT OR IGNORE INTO orders (id, account_id, plan, status, created_at) VALUES (?, ?, ?, 'paid', ?)")
          .bind(String(obj.id || id("ord_")), accountId, plan, nowIso).run();

        if (obj.mode === "payment" || plan === "room-pass") {
          const addCredits = Math.max(1, Number(obj.metadata?.credits || 30));
          await db.prepare("INSERT INTO pass_credits (account_id, balance, updated_at) VALUES (?, ?, ?) ON CONFLICT(account_id) DO UPDATE SET balance = balance + excluded.balance, updated_at = excluded.updated_at")
            .bind(accountId, addCredits, nowIso).run();
        } else {
          const tier = plan === "pro-annual" ? "pro-annual" : "pro";
          const renewDate = new Date();
          if (tier === "pro-annual") renewDate.setFullYear(renewDate.getFullYear() + 1);
          else renewDate.setMonth(renewDate.getMonth() + 1);
          await db.prepare("INSERT INTO plans (account_id, tier, renews_at) VALUES (?, ?, ?) ON CONFLICT(account_id) DO UPDATE SET tier = excluded.tier, renews_at = excluded.renews_at")
            .bind(accountId, tier, renewDate.toISOString()).run();
        }
      }
    } else if (eventType === "customer.subscription.updated" || eventType === "customer.subscription.deleted") {
      const customerId = String(obj.customer || "").trim();
      if (customerId) {
        const mapRow = await db.prepare("SELECT account_id FROM stripe_customers WHERE stripe_customer_id = ?").bind(customerId).first().catch(() => null);
        if (mapRow?.account_id) {
          const active = eventType !== "customer.subscription.deleted" && (obj.status === "active" || obj.status === "trialing");
          const priceId = obj.items?.data?.[0]?.price?.id || "";
          const tier = !active ? "free" : priceId && priceId === env.STRIPE_PRICE_PRO_ANNUAL ? "pro-annual" : "pro";
          const renewsAt = active && obj.current_period_end ? new Date(obj.current_period_end * 1000).toISOString() : null;
          await db.prepare("INSERT INTO plans (account_id, tier, renews_at) VALUES (?, ?, ?) ON CONFLICT(account_id) DO UPDATE SET tier = excluded.tier, renews_at = excluded.renews_at")
            .bind(mapRow.account_id, tier, renewsAt).run();
        }
      }
    }

    return json({ received: true });
  }

  if (pathname === "/api/pay/return" && request.method === "GET") {
    const status = url.searchParams.get("status") === "success" ? "checkout_success" : "checkout_returned";
    return page("/pricing/", status);
  }

  if (pathname === "/api/pay/portal" && request.method === "GET") {
    if (!env.STRIPE_SECRET_KEY) return page("/pricing/", "portal_not_configured");
    const s = await session(request, env);
    if (!s) return page("/pricing/", "signin_required");
    await ensureBillingTables(db);
    const mapRow = await db.prepare("SELECT stripe_customer_id FROM stripe_customers WHERE account_id = ?").bind(s.accountId).first().catch(() => null);
    if (!mapRow?.stripe_customer_id) return page("/pricing/", "no_billing_profile");
    const portalRes = await fetch("https://api.stripe.com/v1/billing_portal/sessions", {
      method: "POST",
      headers: {
        authorization: `Bearer ${env.STRIPE_SECRET_KEY}`,
        "content-type": "application/x-www-form-urlencoded",
      },
      body: new URLSearchParams({
        customer: mapRow.stripe_customer_id,
        return_url: `${url.origin}/pricing/`,
      }),
    });
    const portalData = await portalRes.json().catch(() => ({}));
    if (!portalRes.ok || !portalData.url) return page("/pricing/", "portal_failed");
    return new Response(null, { status: 302, headers: { Location: portalData.url } });
  }

  if (pathname === "/api/_site/contact" && request.method === "POST") {
    if (await limited(db, "ip:contact:" + ip, 5, 3_600_000)) return json({ error: "rate_limited" }, 429);
    const body = await readJson(request);
    const email = String(body?.email || "").trim(), message = String(body?.message || "").trim();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) || message.length < 2 || message.length > 5000) return json({ error: "invalid" }, 400);
    await db.prepare("INSERT INTO shipsite_contact_messages (id, path, payload, created_at) VALUES (?, ?, ?, ?)").bind(id("msg"), String(body.page || "/contact/").slice(0, 200), JSON.stringify({ name: String(body.name || "").slice(0, 200), email, message }), new Date().toISOString()).run();
    return json({ ok: true });
  }

  return json({ error: "not_found" }, 404);
}

const isApiPath = (p) => p.startsWith("/api/");

export { handleApi };

// Preserve the production Worker's public alias, not arbitrary workers.dev hosts.
const productionWorkerHost = "shipsite-site-prj-c51b3307-64c-roombloom.ksagold.workers.dev";

export function publicHostRedirect(request, env) {
  if (env.SHIPSITE_ENVIRONMENT !== "production" || !["GET", "HEAD"].includes(request.method)) return null;
  const url = new URL(request.url);
  let site;
  try { site = new URL(env.NEXT_PUBLIC_SITE_URL); } catch { return null; }
  if (site.protocol !== "https:" || site.port || site.pathname !== "/" || site.username || site.password || site.search || site.hash ||
      url.port || url.protocol !== "https:" || !site.hostname.includes(".") ||
      /(?:^|\.)(?:workers\.dev|pages\.dev|shipsite-preview\.dev|localhost)$/.test(site.hostname)) return null;
  const twin = site.hostname.startsWith("www.") ? site.hostname.slice(4) : "www." + site.hostname;
  if ((url.hostname !== twin && url.hostname !== productionWorkerHost) ||
      !/^\/(?:[a-z0-9-]+\/)*[a-z0-9-]*$|^\/(?:robots\.txt|sitemap\.xml)$/i.test(url.pathname) ||
      /\/(?:api|auth|oauth|callback|login|logout|sign-?in|sign-?up|account|billing|checkout|pay|payment|webhook|admin)(?:\/|$)/i.test(url.pathname) ||
      [...url.searchParams.keys()].some(key => /^(code|token|state|session_id)$/i.test(key))) return null;
  url.hostname = site.hostname;
  return url.href;
}

async function retainedStyle(request, response, env, ctx) {
  const url = new URL(request.url);
  if (env.SHIPSITE_ENVIRONMENT !== "production" || request.method !== "GET" || url.search ||
      request.headers.has("Authorization") || request.headers.has("Range") ||
      !/^\/(?:_next\/static\/(?:chunks|css)|__shipsite\/static)\/(?:recipe\.)?[a-z0-9_-]{8,}\.css$/i.test(url.pathname)) return response;
  try {
    const cache = globalThis.caches?.default;
    if (!cache) return response;
    const publicCss = res => res?.status === 200 && /^text\/css(?:\s*;|$)/i.test(res.headers.get("Content-Type")) &&
      !res.headers.has("Set-Cookie") && !/private|no-store/i.test(res.headers.get("Cache-Control"));
    if (response.status === 404) {
      const old = await cache.match(url.href);
      if (publicCss(old) && old.headers.get("X-Shipsite-Style") === "1") return old;
    } else if (ctx?.waitUntil && publicCss(response)) {
      const copy = new Response(response.clone().body, { headers: {
        "Content-Type": "text/css; charset=utf-8", "Cache-Control": "public, max-age=2592000, immutable", "X-Shipsite-Style": "1",
      } });
      ctx.waitUntil(cache.put(url.href, copy).catch(() => {}));
    }
  } catch { /* Cache availability never blocks asset delivery. */ }
  return response;
}

export default {
  async fetch(request, env, ctx) {
    const secureUrl = httpsRedirectFor(request.url);
    const apiUrl = new URL(request.url);
    if (isApiPath(apiUrl.pathname)) return handleApi(request, env, apiUrl);
    // Consolidate public aliases on the origin used by the sitemap.
    const canonical = publicHostRedirect(request, env);
    if (canonical) return Response.redirect(canonical, 301);
    if (secureUrl) return new Response(null, { status: httpsRedirectStatus(request.method), headers: { Location: secureUrl, "Cache-Control": "public, max-age=3600" } });
    const asset = await env.ASSETS.fetch(request);
    const response = await retainedStyle(request, asset, env, ctx);
    const headers = new Headers(response.headers);
    const cacheControl = cacheControlFor(new URL(request.url).pathname, response.status);
    if (cacheControl) headers.set("Cache-Control", cacheControl);
    // The assets layer answers a miss (404) with no Content-Type header at
    // all. Paired with the nosniff header this worker always sets, firefox
    // reports any such script/style miss as `blocked due to MIME type ("")
    // mismatch` — which reads like a serving bug and buried a propagation
    // 404 behind a MIME mystery (run_2873ca24-9c0-infra, 2026-08-12). A body
    // without a declared type is served as plain text, so the block message
    // names an honest type and the 404 stays diagnosable as a 404.
    if (!headers.has("Content-Type")) headers.set("Content-Type", "text/plain; charset=utf-8");
    const preview = env.SHIPSITE_ENVIRONMENT === "preview";
    headers.set("Content-Security-Policy", `base-uri 'self'; object-src 'none'; frame-src 'self' https://www.youtube-nocookie.com; frame-ancestors ${preview ? "https://shipsite.ai https://www.shipsite.ai" : "'none'"}; form-action 'self' https://accounts.google.com https://connect.stripe.com`);
    headers.set("Strict-Transport-Security", "max-age=31536000; includeSubDomains; preload");
    headers.set("X-Content-Type-Options", "nosniff");
    if (!preview) headers.set("X-Frame-Options", "DENY");
    else headers.delete("X-Frame-Options");
    headers.set("Referrer-Policy", referrerPolicyFor(request.url));
    headers.set("Permissions-Policy", "camera=(), microphone=(self), geolocation=()");
    if (env.CF_VERSION_METADATA?.id) headers.set("X-Shipsite-Worker-Version", env.CF_VERSION_METADATA.id);
    const enforceScriptSrc = String(env.CSP_SCRIPT_SRC ?? "").toLowerCase() === "enforce";
    if (enforceScriptSrc && (headers.get("Content-Type") ?? "").toLowerCase().includes("text/html")) {
      const manifest = await loadCspManifest(env, request.url);
      // Unknown paths serve the exported 404 page, so its hashes are the
      // right ones for every 404 response regardless of the requested path.
      const routeKey = response.status === 404 ? "/404" : cspRouteKey(new URL(request.url).pathname);
      const hashes = manifest?.routes?.[routeKey];
      if (Array.isArray(hashes)) {
        const hosts = Array.isArray(manifest.hosts) ? manifest.hosts : [];
        const scriptSrc = ["script-src 'self' 'wasm-unsafe-eval' blob:", ...hosts, ...hashes.map((hash) => `'${hash}'`)].join(" ");
        headers.set("Content-Security-Policy", `${headers.get("Content-Security-Policy")}; ${scriptSrc}; worker-src 'self' blob:`);
      } else if (manifest) {
        console.warn(`csp-route-unmapped:${routeKey} — withholding script-src (fail-open)`);
      }
    }
    const status = permanentRedirectStatus(response.status);
    return new Response(response.body, { status, statusText: status === response.status ? response.statusText : "Permanent Redirect", headers });
  },
};
