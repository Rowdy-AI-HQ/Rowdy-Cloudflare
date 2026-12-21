// APIv30 — Rowdy runner as a Cloudflare Worker with Cron Triggers.
// Mirrors palmyflask/APIv30 jobs (health, gateway, version, cards,
// chat, all) against the deployed APIv2/APIv3/usage workers.
// Intended URL: https://apiv30.areturns13.workers.dev
// Cron schedule is in apiv30/wrangler.toml ([triggers] crons).

const TARGETS = [
  { job: 'health', url: 'https://apiv2.areturns13.workers.dev/health' },
  { job: 'gateway', url: 'https://apiv3.areturns13.workers.dev/health' },
  { job: 'version', url: 'https://apiv2.areturns13.workers.dev/version' },
  { job: 'cards', url: 'https://apiv2.areturns13.workers.dev/cards?suit=spades' },
  { job: 'usage', url: 'https://rowdy-usage.areturns13.workers.dev/health' }
];

async function runJob(target, fetchImpl) {
  const started = Date.now();
  try {
    const res = await fetchImpl(target.url, { headers: { accept: 'application/json' } });
    const body = await res.json().catch(() => ({}));
    return { job: target.job, url: target.url, ok: res.ok && body.ok !== false, status: res.status, ms: Date.now() - started };
  } catch (error) {
    return { job: target.job, url: target.url, ok: false, status: 0, ms: Date.now() - started, error: String(error && error.message || error) };
  }
}

export async function runAll(fetchImpl) {
  const doFetch = fetchImpl || fetch;
  const results = [];
  for (const target of TARGETS) results.push(await runJob(target, doFetch));
  // Chat smoke test through the APIv3 gateway.
  const started = Date.now();
  try {
    const res = await doFetch('https://apiv3.areturns13.workers.dev/chat', {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ message: 'health check' })
    });
    const body = await res.json().catch(() => ({}));
    results.push({ job: 'chat', url: 'https://apiv3.areturns13.workers.dev/chat', ok: res.ok && Boolean(body.reply), status: res.status, ms: Date.now() - started });
  } catch (error) {
    results.push({ job: 'chat', ok: false, status: 0, ms: Date.now() - started, error: String(error && error.message || error) });
  }
  return { ok: results.every((r) => r.ok), service: 'APIv30 runner', time: new Date().toISOString(), results };
}

function json(body, status) {
  return new Response(JSON.stringify(body), { status: status || 200, headers: { 'content-type': 'application/json', 'access-control-allow-origin': '*' } });
}

export default {
  async fetch(request, env, ctx, fetchImpl) {
    const url = new URL(request.url);
    const path = url.pathname.replace(/\/$/, '') || '/';
    if (path === '/health') return json({ ok: true, status: 'healthy', service: 'APIv30 runner', time: new Date().toISOString() });
    if (path === '/run' || path === '/jobs' || path === '/') {
      const report = await runAll(fetchImpl);
      return json(report, report.ok ? 200 : 502);
    }
    return json({ ok: false, error: 'not_found', path }, 404);
  },
  // Cron Trigger entry point (see wrangler.toml). Logs the report;
  // a failing job is visible in Workers Logs / observability.
  async scheduled(event, env, ctx) {
    const report = await runAll();
    console.log('APIv30 cron', event.cron, JSON.stringify(report));
    return report;
  }
};
