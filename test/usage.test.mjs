import test from 'node:test';
import assert from 'node:assert/strict';
import usage, { weekWindow, usageSummary } from '../rowdy-usage/src/index.js';

const post = (path, userId) => new Request('https://rowdy-usage.example' + path, {
  method: 'POST',
  headers: { 'content-type': 'application/json', 'x-rowdy-user-id': userId },
  body: JSON.stringify({ userId })
});
const getUsage = (userId, env) => usage.fetch(new Request('https://rowdy-usage.example/usage', {
  headers: { 'x-rowdy-user-id': userId }
}), env || {}).then((r) => r.json());

test('week window is Monday 00:00 America/Chicago', () => {
  // Monday 2026-12-21 12:00 Chicago time (CST, UTC-6).
  const w = weekWindow(new Date('2026-12-21T18:00:00Z'));
  assert.equal(w.weekStart.toISOString(), '2026-12-21T06:00:00.000Z');
  assert.equal(w.resetAt.toISOString(), '2026-12-28T06:00:00.000Z');
  assert.equal(w.timeZone, 'America/Chicago');
  // Sunday belongs to the week that started the previous Monday.
  const sunday = weekWindow(new Date('2026-12-20T18:00:00Z'));
  assert.equal(sunday.weekStart.toISOString(), '2026-12-14T06:00:00.000Z');
});

test('percent, warnings at 80/90, full at 100', () => {
  const w = weekWindow(new Date('2026-12-21T18:00:00Z'));
  assert.equal(usageSummary(1, 100, w).percentUsed, 1);
  assert.equal(usageSummary(79, 100, w).warningLevel, 'none');
  assert.equal(usageSummary(80, 100, w).warningLevel, '80');
  assert.equal(usageSummary(90, 100, w).warningLevel, '90');
  const full = usageSummary(100, 100, w);
  assert.equal(full.percentUsed, 100);
  assert.equal(full.percentRemaining, 0);
  assert.match(full.warning, /wait until next week/);
  assert.ok(full.resetAt);
});

test('GET /usage and POST /chat/check increment with percent', async () => {
  const user = 'device-test-' + Date.now();
  const before = await getUsage(user);
  assert.equal(before.used, 0);
  assert.equal(before.limit, 100); // default WEEKLY_CHAT_LIMIT
  assert.equal(before.percentUsed, 0);
  assert.ok(before.weekStart && before.resetAt);
  const checked = await (await usage.fetch(post('/chat/check', user), {})).json();
  assert.equal(checked.allowed, true);
  assert.equal(checked.used, 1);
  assert.equal(checked.percentUsed, 1);
  const after = await getUsage(user);
  assert.equal(after.used, 1);
});

test('at 100% chats are blocked with 429 and do not count', async () => {
  const user = 'device-limit-' + Date.now();
  const env = { WEEKLY_CHAT_LIMIT: '2' };
  await usage.fetch(post('/chat/check', user), env);
  const second = await (await usage.fetch(post('/chat/check', user), env)).json();
  assert.equal(second.percentUsed, 100);
  const blockedRes = await usage.fetch(post('/chat/check', user), env);
  assert.equal(blockedRes.status, 429);
  const blocked = await blockedRes.json();
  assert.equal(blocked.error, 'weekly_chat_limit_reached');
  assert.match(blocked.message, /wait until next week/);
  assert.ok(blocked.resetAt);
  const after = await getUsage(user, env);
  assert.equal(after.used, 2); // blocked chat did not increment
});

test('refund gives a failed chat back', async () => {
  const user = 'device-refund-' + Date.now();
  await usage.fetch(post('/chat/check', user), {});
  const refunded = await (await usage.fetch(post('/chat/refund', user), {})).json();
  assert.equal(refunded.used, 0);
  assert.equal(refunded.percentUsed, 0);
});

test('KV binding is used for persistence when present', async () => {
  const store = new Map();
  const env = { USAGE_KV: {
    get: async (k) => store.get(k) || null,
    put: async (k, v) => { store.set(k, v); }
  } };
  const user = 'device-kv-' + Date.now();
  const checked = await (await usage.fetch(post('/chat/check', user), env)).json();
  assert.equal(checked.storage, 'kv');
  assert.equal(checked.used, 1);
  assert.equal([...store.values()][0], '1');
});

test('user id is required', async () => {
  const res = await usage.fetch(new Request('https://rowdy-usage.example/usage'), {});
  assert.equal(res.status, 400);
});

test('root serves dark Usage remaining dashboard, /usage stays JSON', async () => {
  const res = await usage.fetch(new Request('https://rowdy-usage.example/'), {});
  assert.match(res.headers.get('content-type'), /text\/html/);
  const html = await res.text();
  assert.match(html, /Usage remaining/);
  assert.match(html, /% left/);
  assert.match(html, /Service health \(live\)/);
  assert.match(html, /apiv2\.areturns13\.workers\.dev\/health/);
  assert.match(html, /apiv3\.areturns13\.workers\.dev\/health/);
  assert.match(html, /100 chats per week/);
  assert.match(html, /Monday 00:00 America\/Chicago/);
  assert.match(html, /Chat test \/ check/);   assert.match(html, /id="sidebar"/);   assert.match(html, /Dashboard navigation/);   assert.match(html, /@media\(max-width:820px\)/);
  const u = await getUsage('dashboard-test-user');
  assert.equal(u.limit, 100);
  assert.equal(u.percentRemaining, 100);
});
