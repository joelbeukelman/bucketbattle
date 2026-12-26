# Bucket Battle on the App Store: launch checklist

Drafted 2026-12-25. Apple's rules change; each item says where to check. **Joel** marks steps only the account holder can do (enrolling, paying, accepting Apple's terms, signing). Everything else Claude can prepare on a branch.

The plan was always Capacitor (ARCHITECTURE.md §1 and §8): the same web build, bundled inside a native iOS app that shows it in a WKWebView. The game already budgets for that (iPhone 12 in a WKWebView, safe areas, touch-first, no network calls once loaded).

## 0. Decisions first (Joel)
- [ ] **Who publishes it.** As an individual, the App Store shows your personal name as the seller. As an organisation (for example Underscore Final) it shows the company name, but Apple needs a legal entity and a free D-U-N-S number, which can take a week or two to get.
- [ ] **Price.** Free, paid, or free with in-app purchases. Free is the fastest path: no tax or banking forms. Anything paid needs the Paid Apps Agreement, tax forms and a bank account in App Store Connect, and the legal pages need purchase terms.
- [ ] **iPhone only, or iPad too.** The game already lays out for iPad (U7). iPad means a second set of screenshots (13-inch, 2064 × 2752).
- [ ] **Bundle ID**, which can never change: suggested `com.<publisher>.bucketbattle`.
- [ ] **The web version: public or not.** Today `middleware.js` sends anyone who isn't signed in to the bklmn hub, so "Play on the web" would show strangers a sign-in. To open it, add the paths to `OPEN` or drop the lock for this project, and give it a public address such as `play.bucketbattle.app` (a Vercel domain, pointed there from Squarespace's DNS).
- [ ] **Silent switch.** Should the game play sound when the iPhone's Ring/Silent switch is on silent? Most music games do (`playback` audio session); `ambient` respects the switch.
- [ ] **EU trader status.** Apple asks every developer whether they're a "trader" under the EU Digital Services Act. Traders must show an address, phone and email on the EU store page. Without an answer, the app isn't offered in the EU.

