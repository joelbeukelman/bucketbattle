# Bucket Battle website (landing + legal)

Static HTML, no build. `index.html` is the one-screen download page; `privacy/`, `terms/` and `support/` are the legal pages (drafts: placeholders are highlighted). `site.css` uses the game's colours and its lettering (`bucket-cut.css` is a copy of `packages/play/src/type/bucket-cut.css`; `img/wordmark.svg` is `Wordmark.tsx` as a file).

`pnpm build:site` copies this folder to `/launch/` on the Vercel deployment, as a preview. The real site is rebuilt in Squarespace: see `docs/launch/SQUARESPACE.md`; upload assets are in `squarespace/`.
