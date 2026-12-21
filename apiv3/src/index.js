// Rowdy APIv3 — Cloudflare Worker gateway.
// Owner: Jayden Imel. Worker "apiv3":
//   https://apiv3.areturns13.workers.dev
// Routes:
//   GET  /health        gateway health + APIv2 upstream status
//   GET  /api/health    API through gateway -> APIv2 /health
//   POST /api/chat      API through gateway -> APIv2 /chat
//   GET  /site/         website through gateway -> Rowdy-Website Pages
//   *    /chat, /cards, /deck, /draw  proxied to APIv2 (source APIv3)
// If APIv2 is not deployed yet, proxied routes return 502 so apps can
// fall back to APIv2 directly, then to a labeled local reply.

const VERSION = '3.1.0';
const DEFAULT_UPSTREAM = 'https://apiv2.areturns13.workers.dev';
const DEFAULT_WEBSITE = 'https://rowdy-ai-hq.github.io/Rowdy-Website';
const CORS = {
  'access-control-allow-origin': '*',
  'access-control-allow-methods': 'GET, POST, OPTIONS',
  'access-control-allow-headers': 'content-type, accept, x-rowdy-user-id'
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

export function websiteBase(env) {
  return String((env && env.WEBSITE_BASE_URL) || DEFAULT_WEBSITE).replace(/\/$/, '');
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

async function proxyApi(request, env, doFetch, apiPath, search) {
  const target = upstreamBase(env) + apiPath + (search || '');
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
    if ((apiPath === '/chat') && body.reply) body.source = 'APIv3';
  }
  return json(body, upstreamResponse.status);
}

export default {
  async fetch(request, env, ctx, fetchImpl) {
    const e = env || {}; const doFetch = fetchImpl || ((url, init) => (e.APIV2 && String(url).startsWith(upstreamBase(e))) ? e.APIV2.fetch(url, init) : (e.WEBSITE && websiteBase(e).includes('workers.dev') && String(url).startsWith(websiteBase(e))) ? e.WEBSITE.fetch(String(url).replace(websiteBase(e), 'https://rowdy-website'), init) : fetch(url, init));
    /* env declared above for service binding */
    const url = new URL(request.url);
    const path = url.pathname.replace(/\/$/, '') || '/';
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
    if (path === '/') {
      return json({ ok: true, service: 'Rowdy APIv3 gateway', version: VERSION, owner: 'Jayden Imel', upstream: upstreamBase(e), website: websiteBase(e), routes: ['/health', '/api/health', '/api/chat', '/site/', '/chat', '/cards'] });
    }
    if (path === '/version') return json({ ok: true, service: 'Rowdy APIv3 gateway', version: VERSION, upstream: upstreamBase(e) });
    if (path === '/health') {
      const upstream = await upstreamHealth(e, doFetch);
      return json({
        ok: true,
        status: upstream.ok ? 'healthy' : 'gateway_up_but_upstream_unhealthy',
        service: 'Rowdy APIv3 gateway',
        version: VERSION,
        upstream: { baseUrl: upstreamBase(e), ok: upstream.ok, status: upstream.status },
        time: new Date().toISOString()
      });
    }
    // Website through gateway: /site/* -> Rowdy-Website on Pages.
    if (path === '/site' || url.pathname.startsWith('/site/')) {
      const sitePath = (url.pathname.replace(/^\/site/, '') || '/').replace(/^\/$/, '/index.html');
      try {
        const siteResponse = await doFetch(websiteBase(e) + sitePath + url.search, {
          method: request.method,
          headers: { accept: request.headers.get('accept') || '*/*' }
        });
        const headers = new Headers(siteResponse.headers);
        headers.set('x-rowdy-gateway', 'APIv3');
        return new Response(siteResponse.body, { status: siteResponse.status, headers });
      } catch {
        return json({ ok: false, error: 'gateway_website_unavailable', website: websiteBase(e), hint: 'Deploy Rowdy-Website to Pages first. See docs/DEPLOY.md.' }, 502);
      }
    }
    // API through gateway: /api/* -> APIv2 /*
    if (path === '/api' || url.pathname.startsWith('/api/')) {
      const apiPath = url.pathname.replace(/^\/api/, '') || '/';
      return proxyApi(request, e, doFetch, apiPath, url.search);
    }
    return proxyApi(request, e, doFetch, url.pathname, url.search);
  }
};
