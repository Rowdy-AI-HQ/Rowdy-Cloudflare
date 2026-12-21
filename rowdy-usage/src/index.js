// rowdy-usage — weekly chat usage/limit Worker for Rowdy.
// Owner: Jayden Imel. Intended URL:
//   https://rowdy-usage.areturns13.workers.dev
//
// People can see what percent of their weekly chat they have used:
//   GET  /usage            -> { used, limit, percentUsed,
//                               percentRemaining, weekStart, resetAt, ... }
//   POST /chat/check       -> increments usage, returns updated percent
//   POST /chat             -> same as /chat/check (usage gate for a chat)
//   POST /usage/increment  -> alias of /chat/check
//   GET  /health
//
// Identity: a stable user/device ID from the `x-rowdy-user-id` header,
// `?userId=` query, or JSON body { userId } / { deviceId }. No
// passwords or API keys are involved or stored.
//
// Limit: env WEEKLY_CHAT_LIMIT (default 100 chats/week).
// Week: calendar week, Monday 00:00 America/Chicago to the next
// Monday 00:00 America/Chicago (env WEEK_TIMEZONE can override).
// At 100% used, new chats are blocked with HTTP 429 + resetAt and a
// message saying to wait until next week/reset for new chats.
//
// Persistence: Cloudflare KV binding USAGE_KV (see wrangler.toml and
// docs/DEPLOY.md for creating/binding it). Without the binding it
// falls back to in-memory storage, which is ONLY for tests/dev and is
// labeled storage: "memory" in responses.

const DEFAULT_LIMIT = 100;
const DEFAULT_TIME_ZONE = 'America/Chicago';
const memoryStore = new Map();

const CORS = {
  'access-control-allow-origin': '*',
  'access-control-allow-methods': 'GET, POST, OPTIONS',
  'access-control-allow-headers': 'content-type, accept, x-rowdy-user-id'
};

function json(body, status) {
  return new Response(JSON.stringify(body), {
    status: status || 200,
    headers: { 'content-type': 'application/json; charset=utf-8', ...CORS }
  });
}

function partsInTimeZone(date, timeZone) {
  const fmt = new Intl.DateTimeFormat('en-US', {
    timeZone, year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23'
  });
  const out = {};
  for (const part of fmt.formatToParts(date)) {
    if (part.type !== 'literal') out[part.type] = Number(part.value);
  }
  return out;
}

// UTC instant of midnight (00:00) on a calendar date in a time zone.
function zonedMidnightUtc(year, month, day, timeZone) {
  let guess = Date.UTC(year, month - 1, day);
  for (let i = 0; i < 3; i++) {
    const p = partsInTimeZone(new Date(guess), timeZone);
    const asUtc = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
    const offset = asUtc - guess;
    const next = Date.UTC(year, month - 1, day) - offset;
    if (next === guess) break;
    guess = next;
  }
  return new Date(guess);
}

export function weekWindow(now, timeZone) {
  const tz = timeZone || DEFAULT_TIME_ZONE;
  const date = now instanceof Date ? now : new Date(now || Date.now());
  const p = partsInTimeZone(date, tz);
  const calendar = new Date(Date.UTC(p.year, p.month - 1, p.day));
  const day = calendar.getUTCDay(); // 0 Sunday ... 6 Saturday
  const sinceMonday = (day + 6) % 7;
  const monday = new Date(calendar.getTime() - sinceMonday * 86400000);
  const nextMonday = new Date(monday.getTime() + 7 * 86400000);
  const weekStart = zonedMidnightUtc(monday.getUTCFullYear(), monday.getUTCMonth() + 1, monday.getUTCDate(), tz);
  const resetAt = zonedMidnightUtc(nextMonday.getUTCFullYear(), nextMonday.getUTCMonth() + 1, nextMonday.getUTCDate(), tz);
  const weekKey = monday.toISOString().slice(0, 10);
  return { weekStart, resetAt, weekKey, timeZone: tz };
}

