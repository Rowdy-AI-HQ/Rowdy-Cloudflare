# Deploying Rowdy APIv2 + APIv3 to Cloudflare

By Jayden Imel. This repo contains **only** the Cloudflare Workers:

| Folder | Worker name | URL after deploy | What it is |
| --- | --- | --- | --- |
| `apiv2/` | `apiv2` | https://apiv2.areturns13.workers.dev | The real API: `/health`, `/cards`, `/deck`, `/draw`, `POST /chat` |
| `apiv3/` | `apiv3` | https://apiv3.areturns13.workers.dev | Gateway that proxies to APIv2 and labels replies `APIv3` |

## “There is nothing here yet” — what that photo means

If you open `https://apiv2.areturns13.workers.dev` or
`https://apiv3.areturns13.workers.dev` and see Cloudflare's page:

> **There is nothing here yet** — “If you expect something to be here,
> it may take some time. Please check back again later.”

…that is **not a code error and not a broken website**. It means the
`areturns13.workers.dev` subdomain exists on the Cloudflare account,
but **no Worker named `apiv2` (or `apiv3`) has been deployed to it
yet**. Cloudflare shows that placeholder for any undeployed
`*.workers.dev` hostname.

The fix is to deploy (below). After a successful deploy, that page is
replaced by JSON, e.g. `GET /health` returns
`{"ok":true,"status":"healthy","service":"Rowdy APIv2",...}`.
It can take a minute to appear everywhere after the first deploy.

## Option A — GitHub Actions (recommended)

1. In Cloudflare: **My Profile → API Tokens → Create Token →
   “Edit Cloudflare Workers” template**. Copy the token.
2. In Cloudflare, copy your **Account ID** (Workers & Pages overview,
   right sidebar).
3. In this GitHub repo: **Settings → Secrets and variables →
   Actions → New repository secret**, add:
   - `CLOUDFLARE_API_TOKEN` — the token from step 1
   - `CLOUDFLARE_ACCOUNT_ID` — the account ID from step 2
4. **Actions → “Deploy Cloudflare Workers (APIv2 + APIv3)” →
   Run workflow.** It deploys `apiv2` first, checks its `/health`,
   then deploys `apiv3` and checks its `/health`.

Never commit the token or account ID to the repo — secrets only.

## Option B — Wrangler on your computer

```sh
npm install -g wrangler   # or use npx wrangler
npx wrangler login        # sign in to Cloudflare in the browser

cd apiv2 && npx wrangler deploy   # deploy APIv2 first
cd ../apiv3 && npx wrangler deploy # then the APIv3 gateway
```

## Option C — Cloudflare dashboard

Workers & Pages → Create → Worker → name it exactly `apiv2`, paste
`apiv2/src/index.js`, Deploy. Repeat with name `apiv3` and
`apiv3/src/index.js`. (Wrangler/Actions are preferred so the repo and
the deployed code stay in sync.)

## Verify

```sh
curl https://apiv2.areturns13.workers.dev/health
curl https://apiv3.areturns13.workers.dev/health
curl "https://apiv2.areturns13.workers.dev/cards?suit=spades"
curl -X POST https://apiv3.areturns13.workers.dev/chat \
  -H 'content-type: application/json' -d '{"message":"Howdy Rowdy!"}'
```

Expected: `apiv2 /health` → `"status":"healthy"`; `apiv3 /health`
→ `"status":"healthy"` with `"upstream":{"ok":true,...}`; chat
returns `{"ok":true,"reply":"...","source":"APIv3"}`.

## Workers AI (optional, for real AI replies)

`apiv2/wrangler.toml` declares an `[ai]` binding. If Workers AI is
enabled on the account, `POST /chat` answers with the model in
`AI_MODEL` and returns `"ai": true`. If not, chat still works with a
small rules engine and honestly returns `"ai": false`. Card-a-Rowt
labels local/on-device fallbacks separately either way.

## Troubleshooting

- **Still “nothing here yet”** → the deploy did not run, ran on a
  different Cloudflare account, or the worker name is not exactly
  `apiv2`/`apiv3`. Check Actions logs / `wrangler deployments list`.
- **`gateway_upstream_unavailable` from APIv3** → APIv3 is deployed
  but APIv2 is not. Deploy `apiv2/` first.
- **401/403 in Actions** → token missing “Workers Scripts: Edit”
  permission, or wrong `CLOUDFLARE_ACCOUNT_ID` secret.
