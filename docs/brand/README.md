# Bucket Battle brand book

The logo, colours, type, art style and voice of Bucket Battle, in one place for anyone designing for the game: the website, the App Store page, a poster, a T-shirt.

Everything here is taken from what the game and the website already do. Where something had to be drawn again or worked out, it says so (see [Where each file came from](#where-each-file-came-from)).

![Logo sheet](sheets/logo-sheet.png)

## What's in this folder

| Folder | What | Use it for |
|---|---|---|
| `logo/` | SVG logos: the wordmark in five versions, the bucket mark in three, the app icon | Anything that can take vectors: web, print, Figma, Illustrator |
| `png/` | The same logos as PNGs with transparent backgrounds (the app icon has its own sky) | Slides, social posts, places that won't take SVG |
| `fonts/` | Bucket Cut (the game's lettering) and Archivo (the website's type), with Archivo's licence | Mock-ups and layouts |
| `sheets/` | Preview pages: logo, clear space, colour, type | A quick look, or to send to someone |
| `art/` | Renders of the cast in the current style | Reference for illustrators and for picking key art |
| `source/build-brand.mjs` | The script that makes `logo/` and `png/` from the game's own code | Run it again if the letters change |

## The logo

### The wordmark

**BUCKET BATTLE** on two lines, every letter cut from card with a craft knife: straight edges, no two angles the same, each letter tipped a few degrees one way or the other. The U is a red bucket with a handle. The bucket is the one thing that makes the logo ours, so it always stays a bucket, even in one colour.

In the main version each letter has three layers:

1. **A paper edge** (`#F6F3EC`): the letter's shape grown outwards, as if cut out of a sheet, so the logo holds its own over a busy picture.
2. **An ink shadow** (`#1D1D22`): the letter again, thickened and dropped down and to the right.
3. **The letter's colour**: yellow, orange, teal or coral, in a set order (B yellow, C teal, K coral, E yellow, T teal; B yellow, A orange, T teal, T coral, L yellow, E teal).

The letters are drawn in code in `packages/play/src/home/Wordmark.tsx` (the game's home screen), on a card 60 units wide and 80 tall, and the website's header uses the same outlines.

### Versions

| File | Looks like | Use it |
|---|---|---|
| `wordmark-color.svg` | Coloured letters, paper edge, ink shadow | **The main logo.** Works on any background, photos included. Use it whenever you can. |
| `wordmark-cream.svg` | Cream letters with a soft shadow, the bucket in colour | On dark backgrounds and dark photos. This is the website header. |
| `wordmark-ink.svg` | Ink letters, the bucket in colour | On cream or white, where the colour version would be too loud (documents, letters, credits). |
| `wordmark-mono-ink.svg` | Everything in ink, bucket included | One-colour printing: stamps, embroidery, engraving, a fax. |
| `wordmark-mono-cream.svg` | Everything in cream | Reversed out of a single colour (a red T-shirt, a teal sticker). |
| `bucket-mark-color.svg` (and `-mono-ink`, `-mono-cream`) | The bucket alone | Avatars, favicons, a watermark, anywhere the wordmark would be too small. |
| `app-icon.svg` | The bucket on a warm orange-to-red sky, square | The iPhone app icon and anywhere the app is shown as a tile. `app-icon-rounded-preview.svg` shows it with corners, for mock-ups only. |

There's no one-line (horizontal) version: the game and the site only use the two-line one. If a long, low space ever needs one, it should be drawn from the same letters, not typed in a font.

### Clear space and minimum size

![Clear space](sheets/clear-space.png)

- **Clear space:** keep an empty margin around the logo of at least **x = half the height of one letter** (40 of the 80 units a letter is drawn on), measured from the paper edge. In the SVGs the viewBox already leaves some room; add the rest around it.
- **Smallest wordmark:** 92 px wide on screen (what the website uses on phones), 25 mm wide in print.
- **Smaller than that,** use the bucket mark: at least 16 px tall. The app icon is made for 1024 px down to 16 px (`png/app-icon-*.png`).

### Do

- Use the colour version first. It was made to sit on top of the game's busy streets.
- Give it room: the clear space above, and a calm part of the picture.
- Keep the letters' tilts and the bucket exactly as drawn. Scale the whole file, never single letters.
- On photos, use the colour or cream version, whichever reads better.

### Don't

- Don't type "Bucket Battle" in Bucket Cut or any other font and call it the logo. The logo is the drawing.
- Don't straighten, stretch, outline, add glow, bevel or 3D to the letters, and don't change their colours or order.
- Don't swap the bucket for a plain U, or the bucket for another object.
- Don't put the ink version on a dark background or the cream one on a light background.
- Don't crowd it with other logos or text inside the clear space.
- Don't round the corners of the app icon file: Apple rounds it.

## Colour

![Colour](sheets/palette.png)

Picked from the code: the logo (`Wordmark.tsx`), the game's screens (`packages/play/src/play.css`) and the website (`apps/site/landing.css`).

| Name | Hex | Where it's used |
|---|---|---|
| **Ink** | `#1C1714` | The website's background and dark text. Warm, nearly black. |
| **Bucket ink** | `#1D1D22` | The logo's outlines and shadows, the bucket's handle. A cooler black. |
| **Cream** | `#FBF4E6` | Text on dark, and the one button to press. |
| **Paper** | `#F6F3EC` | The logo's paper edge, the inside of the bucket's handle. |
| **Hit yellow** | `#FFD23F` | Logo letters; in the game and on the site it marks what's chosen, a hit on the beat, stars. |
| **Orange** | `#FF9F1C` | Logo letter A; the high drum in the game. |
| **Low teal** | `#2FC6B8` | Logo letters; the low drum, in the game and on the site. |
| **Coral** | `#FF7A59` | Logo letters K and T. |
| **Bucket red** | `#E63946` | The bucket's body. |
| **Rim pink** | `#FF8088` | The bucket's rim band. |
| **Shade red** | `#B8202F` | The bucket's shaded side. |
| **Slot** | `#7D1320` | Inside the bucket's rim. |
| **Amber** | `#F5B13D` | The high drum on the website (the game uses Orange for it). |
| **Brick** | `#B8432F` | Defined in the site's CSS, not used yet. |
| **Warm button** | `#F3E6CB` | The game's main button, with **Button ink** `#2A211A` text. |
| **App icon sky** | `#FFAC49` → `#FF8E53` → `#F56E57` → `#E45C52` → `#D0454D` | The icon's background, a round glow from the top left to the bottom right. |

**How colour is used.** The game's rule (`docs/VISUAL_PRINCIPLES.md`, U6) is that the frame stays quiet and warm and colour belongs to the music: drums, stars and wins. Cream is the one thing to press and yellow marks what's chosen. Teal is always the low drum and orange or amber the high drum, so don't swap them. In the city the streets are muted and the musicians wear the saturated colour (W2).

The game's menus sit on warm, see-through dark glass (`rgba(58,49,42,.8)` to `rgba(30,25,21,.84)`, blurred behind), not on flat colour.

## Type

![Type](sheets/type.png)

### Bucket Cut, the game's lettering

The logo's capitals drawn out into a whole alphabet, digits, punctuation and accents (`tools/build-font.ts`, run with `pnpm font`). Like the logo, every glyph is cut from card with straight edges. There's no lower case: the small letters are the same capitals cut a second time, a little differently, so the two Ts of "Battle" aren't twins.

- **For:** titles, character names, the one big button on a screen. Short words only.
- **How it looks in the game:** yellow or cream, sometimes with an ink outline and a drop shadow (as in the type sheet).
- **Licence:** made for Bucket Battle; it belongs to the project. `fonts/BucketCut-Regular.otf` was taken out of the game's CSS, where it lives.

### Archivo, the website's type

Used for everything on bucketbattle.app (`apps/site/fonts/archivo-latin.woff2`, a variable font the site hosts itself).

- **Headlines:** weight 800, width 112%, tight letter spacing (about −0.03 em), sentence case. "They play. You answer."
- **Text:** weight 400, 16 px, line height 1.5.
- **Labels and buttons:** weight 600.
- **Licence:** Archivo is by Omnibus-Type and is under the SIL Open Font License 1.1, which allows using, embedding and sharing it. The repo doesn't record the licence itself, so `fonts/Archivo-OFL.txt` is the licence file from the Google Fonts project, and `fonts/Archivo[wdth,wght].ttf` is the full font from the same place (the site uses a Latin-only subset).

### The game's other text

Everything in the game that isn't Bucket Cut is the phone's own rounded system face (SF Pro Rounded on iPhone), in normal case, in six sizes from 13 to 36 px that follow the phone's text size setting.

## Characters and art style

![The cast](art/cast-soft-3d.png)

As of December 26, 2026 every character is **soft, rounded, matte 3D** (`docs/VISUAL_PRINCIPLES.md`, C7):

- **Smooth, not faceted.** Faces and cheeks turn in curves and edges roll over. Sharp edges only where a real thing has one: a sole, a hat brim, a cuff, glasses.
- **Matte.** No shiny plastic, no glossy skin. Colour sits in flat areas, so plaid, stripes and prints keep crisp lines.
- **Proportions:** lanky teenagers about 6 to 6.5 heads tall, thin arms and legs, large ears, big dark heavy-lidded eyes, oversized hats and shoes (C5). Adults, shopkeepers, people on the street and pets get the same treatment.
- **Each character has four colours** (skin, main, second, accent, plus a pattern for plaid or stripes) and a clear silhouette: Gallon's patched beanie, Casey's cowboy hat, Rudy's tall shako (C3).
- **Instruments are a bit too big** and wear the character's accent colour, so a bucket or a snare reads from far away (C6).
- **The world is simpler than the people:** flat-shaded low-poly streets in muted colours and one light palette, so the musicians stand out (W2, W6, F1).

More references: `art/faces-soft-3d.png` (faces up close) and `art/pets-soft-3d.png` (pets). The cast and their looks are in `docs/characters/ROSTER.md`.

![Faces](art/faces-soft-3d.png)

**The logo and the 3D are two different hands on purpose:** the logo and the lettering are flat cut card; the characters and the city are soft 3D. Don't make the logo 3D, and don't make the characters look like cut paper.

## Voice

Worked out from the website, the App Store draft (`docs/launch/STORE-LISTING.md`) and the game's screens. Nothing in the repo sets it down yet.

- **Short and plain, like a beat.** Short sentences, often in pairs that answer each other: "They play. You answer." "Seven street drummers, one city block."
- **Talk to the player as "you".** They're the one doing it: "Hear the phrase, play it back on the beat, and take their corner."
- **About doing it yourself.** The story is a kid in a world of machine-made music who finds out they can make it by hand. Celebrate the person playing, never the tech.
- **Street, not slang.** Corners, buskers, tips, records, sticks. Use drummers' words where they're true (rudiments, phrase, on the beat), and explain nothing that the game shows.
- **Honest and calm.** Say what's true ("No account, no ads, nothing to sign up for") and nothing more. No hype, no exclamation marks in a row, no "epic" or "ultimate".
- **Sentence case** everywhere outside the logo, in the game and on the site.

| Write | Not |
|---|---|
| They play. You answer. | The ULTIMATE rhythm battle experience! |
| Hear the phrase, play it back on the beat. | Master complex rhythmic patterns with intuitive controls. |
| Win, and the next round is longer, faster and trickier. | Progressive difficulty scaling keeps you engaged! |

**Names:** the game is **Bucket Battle** (two words, both capitals). The publisher is **Underscore Final**. The website is **bucketbattle.app**.

## Where each file came from

| File | Source | Drawn again? |
|---|---|---|
| Wordmark, all versions | Letter outlines, colours and tilts read straight from `packages/play/src/home/Wordmark.tsx` by `source/build-brand.mjs` | **Colour:** exactly as the game's home screen draws it (without the letters' drop-in animation). **Cream:** exactly as the website header (`apps/site/index.html`). **Ink, one-colour ink, one-colour cream:** new, made from the same outlines for light backgrounds and one-colour printing. In the one-colour versions the bucket is a single shape with its rim slot cut out. |
| Bucket mark | The bucket from the same file | Same drawing; the one-colour versions are new. |
| App icon | Only existed as a 1024 px PNG (`apps/site/squarespace/app-icon-draft-1024.png`, the same image as the iPhone app's icon on the `claude/ios-app` branch) | **Redrawn as vectors.** The bucket is the logo's bucket; its size, place, edge widths and soft shadow, and the sky's colours, were measured and fitted to the PNG. The result matches it closely but not to the pixel. The app still uses the original PNG. |
| PNGs | Rendered from the SVGs with resvg | |
| Bucket Cut font file | Taken out of `packages/play/src/type/bucket-cut.css`, where the game keeps it | No |
| Archivo font file and licence | Google Fonts project (`github.com/google/fonts`, `ofl/archivo`) | No |
| Sheets | Made for this book | Preview pages only |
| Art | `docs/progress/2026-12-26-soft/` (renders from the December 26 polish) | No |

`apps/site/img/wordmark.svg`, `wordmark-mono.svg` and `apps/site/squarespace/wordmark.png` are older copies of the same wordmark from the first website; the files here replace them for design work.

**To rebuild the logos** after a letter changes: `node docs/brand/source/build-brand.mjs` from the repo root. For the PNGs too, install `@resvg/resvg-js` somewhere and point `NODE_PATH` at its `node_modules`.