export function usageSummary(used, limit, window) {
  const safeLimit = Math.max(1, Math.floor(limit) || DEFAULT_LIMIT);
  const safeUsed = Math.max(0, Math.floor(used) || 0);
  const percentUsed = Math.min(100, Math.round((safeUsed / safeLimit) * 1000) / 10);
  return {
    used: safeUsed,
    limit: safeLimit,
    remaining: Math.max(0, safeLimit - safeUsed),
    percentUsed,
    percentRemaining: Math.round((100 - percentUsed) * 10) / 10,
    weekStart: window.weekStart.toISOString(),
    resetAt: window.resetAt.toISOString(),
    timeZone: window.timeZone
  };
}

function limitFromEnv(env) {
  const value = Number(env && env.WEEKLY_CHAT_LIMIT);
  return Number.isFinite(value) && value > 0 ? Math.floor(value) : DEFAULT_LIMIT;
}

async function readUsed(env, key) {
  if (env && env.USAGE_KV) {
    const value = await env.USAGE_KV.get(key);
    return { used: Number(value) || 0, storage: 'kv' };
  }
  return { used: memoryStore.get(key) || 0, storage: 'memory' };
}

async function writeUsed(env, key, used, window) {
  if (env && env.USAGE_KV) {
    const ttl = Math.max(60, Math.floor((window.resetAt.getTime() - Date.now()) / 1000) + 86400);
    await env.USAGE_KV.put(key, String(used), { expirationTtl: ttl });
    return 'kv';
  }
  memoryStore.set(key, used);
  return 'memory';
}

async function userIdFrom(request, url) {
  const header = request.headers.get('x-rowdy-user-id');
  if (header) return header.trim();
  const query = url.searchParams.get('userId') || url.searchParams.get('deviceId');
  if (query) return query.trim();
  if (request.method === 'POST') {
    try {
      const body = await request.clone().json();
      return String(body.userId || body.deviceId || '').trim();
    } catch { return ''; }
  }
  return '';
}

export default {
  async fetch(request, env) {
    const e = env || {};
    const url = new URL(request.url);
    const path = url.pathname.replace(/\/$/, '') || '/';
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
    if (path === '/health') {
      return json({ ok: true, status: 'healthy', service: 'rowdy-usage', limit: limitFromEnv(e), timeZone: e.WEEK_TIMEZONE || DEFAULT_TIME_ZONE, storage: e.USAGE_KV ? 'kv' : 'memory', time: new Date().toISOString() });
    }
    if (path === '/') {
      return json({ ok: true, service: 'rowdy-usage', owner: 'Jayden Imel', routes: ['GET /usage', 'POST /chat/check', 'POST /chat', 'GET /health'], limit: limitFromEnv(e), week: 'Monday 00:00 ' + (e.WEEK_TIMEZONE || DEFAULT_TIME_ZONE) });
    }
    const isUsage = path === '/usage' && request.method === 'GET';
    const isCheck = (path === '/chat/check' || path === '/chat' || path === '/usage/increment') && request.method === 'POST';
    if (!isUsage && !isCheck) return json({ ok: false, error: 'not_found', path }, 404);

    const userId = await userIdFrom(request, url);
    if (!/^[A-Za-z0-9._-]{3,128}$/.test(userId)) {
      return json({ ok: false, error: 'user_id_required', message: 'Send a stable user/device ID via the x-rowdy-user-id header, ?userId=, or JSON { userId }.' }, 400);
    }
    const limit = limitFromEnv(e);
    const window = weekWindow(new Date(), e.WEEK_TIMEZONE || DEFAULT_TIME_ZONE);
    const key = 'usage:' + userId + ':' + window.weekKey;
    const { used, storage } = await readUsed(e, key);

    if (isUsage) {
      return json({ ok: true, userId, storage, ...usageSummary(used, limit, window) });
    }
    // Chat check: block at 100%, otherwise count this chat.
    if (used >= limit) {
      const summary = usageSummary(used, limit, window);
      return json({
        ok: false,
        error: 'weekly_chat_limit_reached',
        message: 'You have used 100% of your weekly chat limit (' + limit + ' chats). Please wait until next week — your chats reset at ' + summary.resetAt + ' (' + summary.timeZone + ') — for new chats.',
        userId, storage, ...summary
      }, 429);
    }
    const nextUsed = used + 1;
    const storedWith = await writeUsed(e, key, nextUsed, window);
    return json({ ok: true, allowed: true, userId, storage: storedWith, ...usageSummary(nextUsed, limit, window) });
  }
};
