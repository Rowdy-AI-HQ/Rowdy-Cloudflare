import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import apiv30, { runAll } from '../apiv30/src/index.js';
import rowdy from '../rowdy/src/index.js';

test('APIv30 runner reports each job', async () => {
  const fakeFetch = async () => new Response(JSON.stringify({ ok: true, status: 'healthy', reply: 'hi' }), {
    status: 200, headers: { 'content-type': 'application/json' }
  });
  const report = await runAll(fakeFetch);
  assert.equal(report.ok, true);
  assert.ok(report.results.length >= 6);
  assert.ok(report.results.some((r) => r.job === 'chat'));
  const health = await (await apiv30.fetch(new Request('https://apiv30.example/health'), {})).json();
  assert.equal(health.status, 'healthy');
});

test('Rowdy AI worker chats with labeled fallback', async () => {
  const body = await (await rowdy.fetch(new Request('https://rowdy.example/chat', {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ message: 'howdy' })
  }), {})).json();
  assert.equal(body.ok, true);
  assert.equal(body.ai, false);
  assert.match(body.reply, /Howdy/);
});

test('repo covers all 6 Rowdy repos plus rowdy-usage', async () => {
  const read = (p) => readFile(new URL('../' + p, import.meta.url), 'utf8');
  const arch = await read('docs/ARCHITECTURE.md');
  for (const name of ['Rowdy-Website', 'Card-a-Rowt', 'APIv2', 'APIv3', 'APIv30', 'Rowdy', 'rowdy-usage']) {
    assert.ok(arch.includes(name), 'ARCHITECTURE.md missing ' + name);
  }
  for (const path of [
    'rowdy-website/wrangler.toml', 'card-a-rowt/wrangler.toml',
    'apiv2/wrangler.toml', 'apiv3/wrangler.toml', 'apiv30/wrangler.toml',
    'rowdy/wrangler.toml', 'rowdy-usage/wrangler.toml',
    '.github/workflows/deploy-all.yml'
  ]) {
    const text = await read(path);
    assert.ok(text.length > 20, path + ' looks empty');
  }
  const usageWrangler = await read('rowdy-usage/wrangler.toml');
  assert.match(usageWrangler, /USAGE_KV/);
  assert.match(usageWrangler, /WEEKLY_CHAT_LIMIT/);
});
