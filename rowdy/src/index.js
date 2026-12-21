// Rowdy AI — Cloudflare Worker for the Rowdy AI module
// (palmyflask/Rowdy). No keys in source: Workers AI binding only.
// Intended URL: https://rowdy.areturns13.workers.dev
//   GET  /health
//   POST /chat { message } -> { ok, reply, source: 'Rowdy', ai }
// If Workers AI is not enabled, replies with a labeled rules
// fallback (ai: false), never pretending to be AI.

const CORS = {
  'access-control-allow-origin': '*',
  'access-control-allow-methods': 'GET, POST, OPTIONS',
  'access-control-allow-headers': 'content-type, accept'
};
const SYSTEM = 'You are Rowdy, the friendly card-dealing AI mascot of Card-a-Rowt by Jayden Imel. Answer briefly and warmly with a light western howdy style. You know a standard 52-card deck, its suits, and simple card games.';

function json(body, status) {
  return new Response(JSON.stringify(body), { status: status || 200, headers: { 'content-type': 'application/json', ...CORS } });
}

export function rulesReply(message) {
  const text = String(message || '').toLowerCase();
  if (/\b(hi|hello|hey|howdy)\b/.test(text)) return 'Howdy! Rowdy here, ready to deal you in.';
  if (text.includes('card') || text.includes('draw')) return 'Ask Card-a-Rowt to draw a card, or ask me about the suits.';
  if (text.includes('suit')) return 'Hearts ♥, Diamonds ♦, Clubs ♣, Spades ♠ — 13 ranks each.';
  return 'Rowdy heard you. Ask me about cards, suits, or a quick game idea.';
}

export default {
  async fetch(request, env) {
    const e = env || {};
    const url = new URL(request.url);
    const path = url.pathname.replace(/\/$/, '') || '/';
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
    if (path === '/health' || path === '/') {
      return json({ ok: true, status: 'healthy', service: 'Rowdy AI', owner: 'Jayden Imel', aiBinding: Boolean(e.AI), time: new Date().toISOString() });
    }
    if (path !== '/chat') return json({ ok: false, error: 'not_found', path }, 404);
    if (request.method !== 'POST') return json({ ok: false, error: 'method_not_allowed' }, 405);
    let body = {};
    try { body = await request.json(); } catch { /* empty */ }
    const message = String(body.message || body.text || '').trim();
    if (!message) return json({ ok: false, error: 'message_required' }, 400);
    if (e.AI && typeof e.AI.run === 'function') {
      try {
        const model = e.AI_MODEL || '@cf/meta/llama-3.1-8b-instruct';
        const history = Array.isArray(body.history) ? body.history.slice(-8) : [];
        const result = await e.AI.run(model, { messages: [{ role: 'system', content: SYSTEM }, ...history, { role: 'user', content: message }] });
        const reply = String((result && (result.response || result.text)) || '').trim();
        if (reply) return json({ ok: true, reply, source: 'Rowdy', ai: true, model });
      } catch { /* labeled fallback below */ }
    }
    return json({ ok: true, reply: rulesReply(message), source: 'Rowdy', ai: false, note: 'Workers AI not enabled; rules fallback.' });
  }
};
