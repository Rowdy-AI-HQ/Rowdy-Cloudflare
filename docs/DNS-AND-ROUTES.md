# Rowdy DNS and routes (no domain purchase)

Owned by Jayden Imel.

## Live free routes

- Main org website (Cloudflare): https://rowdy-website.areturns13.workers.dev/
- Main org website (GitHub Pages): https://rowdy-ai-hq.github.io/Rowdy-Website/
- Website through gateway: https://apiv3.areturns13.workers.dev/site/
- palmAi chat (GitHub Pages): https://rowdy-ai-hq.github.io/Card-a-Rowt/
- palmAi chat (Cloudflare Worker): https://palmai-chat.areturns13.workers.dev/ (code in palmai-chat/)
- Usage dashboard: https://rowdy-usage.areturns13.workers.dev/
- APIv3 gateway: https://apiv3.areturns13.workers.dev/health
- APIv2: https://apiv2.areturns13.workers.dev/health
- GitHub org: https://github.com/Rowdy-AI-HQ
- YouTube: channel coming soon (placeholder on website)

## Existing zone

The Cloudflare account has zone palmyflask.duckdns.org, but it is Pending ownership verification. DuckDNS subdomains cannot delegate nameservers to Cloudflare, so records/routes on that zone will not resolve publicly until a real domain Ji controls is added and its nameservers point to Cloudflare.

## Custom domain choice needed from Ji

No purchase was made. To get a custom domain, Ji must choose/own a domain (for example rowdyai.example) and either buy it or point its nameservers to Cloudflare. Then add Worker custom domains / routes:

- www.<domain> and <domain> -> rowdy-website
- chat.<domain> -> palmai-chat
- usage.<domain> -> rowdy-usage
- api.<domain> -> apiv3

Cloudflare creates the DNS records automatically for Worker custom domains on an active zone.
