// Rowdy APIv3 — Cloudflare Worker gateway in front of APIv2.
// Owner: Jayden Imel. Deployed as worker "apiv3" so it answers at
// https://apiv3.areturns13.workers.dev  (see apiv3/wrangler.toml).
//
// Card-a-Rowt AI Mode calls APIv3 /chat first; this gateway proxies to
// APIv2 /chat and labels the response source: "APIv3". If APIv2 is not
// deployed yet, /health says so and proxied routes return 502, so the
// app can fall back to APIv2 directly, then to its labeled local reply.

const VERSION = '3.0.0';
const DEFAULT_UPSTREAM = 'https://apiv2.areturns13.workers.dev';
const CORS = {
  'access-control-allow-origin': '*',
  'access-control-allow-methods': 'GET, POST, OPTIONS',
  'access-control-allow-headers': 'content-type, accept'
};

function json(body, status) {
  return new Response(JSON.stringify(body), {
    status: status || 200,
    headers: { 'content-type': 'application/json; charset=utf-8', 'x-rowdy-gateway': 'APIv3', ...CORS }
  });
}

export function upstreamBase(env) {
  return String((env && env.APIV2_BASE_URL) || DEFAULT_UPSTREAM).replace(/\/$/, '');
}

async function upstreamHealth(env, fetchImpl) {
  try {
    const res = await fetchImpl(upstreamBase(env) + '/health', { headers: { accept: 'application/json' } });
    const body = await res.json().catch(() => ({}));
    return { ok: res.ok && body.ok !== false, status: res.status, body };
  } catch (error) {
    return { ok: false, status: 0, error: String(error && error.message || error) };
  }
}

export default {
  async fetch(request, env, ctx, fetchImpl) {
    const doFetch = fetchImpl || fetch;
    const url = new URL(request.url);
    const path = url.pathname.replace(/\/$/, '') || '/';
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
    if (path === '/') {
      return json({ ok: true, service: 'Rowdy APIv3 gateway', version: VERSION, owner: 'Jayden Imel', upstream: upstreamBase(env), routes: ['/health', '/version', '/cards', '/deck', '/draw', '/chat'] });
    }
    if (path === '/version') return json({ ok: true, service: 'Rowdy APIv3 gateway', version: VERSION, upstream: upstreamBase(env) });
    if (path === '/health') {
      const upstream = await upstreamHealth(env || {}, doFetch);
      return json({
        ok: true,
        status: upstream.ok ? 'healthy' : 'gateway_up_but_upstream_unhealthy',
        service: 'Rowdy APIv3 gateway',
        version: VERSION,
        upstream: { baseUrl: upstreamBase(env), ok: upstream.ok, status: upstream.status },
        time: new Date().toISOString()
      });
    }
    // Proxy everything else (/chat, /cards, /deck, /draw, ...) to APIv2.
    const target = upstreamBase(env) + url.pathname + url.search;
    let upstreamResponse;
    try {
      upstreamResponse = await doFetch(target, {
        method: request.method,
        headers: { 'content-type': request.headers.get('content-type') || 'application/json', accept: 'application/json' },
        body: request.method === 'GET' || request.method === 'HEAD' ? undefined : await request.text()
      });
    } catch {
      return json({ ok: false, error: 'gateway_upstream_unavailable', upstream: upstreamBase(env), hint: 'Deploy APIv2 first (apiv2/), then APIv3. See docs/DEPLOY.md.' }, 502);
    }
    const text = await upstreamResponse.text();
    let body;
    try { body = JSON.parse(text); } catch { body = { ok: upstreamResponse.ok, text }; }
    if (body && typeof body === 'object') {
      body.gateway = 'APIv3';
      if (path === '/chat' && body.reply) body.source = 'APIv3';
    }
    return json(body, upstreamResponse.status);
  }
};
