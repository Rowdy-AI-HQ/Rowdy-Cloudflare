# Rowdy-Cloudflare

**Only** the Cloudflare Workers for Rowdy, by Jayden Imel. No app, no
website here — the app is
[Card-a-Rowt](https://github.com/palmyflask/Card-a-Rowt).

| Folder | Worker | URL | Role |
| --- | --- | --- | --- |
| [`apiv2/`](apiv2/) | `apiv2` | https://apiv2.areturns13.workers.dev | Real API: `/health`, `/version`, `/cards`, `/deck`, `/draw`, `POST /chat` |
| [`apiv3/`](apiv3/) | `apiv3` | https://apiv3.areturns13.workers.dev | Gateway: proxies to APIv2, labels chat replies `APIv3` |

Card-a-Rowt **AI Mode** calls APIv3 `/chat` first, then APIv2 `/chat`,
then a clearly labeled on-device local fallback.

## ⚠️ “There is nothing here yet” = not deployed yet

That Cloudflare placeholder page (cloud illustration, “There is
nothing here yet — If you expect something to be here, it may take
some time.”) does **not** mean the code is broken. It means the
`areturns13.workers.dev` subdomain exists, but **no Worker named
`apiv2`/`apiv3` has been deployed to it yet**. Deploying (below)
replaces that page with JSON. Full explanation and troubleshooting:
[docs/DEPLOY.md](docs/DEPLOY.md).

## Deploy

**GitHub Actions (recommended):** add repository secrets
`CLOUDFLARE_API_TOKEN` (from Cloudflare's “Edit Cloudflare Workers”
token template) and `CLOUDFLARE_ACCOUNT_ID`, then run
**Actions → Deploy Cloudflare Workers (APIv2 + APIv3) → Run
workflow**. It deploys APIv2, verifies `/health`, then deploys APIv3
and verifies it.

**Wrangler:**

```sh
npx wrangler login
npm run deploy        # apiv2 first, then apiv3
```

## Verify

```sh
curl https://apiv2.areturns13.workers.dev/health
curl https://apiv3.areturns13.workers.dev/health
curl -X POST https://apiv3.areturns13.workers.dev/chat \
  -H 'content-type: application/json' -d '{"message":"Howdy Rowdy!"}'
```

Healthy = `"status":"healthy"`; chat = `{"ok":true,"reply":…,
"source":"APIv3"}`.

## Chat / Workers AI

`apiv2/wrangler.toml` binds Workers AI (`[ai] binding = "AI"`). With
Workers AI enabled, `/chat` answers via `AI_MODEL` and returns
`"ai": true`. Without it, `/chat` uses a small rules engine and
honestly returns `"ai": false` — never pretending to be AI.

## Develop

```sh
npm test        # worker unit tests (no Cloudflare account needed)
npm run check   # syntax check both workers
npm run dev:apiv2
npm run dev:apiv3
```
