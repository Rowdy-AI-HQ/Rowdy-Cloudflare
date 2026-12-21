import test from 'node:test';
import assert from 'node:assert/strict';
import apiv2, { buildDeck, filterCards } from '../apiv2/src/index.js';
import apiv3, { upstreamBase } from '../apiv3/src/index.js';

const req = (url, init) => new Request(url, init);

test('APIv2 health, cards and chat (rules fallback labeled ai:false)', async () => {
  const health = await (await apiv2.fetch(req('https://apiv2.example/health'), {})).json();
  assert.equal(health.status, 'healthy');
  assert.equal(buildDeck().length, 52);
  assert.equal(filterCards(buildDeck(), { suit: 'spades' }).length, 13);
  const cards = await (await apiv2.fetch(req('https://apiv2.example/cards?suit=hearts&q=ace'), {})).json();
  assert.equal(cards.count, 1);
  assert.equal(cards.cards[0].name, 'Ace of Hearts');
  const chat = await (await apiv2.fetch(req('https://apiv2.example/chat', {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ message: 'howdy' })
  }), {})).json();
  assert.equal(chat.ok, true);
  assert.equal(chat.ai, false);
  assert.match(chat.reply, /Howdy/);
});

test('APIv2 chat uses Workers AI binding when present', async () => {
  const env = { AI: { run: async () => ({ response: 'AI howdy' }) } };
  const chat = await (await apiv2.fetch(req('https://apiv2.example/chat', {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ message: 'hi' })
  }), env)).json();
  assert.equal(chat.reply, 'AI howdy');
  assert.equal(chat.ai, true);
});

test('APIv3 gateway proxies chat to APIv2 and labels source APIv3', async () => {
  assert.match(upstreamBase({}), /apiv2/);
  const fakeFetch = async (url, init) => {
    assert.match(url, /apiv2.*\/chat$/);
    return new Response(JSON.stringify({ ok: true, reply: 'upstream reply', source: 'APIv2' }), {
      status: 200, headers: { 'content-type': 'application/json' }
    });
  };
  const res = await apiv3.fetch(req('https://apiv3.example/chat', {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ message: 'hi' })
  }), {}, {}, fakeFetch);
  const body = await res.json();
  assert.equal(body.reply, 'upstream reply');
  assert.equal(body.source, 'APIv3');
  assert.equal(body.gateway, 'APIv3');
});

test('APIv3 health reports unhealthy upstream instead of hiding it', async () => {
  const fakeFetch = async () => { throw new Error('down'); };
  const body = await (await apiv3.fetch(req('https://apiv3.example/health'), {}, {}, fakeFetch)).json();
  assert.equal(body.ok, true);
  assert.equal(body.upstream.ok, false);
  assert.match(body.status, /upstream_unhealthy/);
});
