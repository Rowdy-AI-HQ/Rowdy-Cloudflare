# Rowdy-Cloudflare

The **Cloudflare-only** home for **all six Rowdy GitHub repos**,
owned by Jayden Imel. The original repos are preserved as-is; this
repo holds their Cloudflare code, config, docs, and deploy
workflows, plus the new weekly usage worker.

> **Honest status:** services marked **Live** were health-verified on 2026-12-21; others are **intended / deploy pending**
> until its health check returns `"status":"healthy"`. A
> `*.workers.dev` hostname showing Cloudflare's “There is nothing
> here yet” page means **not deployed yet**, not broken code — and it
> must not be called a “Live Worker” until health is verified live.
> See [docs/DEPLOY.md](docs/DEPLOY.md) and
> [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

---

**APIv2 — Rowdy API server**

Owned by Jayden Imel.

- Live Worker URL: https://apiv2.areturns13.workers.dev
- Health check: https://apiv2.areturns13.workers.dev/health
- Repo: https://github.com/palmyflask/APIv2 · Folder: [`apiv2/`](apiv2/)
- Routes: `/health`, `/version`, `/cards`, `/deck`, `/draw`, `POST /chat`

**APIv3 — Rowdy gateway**

Owned by Jayden Imel.

- Live Gateway URL: https://apiv3.areturns13.workers.dev
- Health check: https://apiv3.areturns13.workers.dev/health
- Website through gateway: https://apiv3.areturns13.workers.dev/site/
- API through gateway: https://apiv3.areturns13.workers.dev/api/health
- Repo: https://github.com/palmyflask/APIv3 · Folder: [`apiv3/`](apiv3/)
- Proxies `/chat`, `/cards` and `/api/*` to APIv2; `/site/*` to the
  Rowdy-Website Pages site.

**Rowdy-Website — official website**

Owned by Jayden Imel.

- Live website URL: https://rowdy-website.areturns13.workers.dev (also https://palmyflask.github.io/Rowdy-Website/)
- Health check: https://rowdy-website.areturns13.workers.dev/ (homepage) and
  https://apiv3.areturns13.workers.dev/site/ through the gateway
- Repo: https://github.com/palmyflask/Rowdy-Website · Folder: [`rowdy-website/`](rowdy-website/)
- Chat shows the dark “Usage remaining / X% left” card.

**Card-a-Rowt — Rowdy card app (web/mobile PWA)**

Owned by Jayden Imel.

- Pages URL (intended, deploy pending): https://card-a-rowt.pages.dev/?platform=mobile
- Health check: https://card-a-rowt.pages.dev/ (app shell)
- Repo: https://github.com/palmyflask/Card-a-Rowt · Folder: [`card-a-rowt/`](card-a-rowt/)
- Desktop `.exe`/Mac/Linux stays Electron from Card-a-Rowt Releases;
  Pages hosts the web/mobile layout. AI Mode shows the usage card.

**APIv30 — Rowdy runner**

Owned by Jayden Imel.

- Worker URL (intended, deploy pending): https://apiv30.areturns13.workers.dev
- Health check: https://apiv30.areturns13.workers.dev/health
- Run jobs: https://apiv30.areturns13.workers.dev/run
- Repo: https://github.com/palmyflask/APIv30 · Folder: [`apiv30/`](apiv30/)
- Cron Trigger runs health/gateway/version/cards/chat jobs every
  30 minutes.

**Rowdy — AI module**

Owned by Jayden Imel.

- Worker URL (intended, deploy pending): https://rowdy.areturns13.workers.dev
- Health check: https://rowdy.areturns13.workers.dev/health
- Repo: https://github.com/palmyflask/Rowdy · Folder: [`rowdy/`](rowdy/)
- Workers AI chat, no keys in source; labeled rules fallback if
  Workers AI is not enabled.

**rowdy-usage — weekly chat usage/limit**

Owned by Jayden Imel.

- Live dashboard URL: https://rowdy-usage.areturns13.workers.dev
- Health check: https://rowdy-usage.areturns13.workers.dev/health
- Usage: https://rowdy-usage.areturns13.workers.dev/usage
  (send `x-rowdy-user-id: <device-id>`)
- Folder: [`rowdy-usage/`](rowdy-usage/)
- Default **100 chats/week** (`WEEKLY_CHAT_LIMIT`), Monday 00:00
  America/Chicago reset, warnings at 80%/90%, HTTP 429 at 100% with
  `resetAt`; failed/blocked chats do not count; KV persistence.

---

## Deploy

1. Create the usage KV namespace and paste its ID into
   `rowdy-usage/wrangler.toml`.
2. Add GitHub secrets `CLOUDFLARE_API_TOKEN` +
   `CLOUDFLARE_ACCOUNT_ID`.
3. Run **Actions → Deploy all Rowdy Cloudflare (6 repos + usage)**.

Full steps: [docs/DEPLOY.md](docs/DEPLOY.md).

## Verify

```sh
for h in apiv2 apiv3 rowdy-usage rowdy apiv30; do
  curl https://$h.areturns13.workers.dev/health; echo
done
curl https://apiv3.areturns13.workers.dev/api/health
curl -H 'x-rowdy-user-id: demo-device-1' \
  https://rowdy-usage.areturns13.workers.dev/usage
```

Only call a service live after its health check returns
`"status":"healthy"`.

## Develop

```sh
npm test       # workers, usage, gateway, structure tests
npm run check  # syntax-check every worker
```
