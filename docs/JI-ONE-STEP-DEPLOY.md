# Ji — your ONE step to fix “There is nothing here yet”

`apiv3.areturns13.workers.dev` shows that page because the Worker
**has not been deployed yet**. All code and workflows are ready.
Cloudflare sign-in in the automation browser is blocked by
Turnstile, so pick **one** of these (no codes/tokens in chat, ever):

## Option A (best): add two GitHub secrets, then press Run

1. Cloudflare (your normal browser) → My Profile → API Tokens →
   Create Token → **“Edit Cloudflare Workers”** template → copy token.
   Also copy your **Account ID** (Workers & Pages overview).
2. GitHub → `palmyflask/Rowdy-Cloudflare` → Settings → Secrets and
   variables → Actions → add:
   - `CLOUDFLARE_API_TOKEN` = the token
   - `CLOUDFLARE_ACCOUNT_ID` = the account ID
3. Actions → **Deploy core (APIv2 + APIv3 + rowdy-usage)** →
   **Run workflow**.

That deploys APIv2, verifies `/health`, deploys APIv3, verifies
`/health`, `/api/health`, and `/chat`. The “nothing here yet” page
is then replaced by JSON. (rowdy-usage also needs its KV namespace
ID in `rowdy-usage/wrangler.toml` — the workflow tells you exactly
that if it is missing, without blocking APIv2/APIv3.)

## Option B: sign in yourself in this browser

Take over the browser tab at https://dash.cloudflare.com/login,
pass verification and sign in as the areturns13 account, then hand
it back. Deployment can then be finished from the dashboard /
Wrangler and health-verified immediately.

## After either option, verify

- https://apiv2.areturns13.workers.dev/health → `"status":"healthy"`
- https://apiv3.areturns13.workers.dev/health → `"status":"healthy"`
- https://apiv3.areturns13.workers.dev/api/health → healthy
- https://rowdy-usage.areturns13.workers.dev/health → healthy

Until those return healthy, the URLs are **intended / deploy
pending** — not live.
