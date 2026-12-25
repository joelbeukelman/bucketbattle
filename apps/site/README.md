# Bucket Battle website (bucketbattle.app)

Static HTML, no build, deployed by the Vercel project `bucketbattle-site` (root directory `apps/site`; see `docs/launch/HOSTING.md`).

- `index.html`, `landing.css`, `landing.js`: the landing page. You're the drummer: each opponent's battle plays from behind your two drums, sharp inside the centre frame and soft around it (one video, drawn small into a canvas for the soft part). The beat lane is playable: the drummer's phrase, then yours, with F and J or a tap on each drum.
- `video/pov-<id>.mp4`, `img/pov-<id>.jpg`, `img/face-<id>.jpg`: one loop, poster and face per drummer, recorded from the game with `pnpm site-loops <Name>` and `tools/site-loop-encode.sh`.
- `audio/`: one low and one high hit per drum kit, from the game's CC0 samples.
- `privacy/`, `terms/`, `support/`: legal drafts (placeholders highlighted).
- `squarespace/`, `img/screen-*`, `site.css`, `bucket-cut.css`, `img/wordmark.svg`: from the first, static version; the legal pages still use `site.css`.

`pnpm build:site` also copies this folder to `/launch/` on the game's own deployment.
