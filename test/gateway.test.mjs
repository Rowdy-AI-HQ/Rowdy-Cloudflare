import test from 'node:test';
import assert from 'node:assert/strict';
import apiv3 from '../apiv3/src/index.js';

test('API through gateway: /api/health proxies to APIv2 /health', async () => {
  const calls = [];
  const fakeFetch = async (url) => {
    calls.push(url);
    return new Response(JSON.stringify({ ok: true, status: 'healthy', service: 'Rowdy APIv2' }), {
      status: 200, headers: { 'content-type': 'application/json' }
    });
  };
  const body = await (await apiv3.fetch(new Request('https://apiv3.example/api/health'), {}, {}, fakeFetch)).json();
  assert.match(calls[0], /apiv2.*\/health$/);
  assert.equal(body.status, 'healthy');
  assert.equal(body.gateway, 'APIv3');
});

test('website through gateway: /site/ proxies to live website', async () => {
  const calls = [];
  const fakeFetch = async (url) => {
    calls.push(url);
    return new Response('<html>Rowdy</html>', { status: 200, headers: { 'content-type': 'text/html' } });
  };
  const res = await apiv3.fetch(new Request('https://apiv3.example/site/'), {}, {}, fakeFetch);
  assert.match(calls[0], /rowdy-ai-hq\.github\.io\/Rowdy-Website\/index\.html$/);
  assert.equal(res.status, 200);
  assert.match(await res.text(), /Rowdy/);
});
