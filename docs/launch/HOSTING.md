# Hosting bucketbattle.app

Decided 2026-12-25 (Joel): the landing page is animated custom code, which Squarespace blocks can't hold, so it's hosted on **Vercel**. Squarespace keeps the domain registration and its DNS.

- Vercel project: `bucketbattle-site` (team of the `bucketbattle` project), linked to this repo with root directory `apps/site`, no build step. Production deploys from `main`; branches get preview deployments behind Vercel's sign-in.
- Domains on the project: `bucketbattle.app` (production) and `www.bucketbattle.app` (308 redirect to the bare domain).
- The project's first deployment (branch `claude/launch-site`, commit 9b87073) became its production deployment, so bucketbattle.app serves it as soon as the DNS below is in place. Later production deploys come from `main`; vercel.app addresses are behind Vercel's sign-in, only the custom domain is public.

## DNS records (Joel, in Squarespace → Domains → bucketbattle.app → DNS)
Values as Vercel recommended on 2026-12-25 (`get_domain_config`):

| Host | Type | Value |
|---|---|---|
| @ | A | 216.198.79.1 |
| @ | A | 64.29.17.1 |
| www | CNAME | 70b814484fa96fbd.vercel-dns-017.com |

Delete Squarespace's default records first (the four `@` A records 198.185.159.144/145 and 198.49.23.144/145, and `www` CNAME `ext-sq.squarespace.com`), usually shown as the "Squarespace Defaults" preset. Vercel issues the HTTPS certificate by itself once the records resolve (`.app` needs HTTPS).

## Later
- `play.bucketbattle.app` is the public web game, linked from the landing page's **Play on the web** button. `middleware.js` opens the sign-in lock on that host only, and keeps `/studio/` locked there; `bucketbattle.binary.bklmn.xyz` stays fully locked. To go live: add `play.bucketbattle.app` to the `bucketbattle` Vercel project and add the `play` CNAME it asks for in Squarespace.
- Smart App Banner: add `<meta name="apple-itunes-app" content="app-id=…">` to `apps/site/index.html` at launch.

## Legal pages (filled in 2026-12-25)
Publisher Underscore Final, 5358 Waddell Hollow Rd, Franklin, TN 37064 (Joel), effective December 25, 2026, Tennessee law. Not yet reviewed by a lawyer. The support address support@bucketbattle.app has to exist (a mailbox or a forward) before launch. Update the privacy page before adding analytics, accounts, purchases, ads or crash reports. The site self-hosts its font, so it makes no third-party requests.
