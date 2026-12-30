# ADR-0026: A wardrobe for the street people, and a better walk and run
Status: built 2026-12-28 on `claude/folk-wardrobe`, awaiting the user's look in the playtest and on a phone.

User, 2026-12-28: "We also needed runner polish and a detail update across all of the extras in the game. The fans watching still look
super low-fidelity compared to the clothes and accessory detail of the characters, the bosses, and the main playables."

## Before
Since ADR-0018 the street people had sixteen bodies, one for each age and hairstyle, each in one plain outfit: a tee, a raglan or a
jacket, plain trousers, no accessories. Each person brought four colours (skin, top, trousers, hair); every trim, lace and stripe was the
body's own, the same on everyone. Joggers wore whatever their body wore (jeans and a fur-collared bomber, say), and ran with straight arms
that swung with their legs, not against them. Walkers bobbed highest with their legs apart, which is a run's rhythm, not a walk's.

## A second colour (`SECOND_COLOUR` in `packages/characters/src/crowd.ts`)
In a body's character, `#ff00ff` now stands for each person's second colour. The body is built a fourth time with that colour pure red and
everything else black, which says how much of it each point takes, exactly as ADR-0018 does for skin, top, trousers and hair. It rides in
the fourth channel of `aBase`, which already tinted carried things, so it costs no attribute (WebGL's 16 are all in use). The second colour
is the person's `thing` colour: the same one goes on their cup or phone. Plain onlookers now pick one too, never the same as their top.

It goes on prints (the tee lettering), raglan sleeves, a bomber's knitted band, a colourblock jacket's upper sleeves, a flannel's check,
socks' stripes, laces and trims on shoes, headphones, wristbands and braces. Chains, earrings and glasses keep their own metal colours.

## Outfits
- Thirty-five bodies (`bodies` in `assets/data/extras.json`, written by a script kept outside the repo): the sixteen, now with the
  second colour and a few accessories, a **second outfit for every age and hairstyle** (print tees, hoodies with headphones, colourblock
  jackets, bombers, flannels, braces, chains, sunglasses, glasses, earrings), and **three runners**.
- A body can be kept for some activities (`activities`, new in `ExtraBody`): the runners are only for joggers, in a raglan or tee,
  running shorts, white tube socks and sneakers, wristbands and, short-haired, a headband. A headband, glasses or a backpack the body
  already has isn't worn twice (`wornBy`).
- `bodyFor(age, hair, activity, seed)` picks among the bodies that fit. **Everyone in one corner's crowd shares the outfit choice**
  (`outfit` in `lookOfExtra`), so a crowd needs no more draws than before; the next corner may wear the other set. Walkers pick their own.
- Cargo trousers are left off: their camouflage mixes fixed colours with each person's, which reads as a checkerboard.
- Every close-up body stays under the 10,000 triangles of ADR-0019 (7,750 to 9,980); the street builds are 1,280 to 1,780. Prints cost
  about 1,600, a pendant chain about 1,150, twists about 1,150, so no body has all three.

## Moving
- **Elbows** (`folk.ts`): the arm's mesh now knows its forearm and hand from its upper arm, and the forearm turns at the elbow before the
  arm swings. Each elbow's bend is packed into the fraction beside a whole number already sent (worn things for the left, the thing held
  for the right), again with no new attribute. What a hand holds turns with the forearm; each holding pose keeps the held thing at the angle
  it had with a straight arm, so a cup stays upright and a phone faces its owner.
- **Running** (`gait` in `extras.ts`, shared by the street and the studio): elbows at about a right angle, hands swinging past the hips
  against the legs, a lean of 0.14 radians from the hips, the front knee driving up and the back heel kicking up (a lean below 0 in
  `aMove.w` tells the shader it is a runner), and the body highest in the air between steps. A little slower in the legs than before.
- **Walking**: highest as one leg passes the other, lowest with both feet down; free arms bend a little more as they swing forward.
- **In a crowd**: clappers clap with bent arms in front of the chest (they held straight arms out), swayers keep loose elbows, cheering
  arms soften. Followers catching up run like the joggers.
- The simple far-off people have no elbows; their straight arm goes about where the bent one puts the hand, so nothing jumps when someone
  changes build.

## Detail while performing
- `PERFORM_DETAIL` while street performing (ADR-0023): the front rows may have the battle build from 70 px tall, as behind a battle.
- A battle build replaces a street build only where its extra triangles fit under the frame budget less 6,000, measured on the last frame
  (`frameStats`, as ADR-0021 does for props). Street builds are never held back by this, so no view draws less than it did.
- Each corner's crowd and the walkers have their street bodies built ahead of need, so a crowd isn't drawn simple while the worker is busy
  (four builds a body now, where there were three).

## Cost
Level 2, phone, every battle won, in the performing view at Deuce's corner: 294,000 triangles and 158 draws (283,000 and 155 on `main`;
271,000 and 149 with `?folk=0`). Behind a battle: 232,000 and 68 (225,000 and 68). The performing view was already near the line, so its
front row mostly keeps the street build there; behind a battle there is room for the battle build. Headless Chromium, not a phone.

## Open
- Not seen on a phone: frame rate, and how long the worker takes to build a body four times over.
- The performers themselves stay in their street build while performing, next to fans who may be in the battle build.
- Draw calls in the performing view were over 150 on `main` already (155).
