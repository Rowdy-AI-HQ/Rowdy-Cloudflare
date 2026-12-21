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
