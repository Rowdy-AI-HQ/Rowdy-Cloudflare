// rowdy-usage — weekly chat usage/limit Worker for Rowdy.
// Owner: Jayden Imel. Intended URL:
//   https://rowdy-usage.areturns13.workers.dev
//
// People can see what percent of their weekly chat they have used:
//   GET  /usage            -> { used, limit, percentUsed,
//                               percentRemaining, weekStart, resetAt,
//                               warning, warningLevel, ... }
//   POST /chat/check       -> increments usage, returns updated percent
//   POST /chat             -> same as /chat/check (usage gate for a chat)
//   POST /usage/increment  -> alias of /chat/check
//   POST /chat/refund      -> decrements usage (failed chats don't count)
//   GET  /health
//
// User-friendly by design: percent bar data, used/limit, reset
// date/time, warnings at 80% and 90%, and a clear 100%
// wait-until-reset message. Blocked (429) chats never increment, and
// clients call /chat/refund if a counted chat then fails, so failed
// chats do not count toward usage either.
//
// Identity: stable user/device ID via `x-rowdy-user-id` header,
// `?userId=` query, or JSON body { userId } / { deviceId }. No
// passwords or API keys are involved or stored.
// Limit: env WEEKLY_CHAT_LIMIT (default 100 chats/week, configurable).
// Week: Monday 00:00 America/Chicago to next Monday 00:00
// America/Chicago (env WEEK_TIMEZONE can override).
// Persistence: KV binding USAGE_KV (see wrangler.toml / docs/DEPLOY.md).
// Without it, in-memory fallback ONLY for tests/dev, labeled
// storage: "memory".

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

function zonedMidnightUtc(year, month, day, timeZone) {
  let guess = Date.UTC(year, month - 1, day);
  for (let i = 0; i < 3; i++) {
    const p = partsInTimeZone(new Date(guess), timeZone);
    const asUtc = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
    const next = Date.UTC(year, month - 1, day) - (asUtc - guess);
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
  const sinceMonday = (calendar.getUTCDay() + 6) % 7;
  const monday = new Date(calendar.getTime() - sinceMonday * 86400000);
  const nextMonday = new Date(monday.getTime() + 7 * 86400000);
  return {
    weekStart: zonedMidnightUtc(monday.getUTCFullYear(), monday.getUTCMonth() + 1, monday.getUTCDate(), tz),
    resetAt: zonedMidnightUtc(nextMonday.getUTCFullYear(), nextMonday.getUTCMonth() + 1, nextMonday.getUTCDate(), tz),
    weekKey: monday.toISOString().slice(0, 10),
    timeZone: tz
  };
}

export function usageSummary(used, limit, window) {
  const safeLimit = Math.max(1, Math.floor(limit) || DEFAULT_LIMIT);
  const safeUsed = Math.max(0, Math.floor(used) || 0);
  const percentUsed = Math.min(100, Math.round((safeUsed / safeLimit) * 1000) / 10);
  const resetAt = window.resetAt.toISOString();
  let warningLevel = 'none';
  let warning = null;
  if (percentUsed >= 100) {
    warningLevel = 'full';
    warning = 'You have used 100% of your weekly chat limit. Please wait until next week — chats reset at ' + resetAt + ' (' + window.timeZone + ') — for new chats.';
  } else if (percentUsed >= 90) {
    warningLevel = '90';
    warning = 'You have used ' + percentUsed + '% of your weekly chats — almost out. Chats reset at ' + resetAt + '.';
  } else if (percentUsed >= 80) {
    warningLevel = '80';
    warning = 'You have used ' + percentUsed + '% of your weekly chats. Chats reset at ' + resetAt + '.';
  }
  return {
    used: safeUsed,
    limit: safeLimit,
    remaining: Math.max(0, safeLimit - safeUsed),
    percentUsed,
    percentRemaining: Math.round((100 - percentUsed) * 10) / 10,
    weekStart: window.weekStart.toISOString(),
    resetAt,
    timeZone: window.timeZone,
    warningLevel,
    warning
  };
}

function limitFromEnv(env) {
  const value = Number(env && env.WEEKLY_CHAT_LIMIT);
  return Number.isFinite(value) && value > 0 ? Math.floor(value) : DEFAULT_LIMIT;
}

async function readUsed(env, key) {
  if (env && env.USAGE_KV) return { used: Number(await env.USAGE_KV.get(key)) || 0, storage: 'kv' };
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
      return new Response(usagePage(), { headers: { 'content-type': 'text/html; charset=utf-8', ...CORS } });
    }
    const isUsage = path === '/usage' && request.method === 'GET';
    const isCheck = (path === '/chat/check' || path === '/chat' || path === '/usage/increment') && request.method === 'POST';
    const isRefund = (path === '/chat/refund' || path === '/usage/refund') && request.method === 'POST';
    if (!isUsage && !isCheck && !isRefund) return json({ ok: false, error: 'not_found', path }, 404);

    const userId = await userIdFrom(request, url);
    if (!/^[A-Za-z0-9._-]{3,128}$/.test(userId)) {
      return json({ ok: false, error: 'user_id_required', message: 'Send a stable user/device ID via the x-rowdy-user-id header, ?userId=, or JSON { userId }.' }, 400);
    }
    const limit = limitFromEnv(e);
    const window = weekWindow(new Date(), e.WEEK_TIMEZONE || DEFAULT_TIME_ZONE);
    const key = 'usage:' + userId + ':' + window.weekKey;
    const { used, storage } = await readUsed(e, key);

    if (isUsage) return json({ ok: true, userId, storage, ...usageSummary(used, limit, window) });
    if (isRefund) {
      // A counted chat failed: give the chat back. Never below zero.
      const nextUsed = Math.max(0, used - 1);
      const storedWith = await writeUsed(e, key, nextUsed, window);
      return json({ ok: true, refunded: used > 0, userId, storage: storedWith, ...usageSummary(nextUsed, limit, window) });
    }
    if (used >= limit) {
      // Blocked chats do not count toward usage.
      const summary = usageSummary(used, limit, window);
      return json({ ok: false, error: 'weekly_chat_limit_reached', message: summary.warning, userId, storage, ...summary }, 429);
    }
    const nextUsed = used + 1;
    const storedWith = await writeUsed(e, key, nextUsed, window);
    return json({ ok: true, allowed: true, userId, storage: storedWith, ...usageSummary(nextUsed, limit, window) });
  }
};

