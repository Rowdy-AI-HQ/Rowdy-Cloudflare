// Rowdy APIv2 — Cloudflare Worker (the real API behind APIv3).
// Owner: Jayden Imel. Deployed as worker "apiv2" so it answers at
// https://apiv2.areturns13.workers.dev  (see apiv2/wrangler.toml).
//
// Routes:
//   GET  /            service info
//   GET  /health      { ok, status, service, version, time }
//   GET  /version     { ok, service, version }
//   GET  /cards?suit=hearts&q=ace
//   GET  /deck        shuffled 52 cards
//   GET  /draw?count=1
//   POST /chat        { message } -> { ok, reply, source, ai }
//
// /chat uses the Workers AI binding (env.AI) when available. If Workers
// AI is not enabled on the account, it answers with a small rules
// engine and says so (ai: false) instead of pretending to be AI.

const VERSION = '2.0.0';
const SUITS = [
  { suit: 'hearts', symbol: '♥', color: 'red' },
  { suit: 'diamonds', symbol: '♦', color: 'red' },
  { suit: 'clubs', symbol: '♣', color: 'black' },
  { suit: 'spades', symbol: '♠', color: 'black' }
];
const RANKS = ['Ace', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'Jack', 'Queen', 'King'];
const SHORT = { Ace: 'A', Jack: 'J', Queen: 'Q', King: 'K' };

export function buildDeck() {
  const cards = [];
  for (const s of SUITS) {
    RANKS.forEach((rank, i) => {
      cards.push({
        id: rank.toLowerCase() + '-of-' + s.suit,
        rank,
        suit: s.suit,
        symbol: s.symbol,
        color: s.color,
        value: i + 1,
        name: rank + ' of ' + s.suit[0].toUpperCase() + s.suit.slice(1),
        label: (SHORT[rank] || rank) + s.symbol
      });
    });
  }
  return cards;
}

export function filterCards(cards, filter) {
  let out = cards;
  if (filter && filter.suit) out = out.filter((c) => c.suit === String(filter.suit).toLowerCase());
  if (filter && filter.q) {
    const q = String(filter.q).toLowerCase();
    out = out.filter((c) => c.name.toLowerCase().includes(q) || c.label.toLowerCase().includes(q));
  }
  return out;
}

function shuffled(cards) {
  const deck = cards.slice();
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}

const CORS = {
  'access-control-allow-origin': '*',
  'access-control-allow-methods': 'GET, POST, OPTIONS',
  'access-control-allow-headers': 'content-type, accept'
};

function json(body, status) {
  return new Response(JSON.stringify(body), {
    status: status || 200,
    headers: { 'content-type': 'application/json; charset=utf-8', ...CORS }
  });
}

export function rulesReply(message) {
  const text = String(message || '').toLowerCase();
  if (/\b(hi|hello|hey|howdy)\b/.test(text)) return 'Howdy! Rowdy here. Ask me to draw a card, or about the suits.';
  if (text.includes('draw') || text.includes('card')) {
    const card = shuffled(buildDeck())[0];
    return 'I dealt you the ' + card.name + ' ' + card.label + '. Want another?';
  }
  if (text.includes('suit')) return 'Four suits: Hearts ♥, Diamonds ♦, Clubs ♣ and Spades ♠ — 13 ranks each, 52 cards.';
  if (text.includes('help') || text.includes('what can you do')) return 'I can draw cards, explain the deck, and chat. Try: “draw me a card”.';
  return 'Rowdy heard you: “' + String(message || '').slice(0, 120) + '”. Ask me about cards, or say draw.';
}

async function chat(request, env) {
  let body = {};
  try { body = await request.json(); } catch { /* empty body */ }
  const message = String(body.message || body.text || '').trim();
  if (!message) return json({ ok: false, error: 'message_required' }, 400);
  if (env && env.AI && typeof env.AI.run === 'function') {
    try {
      const model = env.AI_MODEL || '@cf/meta/llama-3.1-8b-instruct';
      const result = await env.AI.run(model, {
        messages: [
          { role: 'system', content: 'You are Rowdy, the friendly card-dealing mascot of Card-a-Rowt by Jayden Imel. Answer briefly and warmly, with a light western howdy style. You know a standard 52-card deck.' },
          { role: 'user', content: message }
        ]
      });
      const reply = String((result && (result.response || result.text)) || '').trim();
      if (reply) return json({ ok: true, reply, source: 'APIv2', ai: true, model });
    } catch { /* fall through to rules, labeled */ }
  }
  return json({ ok: true, reply: rulesReply(message), source: 'APIv2', ai: false, note: 'Workers AI not enabled; rules engine reply.' });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const path = url.pathname.replace(/\/$/, '') || '/';
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
    if (path === '/') return json({ ok: true, service: 'Rowdy APIv2', version: VERSION, owner: 'Jayden Imel', routes: ['/health', '/version', '/cards', '/deck', '/draw', '/chat'] });
    if (path === '/health') return json({ ok: true, status: 'healthy', service: 'Rowdy APIv2', version: VERSION, time: new Date().toISOString() });
    if (path === '/version') return json({ ok: true, service: 'Rowdy APIv2', version: VERSION });
    if (path === '/cards') {
      const cards = filterCards(buildDeck(), { suit: url.searchParams.get('suit'), q: url.searchParams.get('q') });
      return json({ ok: true, count: cards.length, cards, source: 'APIv2' });
    }
    if (path === '/deck') { const cards = shuffled(buildDeck()); return json({ ok: true, count: cards.length, cards, source: 'APIv2' }); }
    if (path === '/draw') {
      const count = Math.max(1, Math.min(52, Number(url.searchParams.get('count') || 1)));
      return json({ ok: true, count, cards: shuffled(buildDeck()).slice(0, count), source: 'APIv2' });
    }
    if (path === '/chat') {
      if (request.method !== 'POST') return json({ ok: false, error: 'method_not_allowed', hint: 'POST {"message":"howdy"}' }, 405);
      return chat(request, env || {});
    }
    return json({ ok: false, error: 'not_found', path }, 404);
  }
};
