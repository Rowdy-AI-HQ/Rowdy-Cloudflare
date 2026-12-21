# Rowdy-Cloudflare

The **Cloudflare-only** home for **all six Rowdy GitHub repos**, by
Jayden Imel. The original repos are preserved as-is; this repo holds
their Cloudflare code, config, docs, and deploy workflows — plus the
new weekly usage worker.

| GitHub repo | Folder | Cloudflare | Intended URL |
| --- | --- | --- | --- |
| [Rowdy-Website](https://github.com/palmyflask/Rowdy-Website) | `rowdy-website/` | Pages | https://rowdy-website.pages.dev |
| [Card-a-Rowt](https://github.com/palmyflask/Card-a-Rowt) | `card-a-rowt/` | Pages (web/mobile PWA) | https://card-a-rowt.pages.dev |
| [APIv2](https://github.com/palmyflask/APIv2) | `apiv2/` | Worker (server) | https://apiv2.areturns13.workers.dev |
| [APIv3](https://github.com/palmyflask/APIv3) | `apiv3/` | Worker (gateway) | https://apiv3.areturns13.workers.dev |
| [APIv30](https://github.com/palmyflask/APIv30) | `apiv30/` | Worker + Cron (runner) | https://apiv30.areturns13.workers.dev |
| [Rowdy](https://github.com/palmyflask/Rowdy) | `rowdy/` | Worker + Workers AI | https://rowdy.areturns13.workers.dev |
| — (new) | `rowdy-usage/` | Worker + KV (weekly limit) | https://rowdy-usage.areturns13.workers.dev |

Architecture: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) ·
Deploy: [docs/DEPLOY.md](docs/DEPLOY.md)

## Weekly chat usage

`rowdy-usage` tracks how much of their weekly chat each person has
used. Default **100 chats/week** (`WEEKLY_CHAT_LIMIT`, configurable),
calendar week **Monday 00:00 America/Chicago**.

- `GET /usage` → `used, limit, percentUsed, percentRemaining,
  weekStart, resetAt, warning, warningLevel`
- `POST /chat/check` counts a chat and returns the updated percent
- `POST /chat/refund` gives a failed chat back (failed/blocked chats
  do not count)
- At **100%**, new chats return **HTTP 429** with `resetAt` and a
  wait-until-next-week message
- Warnings at **80%** and **90%**

Card-a-Rowt AI Mode and Rowdy-Website chat show this as a dark
rounded usage card: small gray **“Usage remaining”** label, large
white dynamic **“74% left”**-style text (real percent remaining,
never hard-coded), percent bar, used/limit, and reset date/time.

## ⚠️ “There is nothing here yet” = not deployed yet

That Cloudflare placeholder page does **not** mean broken code. It
means the `areturns13.workers.dev` subdomain exists but **no Worker
with that name has been deployed to it yet**. Deploying replaces it
with JSON (`/health` → `"status":"healthy"`). Until deployment
actually succeeds, do not claim these URLs are live.

## Deploy

1. Create the usage KV namespace and paste its ID into
   `rowdy-usage/wrangler.toml` (see docs/DEPLOY.md).
2. Add GitHub secrets `CLOUDFLARE_API_TOKEN` +
   `CLOUDFLARE_ACCOUNT_ID`.
3. Run **Actions → Deploy all Rowdy Cloudflare (6 repos + usage)**.

Or locally: `npx wrangler login && npm run deploy` (workers; Pages
deploys are in the workflow).

## Verify

```sh
for h in apiv2 apiv3 rowdy-usage rowdy apiv30; do
  curl https://$h.areturns13.workers.dev/health; echo
done
curl -H 'x-rowdy-user-id: demo-device-1' \
  https://rowdy-usage.areturns13.workers.dev/usage
```

## Develop

```sh
npm test       # APIv2/APIv3, usage, APIv30, Rowdy, structure tests
npm run check  # syntax-check every worker
```