// Full website page served at GET / (Ji's photo design). /usage stays JSON.
function usagePage() {
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Rowdy Usage — Usage remaining</title>
<style>
*{box-sizing:border-box}body{margin:0;min-height:100vh;background:#0f0f10;color:#fff;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;display:flex;justify-content:center;padding:0}
main{width:100%;max-width:780px;margin-left:280px;padding:28px 20px}aside{position:fixed;left:0;top:0;bottom:0;width:260px;background:#171719;border-right:1px solid #2c2c2e;padding:24px 18px;z-index:20;overflow:auto}aside h1{font-size:20px;margin:0 0 4px}aside nav{display:flex;flex-direction:column;gap:6px;margin-top:22px}aside nav a{color:#e5e5ea;text-decoration:none;padding:10px 12px;border-radius:12px;font-size:15px}aside nav a:hover{background:#26262a}#menu{display:none;position:fixed;top:14px;left:14px;z-index:30;background:#26262a;color:#fff;border:1px solid #333336;border-radius:12px;padding:9px 13px;margin:0}@media(max-width:820px){main{margin-left:0;padding-top:72px}aside{transform:translateX(-100%);transition:transform .25s}aside.open{transform:none;box-shadow:0 0 40px #000}#menu{display:block}}h2{font-size:22px;margin:0 0 4px}.owner{color:#9a9aa0;font-size:14px;margin:0 0 20px}
.card{background:#1c1c1e;border:1px solid #2c2c2e;border-radius:24px;padding:24px;margin-bottom:16px}
.label{color:#9a9aa0;font-size:15px;margin:0 0 6px}.big{font-size:56px;font-weight:700;line-height:1.05;margin:0 0 16px}
.track{height:12px;background:#333336;border-radius:999px;overflow:hidden}.fill{height:100%;width:0;background:#fff;border-radius:999px;transition:width .4s}
.detail{color:#c7c7cc;font-size:15px;margin:14px 0 0}.warn{color:#ffd60a;font-size:15px;margin:10px 0 0;display:none}.full{color:#ff453a}
textarea{width:100%;background:#111112;color:#fff;border:1px solid #333336;border-radius:14px;padding:12px;font:inherit;resize:vertical}
button{margin-top:12px;background:#fff;color:#111;border:0;border-radius:999px;padding:11px 20px;font:inherit;font-weight:600;cursor:pointer}button:disabled{opacity:.5}
#out{white-space:pre-wrap;color:#e5e5ea;font-size:15px;margin-top:14px}a{color:#9a9aa0}.links{font-size:14px;color:#9a9aa0}
.row{display:flex;justify-content:space-between;gap:12px;padding:10px 0;border-top:1px solid #2c2c2e;font-size:15px}.ok{color:#30d158}.bad{color:#ff453a}ul{margin:8px 0;padding-left:20px;color:#c7c7cc;font-size:15px}li{margin:7px 0}li a,.detail a{color:#fff}</style></head><body> <button id="menu" aria-label="Open navigation">☰ Menu</button> <aside id="sidebar" aria-label="Dashboard navigation"> <h1>🌴 Rowdy Usage</h1><p class="owner">Owned by Jayden Imel</p> <nav> <a href="#overview">📊 Overview</a> <a href="#chat">💬 Chat test</a> <a href="#health">💚 Service health</a> <a href="#limit">📅 Weekly limit</a> <a href="#links">✦ Rowdy chat / AI Mode</a> <a href="#repos">🗂 Repositories</a> <a href="https://rowdy-ai-hq.github.io/Card-a-Rowt/">🌴 palmAi Space</a> <a href="/usage">JSON /usage</a> <a href="/health">JSON /health</a> </nav></aside><main>
<h2>Rowdy Usage</h2><p class="owner">Owned by Jayden Imel</p>
<section class="card" id="overview" aria-label="Weekly chat usage">
<p class="label">Usage remaining</p>
<p class="big" id="pct">—% left</p>
<div class="track"><div class="fill" id="bar"></div></div>
<p class="detail" id="detail">Loading weekly usage…</p>
<p class="detail" id="reset"></p>
<p class="warn" id="warn"></p>
</section>
<section class="card" id="chat" aria-label="Chat test">
<p class="label">Chat test / check</p>
<textarea id="msg" rows="3" placeholder="Ask Rowdy something…">Hello Rowdy!</textarea>
<button id="send">Send test chat</button>
<div id="out"></div>
</section>
<section class="card" id="health" aria-label="Service health"> <p class="label">Service health (live)</p> <div class="row"><span><b>APIv2</b> — Rowdy API server</span><span id="h-apiv2">Checking…</span></div> <div class="row"><span><b>APIv3</b> — Rowdy gateway</span><span id="h-apiv3">Checking…</span></div> <div class="row"><span><b>rowdy-usage</b> — weekly limit</span><span id="h-usage">Checking…</span></div> <p class="detail"><a href="https://apiv2.areturns13.workers.dev/health">APIv2 health</a> · <a href="https://apiv3.areturns13.workers.dev/health">APIv3 health</a> · <a href="https://apiv3.areturns13.workers.dev/api/health">API through gateway</a> · <a href="/health">Usage health</a></p> </section> <section class="card" id="limit" aria-label="How the weekly limit works"> <p class="label">How the weekly limit works</p> <ul><li><b>100 chats per week</b> by default (configurable WEEKLY_CHAT_LIMIT).</li> <li>Resets <b>Monday 00:00 America/Chicago</b>.</li> <li>Warnings at <b>80%</b> and <b>90%</b> used.</li> <li>At <b>100%</b>, new chats wait until the reset time shown above.</li> <li>Failed or blocked chats <b>do not count</b> toward usage.</li></ul> </section> <section class="card" id="links" aria-label="Rowdy chat and AI Mode"> <p class="label">Rowdy chat / AI Mode</p> <ul><li><a href="https://palmyflask.github.io/Rowdy-Website/">Rowdy Website chat</a></li> <li><a href="https://apiv3.areturns13.workers.dev/site/">Website through APIv3 gateway (/site/)</a></li> <li><a href="https://github.com/palmyflask/Card-a-Rowt/releases">Card-a-Rowt app downloads (AI Mode)</a></li> <li><a href="https://github.com/palmyflask/Card-a-Rowt">Card-a-Rowt repository</a></li></ul> </section> <section class="card" id="repos" aria-label="Repositories"> <p class="label">Repositories</p> <ul><li><a href="https://github.com/palmyflask/Rowdy-Cloudflare">Rowdy-Cloudflare</a></li> <li><a href="https://github.com/palmyflask/Rowdy-Website">Rowdy-Website</a></li> <li><a href="https://github.com/palmyflask/APIv2">APIv2</a> · <a href="https://github.com/palmyflask/APIv3">APIv3</a> · <a href="https://github.com/palmyflask/APIv30">APIv30</a> · <a href="https://github.com/palmyflask/Rowdy">Rowdy</a></li></ul> </section> <p class="links">JSON: <a href="/usage">/usage</a> · <a href="/health">/health</a> · Limit resets Monday 00:00 America/Chicago. Failed or blocked chats do not count.</p>
</main><script>
var id=localStorage.getItem('rowdy.deviceId');
if(!id){id='device-'+Math.random().toString(36).slice(2)+Date.now().toString(36);localStorage.setItem('rowdy.deviceId',id);}
function render(u){
 document.getElementById('pct').textContent=u.percentRemaining+'% left';
 var bar=document.getElementById('bar');bar.style.width=u.percentRemaining+'%';
 bar.style.background=u.warningLevel==='full'?'#ff453a':(u.warningLevel==='none'?'#fff':'#ffd60a');
 document.getElementById('detail').textContent=u.used+' of '+u.limit+' chats used this week ('+u.percentUsed+'% used)';
 document.getElementById('reset').textContent='Resets '+new Date(u.resetAt).toLocaleString();
 var w=document.getElementById('warn');
 if(u.warning){w.textContent=u.warning;w.style.display='block';w.className='warn'+(u.warningLevel==='full'?' full':'');}else{w.style.display='none';}
}
function refresh(){return fetch('/usage',{headers:{'x-rowdy-user-id':id}}).then(function(r){return r.json();}).then(render).catch(function(){document.getElementById('detail').textContent='Weekly usage unavailable right now.';});}
refresh();
document.getElementById('send').addEventListener('click',function(){
 var btn=this,out=document.getElementById('out'),msg=document.getElementById('msg').value.trim()||'Hello Rowdy!';
 btn.disabled=true;out.textContent='Checking weekly usage…';
 fetch('/chat/check',{method:'POST',headers:{'content-type':'application/json','x-rowdy-user-id':id},body:JSON.stringify({userId:id})})
 .then(function(r){return r.json().then(function(u){return{status:r.status,u:u};});})
 .then(function(x){render(x.u);if(x.status===429){out.textContent=x.u.message||'Weekly chat limit reached. Please wait until next week.';btn.disabled=false;return null;}
  out.textContent='Asking Rowdy…';
  return fetch('https://apiv3.areturns13.workers.dev/chat',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({message:msg})});})
 .then(function(r){if(!r)return null;if(!r.ok)throw new Error('chat failed');return r.json();})
 .then(function(d){if(d){out.textContent=(d.reply||d.message||JSON.stringify(d));refresh();}btn.disabled=false;})
 .catch(function(){fetch('/chat/refund',{method:'POST',headers:{'content-type':'application/json','x-rowdy-user-id':id},body:JSON.stringify({userId:id})}).then(refresh);out.textContent='Chat failed, so it did not count toward your weekly usage.';btn.disabled=false;});
});
document.getElementById('menu').addEventListener('click',function(){document.getElementById('sidebar').classList.toggle('open');});document.querySelectorAll('#sidebar a').forEach(function(a){a.addEventListener('click',function(){document.getElementById('sidebar').classList.remove('open');});}); function health(id,url){fetch(url).then(function(r){return r.json();}).then(function(d){var el=document.getElementById(id);var ok=d.status==='healthy'||d.ok;el.textContent=ok?'● Healthy':'● '+(d.status||'Unknown');el.className=ok?'ok':'bad';}).catch(function(){var el=document.getElementById(id);el.textContent='● Unreachable';el.className='bad';});} health('h-apiv2','https://apiv2.areturns13.workers.dev/health'); health('h-apiv3','https://apiv3.areturns13.workers.dev/health'); health('h-usage','/health'); </script></body></html>`;
}
