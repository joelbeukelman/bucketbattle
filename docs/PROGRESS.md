# Progress Log

Newest first. Each entry: what changed, decisions made, open questions, next up.
Maintained by the `log-progress` skill.

## Next up
- **New proportions: user review of all seven musicians and Pocket in battle, on a phone too** (`docs/characters/SCULPTED.md`).
0. Stars, fans and the waking city (ADR-0009): user review, on a phone too. The numbers are first guesses: star marks (80%, 92%), fans per reward, 62 stars for level 3. Then level 3 itself.
   Pause menu (ADR-0025): user review on a phone. Home, creator and pause still want a look on a phone (sound, frame rate and touch are unmeasured there).
   Drum shop (ADR-0012, ADR-0013): polish the sticks in the studio (`#sticks`) and decide when to build their playing effects, Tune and Show. The shop is open on level 2 and so is the record shop (ADR-0014): user review. Decide whether the drum shop's keeper becomes Bea, from the side stops doc. The side stops (ADR-0015): user review, by ear on a phone above all, and the words; first the three with a game of their own. Busking is built: user review on a phone, above all whether staying on the beat feels fair.
1. Look at the merged corner, level 2's light and the street sound on a phone; frame rate is unmeasured on real hardware.
2. Iterate characters by chat in the studio (https://claude.ai/artifact/MFTEEDnycEzCvnRYUyRdbe), one change request at a time.
3. Detail tweaks, place by place, both views (user picks the order). Done: Click's shop window, the record shop, Casey's garden. Suggested next: Dot's park, then the school yard, skate park and court.
4. Street versions: decide whether they still need pixel-art textures (C4) now that proportions and budget are right; at street size the pixels would be about 1 px.
5. Optional: a back view of Rudy would settle the back of the coat and hair.
6. Confirm how futuristic the city is (W9).
7. Battles: user review of the feel (now also the camera moves and first person), the unlock counts (Rudy after 3 wins, Dot after 5) and the beats; check audio delay on a real phone.
8. Rudiments: user review of the lessons in the studio (`#lessons`) and the matrix in `docs/RUDIMENTS.md`, judge the rewritten backing loops by ear (all 38, session 40), and play the new battles on a phone, all five tiers (the studio's playtest can start at any).

9. Small steps (ADR-0024): play Gallon's corner and Rudy's season 1 on a phone, above all the look-ahead rounds.
   Seasons (ADR-0020): user review of the matrix in `docs/LIBRARY.md`, the new grooves and the three bosses (Rook, Cadence, Echo), by eye and ear on a phone. Turnarounds for the bosses. Whether Deuce's later seasons get a band of their own.
10. The street people's wardrobe and runners (ADR-0026): user look in the playtest and while performing, on a phone; frame rate there.
11. Street furniture close up and the new footsteps and sticks (ADR-0021): user review by eye and ear, on a phone; run `pnpm sweep` and `pnpm soak` on level 2.

## Open questions
See `docs/ARCHITECTURE.md` §9.

---

## 2026-12-30 — Session 82: The iPhone app (built Dec 25–26, brought up to date with main)
- User: start wrapping the game for iOS, after the site and domain were set up and PR 50 merged.
- **Capacitor 8** in `apps/game` (`capacitor.config.ts`, Xcode project in `apps/game/ios`, Swift Package Manager, no CocoaPods). Loop: `pnpm ios` (build and copy into the app), then `pnpm ios:open` on a Mac with Xcode 26.
- **Saves that survive** (`packages/play/src/device-storage.ts`): saves, headphone delay and radio station still read localStorage, but in the app every write is copied to the phone's own settings store (`@capacitor/preferences`) and put back before the game loads (`apps/game/src/device.ts`). The web game is unchanged.
- Defaults Claude picked, each a one-line change: bundle ID `com.underscorefinal.bucketbattle` (can't change once the app exists in App Store Connect), iPhone only, portrait and landscape, sound plays on silent (`.playback` in `AppDelegate.swift`), status bar hidden, version 1.0.0 build 1, draft bucket icon, launch screen in the game's paper colour, privacy manifest saying nothing is collected or tracked.
- Joel built it on his Mac and ran it on an iPhone 16 (and the simulator): it opened, but loading and the curtain between places were slow and jerky. Changes: the curtain now lifts only once every shader is compiled (`compileAsync`) and frames run smoothly (at most 4 s), panels are solid in the app (no blur over the 3D), and the app's saves are restored before any game code reads them (`device.ts` no longer loads the whole `@bb/play`). Not yet seen on the phone again.
- Open: Joel's Apple Developer enrolment and a Mac (or a hosted Mac build service); the rest of `IOS-LAUNCH.md` §0.
- Dec 30, after Joel's second phone test (play fine; the first curtain still froze for a couple of seconds): the curtain now waits until the closed drum is on screen before building the next place, and its words pulse meanwhile (opacity only, so they keep moving). On phones the pause, level ring and view button stack down the left (the level name was meant to hide there but a later rule kept it showing, squeezing the ring); the map keeps the top right. After a win the card offers the next step and Play again only, without Back to the street.
- Dec 30: merged main (sessions 70–81: seasons, bosses, street performing, pause menu, the new street people) into the app branch, so one phone test covers everything.

## 2026-12-28 — Session 81: A wardrobe for the street people, and runners who run
- User: runner polish and a detail update across all the extras; the fans look low-fidelity next to the clothes and accessories of the
  cast, bosses and playables (ADR-0026).
- **Clothes**: each person now brings a second colour too, for prints, raglan sleeves, jacket trims, socks, laces, headphones, wristbands
  and braces (`#ff00ff` in a body's character). 35 bodies (was 16): a second outfit for every age and hairstyle and three runners, with
  chains, headphones, glasses, sunglasses, earrings and braces. A corner's crowd shares one outfit set, so it costs no extra draws.
- **Moving**: elbows bend; joggers wear running kit and run with bent arms swinging against the legs (they swung with them), a lean, knee
  drive and heel kick; walkers bob the right way; clappers clap in front of the chest; followers who catch up run.
- **Performing**: the front rows may get the battle build where the frame has room; crowd bodies are built ahead of need.
- Checked: typecheck, tests (new: outfits, runners, second colour, gait), pictures from the studio and level 2 (`pnpm extras-shots`,
  `pnpm fans-shots`, both new) in `docs/progress/2026-12-28-fans/`. Performing view 294,000 triangles (283,000 on `main`). **Not tried on a phone.**

## 2026-12-28 — Session 80: The pause menu puts you first
- User: the pause menu is hard to parse and the character view gets lost; maybe a little avatar that shows you can change your character
  and see your upgrades; other polish with the art department (ADR-0025).
- **You first**: picture, name, rank, fans, stars, tips and a bar to the next reward, with **Change your look** and **Drums and upgrades**
  (opens the Drums tab) right on it. Settings as two tiles; Resume moved down under the thumb.
- Checked: typecheck, tests, `flow-check` upright, on its side and on a computer (the computer and on-its-side runs still stop at
  "Save for later is off the screen" in the creator, as they do on `main`), a script that opens Drums from the menu.
  `career-check` and `stick-check` stop at a battle step before the menu, on `main` too. **Not tried on a phone.**

## 2026-12-28 — Session 79: The band's downbeat on every turn
- User: with the continuous music the song's downbeat doesn't always line up, so some grooves feel odd.
- Cause: a one-bar count-off between two-bar turns put every other turn in the middle of the band's two-bar loop (206 of 320 turn starts).
  Now the loop starts over on every turn and the count-in and count-offs play its last bar (`grooveCues`, ADR-0024). No new songs.
- Checked: tests (a new one over every battle), typecheck, build. **Not heard by anyone yet.**

## 2026-12-28 — Session 78: Small steps, and every repeat leads on
- User: Gallon has 7 exercises and the 4th is a wall of singles; the last ones (the paradiddle) belong in season 3. Then: the same for Rudy,
  easy flams that repeat, then very hard ones; each battle should climb in steps and not repeat itself (ADR-0024).
- **Rounds**: unchanged, 7 a battle (slow first song, then each song twice), 9 for a boss. Gallon has as many as everyone.
- **Corner**: Quarters and Eighths, Run and Walk, Speed Up (new). Single Stroke Roll and Single Paradiddle are season 3 encores.
- **Reordered** Rudy, Dot, Casey, Echo, and slowed Click's Double Paradiddle, so every battle climbs with no step over 2.5 (test).
- **Phrases**: the second round of a song looks ahead to the next one; no rotation at the corner or in season 1; season 3's long turns
  change more bars.
- Checked: tests, typecheck, build, the library. **Not run in a browser; not played on a phone or heard by anyone.**

## 2026-12-28 — Session 77: Street furniture close up; recorded footsteps and sticks
- User: another round of fidelity, polish and detail on the map elements (cars, trees, the rest) to match the characters; higher-fidelity
  sounds for the transition sticks and the walking.
- **Props** (ADR-0021): every street prop and tree is soft-shaded now, like the characters. Cars, lamps, signals, hydrants, bins,
  newspaper boxes, benches, planters and trees have a close-up build, rounded and with the small parts (car windows, wheels in arches,
  lights, plates, mirrors; lamp arms and heads; signal hoods; tree canopies of soft lumps), drawn only on blocks near the camera inside a
  triangle allowance that never takes the frame over 300k. Small parts skip the shadow pass.
- **Sounds**: footsteps are recordings (Kenney, CC0), hard on pavement and soft in parks and gardens; the curtain between places is a
  count-in on real sticks (VCSL claves, CC0) and the bucket. Sources in `packages/battle/src/samples/README.md`.
- Checked offline: renders of both builds side by side (Mitsuba, from the game's own geometry), tests (new `fine-props.test.ts`), typecheck,
  build. **Not run: `pnpm sweep` and `pnpm soak` (no browser here); not tried on a phone or heard by anyone.**

## 2026-12-27 — Session 76: Type that fits, and the band plays on
- User: bubble secondary text wraps too often and should be body text, not the header face; go through all the UI titling where it wraps oddly and make the type responsive. And in every battle the music stopped for the 4-count and started again with each turn: keep it playing the whole time so you can get into the groove, with the timing lined up.
- **The band plays on** (ADR-0006, consequences). One loop per stretch, unbroken from the count-in through both turns and every count-off; its top lands on the teacher's first note, so the count-in plays the end of the loop as a lead-in. The slow round has its band too, at its own tempo; a new stretch (tempo or lesson) starts the loop again on its own beat. The band now loads before the beat starts. Tests check every note against one unbroken loop; `pnpm timing-check` now also measures the metronome over the band during the count-off, and hears a soft hit on its own when a loud low bucket is still ringing over it (Rook's Crown Gallop and Rook's Move were flagged 24 to 26 ms off that way; alone they sit 0.3 ms from the beat). All 69 lessons pass.
- **Bubbles.** The count-in names the lesson in Bucket Cut and says "Slow round" or "Full speed" under it in the quiet face, beside the beat. Bubbles may take a balanced second line instead of running off a small screen.
- **Prompts and cards.** A name and its stars stay together; on a 320 px phone the buttons go under the words instead of off the edge. The prize line and its button wrap instead of squeezing the title to three lines. The radio pill shortens with an ellipsis. Running text wraps with `text-wrap: pretty` (no word alone on a line), titles and buttons with `balance`. Display sizes step down below 360 px wide and up from 1024 by 700.
- New `pnpm wrap-check`: home, creator, street prompts, every battle bubble, the result, pause and radio at nine sizes; fails on a display title that wraps, text that is cut off or runs off screen, and one word left alone. `ui-check`, `battle-check`, `flow-check` and `timing-check` take `CHROME_PATH`.
- Card copy: "…then you play it back, with the band all the way through. The first round is slow."
- Not yet tried on a phone.

## 2026-12-27 — Session 75: A band of its own for every song
- User, merging PR 62: new songs for each season, keeping each drummer's style. 31 new two-bar loops (`backing.json`), one for every lesson
  that borrowed a band; each drummer-season has its own key and chords (ADR-0020). Our own loops rather than Suno: 6 Suno downloads left this month, no tempo following, drums in every take.
- Test: every battle lesson plays over a band written for it. Judge by ear on a phone; the new loops follow the rules in the backing-tracks skill but nobody has listened yet.

## 2026-12-27 — Session 74: All six every season, three new bosses
- User, after PR 61 merged: all six drummers every season, a boss after them, three times. Bosses: Claude's three suggestions.
- All six now play three songs a season (7 new grooves for Click and Dot). New bosses **Rook**, **Cadence** and **Echo**, four songs each
  (10 new grooves), placed on level 2 and drawn from data with borrowed body measurements until they have turnarounds.
- Tests: every one of the six climbs each season, each boss tops their season and the one before, Echo is the hardest battle in the game.
- 22 battles: fans 20 and tips 15 a star, level 2 asks 44 stars. `battle-check` and `career-check` updated, not run (no browser here).
- Open: concept art and turnarounds for the three bosses; how they look and play, by eye and ear on a phone.

## 2026-12-27 — Session 73: Seasons and bosses
- User: replace "beat everyone, win the level" with seasons: three songs per person, then a boss; go back to the same people with harder
  patterns; three tiers and three bosses for the whole game. Index the library, and write more grooves that fit the songs we have.
- **Level 2 is three seasons** (ADR-0020). Deuce, Casey and Bap every season, three songs each; bosses Click, Rudy and Dot, one a season,
  four songs each, opening after the three. A boss arrives with their season and stays afterwards to replay it.
- **14 new grooves**, all over bands we already had: a lesson now names the `song` it plays over. Ten lessons wait as encores.
- **`difficultyOf`** gives every pattern one number; tests check that each regular climbs every season and each boss tops their season.
- **`docs/LIBRARY.md`** (`pnpm library`): every song, how hard, who plays it, over which band, plus the radio and what's parked. A copy is in the project's files.
- Fans 35 and tips 25 a star (were 10 and 10), level 2 asks 26 stars (was 62): there are 13 battles now, not 31.
- Not checked in a browser here (no browser in this session): `battle-check` and `career-check` were updated for seasons and should be run.
- Open: bosses back as regulars or not; a band of his own for Deuce's later seasons; feel by ear.

## 2026-12-26 — Session 72: Soft, rounded characters
- User: up the detail and character style across all characters and extras, polishing the 3D style and moving away from the angular edges; five inspiration sheets attached. Theme and outfits stay.
- **C7 turned round** (ADR-0019): soft shading for everyone, made once at the merge (`smoothNormals`). Edges sharper than 58° stay sharp; colours stay per facet, so prints keep their lines.
- Faces rounder (20-sided head, rounder sections), warm cheeks, rounder ears and beard. Jitter and colour speckle cut to 30%.
- Then the user: "Push harder on the faces and details like eyes nose and mouth". Bigger dark pupils with catchlights, a lash line with a flick, arched tapering brows, a narrower nose with a round rosy tip and wings, smoother lips.
- Street people carry normals, turned with their limbs in the shader; pets rebuilt from rounded pieces.
- Cost: battle builds about 1,800 to 2,600 triangles more (hero budget 15k to 17k), street builds unchanged, street people close up up to about 9.7k (budget 10k), pets about 1,500.
- Tried and dropped: splitting curved triangles further (PN triangles). It cost 4k to 5k triangles a character, showed little at game size, and pushed sock stripes and other things laid on the cloth under the surface.
- Open: frame rate on a real phone; freckles and cloth texture if the user wants more detail.

## 2026-12-26 — Session 71: A simpler landing page
- User: the website's layout is rough and needs to be simplified; run the art-department against it, critique and fix.
- `art-department` is the index of the 3D craft skills, so it has nothing for a web page; the review went by its order of rules instead (user's words, `VISUAL_PRINCIPLES.md`, our own `visual-review` loop) with screenshots at 1440, 1280, 1024, phone and phone landscape.
- Desktop had nine separate groups on one screen, three ways to open How it plays, two Play buttons, the drummer's name over their drum, and muddy soft focus.
- Now (`apps/site/index.html`, `landing.css`, `landing.js`): wordmark top left, How it plays and sound top right; the pitch on the left and who you're facing on the right, both resting on the frame's bottom edge; the frame holds only the beat lane. The facts, the top Play button, the nav and the city panel are gone (the walk-the-block line moved into How it plays). Soft focus is darker and calmer. Phones keep their layout, with the drummer's style under the name.
- Open: Play on the web still points at `#play`, a placeholder until the web game opens. Legal pages still use the first version's look (`site.css`).
- Shots: `docs/progress/2026-12-26-site/`.

## 2026-12-26 — Session 70: Street people built like the shopkeepers
- User: the NPCs are still low fidelity; the store characters were great, so use them as the base for the city's people.
- **Sixteen bodies** (ADR-0018, `bodies` in `assets/data/extras.json`), one per age and hairstyle, each a sculpted character like a shopkeeper. The 21 kinds of people keep their colours, things and ages and take the body for their age and hair.
- **Drawn three ways** by how big someone is on screen: the battle build close up and behind battles, the drummers' street build on the street, the simple body far off. Colours come from building each body three times (`buildCrowdBody`); bodies are built in a worker the first time they are needed. Shadows now swing with the arms.
- Studio `#extras` has **Drawn**: Close up, Street, Far off. `?folk=0` in the game draws everyone simple, to compare. Shots: `docs/progress/2026-12-26-extras/`.
- Cost on the phone tier: 10k to 17k more triangles on the street, 46k more in a battle. The budget sweep matches `main`, where city and bird views were already at the line.
- Open: frame rate and worker time on a real phone; round hair is a close cut on the full bodies; pushchair, skateboard and backpack are still boxes.
- Then, after PR 53 went live, the user: "The walking looks crazy. Can we add knees". The full bodies' legs now bend at the knee as they trail and keep the foot near flat, with a little less swing from the hip. The simple far-off people are unchanged.

## 2026-12-25 — Session 69: Ready for the web and the App Store
- User: find a domain, put a one-screen download page on Squarespace with the legal pages an app needs, then get the game onto the App Store; figure out everything that takes.
- **Landing page and legal drafts** in `apps/site/` (static HTML in the game's colours and lettering; previewed at `/launch/`). Privacy, terms and support are drafts with highlighted placeholders, for a lawyer to check. Upload assets for Squarespace in `apps/site/squarespace/`, including a draft app icon.
- **Plan** in `docs/launch/`: iOS checklist (Capacitor, Apple Developer Program, App Store Connect, privacy labels, age rating, screenshots, TestFlight, review), Squarespace build steps, draft store listing, domain options.
- Joel bought bucketbattle.app, then asked for something more unique: the drummer's point of view, laid out like a reference he sent, animated and polished. The page now plays each of the seven drummers' battles from the player's seat (loops recorded with `pnpm site-loops`, time stepped by hand so software rendering stays smooth), sharp inside a centre frame and soft around it, with a playable beat lane. Hosted on Vercel (`bucketbattle-site`), Squarespace keeps the domain: `docs/launch/HOSTING.md`.
- Open: Joel's decisions in `IOS-LAUNCH.md` §0 (publisher, price, iPad, public web version, silent switch); DNS records in Squarespace; merge for the site to go live; Capacitor not added yet.

## 2026-12-25 — Session 68: Wings, phrases and extras
- User, after playing the first drummers on phone audio: realistic sounds for the birds when they fly; the exercises are repetitive, so vary them but keep the climb; the other people are basic, so make a library of extras with pets and people of every age and activity. And all of it in the studio to test.
- **Wings** (`packages/audio/src/wings.ts`): no CC0 recording of a pigeon was within reach, so takes are built from how one sounds: claps on the first beats going up, a push of air on every downstroke, nine beats a second easing to seven, darker as it climbs. A startled flock goes up bird by bird, panned to where it is and quieter further off; each bird lands with its own braking flutter. The wings on screen beat at the same rate.
- **Phrases** (ADR-0016, `packages/battle/src/vary.ts`): every full-speed round says the pattern once, then answers it and lands. Never harder for a thumb than the lesson. A new battle is a new seed. The studio's lessons page has **Battle phrases** to hear and play them, and **New phrases** for another set.
- **Extras** (ADR-0017): 21 kinds of people and 8 animals in `assets/data/extras.json`. The corners' crowds come from it; people walk round every block with dogs on leads; cats lie by doors. Studio: `#extras`.
- Open: nothing here has been seen or heard on a phone, and no browser was available to screenshot it; frame rate with the walkers; how the rotated groove bars feel by thumb.

## 2026-12-25 — Session 67: Headphones in the lessons
- User: add the headphones mode to the studio's lesson page. The lesson list and each lesson have a Headphones button: tap along as in the game, in the studio's own dialog. It is the same setting as the game's, for this browser.
- With it on, the playhead, the count and the score go by what you hear. Your own drum is silent while a lesson plays, and sounds when nothing does, so clicking a step is still heard.
- The measuring moved out of the game's screen into `useMeasure` (`packages/play/src/hud`); both use it. `tools/ears.ts` is how checks listen late.
- `pnpm lesson-check` sets headphones up and plays a lesson back 280 ms late: the playhead is about 4 ms from the sound.
- Open: not tried on real headphones. The studio's rooms and playtest follow the setting too, being the game itself.

## 2026-12-25 — Session 66: Four rooms wait for the headphones
- User: fix the known gaps in the headphones mode. In four side stops what you saw was up to 280 ms ahead of what you heard, with headphones that late. Now 4 to 9 ms.
- Heel & Toe's "Show me" and Second Wind's call play a sound first and show it once it has reached you. The last tap of "Show me" is now marked too; it never was.
- Spin Cycle knows each drum's next thump, so it sends the sound that much earlier. Your own kick is seen and not heard. For one thump after a kick or a push, what you hear is still from before it.
- The Band room's band can't wait for your hand, so it goes by your last few beats: it comes in on the third and aims at the next one it can still make (`ahead` in `conduct.ts`). Stop, and it plays one beat too many, as a band does.
- `pnpm wireless-check` measures all four (`rooms` for only those).
- Open: not tried on real headphones. Steps, doors and menu sounds stay late; nothing waits for them.

## 2026-12-25 — Session 65: Wireless headphones
- User: Bluetooth was what made the timing feel off; build a mode for it. Built on the timing fix of session 58b.
- Pause menu, Wireless headphones: tap along with a click eight times and the game measures how late you hear (up to about 0.6 s). A web page can't tell that Bluetooth is in use, so it is a switch, remembered on the device with the last measurement.
- While it is on, the note lane, the judging, busking and the side stops go by what you hear; your own drum is seen and not heard. Teacher, band and metronome play on. In side stops where you choose things instead of drumming, a tap still sounds.
- `delayOf` (`packages/battle/src/wireless.ts`) has the measuring; `Drums.setWireless` and `StreetAudio.wireless` take it. In both, `now()` is what you hear and `clock()` is what sound is queued by.
- New `pnpm wireless-check`: plays as someone who hears 280 ms late. With the mode the lane is 5 ms from the sound, without it 249 ms. `WIRELESS=280` does the same for `busk-check` and `shop-check`.
- Open: not tried on real headphones. Four side stops were still off (fixed in session 66). Steps, doors and menu sounds stay late; nothing waits for them. The studio's lesson page has no such mode.

## 2026-12-25 — Session 64: Rooms in the studio
- User: are the rooms in the studio? They weren't, only in the playtest. Now `#rooms` lists all 15. Each opens straight away, in a phone frame or full size, and plays as in the game.
- For the 13 side stops: every line spoken, the speed, the beat (a grid of steps, different for each way to play), the tips and the names of things. A click never leaves a beat the game can't play. Drafts, undo, saving and the pull request button work as for sticks.
- The drum shop and the record shop open too, with tips to spend. Sticks have their own page; records are still code.
- On phones a room needs height, so it switches between Edit and Play.
- `pnpm room-check` opens all 15 and edits one.
- After sessions 62 and 63 were merged in, the eight new games got controls of their own here too: conducting rounds, zip rhythms, leaks and tunes, film cues, cutting marks, haircut names, drum speeds.
- Open: furniture, colours and light are code, one file a room. Making them data is a bigger job.

## 2026-12-25 — Session 63: The last four games
- The Majestic is a silent film you give its sound (`film.ts`, `cues.ts`), Board & Broth a board of vegetables to cut on the marks (`board.ts`), Marlow's a haircut that comes out from under your strokes (`trim.ts`), Spin Cycle drums to push into step (`spin.ts`). Every place now has a game of its own; `hold` and `answer` are gone.
- The test for tap sizes in `places.test.ts` looked rooms up by the wrong key and tested nothing for most of them. It does now: only the Glasshouse was over the edge, by 5 mm.
- Open: how they feel under a real thumb, above all the film's 0.22 seconds and how hard Spin Cycle's last round is; nobody has listened to the sounds.

## 2026-12-25 — Session 62: Four games you play by dragging
- User: start on the other rooms' games. First the four that share a finger on the wall: Band room (`conduct.ts`), Glow & Co. (`trace.ts`), Second Wind (`scratch.ts`), The Glasshouse (`DripGame.tsx`).
- `ShopFrame` turns a finger into metres on the back wall (`Ray`), and a room can go in close on one thing.
- Open: how each feels under a real thumb, above all the speeds the band room asks for and how closely the light in Glow & Co. follows. The sounds have not been judged by ear.

## 2026-12-25 — Session 61: A game each for three places
- User: the games in the stores look very derivative. True: four games over twelve rooms. Agreed: one action per room. First Extra Life, Heel & Toe and Bold Type, then the rest after the user has played these.
- Extra Life: visitors in three lanes on seven rhythms, 30 waves up to 1.6 times as fast, lives, streaks, a best score (`march.ts`). The screen is a 96 pixel wide picture drawn every frame, one call.
- Heel & Toe: the walk, the double and the paradiddle, then 8 beats a minute faster each time (`dance.ts`). You and Mr. Abara dance with the shoes.
- Bold Type: a 16 step looper in three inks that draws a poster, overprint and all (`poster.ts`).
- Rooms can go in close while you play (`plan.close`), and everything you drum on has keys.
- Open: whether the arcade's timing feels fair on a phone and through wireless headphones; the goal (250), Tuesday's 1200 and the speeds are first guesses; nobody has listened yet.
- Next: the other nine. Agreed ideas: live sound effects for a silent film (The Majestic), conducting with swipes (Band room), tracing the tube (Glow & Co.), the zip as a scratch (Second Wind), chopping on the marks (Board & Broth), a haircut that takes shape (Marlow's), nudging machines into step (Spin Cycle), pots under drips (The Glasshouse). Every swipe also gets a tap and a key.

## 2026-12-25 — Session 60: Seven more rooms
- User: start the rooms we haven't started. New: an arcade, a thrift shop, a print shop and a neon workshop on level 2's quiet corner block; on both levels an old theater, the school's band room and the garden's greenhouse (ADR-0015). They use the four ways to play that were there, 28 new synthesised sounds and seven new keepers.
- Each has its own big thing, light, floor and side walls (F8). `sets/kit.ts` gained shared shapes: cut-outs, bent rods, discs, dot letters.
- Rooms cost 54k to 166k triangles and 32 to 49 calls. Outdoors, level 2 from bird's eye went over by 1%, so small blossoms have eight sides instead of twenty (`bud`): now 299,238 of 300k. The next thing outdoors needs a saving first.
- On small phones on their side, the four pads for the gaps were 39 px wide; they are 44 or more now.
- Scored against REF-009 from screenshots (0 to 3): light 3, hero 3, surfaces 3, motion 3, feedback 2 (nobody has listened to it), robust 3.
- Open: names and lines are placeholders. Not started from the list: skate shop, repair or pawn shop, radio station, pigeon loft, subway platform and car, night market, Constant's warehouse.

## 2026-12-25 — Session 59: Five rooms, five shapes
- User, before merging: make the rooms different from each other and more detailed, so each feels unique. Side by side they shared one skeleton: counter left, shelf board, shelves down both sides, one light.
- Each of the five now has its own layout, viewpoint, light, floor and side walls (F8, `planOf`), and its own big thing: a wall of washers under a washing line, a chair between mirrors in bulbs, pigeonholes full of shoes with a sewing machine at work, a copper hood over fire, a ring of speakers round one wave. The plays and words did not change.
- Rooms cost 54k to 92k triangles and 30 to 47 calls. Nothing outdoors changed.
- Scored against REF-009 from screenshots (0 to 3): light 3, hero 3, surfaces 3, motion 3, feedback 2 (nobody has listened to it), robust 3.
- Open: Nino's and the record shop still share the older layout with each other; upright iPads show a lot of floor.

## 2026-12-25 — Session 58: Five more rooms, and a better finish for all of them
- User: build as many rooms as possible overnight, the pull request waits for the morning. Then, midway: use the Art Department so the rooms match the fidelity of the characters and objects, all of them.
- New: Spin Cycle, Marlow's Barbershop, Heel & Toe, Board & Broth and the Constant's showroom, on both levels, with four ways to play from one screen (ADR-0015).
- Rooms now have the cast's finish (F7, `RoomKit`): Nino's, the drum shop and the record shop too. Dust hangs in the lamplight, things on shelves throw a shadow.
- The landmarks' signs are one sheet and one draw, which paid for five new shop fronts. The big map shows icons; their names are listed next to it, and neighbours move apart so each can be tapped. In shop windows the backs of things are left out (`backed`), which keeps level 2 inside its budget: 299,284 of 300k at worst, so the next thing outdoors needs a saving first.
- Shop sounds vary a little each time, after the Art Department's sound skill.
- Scored against REF-009 from screenshots (0 to 3): light 3, hero 3, surfaces 2 (floors of the big iPad rooms are still plain), motion 3, feedback 2 (nobody has listened to it), robust 3.
- Open: every line and the barbershop's name are placeholders; sound and speed on a real phone.

## 2026-12-25 — Session 58b: Keeping time
- User: the sound of a tap and its place against the tempo and the metronome make it impossible to play; test across the exercises and fix. The timeline may scroll, so notes get room.
- Measured in all 38 lessons. What was written is on the beat to within 0.1 ms; what went wrong happened while you played:
  - **Your own drum turned the metronome down.** All sound shared one compressor, and your hits are always accents: 2 to 5 dB off every click, which then sat 5 to 16 dB under the rest. Worst in Pulse and the single stroke roll, the first two lessons. The click and your drum now go around the compressor (`createMix` in `drums.ts`), and the click is louder. Your drum also starts 6 ms sooner.
  - **A slow graphics chip held the page up**, and taps with it. A battle draws its next frame only once the last is finished (`Pace.tsx`), and follows the street's resolution steps instead of always drawing at up to 2x. Slowed four times, the worst 1% of waits went from 164 to 75 ms.
  - Battle sound is queued 1 s ahead, was 0.25: two notes in one slowed battle came late. A tap reported over 0.1 s late was scored late; now up to 0.4 s is taken out.
- The timeline scrolls past a line that stands still: their turn, 1 2 3 4, your turn in one strip, so your first note is seen coming. Its speed follows the closest notes, so dots never touch. A note that lit up stays lit.
- New `pnpm timing-check`: renders every lesson with someone playing and measures the sound itself.
- Not tried on a real phone, nor by ear. The delay of the phone's own speaker stays, and Bluetooth adds a lot: play with the speaker or a cable. Busking on the street still draws the old way.
## 2026-12-25 — Session 57: Nino's Corner
- User: "The story is loose and we can update later." So the words are data (`stops.json`) and the drum shop's keeper stays as is.
- The corner store is in both levels, with its own front, room and marker. You fill the gaps between Nino's knocks with things from the shelves; the beat stays on at the door (ADR-0015).
- New: `StopDef`, `purse.stops`, seven synthesised shop sounds, an `apron`. Pinning Nino's building changed some neighbours on that block.
- Level 2 was at 299,940 of its 300k triangles, so shop fronts, manhole covers and painted ground no longer go through the shadow pass (`SHADOWLESS`). Level 2 is still close to the limit.
- `pnpm shop-check` has a `corner` part. Open: how the sounds come across on a phone speaker.

## 2026-12-25 — Session 56: The record shop
- User: build it, with records that add radio stations. It is in the VINYL store, where level 2 starts, drawn from the user's photo: bins of sleeves, tapes, posters, a red ceiling edge.
- The radio now starts with four stations; the other six are records at 20 tips. Tapping one plays it for free. The dial shows the ones you don't have yet as faint marks, and follows your finger to the nearest one you do.
- Found the user's docs "Bucket Battle side stops" and "Bucket Battle stick shop". Odette and the price come from there. New accessory: round `glasses`.
- The drum shop's room, card and layout are now shared by both shops.
- `pnpm shop-check` also buys a record and listens to what plays. Open: how it sounds and runs on a real phone.

## 2026-12-25 — Session 55: The drum shop, and doors
- User: the drum shop and other things to do between battles happen on the street or inside buildings, and show on the map. New: places (ADR-0014). The first is the drum shop, in the MUSIC store on level 2.
- Walk to the door, or tap it on the street or the map. Inside, every pair hangs on the wall with its price. Try colours, buy with tips, and it is in your hands. Tune and Show are not sold yet.
- User sent photos of a drum shop, a record shop and a bodega. The room was rebuilt after the first; the other two are described in ADR-0014 for later.
- Maps: a marker with a name for the shop, a coin on corners that pay for busking, and a line that explains the markers. Tapping a marker walks up to it.
- One of Click's speakers moved to the other side of the dance floor to clear the door.
- `pnpm shop-check` buys a pair by touch, checks the save, and looks at the shop on ten screens. Open: speed on a real phone; the shopkeeper has no name.

## 2026-12-25 — Session 54: Busking
- On a corner you have won, **Busk** stands next to Rematch (B on a keyboard, which used to open the map as well as M). You walk over, your drums come out, and after a count of four you play what you like over the musician's groove, on two pads. No notes to read, nothing to lose.
- Pay as decided in ADR-0012: 1 tip per listener every 8 beats, about 30 seconds in whole phrases, and the corner pays again after your next finished battle, won or lost. New here: how many of them pay follows how steadily you play. The listeners are the people of the corner and your followers.
- Steady, not early or late: a phone's delay is the same every time, so hits are measured against the player's own average (`leanOf` in `busk.ts`).
- It stays on the street, seen from above whatever view you chose. The crowd dances to the beat, throws coins, and cheers when everyone pays.
- `purse.busked` in the save lists the corners that have paid. Tips are saved as they land, so leaving halfway keeps them.
- `pnpm busk-check` plays a busk by touch, pauses it, checks the save, and looks at the controls on nine screens. Open: the feel and the timing on a real phone.

## 2026-12-25 — Session 53: iPad and iPhone Duo layouts
- One rule for every roomy screen (U7): people on one half, words on the other. Upright the words take the lower half, on its side the right one, so nothing to read or press lies across the Duo's fold, and nothing has to know there is one. By the game's own size (`@container game` in `play.css`), so the studio's phone frame stays a phone.
- An upright iPad gets the phone's home and creator, with bigger pictures. Pause has two columns there. The battle offer, the result and the rematch button moved off the middle.
- In a battle the two drummers move into the free half while a card is up (`aside` in `BattleStage.tsx`); on upright screens they move up, so the result no longer covers faces on a closed Duo.
- `pnpm ui-check` also covers the radio, a rematch and the result card, and fails when a button or panel lies across the fold of an open Duo.
- The map, the lane of notes and the short messages at the top ("Your turn") still cross the middle. Whether a web page can tell that a Duo is half folded is unconfirmed; an iOS app can.
- Next: an iOS app with vibration on drum hits. Try the sizes in Apple's simulator and on real devices.

## 2026-12-24 — Session 52: The studio online
- User: put the studio on the bklmn hub, live, and send edits as a pull request.
- New `pnpm build:site`, which Vercel runs, builds the game and puts the studio in its `/studio/`, so it is deployed from `main` behind the same sign-in. Nothing new to host. `pnpm build` is still the game alone, so an iPhone app never carries the studio.
- Unsaved edits show a button in the top bar that opens Claude Code on this repo with every change listed; it starts when you send it there. New pairs of sticks go the same way. Edits too long for a link are copied to paste.
- User: fix the doubled header. Inside the bklmn hub (`?in=binary`, in a frame) the studio drops its wordmark: no bar on the front page unless there are edits to send, and one row with the section's name everywhere else. On its own address nothing changes.

## 2026-12-24 — Session 51: A quieter interface, ready for iPhone, iPad and Duo
- User asked for a mobile check against Apple's guidelines, wants to ship on iOS with iPad and iPhone Duo, "a bit more refined", likes ustwo. Approved direction: colour and lettering for the world, not the controls.
- **A and B are gone.** Tapping a musician walks you over and asks them to battle, beaten ones too (`pick` in `aim.ts`, `asked` in the store). Standing beside someone who takes you on shows one button: Battle, Rematch or Replay. The mini-map is a button.
- Sound and the three views moved into the pause menu; `v` still changes the view on a keyboard. The pale cloud round the street is gone.
- Safe areas on all four sides, from four shared values in `play.css`. On an iPhone on its side, buttons used to sit under the Dynamic Island. The arrow to the next musician keeps clear of the controls too.
- Six text sizes in rem, following the phone's text size setting. Solid plates for Reduce Transparency and Increase Contrast. The "won" badge is dark enough to read.
- Fixed: the whole screen could slide up by the height of the note lane after a battle, when the result card took focus (`overflow: clip` on `.bb-game`).
- New `pnpm ui-check`: six screens at nine sizes; fails on anything outside the safe area, under 44 px or overlapping.
- Next: iPad and Duo layouts (the home menu floats beside the people on an upright iPad, cards lie across the Duo's fold), then an iOS app with vibration on drum hits. Duo sizes still need checking in Apple's simulator.

## 2026-12-24 — Session 50: Swap one piece, and warm glass
- User: add the "swap one piece" option. It sits at the end of the Outfit tab: Top, Legs, Socks (with shorts only) and Shoes, closed until tapped.
- A swapped garment joins the colour set being worn. Without one it comes in the colours of the outfit it belongs to, and "Original" now works for mixed clothes too.
- User: no blue tint in the interface; simple dark neutral glass, warm like the logo's tan. The teal plates, frames and knobs, and the purple shadows, are now one glass with thin cream edges and cream text (`--plate`, `--well`, `--frame`, `--cream` in `play.css`). Colour is left for what can be done or won: orange, yellow, red, the drums.

## 2026-12-24 — Session 49: Drumsticks
- User: step 2 of the drum shop. The stick catalogue as data, the sticks in battles, on the street and in the creator, light versions for the street, and the heavy pairs trimmed.
- 18 pairs to buy, the plain one, the three won with fans and the locked Tuesday Sticks are now `assets/data/sticks.json` (ADR-0013). Nothing sells them yet, so in play you only see plain wood and the fan sticks, now rebuilt as real models.
- Wet Paint went from 5,720 triangles a stick to 1,024, Hot Coals from 4,520 to 972 and Little Dragon from 3,188 to 903. No pair adds a draw call anywhere.
- User review: the sticks were too thick. They are now half as wide, with a real tip, shoulder and maker's print, in the colours of real wood. The user also wants the playing effects (Show) to get creative; the sticks themselves stay true to life.
- New to see now: the player carries their sticks on the street, plain wood comes in three colours, and the creator shows the real sticks.
- Tune's sounds and Show's trails are in the data but not played: they come with the shop, where they are sold.
- User: put the sticks in the studio, to polish and add to later. `#sticks` shows every pair close up, in hand and on the street, and edits it. New pairs start as drafts the game doesn't see.
- Ideas for the big moments (dragon of fire, mural, passing train, high score, blown leaves, storm cloud) are kept with their pairs as `show.idea`. Not built.
- New `pnpm stick-check` (every pair in a battle, Low and High still easy to tell apart) and `pnpm stick-sheet` (all pairs in one picture).

## 2026-12-24 — Session 48: Tips
- User: add the stick shop, tips and busking from a prototype, in four pull requests: tips and the save, the stick catalogue, busking, the shop.
- This is the first (ADR-0012). Every new star on a battle pays 10 tips. They show on the win card, on the street and in the pause menu. Nothing sells anything yet.
- Star tips are worked out from the best scores, so saves from before are paid for the stars they have, once. The save has room for pairs bought, their upgrades and colours.
- `career-check` had been failing since the creator's tabs changed (it looked for "Hat"). It works again and also checks tips, on a save from before them too.
- Leave the Tuesday Sticks locked: that story isn't approved.

## 2026-12-24 — Session 47: A simpler character creator
- User: condense the details into ready-made themes and combinations; keep the fine control in the studio.
- Eight tabs became five: Outfit (8 whole outfits, 6 colour sets), Body (skin, 7 builds), Face (7 faces, facial hair), Hair (style, colour; brows follow), Extras (hats and add-ons, prizes included).
- The choices live in `packages/characters/src/presets.ts`, and the dice roll the same ones. A colour set stays on when the outfit changes; won prizes stay on too.
- The sliders and the colour of each part of a garment are only in the studio now, which gained jaw, eyes, brows, nose and shoes. It edits the cast and Pocket, not characters players saved.
- Saved characters look as they did until something is picked.

## 2026-12-24 — Session 46: More personality for characters players make
- User: keep the personality of the exaggerated styles in characters people make.
- The dice pushes one thing about the figure and one about the face far, and keeps the rest calm (`FIGURES` and `FACES` in `wardrobe.ts`). They also pick a stance, eyelids, mouth and lips.
- New sliders: neck, shoe size, jaw, eye size, brow size and nose. Ears, head, height and build reach further. Saved characters keep their looks.
- Hands only go in pockets on a jacket that has them. Twists no longer poke through beanies and cowboy hats. Pants reach up under every top: the plain tee used to leave a see-through gap at the waist.
- `pnpm lineup [out.png] [seed]` draws eight random characters side by side; `FACES=1` moves in on the heads. The band is unchanged.

## 2026-12-24 — Session 45: Pocket's hands, shoes and smirk
- User: likes the band as it is; finish Pocket.
- Arms slope out to hands that turn and curl like the drawing. The hi-tops have the teal sweep, ankle patch and eyelets. The mouth is a thin flat line tucked up at the corners.
- Characters players make share the hands and the shape of the smile, and the shoes when they wear hi-tops. The band is unchanged.

## 2026-12-24 — Session 44: smaller ears for players
- User: bring the ears down for everyone, after seeing saved characters with the new head.
- New measurement `ear` (0.7 for Pocket) scales every player character's ears in battle and the creator, saved ones included. Pocket's own keep their drawn size, the band's are measured from their sheets, and the slider works as before.

## 2026-12-24 — Session 43: saved characters match Pocket
- User: switch the saved characters to the new proportions too.
- When the game opens, every saved character and unfinished draft takes Pocket's current proportions. Names, clothes, colours, sliders and progress stay, and so does the street version.

## 2026-12-24 — Session 42: Pocket from the drawing
- The user supplied Pocket's turnaround. The battle version is measured and rebuilt from it: outline overlap 84% 82% 90% 86%, 7,790 triangles.
- New for Pocket: round afro with a clear hairline, star tee, turned-up shorts, day pack, headphones facing out, a pencil behind each ear, deeper colours.
- The street version keeps its shape and takes the new colours.
- New characters in the creator take Pocket's proportions. Saved ones keep the old form until the user decides.
- Body sliders now reach the street version of a character with its own street build.

## 2026-12-24 — Session 41: sound audit
- User: audit the sound design (a prompt from a video): a spectrogram of every sound, find what is too loud, too harsh or doesn't match, retune volume, pitch and EQ.
- 104 sounds and 20 songs measured at the volume the game plays them. 72 changed; the songs were already even.
- Drums: on a phone speaker the left one was up to 13 dB under the right, now 8. Takes match, harsh hits are softer, pitches fit the band.
- Band: notes of one player are equally loud; Dot's trumpet is less piercing, though its highest note is still bright.
- The metronome is a wood block instead of a beep, with the beats 4 dB louder. Footsteps and pigeons can be heard. The stars of a win climb a major chord.
- New `python3 tools/sound-audit.py [sheet.png]`. Judged by measurement, not by ear or on a real phone.

## 2026-12-24 — Session 40: the band answers the drums
- User: the battle music is good but mirrors the drum patterns too literally; music and drums should complement each other, in every lesson.
- All 38 loops in `backing.json` have new rhythms. Bands, keys, sounds and speeds stayed, and chords nearly everywhere. The band plays in the pattern's gaps, or holds long notes over patterns that never stop.
- Measured: moments where band and main drum hits strike together went from 53% to 16% on average. The band is as loud as before, within about 2 dB.
- New test keeps it that way; the rules for writing a loop are in the `backing-tracks` skill.
- Not judged by ear yet: the user should listen, most of all to whether a beginner still feels the beat in Gallon's three.

## 2026-12-24 — Session 39: one finger walks, two look
- User: taps don't register, only the camera pans, and you have to turn the camera to find where to tap. Keep tapping to walk, no direction buttons, a more dynamic camera, two fingers to pan (ADR-0011).
- Why taps got lost: one finger also turned the view, from the first pixel, and a tap that slid over 10 px was dropped.
- One finger now only walks: tap (wobble and all) or hold to steer. Two fingers turn the view, or slide the city from above, and pinch. Mouse: right-drag.
- The camera swings behind you as you walk, looks ahead in the city view, and comes back once you set off.
- Taps on a building go up to it, on the sky that way, on a musician in front of them. You walk round buildings now instead of stopping at them.
- New `pnpm touch-check`: real touches in all three views.
- Not tried on a real phone. To judge there: how fast the camera comes round (`FOLLOW` in `CameraRig.tsx`), how far it looks ahead (`LEAD`) and how long a hold is before it steers (`HOLD` in `gestures.ts`).

## 2026-12-24 — Session 38: lips
- User: the cast has no lips; study the faces and smiles. Of three concepts (thin carved lips, full lips, a toothy grin) the user picked full lips, for everyone.
- Every battle character now has lips, teeth and a tongue in one surface that bends with the mood (`docs/characters/SCULPTED.md`, "Mouths"). Before, a smile was three straight bars and a laugh a separate hole under them.
- New data: `face.lips`, with a slider in the studio. The street versions are unchanged.
- User: fix the eyelids. They were round discs hung from the top of the eye, so they poked through the brows. Now the upper lid closes from the resting lid's edge with a dark edge of its own, the lower one is as wide as the eye where it stands, and both stay under the brow. Grooving and wincing shut less, since the lids now cover what they say.
- The speckle in Gallon's and Casey's coloured eyes is gone: the iris sat too close to the white.

## 2026-12-24 — Session 37: battles keep time
- User: playing it back felt off against the metronome and gave wrong misses. Two causes, both worst on phones and Bluetooth:
  - A tap was judged as if the phone sounds at once. Lining your drum up with the click by ear put you early by the phone's delay: at 100 ms, perfect playing scored 40%. Now `lagOf` learns each player's constant offset (up to 200 ms) from their own taps and takes it out. Uneven playing still costs.
  - Sound was queued by what is heard, not by the audio clock, so a slow speaker ate the head start and clicks came late and uneven. `Drums.clock` now queues, `Drums.now` judges, and `now` no longer moves in steps.
- User: a 4-count between call and response. Every round has a `ready` bar: the band drops out, four count clicks, a big number on screen and the coming pattern shown empty. The lessons in the studio have it too.
- User: a wider miss margin at the start, then sharper and harder. It is now set per tier (200 ms on the corner to 100 ms in tier 5, less for fast patterns); before, only the pattern's speed counted.
  Simulated players: a shaky beginner (60 ms uneven) wins every round of tiers 0 and 1 and 66% in tier 5; a practised one (35 ms) still wins 99% there. First guesses, to tune by playing.
- `pnpm battle-check Deuce <url> -120` plays a whole battle 120 ms early; it has to win.
- Not tried on a real phone. Your own drum still sounds as late as the phone makes it; only a native app could shorten that.

## 2026-12-24 — Session 36: glass UI and the game's own lettering
- User: polish all on-screen UI like a glass game-UI kit they sent, in the game's colours, with headers in the style of the game. Rules are in U6 (VISUAL_PRINCIPLES).
- Every screen changed: home, creator, street, map, radio, battle, results, pause. Sizes, places and wording of controls stayed, apart from a few small fixes.
- New font Bucket Cut: the wordmark's capitals drawn on to a full alphabet, digits and accents (`tools/build-font.ts`, 15 KB, inside the CSS).
- Fixed on the way: "Tap the drumheads" covered the round counter on a phone on its side; the full map ran to the screen edges.
- Not tried on a real phone. The blur behind cards is the part to watch on an old one.
- The open radio is sized from the game's own box, so it also fills the studio's phone preview (it covered A and B there). `radio-check` tests it.

## 2026-12-24 — Session 35: a radio for the map
- User: keep all 20 Suno songs (10 styles, two takes each) as background music, on a radio with channels the player can switch.
- `packages/play/src/radio`: a pill at the bottom left opens a set with a dial, previous/next and on/off (R on a keyboard). Stations are `assets/data/radio.json`; the choice is remembered on the device.
- It drops to 12% beside a musician and pauses during battles. A station's songs play in turn, so no loops to cut. Streams one song at a time.
- All 20 songs are in `assets/radio` (about 18 MB, all at the same loudness); the user agreed to the downloads and to the public repo.
- `pnpm radio-check` drives it on a phone-sized screen; passed with the real songs, and every station was measured making sound. Not judged by ear, not tried on a phone.
- It plays on the home screen too, from a round button under the sound switch, and the song carries on into the game. While it is on, Gallon there only mimes: his groove and a song would clash. The pause menu holds it.
- User: full screen on small screens. On a phone, either way up, the open radio is now a modal with bigger controls and a close button, see-through so the street stays in sight.
- User: the radio button keeps clear of B on narrow phones; under 385 px it is a round button without the name.
- User: pause, sound and view are now one stack of round buttons in the top left. On a phone the level is a ring with its number, one piece per tier.

## 2026-12-24 — Session 34: bird's-eye and first person
- User: change perspective on the street from the UI (ADR-0010). New round button above B (or V) goes city → bird's-eye → first person. The choice is saved.
- Down there you drag to look, tap to walk, and the arrow keys turn you. The yellow arrow points left or right, or marks a musician hidden by a building.
- Buildings had only two dressed sides. The other two are now generated (`backsFor`), and a skyline hides the edge of the map.
- Budget on level 2 with every corner awake: at most 300k triangles in all three views, close to the limit. Frame rate on a real phone is unmeasured.
- Not done: shop displays and signs on back walls are the plain kit.

## 2026-12-23 — Session 33: a drumming style
- User: study the drumming movements and develop a style for the arms. Style guide: `docs/characters/DRUMMING.md`.
- Before, every hit had the same small lift. Now height shows loudness, the arm leads and the stick whips, quick notes stay small. Used on the street, home screen and in battles (`playSticks`; replaces `setSticks` and `handLift`).
- `drumming` in the character JSON picks one of seven styles.
- User then asked for bigger on the whole cast: accents reach shoulder to head height, plain hits and the body move more.
- User: heads tied to the hands looked mechanical. Heads now move to the music on their own (`feel.ts`, `music` in `life.step`), with habits per style.
- User: vary the strokes too. Every hit now draws its own height, path, angle and wind-up (`createQuirks`, `loose` per style).
- User: loosen the chest the same way. It now moves to the music too, and the arms make up for it so sticks land (`keepHand`).
- User: more wrist, less arm. Plain hits are now a wrist flick; accents raise the hand about a third less.
- New tool `pnpm drum-film` films the cast with sound.
- Checked: tests (new `strokes.test.ts`), typecheck, three full battles, soak. Not tried on a real phone.

## 2026-12-23 — Session 32: arms that look alive
- User: the arms looked like "static snowmen". Causes: no shoulder joint, sleeves without an elbow, one mirrored pose for everyone, arms frozen over the drum between turns.
- New `Shoulder` bones (Mixamo names) lift with the arm, the stick and each breath. Sleeves and bare arms have an elbow shape (`elbowed` in `parts/sculpted.ts`).
- `stance` in the character JSON picks how they stand: loose, pockets, belt, hip, behind, straps. `arms.ts` solves it per body, so hands meet the cloth. Straps need a backpack.
- Drumming: elbows behind the hands, wrists snap. In battle the musician rests on your turn (`restArms`) and is back on the drum before the next stroke.
- Walk, wave, cheer, stretch and shrug have bent elbows. All of it reaches the street versions and Pocket, whose sleeves are still the classic ones.
- Also: Pocket's image prompts are in `PROMPT-MATRIX.md`.
- Checked: tests (new `arms.test.ts`), typecheck, two full battles, soak. Not tried on a real phone.
- Images: `docs/progress/turnaround/arms-*.jpg`.

## 2026-12-23 — Session 31: the whole band rebuilt from the art
- User picked A: match the art. Gallon, Deuce, Casey, Dot, Rudy and Click now have battle versions measured off their turnarounds, like Bap.
- Each character's proportions are data (`measured` in the JSON). Clothes, hats, hair and shoes are in `parts/sculpted-wear.ts` and `parts/sculpted-legs.ts`.
- Colours moved closer to the art. Street versions keep their build (`street` in the JSON) and take the new colours; Click's shoes are now hi-tops there too.
- Pocket and characters players make are unchanged: there is no drawing to measure.
- Gotcha: `consolidate()` only picks up meshes attached straight to a bone. Parts in a group of their own disappear.
- New test: every wardrobe choice builds in the sculpted form, in budget, with nothing missing.
- Checked: tests, typecheck, all eight in the studio, `pnpm battle-check` for the six, `pnpm soak`. Not tried on a real phone; the live studio link isn't updated.
- Images: `docs/progress/turnaround/cast-*.jpg`.

## 2026-12-23 — Session 30: Bap rebuilt from the art (trial)
- User: better proportions with the exaggerated features, closer to the inspiration art; start with one main character, then apply the direction to the rest.
- Bap's battle version is rebuilt from measurements of the turnaround: head, face, shoulders, hoodie, hands, legs, shoes and colours. Findings and gaps: `docs/characters/SCULPTED.md`.
- New `pnpm turnaround`: the model next to the art, with the outlines laid over each other. Overlap went from 77–85% to 87–90%.
- Skin and cloth can now bend smoothly across a joint (`userData.weights` in `consolidate.ts`).
- Fixed for everyone: thin lines across faces where folded-away lids and cheeks still showed (`face.ts`).
- Bap's street version is the old build in the new colours.
- Checked: tests, typecheck, all eight in the studio, `pnpm battle-check Bap`. Not tried on a real phone; the live studio link isn't updated.
- Images: `docs/progress/turnaround/`.

## 2026-12-23 — Session 29: stars, fans and a city that wakes up
- User asked for the mechanics and levelling, and approved the plan: stars for how well you play, a crowd instead of XP, a city that comes to life, rewards that never make battles easier, gentle losing (ADR-0009).
- A win is worth 1 to 3 stars and your best is kept. After a loss you can practise the lesson of your weakest round slowly. Earlier tiers can be replayed from the musician's card, bosses included.
- Stars bring fans, more in later tiers. Six ranks and eleven rewards: new sticks, paint and sounds for your drums (a Drums tab in the creator), a bucket hat, a medal and a crown. Old saves count one star a win.
- Every corner wakes up battle by battle: painted slabs, or flowers on grass, then people, then lights and flags. The crowd moves to the beat, watches your battles and cheers a win. Better-known players are followed around by up to five fans.
- The people are one instanced mesh, the lights two draws; the musicians' light pools now share one draw to make room. `pnpm sweep` plays with every battle won, the heaviest case.
- New `pnpm career-check`: wins, loses, practises, replays and changes gear on three screens. The dev hook `__bbBattle.end(score)` decides a battle at once.
- Level 3 asks for Dot's last battle and 62 of 93 stars; until it exists, the game says it is being built.
- Not tried on a real phone. You can walk through the poles the lights hang from.

## 2026-12-23 — Session 28: home screen, character creator, pause, livelier people
- User: a home screen to start, resume or create a character; a creator for skin, features, clothes and colours; saved progress; pause and back to home. Also: movement, arms and faces felt static and rigid.
- Home is the bucket corner itself, with Gallon playing next to your character. Creator: 8 tabs with pictures of your own character trying things on, body sliders, 10 skin tones, a name, "Surprise me". Several games and characters are kept in the browser; old progress carries over (ADR-0008).
- Pause (button, Escape or P) holds picture and sound, in battles too. From there: resume, change your look, sound, leave the battle, home.
- People now blink, look around, change expression, shift weight with planted feet, swing arms with a springier step, and gesture (wave, cheer, stretch, air drums). Musicians nod along, greet you and react to how the battle goes.
- Built with the Art Department's `game-feel` and `sound-design` skills. New sounds are the game's own drums, hit lightly.
- New `pnpm flow-check`: taps through the whole way in on phone, phone on its side and desktop. Budgets hold, with level 2's widest view right at the limit of 150 draw calls.
- Not tried on a real phone. Open: how levelling works; whether saves should follow you between devices.

## 2026-12-23 — Session 27: five tiers on level 2
- User: beating Dot opens the next tier on level 2. `WorldDef.tiers` lists them (1 to 5); the same people stay where they are, with new lessons, and bosses lock again. All 38 lessons are now in the game.
- The first tier keeps the old battle ids, so saved wins still count; later ones are saved as `enc…@2`. The city isn't rebuilt when a tier opens.
- Tiers 3 to 5 have four bar turns: the lane shows two bars at a time. Longest battle: Rudy, about two and a half minutes.
- Studio playtest: a Lessons picker for the tier. `pnpm battle-check Rudy@3` plays one tier. Won by script: Dot 1 (opens tier 2), Rudy 3, Deuce 5. Not tried on a phone.

## 2026-12-23 — Session 26: the lessons are the battles
- Battles now teach the curriculum: Gallon three basics on level 1, the other six their tier 1 lessons on level 2, with their bands. The old pattern strings are gone; the studio's lesson edits show up in its playtest.
- A battle starts with one slow round and only the click, then each lesson is a full 8 bar track. Gallon has 7 rounds, Rudy 5, the others 3. Most rounds wins, as before.
- On the street a musician plays the lesson they will battle you with.
- `battle-check` takes a name (`pnpm battle-check Rudy`) and fails if the band stays silent. Played through by script: Deuce, Rudy, Gallon. Not tried on a phone.

## 2026-12-23 — Session 25: a backing for every lesson
- User on Gallon's loops: "loops sound good". Deuce's five followed: palm-muted and ringing power chords with an overdriven bass, in E. The gallop riff gallops along; the sixes are on a triplet grid.
- Then the other 30 in one batch: Casey in G (strummed guitar, strumstick, double bass), Bap in A and D minor (dusty piano, electric bass), Click (swelling synth chords and plucks), Rudy in B flat (tuba and trombones), Dot (walking bass, piano, muted trumpet). Levels set by measurement in every lesson.
- Each lesson fetches only its own band. The 1 MB limit on the samples folder became 500 KB per lesson, which is what a phone feels.
- User: simple loops for Gallon's lessons; open-source music is fine, with Suno (now Pro) for anything custom.
- Three two-bar loops of double bass and piano, played from CC0 recordings. Written in beats in `backing.json`, so they follow the lesson's speed; no drums in them, ever.
- In the studio's Lessons: a Backing switch, on by default, when browsing, listening and playing back. Not in the game yet: its battles still use the old plan.
- Suno Pro can make a drumless loop if asked for one instrument. Not tried on a phone.

## 2026-12-23 — Session 24: real drums, first Suno takes
- User: the drums sound digital; find realistic open-source ones. Now 40 recorded hits (soft and hard, two takes each) from two CC0 libraries; sources in `packages/battle/src/samples/README.md`.
- Heard everywhere drums play: street, battles, lessons. The synth stays as a stand-in while files load.
- No free recording of a real plastic bucket was reachable, so toms and rims stand in. User: the new sounds are better. Not tried on a phone.
- Suno connected: 12 takes on the free allowance, every one with drums in it, so none kept.

## 2026-12-23 — Session 23: lessons in the studio
- User: a directory of every course, by character, with a timeline grid; browse, play, test and prompt there instead of in the game.
- New studio section **Lessons**: all 38 as two-bar strips you can play in place, by character or by tier. Each lesson has an editable grid, a listen loop, "Play it back" (scored call and response) and a prompt box.
- The prompt box asks Claude directly on the published page (`sample` capability, on the viewer's own account). An answer is only used if the lesson can be played. Elsewhere it copies a request for the chat.
- New in `packages/battle`: `lesson.ts` (triplets, flams, both hands, a timing window that shrinks with the pattern) and `player.ts`. The game's own battles still use the old sixteenth-note plan.
- `curriculum.json` is now grouped by course, each with a focus and a line about it.
- The studio won't save a new pattern over one of the 40 standard rudiments; it becomes a new groove.
- New `pnpm lesson-check`. Not tried yet: a real phone, so audio delay is unknown, and Claude's real answers in the prompt box.

## 2026-12-23 — Session 22: rudiments and backing tracks, groundwork
- User: base lessons and battles on real drum rudiments, over AI-made backing tracks of 8 to 16 bars, with rematches as you level up.
- New: the 40 rudiments as data (`assets/data/rudiments/pas-40.json`, `RudimentDef`) and `docs/RUDIMENTS.md`, with a proposed matrix (Gallon plus six drummers, five tiers). Not decided; the game doesn't use any of it yet.
- New skill `backing-tracks` for Suno. Not run: the connector wasn't added yet.
- A drummer still needs to check the points listed in `docs/RUDIMENTS.md`.
- User decision, same day: **taps only**. No rolls, buzzes or drags, because fingers can't play them; lean into paradiddles, flams, marching, syncopation and 3 over 4.
  Now 17 of the 40 plus 21 grooves (`grooves.json`), laid out in `curriculum.json`. A test checks that two thumbs can keep up with every lesson.
- Back burner (user): a listener that hears a real drum or an input device. The parked rudiments wait for it.

## 2026-12-22 — Session 21: into their shoes
- User (Figma frame 14:25774): battles are played in first person by tapping the drums themselves; the street is closer; walking up to someone zooms to side by side, accepting goes to first person, all animated.
- All seven battles use it. Decisions and numbers: [ADR-0007](decisions/ADR-0007-battle-camera-and-first-person.md).
- User review: no hop, and the player should move between the scenes, not the camera. Now they walk (`battle/walk.ts`), the musician stays put and the camera keeps its heading. Gallon stands further along the record shop, so the shop is behind him without turning the view; level 2 starts there too.
- New: `battle/transition.ts` (the camera path), `battle/Kit.tsx` (your drums and sticks), `battle/pov-layout.ts` (where they are on screen). The two pad buttons are gone.
- New `pnpm battle-check`: wins a battle by touching the drumheads. The soak now goes through all three views.
- Dev: `__bb.cut.skip = true` in the console makes every camera move arrive at once, for screenshots; `cut.held = true` with `__bb.step(seconds)` steps through a move.
- Pictures: `docs/progress/2026-12-22/first-person-*.jpg`.

## 2026-12-22 — Session 20: room in the budget
- PR #1 (sessions 5 to 19) is merged into `main`.
- Level 2 zoomed right out was over budget (151 draw calls, 317k triangles). Now 149 and 291k at worst on desktop, 139 and 273k on a phone shape. It looks the same.
- How: faces lying on the ground are left out of every prop (`dropUnderside` in `props.ts`); cars, tanks and roof units lost hidden sides; road paint is flat; musicians' notes are skipped when off screen or not playing; roof-sign boards and pigeon wings cast no shadow.
- New `pnpm sweep [url]`: visits the whole map zoomed out and fails when a view is over budget. The soak never saw those views.
- Triangles have room; **draw calls don't** (149 of 150 on desktop). New dressing must go in `buildProp` shapes, which are merged and cost no calls.

## 2026-12-22 — Session 19: one record shop
- Two sessions built the record shop at the same time again. User: combine them. The shop is session 17's; from the parallel one come the busker's things in the battle picture.
- Battles keep more of what stands just behind the drummers (`stage-layout.ts`): Gallon's boombox and crates, Click's second speaker stack. The other five are unchanged.
- Gallon's rug, boombox and crates moved so they frame the battle and leave the display windows clear. The shop's lit windows upstairs are back.
- Picture: `docs/progress/2026-12-22/bucket-corner-battle.jpg`.
- **Level 2 zoomed all the way out is over budget** since the garden grew: 151 draw calls, 317k triangles (limits 150 and 300k). The soak's views stay inside. Trim before adding more there.

## 2026-12-22 — Session 18: Casey's garden
- User: "Casey's garden". The theme comes from the name: Casey Jones and the train beat. Casey now plays on a plank stage in front of a star quilt, with a banjo, a washtub bass, hay bales and a railroad crossbuck.
- Around it: a mine cart of flowers on old track, a vine arch at the gate, a hen coop with six strolling hens (`Hens` in `Ambient.tsx`), a wheelbarrow of pumpkins, grass tufts. The loose bales and one crop bed went.
- Shapes: `packages/play/src/scene/garden-props.ts`; placement: `garden()` in `open-lots.ts`. Level 1's garden gets it too, with the stage empty.
- The quilt is a shade softer than the characters' clothes (W2).
- Soak: level 1 85 draw calls, 191k triangles; level 2 137 and 287k. **Level 2 is close to the 300k budget:** make room (raised beds and trees are the biggest) before adding much to the park.

## 2026-12-22 — Session 17: the record shop
- User: "Do the record shop". Same kit as Click's store in its own colours (teal and plum): a gramophone among album covers, then a gold record with a turntable and listening gear. RECORDS over the awning, posters by the door. Both levels.
- The shop's door moved to the far end, so a window is behind the drummers at the corner.
- New `EncounterDef.battleShift` slides a battle sideways from the musician's spot (slider in the map editor). Gallon uses 2.5 m, which puts the shop behind both drummers instead of the empty street.
- Fixed: the landmark sign's lettering smeared over its top edge.

## 2026-12-22 — Session 16: Click's shop window
- First detail tweak (user: "Shop window"). The music store now has display bays with depth: drums and guitars in one, keyboard, records, lit drum machine and headphones in the other. Also a framed door with an open sign, gig posters and MUSIC over the awning.
- `FacadePiece.display` marks a shop bay that gets a modelled display; `shopDisplays()` turns it into props (shapes in `packages/play/src/scene/shop-props.ts`). Other shops keep the simple box windows.

## 2026-12-22 — Session 15: one school yard, skate park and court
- Two sessions built these three lots at the same time (13 below, and a parallel one). User picked the parallel version plus session 13's music staff.
- Now in the game: BOOM BAP court with side bleachers; LOUD skate park with curved quarter-pipe, funbox, rail and ledge; yard with crest, clock tower, tables, railing, and the staff leading from the south gate to Rudy.
  The bus stands at the school's front door. Session 13's `yard-props.ts` is gone; its paint helper is `scene/painter.ts`, used by the garden and park.
- Data: `packages/world/src/grounds.ts`; shapes: `packages/play/src/scene/grounds.ts`. Garden, park, plaza, music store and on-location battles are session 14's, unchanged.
- A basketball you can kick (it bounces, with sound); a second flock of pigeons in the yard. Ramps are solid: you walk round them.
- `checkWorld` reports anyone who can't be reached on foot, so the map editor warns about it too.
- Large painted areas use muted art colours so musicians stay the brightest thing there (W2).
- Manholes and hubcaps are flat now, which paid for the extra detail.
- Picture: `docs/progress/2026-12-22/level-02-grounds.jpg`.
- For next time: give parallel sessions different areas.

## 2026-12-22 — Session 14: every location, in both views
- User: build all the locations first, tweak details later. Garden (Casey), park (Dot) and the music-store corner (Click) are now built.
- Garden: crop beds, hand-built shed, greenhouse, scarecrow, sunflowers, picket fence. Park: bandstand, fountain pond, paths, flower beds, some autumn trees (REF-006).
  Dot moved from the park's corner to the bandstand steps. Music store: light-up dance floor, speaker stacks, neon note.
- Battles now take place in the real map at the musician's spot (`battleStage()`, ADR-0006), so all seven have their own backdrop. New `EncounterDef.battleView` turns the camera, with a slider in the map editor.
- Fixed: the steam effect crashed any scene without a steam vent; shopfront bases flickered up close.
- Checks: 91 tests, typecheck, studio build, soak on both levels (level 1: 81 draw calls, 183k triangles; level 2: 133 and 269k; under 20 MB heap). All seven battles opened and played in a browser; the two bosses are locked in the soak, so they were only opened by hand.
- Score (own review): F1 2 · F2 2 · F3 2 · F4 2 · F5 2 · F6 1 (still no real phone).

## 2026-12-22 — Session 13: the school yard, skate park and court
- The three grey-box lots are furnished after REF-006: orange clock tower, painted walls, ramps with red coping, a full court. Plus a school bus, bikes, flag, fences and yard games.
- W9 carried by hand-painted ground and walls: a music staff leads from the gate to Rudy, the court's centre circle is a record under Bap, sun rays surround Deuce.
- Lots dress themselves from data (`packages/world/src/open-lots.ts`; shapes in `packages/play/src/scene/yard-props.ts`), so level 1's school block has them too. New open space `yard`; `plaza` stays for squares.
- Facades and props now draw per block, so off-screen blocks are skipped. Numbers from the soak are in the commit message.
- New test: every musician in both levels can be reached on foot from the spawn.
- Score (own review): F1 2 · F2 2 · F3 3 · F4 2 · F5 2 · F6 1 (still no real phone).

## 2026-12-22 — Session 12: Rudy rebuilt
- The user chose Rudy and Dot as bosses, then supplied the Marching turnaround. Rudy is rebuilt from it; the whole cast except Pocket now has a turnaround.
- New or redrawn parts, used only by Rudy: shako, `band-jacket`, `trousers`, hair `tied-back`, `platform-sneakers` (replaces `dress-shoes`). New data: `face.goatee`, `body.headWidth`, `hat.color3`.
- 7.5k triangles in battle, 1.8k on the street. The other seven were re-shot and look the same.
- Merged with session 11 below; Rudy was checked again under the new light.
- User approved this Rudy (2026-12-22).

## 2026-12-22 — Session 11: the corner's look meets the studio, the cast and the battles
- The two lines of work are one again (user: move the look over, keep the characters and battles). Sessions 5b and 6b below happened in parallel with 5–10.
- The scene lives in `packages/play`, so the studio's 3D views and playtest show the finished look too. Characters, battles, unlocking and saves are unchanged.
- Light is data: `EnvironmentDef.finish` (exposure, cloud colour, edge light, glow) replaces the `MOODS` presets, with sliders in the environment editor.
  New `env.corner.golden`, used by level 1. The other three were re-lit, because tone mapping is now Neutral everywhere, battles included.
- Every musician plays their own battle's last round on the street (`streetGroove`), on the battle's drum sounds; you hear the nearest one. Muting covers battles too.
- Gallon moved about a metre in from the kerb and turned 18° so his rug and boombox fit; level 2 starts on the same spot. His things are drawn larger to suit 2× people.
- Dropped as superseded: the placeholder player, the seated busker pose, the A-button drum fill (A opens the battle).
- Checks: 86 tests, typecheck, both builds, soak on both levels, now going in and out of battles (level 1: 64 draw calls, 245k triangles; level 2: 107 and 268k; about 18 MB heap).
- Fixed: every battle left its renderer in memory, because all canvases shared the character materials (`ownMaterials()`).
- Score is unchanged from 6b (F6 still 1): no real phone has run it.

## 2026-12-22 — Session 6b (parallel): the busker corner at the REF-009 bar
- The real busker model plays on the corner, seated at buckets, with hands, notes and light pulse driven by the same audio clock you hear (`packages/audio`, all synthesized).
- World: brick facades, windows, shopfronts, awnings, fire escapes, street furniture, parked cars, road patches, rounded kerbs, tanks/AC. All seeded in
  `packages/world/src/dressing.ts`, so every block gained it; the corner's own props are authored in `level-01.json`.
- Light comes from `MOODS.golden` (`packages/engine`), tone mapping is now Neutral (ACES crushed the shadows). Post: tilt-shift + bloom. Studio keeps neutral light.
- Motion and feedback: pigeons that scatter, steam, cycling signals, cloud shadows, tree sway, walk cycle, footsteps, camera lean-in near a musician, A-button fill, mute button.
- Quality tiers `clean | mood | full` (`apps/game/src/quality.ts`): phones start on `mood`; steps down after 3 s under 27 fps; `?q=` pins a tier, `?mood=clear` swaps the light.
- Checks: 37 tests, typecheck, soak (63 draw calls, 248k triangles, 13 MB heap). Battle toast, sound, mute, pigeons and auto step-down each checked in a browser.
- Score (own review): F1 2 · F2 2 · F3 2 · F4 2 · F5 2 · F6 1, because no real phone has run it; software rendering here says nothing about frame rate.
- Triangles are the tight budget now (248k of 300k). Before adding more detail everywhere, split facades by block so off-screen ones are culled.
- Fixed: studio drumming sticks pointed up past the face; bucket players now sit at their kit.

## 2026-12-21 — Session 5b (parallel): quality bar (REF-009)
- User set https://claude-opus-5-5.riba2534.cn/ as the quality bar. Logged as REF-009; new principles F1–F6 (provisional) and `quality-bar` skill
  (build loop + scorecard). `visual-review` now scores finish and runs the soak.
- New `pnpm soak` (`tools/soak.ts`); `__bbStats` also reports geometries and textures. Passes on the current game; confirmed it fails on a planted leak.
- Baseline from the soak (phone viewport): 22 draw calls, 22k triangles, 9 MB heap, against budgets of 150 / 300k / 300 MB. Triangles and draw calls are not what holds the look back.
- Baseline score of the busker corner (`docs/progress/2026-12-21/busker-desktop.png`): F1 1 · F2 1 · F3 1 · F4 0 · F5 1 · F6 1.
  Biggest gaps: near-black shadows, blank walls and roofs, nothing moving.
- Not done: the linked Medium article couldn't be read (bot check); the process notes come from the repo it describes.
- Environment: added the demo and article hosts to the allowed list.

## 2026-12-22 — Session 10: battles and bosses
- User decision: walk up, tap battle, drum. Any order, except bosses that have to be unlocked (ADR-0006).
- New `packages/battle` and a battle view in `packages/play`: listen, play it back on two pads (F/J), best of 3 rounds, bosses best of 5.
- Rudy (3 wins) and Dot (5 wins) are the bosses: the user's choice, replacing Claude's first pick of Click. Counts are Claude's draft. Locked bosses stand idle beside their drum; unlocked ones get a red ring and bigger map dot.
- Beating Gallon opens level 2; wins are saved on the device. The map editor sets bosses; the playtest covers winning and can skip to the bosses.
- Perf in battle: 20–38 draw calls, 16–20k triangles. Played through in a desktop browser with scripted taps; not on a real phone, and nobody has judged the sound yet.

## 2026-12-21 — Session 9: the school map
- `level-02.json`, "The School Yard": level 1's streets moved one block north (a test keeps the shared blocks identical). Pocket starts on
  Gallon's corner. Rudy is in the school plaza, Deuce at the skate park, Bap on the court, Casey in the garden, Dot in the park, Click outside the music store.
- It plays in `env.courts.golden` (after school), which now belongs to this map. Still a first draft.
- The edge arrow leads to the nearest musician not met yet (it only knew the first one). `checkWorld()` warns when a tree hides a musician.
- `levelRequired` is 1 for all six and unused: the order to battle them in is a user decision.
- Perf: 49 draw calls desktop / 33 phone, ~35k triangles.

## 2026-12-21 — Session 8: the kid
- The player is a designed character, **The Kid** (`07-kid.json`; reasons in ROSTER). Claude's proposal, made without a brief; the user approved it ("Keep this kid").
- `CharacterDef.role` (`musician` | `player`), `face.mouth` (frown to smile). New parts: afro, raglan tee, headphones, pencils.
- Walk cycle (`addStride`): the game drives it by distance covered so feet keep pace with the ground; also a studio pose and a GLB clip.
- The capsule is gone: game, playtest and the map editor's start marker all draw the kid. Everyone in the city now shares one 2× scale.
- Baggy shorts hang from the thigh in one piece (`hang`) instead of tearing at the knee; street ears have backs.
- The whole cast has names (table in ROSTER): Gallon, Bap, Deuce, Casey, Dot, Rudy, Click, and Pocket for the kid. IDs still use the genre.
- Kid: 6.4k triangles in battle, 1.7k on the street.

## 2026-12-21 — Session 7: studio hub
- The Character Workshop is now one page of a **studio** (user ask): a hub with the live cast, a map editor, an environment
  editor and a playtest that runs the real game on unsaved edits, with a checklist of the flow up to the first challenge.
- `packages/play`: the game's scene, HUD and state moved out of `apps/game` so the studio renders the same thing (ADR-0005). The game looks the same as before.
- `EnvironmentDef` + three environments: `env.city.day` (the look so far), `env.corner.dusk`, `env.courts.golden` (both first drafts, no map ships with them).
- `checkWorld()`: unreachable people, overlapping lots, repeated neighbours. A musician file for every character, so all seven can be placed.
- Studio chrome rebuilt after the bklmn binary kit in `packages/ui` (U5). That repo is private and this one is public: nothing was copied, the look was re-authored.
- Data files rewritten once in the format "Save to repo" writes, so later diffs stay small.
- Street versions: about 4 heads tall like REF-004 (were 3), **1.7–1.95k triangles** (were 2.7–3.4k); the 2k budget is now test-enforced.
  Only visible skin is modelled; eyes, mouth and badges are flat decals (`decal()`), profiles lose near-straight points (`simplify()`).
- GLB export: `pnpm glb [id…]` or the buttons in the local studio. Skinned, vertex colours, `idle` and `drum` loops; a test loads it back.
  The hosted page can't start downloads, so the buttons are hidden there.
- Checked in a browser, dev and production builds: drag, undo, add a musician, save, discard, and the whole playtest flow. Not tried on a real phone.

## 2026-12-21 — Session 6: character fidelity pass
- All seven models rebuilt against the concept art (user: "up the fidelity… closer to our reference art work"): sculpted heads
  (half-lidded eyes, wedge nose, lips, cupped ears), hands with fingers, garments drawn as profiles (flared hems, hoods,
  zips, collars, cuffs), shaped shoes with laces and treads, linked chains, ribbed beanies, plaits, dreads, creased cowboy hat.
- New modelling tool: `loft()` in `geometry.ts` (stacked cross-sections, flat facets, optional colour per facet). Plaid, camo and
  Rap's cuffs are now facet colours; the plaid canvas texture is gone.
- Hero proportions re-measured off the turnarounds: head 0.235 H, longer torso, bigger shoes.
- New data fields: `shoes.laces`, `accessories[].size` (chain thickness).
- `LIGHTING.portraitFill`: soft front light for close-ups, studio only for now; the city lighting is unchanged.
- Perf: hero 6–13k tris (budget 15k), 4–6 draw calls. Map ~2.7–3.4k tris: over the 2k target in ARCHITECTURE §7, as before
  this pass (~2.9k). Test now caps map at 3.5k.
- Marching is matched to REF-005 only; it still has no turnaround.
- Rap refined further against the turnaround (style anchor, C7): new hood, printed forearms (`patches()`), tall socks, blunt-toed shoes, curb chain.
  Jaw, nose, ears, mouth and brows changed for all seven. New data: `body.neck`, `bottom.length`.

## 2026-12-21 — Session 5: busker in the game
- The grey-box busker is replaced by the studio's map-rendition model, drumming, built from `00-busker.json` at load (ADR-0002).
  New `MusicianDef` (`packages/schema/src/musician.ts`, `assets/data/musicians/`) links `EncounterDef.musicianId` → character; battle fields come later.
- Busker now faces the street (0°) instead of away from the camera (225°).
- Drumming pose: `packages/characters/src/drumming.ts` solves the arms per character so the stick tips land on the drum, both renditions, test-enforced.
  Snares and practice pad hang lower and further forward so elbows can drop.
- User decision: camera 30% closer (default 110 → 77 m, closest 60 → 42 m) and musicians at 2× in the city (W2; 1.4× was tried first, still too small); player at 1.6× to match, collision radius follows. Data stays in real metres; the scale is applied in `Encounters.tsx`.
- Metal's two buckets sit on low metal stands (`double-bucket`), so the sticks reach at battle size; matches the brief's "rigged as a double-bass kit".
- Perf: 21 draw calls desktop / 15 phone, ~24k triangles. `pnpm shots` gained a `busker-close` scene.

## 2026-12-21 — Session 4b: 3D code review fixes (art-threejs / art-r3f)
- Characters: new `packages/characters/src/consolidate.ts` merges ~100 part meshes into one SkinnedMesh per finish on
  Mixamo-named bones. **83–123 → 4–6 draw calls per character**, triangles unchanged; test enforces ≤ 8. Visual before/after identical; drum pose animates through bones.
- Side effect: fixed studio colour-picker memory growth (per-colour materials are now disposed build inputs; plaid textures owned per character).
- Game: no per-frame vector allocations in Player; musician glow faked with an additive disc (no point light per encounter);
  tap-to-move raycasts only the ground plane (verified: click moves the player); HUD key listener registered once; minimap drawn at ~15 fps; roof-sign textures disposed on unmount.
- Studio: `<primitive dispose={null}>` (shared materials). Workshop link updated with the merged models.
- Still open from the review: phone DPR/shadow settings and the cutaway `discard` cost on Apple GPUs (both need an iPhone test).
- Noticed: in the drumming pose the sticks point up past the face instead of down at the drum (pre-existing, `parts/props.ts`).

## 2026-12-21 — Session 4: Art Department skills
- From the Snyk article on 3D / game-dev / shader skills: reviewed all 8; vendored 11 skill folders as `.claude/skills/art-*`
  (Three.js + R3F best practices, 3D modeling, Blender procedural Python, game developer, and six DavinciDreams 3D-team skills).
- New index skill `art-department`: which skill for which task, project-specific overrides, precedence (project rules win), provenance.
- Not installed: Shader Techniques (restricted license), Code Buddy Blender (gone; now BSL 1.1), CAD Agent (off-pipeline), DavinciDreams hooks/MCP/agents.
- Found: two of the article's license claims are out of date (Code Buddy, dominations); registry skills moved to a data repo. Always re-check upstream.
- Environment: added snyk.io to this environment's allowed hosts to read the article.

## 2026-10-29 — Session 3: Character Workshop
- `packages/schema/src/character.ts`: `CharacterDef` (body proportions, skin, face, one kind + colors per slot, accessories, instrument, reference, history).
- `packages/characters`: procedural hard-faceted builder (C7) with Mixamo-named pivot rig, A-pose / idle / drumming poses,
  hero + map renditions from the same data (ADR-0002). ~2.8k tris per hero model (budget 15k).
- `assets/data/characters/*.json`: all seven characters matched to their front crops (Marching from the brief).
- `apps/studio`: Character Workshop — character strip, live viewport (pose, battle/map/both, turntable), reference beside/overlay,
  controls for every slot and color, drafts in the browser, dev "Save to repo", Copy JSON, history.
- `packages/engine`: shared lighting preset used by game and studio.
- Tools: `pnpm studio`, `pnpm studio:shots`, `pnpm studio:publish`. Live link published as an Artifact.
- Process: compared every model against its concept, fixed head size (now ~27% of height), eye size, chunky shoes, U-shaped chain, thicker dreads.
- Gotcha: Vite configs run in plain Node and can't import workspace TS packages; load them with `server.ssrLoadModule`.

## 2026-10-29 — Session 2f: round-2 turnarounds
- New turnarounds for Busker, Metal, Country, Jazz, K-pop (outfits consistent, faces still mostly smooth); front crops made for all; looks updated from the images.
- Decision (user): **facets come from 3D**. Concept art is judged on outfit/proportions/consistency; the studio enforces flat shading + tri budget (C7 clarified, character-studio skill updated).
- Decision (user): Country keeps the beard, chain and earrings.
- Only Marching still needs a turnaround.

## 2026-10-29 — Session 2e: poly, not smooth
- User decision: every character is hard-faceted poly (new principle C7). Busker images were smooth/Pixar-like.
- Moved smooth images (busker set, metal/country/jazz turnarounds + crops) to `docs/references/images/explore/` as outfit references; only Rap and the busker instrument stay accepted.
- Prompts: rap front crop is now the faceted `--sref` (single figure, so no lineup leak) on turnaround, A-pose and expressions with `--sw 250`;
  style text says "sharp angular mesh, visible flat facets, no smooth surfaces"; `--no smooth shading, pixar style, plastic, glossy, subsurface skin, realistic`.

## 2026-10-29 — Session 2d: fixing A-pose / expression prompts
- Problem: A-pose and expression prompts returned the same lineup image as the turnaround.
- Cause: every reference (REF-005 group shot, rap turnaround `--sref`, 4-view turnaround `--oref`) showed several figures in a row; Midjourney copied that layout.
- Fix: `tools/crop-fronts.py` crops a single front figure per turnaround (`char-<id>-front.jpg`), used as the only reference for follow-ups;
  A-pose and expressions no longer use the group-shot `--sref`. Each prompt now makes one image: A-pose = front + side, expressions = 6 close-ups (77 prompts total).
- Skill `add-reference` now covers character sheets: review, crop, update `have`, regenerate, push, republish.

## 2026-10-29 — Session 2c: first character images
- Added 5 turnarounds (busker, rap, metal, country, jazz) + rap map version as `docs/references/images/char-*.jpg`; reviewed in references README.
- prompt-kit.json: `look`/`identity` rewritten to match the accepted images; `have` lists what's in the repo; `note` holds review notes.
- Prompts reworked: sheet instruction first, short `identity` for follow-ups, rap turnaround as a second `--sref` to keep the faceted look,
  repo turnaround URLs filled in automatically as `--oref`, map sheet leads with chibi proportions + `--ow 25` + `--no tall, lanky`.
- V8 mode now uses an image prompt (turnaround URL first, `--iw`) instead of manual attaching.
- Learned: Midjourney drifts to smooth shading without a faceted image in `--sref`; turnarounds often swap outfit pieces between views, so always check consistency before accepting.

## 2026-10-29 — Session 2b: prompt matrix
- `docs/characters/prompt-kit.json` (styles, 5 sheets, 7 characters) → `pnpm prompts` (tools/build-prompts.ts) generates
  `PROMPT-MATRIX.md` (35 prompts, V7 syntax) and `prompt-matrix.html`, published as an Artifact run sheet:
  https://claude.ai/artifact/NPFQpoyCgdRGz1MpB1pot7
- Repo is **public**, so raw GitHub URLs of REF-004/005 work directly as `--sref`.
- Turnaround/A-pose/expressions now leave the instrument out; instrument has its own prop sheet. Map sheet uses a light `--oref` (`--ow 40`).

## 2026-10-29 — Session 2: grey-box city (level 1)
- Scaffolded pnpm workspace: `packages/schema` (Zod `WorldDef`, blocks, lots, streets, encounters,
  block-anchored `WorldPoint`), `packages/world` (layout, seeded lot generator, markings, roof props,
  trees, collision, shared map projection), `apps/game` (Vite + R3F + zustand). 11 Vitest tests.
- `assets/data/worlds/level-01.json` (`kit.nyc`): 4×3 blocks, avenues + streets; home → bucket corner (by the VINYL shop) → school + skate/court hub;
  towers on the back row (W11); park, garden, music store.
- Game: iso follow camera (W5, FOV 22°, pinch/scroll zoom, pulled back on portrait), WASD + tap-to-move, walking collision,
  step up onto block islands, busker encounter with pulsing ring + light (W2), A/B buttons, interact prompt,
  edge arrow (U4), minimap + full map from one renderer rotated to camera yaw with fog of war (W8), CSS cloud vignette,
  roof signs (W10), crosswalks/center lines/lane dashes (W12), shader cutaway so the player shows through buildings (W11).
- Perf: **23 draw calls, ~22k triangles** (budget 150 / 300k); JS bundle 290 KB gzipped.
- `pnpm shots` (tools/screenshot.ts) captures spawn/busker/occluded/overview/map at desktop + phone → `docs/progress/2026-10-29/`.
- Decision: ADR-0004, simple 2D circle-vs-rect collision instead of Rapier for now.
- Learned / gotchas:
  - Cutaway must only cut fragments with `t < len - radius`, or walls *behind* the player get holes (caught in visual review).
  - Headless Chromium uses SwiftShader: fps in `__bbStats` is meaningless there. Measure fps on a device.
  - Playwright must stay at the preinstalled version (1.63.0) to find `/opt/pw-browsers`.

## 2026-10-29 — Session 1d: structural map references
- Added REF-006 (diorama school district), REF-007 (voxel dense grid), REF-008 (low-poly avenues).
- Principles: W3 now "themed blocks split into lots"; W6 allows one shared facade trim sheet; W8 adds diorama slab
  for district select; new W10 roofs-first, W11 low-rise core / tall edges, W12 avenue/street hierarchy + crosswalks.
- ARCHITECTURE: `BlockDef.lots`, `LotDef`, `StreetDef`, music landmarks (vinyl shop, music store), height zoning, diorama district select.
- Decision: structural refs inform **layout**, not fidelity. Fidelity stays REF-001/002 flat low-poly (W6).
- Learned: all three refs put **school + skate park + courts** together. Use that as the level-1 hub layout.

## 2026-10-29 — Session 1c: narrative & cities
- New `docs/NARRATIVE.md`: near-future world where AI has commodified art; a kid discovers they can make and perform music.
- Level 1 = bucket street performer on a corner between home and school; each level brings a new drum + setting.
- ADR-0003 (proposed): shared city layout rules + per-city kits; first `kit.nyc` (fictional), later Tokyo/Dubai/London/Bangkok.
- Spawn moved to **home**; school becomes the first landmark. W9 handmade-vs-machine principle added (provisional).

## 2026-10-29 — Session 1b: first references
- Added REF-001–005 (3 world screens, 2 character sheets) with take/avoid notes.
- VISUAL_PRINCIPLES: confirmed W1–W4, C1–C3, U2; added W5 iso camera, W6 flat low-poly,
  W7 optional miniature post-processing, W8 cloud framing, C4/C5 map vs. hero styles, C6 instruments, U4 edge HUD.
- ADR-0002 (proposed): one CharacterDef, two renditions (map/hero), two rigs sharing bone names.
- ARCHITECTURE: themed block islands, school spawn, set pieces, iso camera, §5.4 concept→game workflow, Babylon tools as utilities only.
- New `docs/characters/ROSTER.md`: six drummers (rap, metal, country, jazz, marching, K-pop) mapped to REF-005 silhouettes.
- Learned: REF-005's six figures already line up with the six genres. Treat it as the canonical silhouette source.

## 2026-10-29 — Session 1: plan & memory system
- Repo was empty; added `CLAUDE.md`, architecture plan, provisional visual principles,
  references index, ADR-0001 (stack), and `.claude/skills/` workflows.
- Decision: TypeScript + Vite + Three.js/R3F + Rapier + Zustand + Zod; Capacitor for iOS (ADR-0001, proposed).
- Decision: data-first — worlds/characters/musicians are schema-validated JSON shared by game and studio.
- No code yet.
