> **Superseded 2026-12-25.** The page became animated custom code and is hosted on Vercel; see `HOSTING.md`. Kept for the static version.

# Building the landing page in Squarespace

The page is designed in code (`apps/site/`, preview at `/launch/` on the branch's Vercel preview) and rebuilt in Squarespace with ordinary blocks, so it stays editable there. Everything to upload is in `apps/site/squarespace/`.

| File | Where it goes |
|---|---|
| `background-city.jpg` | Section background (1440 × 900, the city from above) |
| `wordmark.png` | Image block, the logo (transparent) |
| `phones.png` | Image block, the three phones (transparent) |
| `social-share.jpg` | Settings → SEO / social sharing image (1200 × 630) |
| `favicon-180.png` | Settings → Browser icon |
| `app-icon-draft-1024.png` | Not for the site: the draft App Store icon |

## 1. Domain and site (Joel, after saying yes to a domain)
1. Buy the domain in Squarespace Domains.
2. Create a new site from a blank template, name it "Bucket Battle", pick a site plan. Basic is enough for this page; Core or higher if you want the App Store Smart Banner (code injection) later.
3. Settings → Domains: connect the new domain to the site and make it primary.

## 2. The page: one section, one screen
1. Home page → a single section. Section settings: height **Full screen** (or 100%), background **image** `background-city.jpg`, overlay colour `#241814` at about 70% opacity, content width wide.
2. Two columns (on a phone Squarespace stacks them, which matches the code version):
   - **Left column**, top to bottom:
     - Image block: `wordmark.png`, about 480 px wide, no caption.
     - Heading (H2), colour `#FFD23F`: **MAKE THE BEAT. WIN THE BLOCK.**
     - Paragraph, colour `#FBF4E6`: *Cross the city, find the street drummers, and beat them at their own rhythm. They play, you answer, and every win makes the next battle longer, faster and harder.*
     - Button 1 (black, square-ish corners): **Coming soon on the App Store**. Later: replace with Apple's official badge image linked to the app.
     - Button 2 (pill, background `#FBF4E6`, text `#2A211A`): **Play on the web** → the public web game address once it's open.
     - Small text: *No account needed. Your progress stays on your device.*
   - **Right column**: image block `phones.png`, fill the column.
3. Footer: one line, `© 2026 [Publisher name]` on the left and links **Privacy · Terms · Support** on the right.
4. Fonts and colours (Site Styles): headings in a heavy rounded display face (the game's own lettering, Bucket Cut, can't be uploaded to Squarespace without a font file; the wordmark image carries the look). Body text in a rounded sans. Colours: dark `#2A1F1A`, cream `#FBF4E6`, yellow `#FFD23F`, orange `#FF9F1C`, teal `#2FC6B8`, coral `#FF7A59`, red `#E63946`.
5. Turn off anything that adds scrolling: no header navigation (or a minimal one), no announcement bar.

## 3. The legal pages
1. Add three pages: **Privacy** (`/privacy`), **Terms** (`/terms`), **Support** (`/support`). Hide them from the navigation; the footer links to them.
2. Copy each page's text from the preview (`/launch/privacy/`, `/launch/terms/`, `/launch/support/`) into a text block. Fill in every highlighted placeholder first: publisher name, support email, address, dates, state.
3. Create the support email address (for example support@bucketbattle.app; Squarespace sells Google Workspace mailboxes, or a forwarding address works).
4. If you turn on Squarespace analytics or the cookie banner, add a sentence about it to the privacy page.

## 4. Before the app launches
- The App Store Connect fields: Privacy Policy URL = `https://bucketbattle.app/privacy`, Support URL = `https://bucketbattle.app/support`, Marketing URL = `https://bucketbattle.app`.
- Launch day: swap button 1 for Apple's badge and link; Core plan and up: Settings → Advanced → Code Injection → Header: `<meta name="apple-itunes-app" content="app-id=APP_ID">`.
