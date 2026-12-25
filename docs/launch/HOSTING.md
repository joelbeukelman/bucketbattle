# Hosting bucketbattle.app

Decided 2026-12-25 (Joel): the landing page is animated custom code, which Squarespace blocks can't hold, so it's hosted on **Vercel**. Squarespace keeps the domain registration and its DNS.

- Vercel project: `bucketbattle-site` (team of the `bucketbattle` project), linked to this repo with root directory `apps/site`, no build step. Production deploys from `main`; branches get preview deployments behind Vercel's sign-in.
- Domains on the project: `bucketbattle.app` (production) and `www.bucketbattle.app` (308 redirect to the bare domain).
- The page goes live at bucketbattle.app once `apps/site` is on `main` (PR #50) **and** the DNS below is in place.

## DNS records (Joel, in Squarespace → Domains → bucketbattle.app → DNS)
Values as Vercel recommended on 2026-12-25 (`get_domain_config`):

| Host | Type | Value |
|---|---|---|
| @ | A | 216.198.79.1 |
| @ | A | 64.29.17.1 |
| www | CNAME | 70b814484fa96fbd.vercel-dns-017.com |

Delete Squarespace's default records first (the four `@` A records 198.185.159.144/145 and 198.49.23.144/145, and `www` CNAME `ext-sq.squarespace.com`), usually shown as the "Squarespace Defaults" preset. Vercel issues the HTTPS certificate by itself once the records resolve (`.app` needs HTTPS).

## Later
- `play.bucketbattle.app` for the public web game: add it to the `bucketbattle` project, open the sign-in lock (`middleware.js` OPEN or no lock), and add a `play` CNAME in Squarespace.
- Smart App Banner: add `<meta name="apple-itunes-app" content="app-id=…">` to `apps/site/index.html` at launch.
