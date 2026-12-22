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
- Repo: https://github.com/Rowdy-AI-HQ/APIv2 · Folder: [`apiv2/`](apiv2/)
- Routes: `/health`, `/version`, `/cards`, `/deck`, `/draw`, `POST /chat`

**APIv3 — Rowdy gateway**

Owned by Jayden Imel.

- Live Gateway URL: https://apiv3.areturns13.workers.dev
- Health check: https://apiv3.areturns13.workers.dev/health
- Website through gateway: https://apiv3.areturns13.workers.dev/site/
- API through gateway: https://apiv3.areturns13.workers.dev/api/health
- Repo: https://github.com/Rowdy-AI-HQ/APIv3 · Folder: [`apiv3/`](apiv3/)
- Proxies `/chat`, `/cards` and `/api/*` to APIv2; `/site/*` to the
  Rowdy-Website Pages site.

**Rowdy-Website — official website**

Owned by Jayden Imel.

- Live website URL: https://rowdy-website.areturns13.workers.dev (also https://rowdy-ai-hq.github.io/Rowdy-Website/)
- Health check: https://rowdy-website.areturns13.workers.dev/ (homepage) and
  https://apiv3.areturns13.workers.dev/site/ through the gateway
- Repo: https://github.com/Rowdy-AI-HQ/Rowdy-Website · Folder: [`rowdy-website/`](rowdy-website/)
- Chat shows the dark “Usage remaining / X% left” card.

**Card-a-Rowt — Rowdy card app (web/mobile PWA)**

Owned by Jayden Imel.

- Pages URL (intended, deploy pending): https://card-a-rowt.pages.dev/?platform=mobile
- Health check: https://card-a-rowt.pages.dev/ (app shell)
- Repo: https://github.com/Rowdy-AI-HQ/Card-a-Rowt · Folder: [`card-a-rowt/`](card-a-rowt/)


## Connected ecosystem (all 7 repos)

Shared config: [`config/ecosystem.json`](config/ecosystem.json) — the same ecosystem map lives in every repo.

**API flow:** Website/Card -> APIv3 -> APIv2 -> Rowdy. Rowdy-Website and Card-a-Rowt call the APIv3 gateway (`POST /chat`, `GET /health`) and fall back to APIv2 directly; APIv2 mirrors the Rowdy local logic (provider optional); APIv30 is the runner and also imports the Rowdy module directly; Rowdy-Cloudflare holds the Cloudflare deploy code/config.

- [Rowdy](https://github.com/Rowdy-AI-HQ/Rowdy) — AI module · [README](https://github.com/Rowdy-AI-HQ/Rowdy#readme) · [config](https://github.com/Rowdy-AI-HQ/Rowdy/blob/main/config/ecosystem.json)
- [Rowdy-Website](https://github.com/Rowdy-AI-HQ/Rowdy-Website) — Website · [README](https://github.com/Rowdy-AI-HQ/Rowdy-Website#readme) · [config](https://github.com/Rowdy-AI-HQ/Rowdy-Website/blob/main/config/ecosystem.json)
- [APIv30](https://github.com/Rowdy-AI-HQ/APIv30) — Runner · [README](https://github.com/Rowdy-AI-HQ/APIv30#readme) · [config](https://github.com/Rowdy-AI-HQ/APIv30/blob/main/config/ecosystem.json)
- [APIv3](https://github.com/Rowdy-AI-HQ/APIv3) — Gateway · [README](https://github.com/Rowdy-AI-HQ/APIv3#readme) · [config](https://github.com/Rowdy-AI-HQ/APIv3/blob/main/config/ecosystem.json)
- [Rowdy-Cloudflare](https://github.com/Rowdy-AI-HQ/Rowdy-Cloudflare) — Cloudflare deploy · [README](https://github.com/Rowdy-AI-HQ/Rowdy-Cloudflare#readme) · [config](https://github.com/Rowdy-AI-HQ/Rowdy-Cloudflare/blob/main/config/ecosystem.json)
- [APIv2](https://github.com/Rowdy-AI-HQ/APIv2) — API service · [README](https://github.com/Rowdy-AI-HQ/APIv2#readme) · [config](https://github.com/Rowdy-AI-HQ/APIv2/blob/main/config/ecosystem.json)
- [Card-a-Rowt](https://github.com/Rowdy-AI-HQ/Card-a-Rowt) — App · [README](https://github.com/Rowdy-AI-HQ/Card-a-Rowt#readme) · [config](https://github.com/Rowdy-AI-HQ/Card-a-Rowt/blob/main/config/ecosystem.json)

**Live / health dashboard:** [Ecosystem health](https://rowdy-ai-hq.github.io/Rowdy-Website/ecosystem.html) · [Website](https://rowdy-ai-hq.github.io/Rowdy-Website/) · [Usage dashboard](https://rowdy-usage.areturns13.workers.dev/) · [APIv3 health](https://apiv3.areturns13.workers.dev/health) · [APIv2 health](https://apiv2.areturns13.workers.dev/health) · [Website through gateway](https://apiv3.areturns13.workers.dev/site/) · [Card-a-Rowt live](https://rowdy-ai-hq.github.io/Card-a-Rowt/)

**Runner (APIv30):** `npm install && node src/index.js all` (also `gateway`, `health`, `chat "hello"`, `serve --port 3001`). **Cloudflare deploy:** from [Rowdy-Cloudflare](https://github.com/Rowdy-AI-HQ/Rowdy-Cloudflare) (`docs/DEPLOY.md`) or `npx wrangler deploy` in APIv2/APIv3, then verify `/health`.
