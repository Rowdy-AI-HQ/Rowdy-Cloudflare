# Deploying all of Rowdy to Cloudflare

By Jayden Imel. This repo is the Cloudflare-only home for **all six
Rowdy repos** (Rowdy-Website, Card-a-Rowt, APIv2, APIv3, APIv30,
Rowdy) plus `rowdy-usage`. See [ARCHITECTURE.md](ARCHITECTURE.md).

## “There is nothing here yet” = not deployed yet

Cloudflare's placeholder page (cloud illustration, “There is nothing
here yet — If you expect something to be here, it may take some
time.”) is **not a code error**. It means the
`areturns13.workers.dev` subdomain exists, but **no Worker with that
name has been deployed to it yet**. A successful deploy replaces it
with JSON (`/health` → `"status":"healthy"`), usually within a
minute. Do not claim a URL is live until `/health` proves it.

> Note (2026-12-21): dashboard sign-in was blocked by Cloudflare
> Turnstile in the automation browser, so deployment is
> **deploy-ready but not yet live**. The steps below finish it.

## 1. Create the usage KV namespace

`rowdy-usage` needs KV persistence:

```sh
npx wrangler login
npx wrangler kv namespace create USAGE_KV
npx wrangler kv namespace create USAGE_KV --preview
```

Paste the returned IDs into `rowdy-usage/wrangler.toml`
(`id` / `preview_id`, replacing `REPLACE_WITH_*`) and commit.
Dashboard alternative: Workers & Pages → KV → Create namespace,
copy its ID. Without KV, usage falls back to in-memory storage
(tests/dev only, labeled `storage: "memory"`).

## 2. Add GitHub secrets

Cloudflare → My Profile → API Tokens → Create Token → **“Edit
Cloudflare Workers”** template (add Pages edit permission if asked).
Copy your Account ID (Workers & Pages overview).

GitHub repo → Settings → Secrets and variables → Actions:

- `CLOUDFLARE_API_TOKEN`
- `CLOUDFLARE_ACCOUNT_ID`

Never commit these values.

## 3. Run the workflow

**Actions → Deploy all Rowdy Cloudflare (6 repos + usage) → Run
workflow.** Order: APIv2 → APIv3 → rowdy-usage → Rowdy AI → APIv30
(cron), health-verified; then Rowdy-Website and Card-a-Rowt to
Cloudflare Pages (checked out from their own repos, preserved).

For just APIv2+APIv3, the older **Deploy Cloudflare Workers (APIv2 +
APIv3)** workflow still works.

## Local alternative

```sh
npx wrangler login
npm run deploy   # all five workers
# Pages:
npx wrangler pages deploy <Rowdy-Website checkout> --project-name rowdy-website
```

## Verify

```sh
for h in apiv2 apiv3 rowdy-usage rowdy apiv30; do
  curl https://$h.areturns13.workers.dev/health; echo
done
curl -H 'x-rowdy-user-id: demo-device-1' \
  https://rowdy-usage.areturns13.workers.dev/usage
curl -X POST https://apiv3.areturns13.workers.dev/chat \
  -H 'content-type: application/json' -d '{"message":"Howdy Rowdy!"}'
```

Healthy = `"status":"healthy"` everywhere; usage returns
`percentUsed/percentRemaining/resetAt`; chat returns a `reply` with
`"source":"APIv3"`.

## Weekly limit settings

- `WEEKLY_CHAT_LIMIT` in `rowdy-usage/wrangler.toml` (default **100**
  chats/week) or dashboard Variables.
- Week resets **Monday 00:00 America/Chicago**
  (`WEEK_TIMEZONE`).
- Warnings at 80%/90%; HTTP 429 at 100% with `resetAt`.

## Troubleshooting

- **Still “nothing here yet”** → not deployed, wrong account, or
  worker name mismatch (must be exactly `apiv2`, `apiv3`,
  `rowdy-usage`, `rowdy`, `apiv30`).
- **Turnstile blocks dashboard sign-in** → sign in yourself in a
  normal browser, or use the GitHub Actions deploy (no dashboard
  sign-in needed once secrets exist).
- **`gateway_upstream_unavailable`** → deploy APIv2 before APIv3.
- **401/403 in Actions** → token permissions or wrong account ID.
