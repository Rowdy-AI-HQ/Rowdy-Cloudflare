# Rowdy on Cloudflare — architecture

This repo is the **Cloudflare-only** home for **all six Rowdy GitHub
repos** (plus the new usage worker). The original repos are preserved
as-is; this repo holds their Cloudflare code/config/docs/workflows.

| # | GitHub repo | Folder here | Cloudflare product | Intended URL |
| --- | --- | --- | --- | --- |
| 1 | [Rowdy-Website](https://github.com/palmyflask/Rowdy-Website) | `rowdy-website/` | Pages | https://rowdy-website.pages.dev |
| 2 | [Card-a-Rowt](https://github.com/palmyflask/Card-a-Rowt) | `card-a-rowt/` | Pages (web/mobile PWA; desktop stays Electron) | https://card-a-rowt.pages.dev |
| 3 | [APIv2](https://github.com/palmyflask/APIv2) | `apiv2/` | Worker (server: health/cards/chat) | https://apiv2.areturns13.workers.dev |
| 4 | [APIv3](https://github.com/palmyflask/APIv3) | `apiv3/` | Worker (gateway → APIv2) | https://apiv3.areturns13.workers.dev |
| 5 | [APIv30](https://github.com/palmyflask/APIv30) | `apiv30/` | Worker + Cron Trigger (runner) | https://apiv30.areturns13.workers.dev |
| 6 | [Rowdy](https://github.com/palmyflask/Rowdy) | `rowdy/` | Worker + Workers AI (AI module) | https://rowdy.areturns13.workers.dev |
| + | — (new) | `rowdy-usage/` | Worker + KV (weekly chat usage/limit) | https://rowdy-usage.areturns13.workers.dev |

## How a chat flows

```
Card-a-Rowt AI Mode / Rowdy-Website chat
  1. POST rowdy-usage /chat/check   (weekly limit gate; 429 at 100%)
  2. POST apiv3 /chat               (gateway)
       -> POST apiv2 /chat          (Workers AI or labeled rules)
  3. If apiv3 fails: POST apiv2 /chat directly
  4. If both fail: labeled on-device local fallback (not AI),
     and POST rowdy-usage /chat/refund so the failed chat
     does not count toward the weekly limit
```

## Weekly chat usage (rowdy-usage)

- Default limit **100 chats/week** per user/device
  (`WEEKLY_CHAT_LIMIT`, configurable in `rowdy-usage/wrangler.toml`
  or the dashboard).
- Calendar week: **Monday 00:00 America/Chicago** → next Monday.
- `GET /usage` returns `used, limit, percentUsed,
  percentRemaining, weekStart, resetAt, warning, warningLevel`.
- UI shows a percent bar, used/limit, reset date/time, warnings at
  **80%** and **90%**, and at **100%** a clear
  wait-until-reset message; new chats get HTTP **429** with
  `resetAt` until the week resets.
- Blocked and failed chats do not count (429 never increments;
  clients refund on failure).
- Identity is a stable device ID (`x-rowdy-user-id`); persistence is
  Cloudflare **KV** (`USAGE_KV` binding). In-memory fallback is only
  for tests/dev and is labeled `storage: "memory"`.

## Deploy

See [DEPLOY.md](DEPLOY.md). In short: add `CLOUDFLARE_API_TOKEN` +
`CLOUDFLARE_ACCOUNT_ID` secrets, create the usage KV namespace and
paste its ID into `rowdy-usage/wrangler.toml`, then run the
**Deploy all Rowdy Cloudflare** workflow. Until a worker is actually
deployed, its `*.workers.dev` hostname shows Cloudflare's
“There is nothing here yet” placeholder — that means *not deployed*,
not broken code.