## 1. Accounts and tools (Joel)
- [ ] Apple Account with two-factor authentication.
- [ ] **Enroll in the Apple Developer Program**, US$99 a year: https://developer.apple.com/programs/enroll/ . Accept the Program License Agreement.
- [ ] A Mac with **Xcode 26 or later**. Since 28 April 2026, uploads must be built with the iOS 26 SDK (https://developer.apple.com/news/upcoming-requirements/). No Mac: a hosted Mac build service (Xcode Cloud, Codemagic and others) can build and upload instead.
- [ ] An iPhone for testing, ideally an older one (iPhone 12-class is the performance budget).
- [ ] App Store Connect: confirm the Free Apps agreement is active (Business section). Paid apps: sign the Paid Apps Agreement and add tax and banking.

## 2. Code (Claude, on a branch, merged only on Joel's yes)
- [x] Add Capacitor to `apps/game` (`@capacitor/core`, `@capacitor/cli`, `@capacitor/ios`), `capacitor.config.ts` with the bundle ID, app name "Bucket Battle", `webDir: dist`.
- [x] `npx cap add ios`: an Xcode project at `apps/game/ios`, committed. Build loop: `pnpm build && npx cap sync ios`, then open in Xcode.
- [x] **Saves that survive.** iOS can clear a WebView's local storage when the phone runs low on space. Move saves (`packages/play/src/saves.ts`, `wireless.ts`, `radio/stations.ts`) behind a small storage adapter: `@capacitor/preferences` in the app, `localStorage` on the web.
- [x] **Audio session.** (`.playback` set; the phone checks are still to do) Set the category Joel picks (§0) in the app delegate; resume the Web Audio context when the app returns from the background, and pause music when it leaves. Re-check `pnpm timing-check` and wireless-headphone delay on a real phone.
- [x] Full screen: status bar hidden in play, no rubber-band scroll, no long-press callouts or link previews, orientation set to what the game supports.
- [ ] Optional, cheap wins: haptics on drum hits (`@capacitor/haptics`), a native splash screen in the game's colours.
- [ ] Keep the studio, dev hooks and the sign-in lock out of the app build (the studio is a separate app already; dev hooks are behind `import.meta.env.DEV`; the middleware only runs on Vercel).
- [x] **App icon** (draft in place): one 1024 × 1024 PNG, no transparency, no rounded corners (Apple rounds it). Draft: `apps/site/squarespace/app-icon-draft-1024.png`. For iOS 26's layered "Liquid Glass" icons, Apple's Icon Composer can make light, dark and tinted versions.
- [x] Launch screen (storyboard) in the game's dark warm colour, so there's no white flash.
- [x] `Info.plist`: `ITSAppUsesNonExemptEncryption = NO` (the game uses no encryption beyond Apple's own), display name, supported orientations.
- [x] **Privacy manifest** (`PrivacyInfo.xcprivacy`): no data collected, no tracking. Capacitor and its plugins ship their own manifests; Preferences uses `UserDefaults`, which needs its listed reason (since 1 May 2024 uploads are rejected without them).
- [ ] Measure on the phone: frame rate in the city and in battle, memory, load time, battery after 20 minutes. The app bundle is roughly the web build plus the radio songs (about 18 MB) and drum samples (about 2 MB), well under Apple's limits.
- [x] Versioning: marketing version 1.0.0, build number raised on every upload.

### Building the app (done on a branch, Dec 25 2026)
- Capacitor 8 with Swift Package Manager, so no CocoaPods. Bundle ID `com.underscorefinal.bucketbattle` (in `apps/game/capacitor.config.ts` and the Xcode project; change both before the app is created in App Store Connect if you want another).
- On a Mac: `pnpm install`, then `pnpm ios` (builds the game and copies it into the app), then `pnpm ios:open` to open Xcode. Pick your team under Signing & Capabilities, choose a phone and press Run.
- Defaults picked, each easy to change: iPhone only (`TARGETED_DEVICE_FAMILY`), portrait and landscape, sound on silent (`AppDelegate.swift`, `.ambient` to follow the switch), status bar hidden, version 1.0.0 (1).
- Not done yet: haptics, a real phone check of frame rate, memory and audio delay, the final icon.

## 3. App Store Connect (Joel clicks; Claude drafts the words)
- [ ] Create the app: name "Bucket Battle" (names are unique on the store; have a fallback like "Bucket Battle: Street Drums"), bundle ID, SKU, primary language.
- [ ] **Category**: Games, subcategory Music (second choice: Arcade).
- [ ] **App Privacy** questionnaire: "Data Not Collected". This matches the game today. If analytics, crash reporting, accounts or purchases are added later, the answers and the privacy policy change first.
- [ ] **Age rating**: answer Apple's questionnaire (new rating system since January 2026). Nothing in the game today should push it past the lowest rating, but answer from what's actually in it (the "battles" are drum battles; check any words or posters in the shops).
- [ ] **Content rights**: confirm you have the rights to everything in the app. Drum and band samples are CC0. The 20 radio songs were made with Suno on a Pro plan (assets/radio/README.md): check Suno's terms for commercial use of songs made while subscribed, and keep the receipts.
- [ ] URLs: **Privacy Policy URL (required)**, **Support URL (required)**, Marketing URL (the landing page, optional). All three come from the Squarespace site.
- [ ] Licence agreement: use Apple's Standard License Agreement (the default). The Terms of Use page adds Apple's required wording for the web and for anyone reading.
- [ ] Listing text: name (30 characters), subtitle (30), promotional text (170), description (up to 4,000), keywords (100), copyright line. Draft in `STORE-LISTING.md`.
- [ ] **Screenshots**: at least one for the iPhone 6.5–6.9-inch "Dynamic Island" size (1206 × 2622 or 1179 × 2556 portrait), up to 10; plus the 13-inch iPad (2064 × 2752) if iPad is supported. PNG or JPEG, no transparency. Can be made with `pnpm shots`-style captures at those sizes, framed or plain. Optional app preview video, up to 30 seconds.
- [ ] Pricing and availability (countries, release date).
- [ ] Review notes: "No account or sign-in. Tap New Game, make a character, walk to the drummer with the yellow ring and tap Battle. Wireless headphones: Pause → Wireless headphones calibrates Bluetooth delay."

## 4. Test and ship
- [ ] Archive in Xcode → upload to App Store Connect (Xcode Organizer or Apple's Transporter app).
- [ ] **TestFlight**: internal testers (your team, up to 100) can play builds straight away. External testers (friends, by email or a public link) need a short Beta App Review first.
- [ ] Fix what testers find; upload new builds as needed.
- [ ] Submit for review. Apple says most submissions are reviewed within a day or two. Choose "manually release" so you pick the launch moment.
- [ ] Common reasons games like this get sent back, and how this one avoids them:
  - *Minimum functionality / "just a website" (guideline 4.2)*: the whole game is bundled, works offline, opens no browser views and has no web-page chrome.
  - *Incomplete app (2.1)*: no placeholder screens, "coming soon" text or test content inside the app; links in the app must work.
  - *Privacy (5.1)*: the privacy policy URL works and matches the App Privacy answers.
- [ ] On launch day: swap the landing page's placeholder badge for Apple's official "Download on the App Store" badge (https://developer.apple.com/app-store/marketing/guidelines/) with the app's link, and add the Smart App Banner tag (`apple-itunes-app`) if the Squarespace plan allows code injection.

## Costs so far
| What | Cost | Who pays |
|---|---|---|
| Apple Developer Program | US$99 a year | Joel |
| Domain bucketbattle.app | $30 a year (Squarespace, 2026-12-25) | Joel |
| Squarespace site plan | shown at checkout; Basic has no custom code, Core and up do | Joel |
| A Mac with Xcode, or a hosted Mac build service | if you don't have one | Joel |
| Lawyer review of the legal pages | optional, recommended | Joel |
