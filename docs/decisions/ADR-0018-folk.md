# ADR-0018: Street people built like the shopkeepers
Status: built 2026-12-26, awaiting user review in the studio (`#extras`, **Drawn**) and the playtest, on a phone above all. Outfits, a second colour and elbows: ADR-0026.

User, 2026-12-26: "The NPC players are still so low fidelity. The characters you made for the stores were great. Use that as a base for
improving the library of characters for the city."

## Before
Since ADR-0017 there were 21 kinds of people, but all of them were one hand-made body of boxes and lofts (`people.ts`), about 165
triangles on the street. The shopkeepers are full characters (`assets/data/characters/08-…22-*.json`), built by the same code as the cast.

## Bodies
- Sixteen bodies in `bodies` in `assets/data/extras.json`, one for each age (child, teen, grown-up, elder) and hairstyle (short, long,
  round, cap). Each is a `CharacterDef` like a shopkeeper's: sculpted, standing loose, with proportions per age (children take Pocket's
  measurements, elders a heavier brow and a forward head). Their own colours are never seen.
- A person keeps the kind, colours, things and age they had (ADR-0017); `lookOfExtra` now also picks the body for their age and hairstyle.
  Plain onlookers get a grown-up's. A top too close to the skin in colour and hue is swapped for the next one.

## Colours from one mesh (`buildCrowdBody`, `packages/characters/src/crowd.ts`)
Every colour the character builders make is a blend of the character's colours and fixed ones, channel by channel (`mix`, small
`shade`s, the facet noise). So each body is built three times: all black, which leaves only the fixed part of each vertex; skin red,
top green, trousers blue, which says how much of each a vertex took; and hair red. The shader adds any person's skin, top, trousers
and hair back in. Prints and patterns that would mix with fixed colours in odd ways are left off the bodies (plain tees, no camo).
The bodies are posed standing, then flattened: each vertex swings with the arm or leg its bone belongs to, from the body's own shoulder and
hip, as the simple people's did. Legs also bend: thigh, shin and foot each know their part, the knee bends as a leg trails behind
and the foot stays near flat (user, 2026-12-26: "The walking looks crazy. Can we add knees").

## Three ways to draw a person (`people.ts`, `folk.ts`)
- **Close up**, the battle build (`hero`, about 6,000 to 8,000 triangles), **on the street** the build the drummers have there (`map`,
  about 1,400), **far off** the simple body.
- Which one goes by how tall someone is on screen in pixels, nearest first, and only for people in view: `STREET_DETAIL` (street build
  from 34 px, battle build from 150 px for up to 4) and `BATTLE_DETAIL` (battle build from 70 px for up to 12). Each has a cap on
  triangles, 30,000 on the street and 90,000 behind a battle, and the quality tier keeps less of it (`mood` half the battle builds,
  `clean` none). `?folk=0` draws everyone simple, to compare.
- One instanced mesh for each body and build in use: draws grow with the bodies on screen, not the people.
- Bodies are built in a worker (`folk-worker.ts`) the first time someone needs one, the street build first, so the page never stutters.
  Until then the person is drawn simple.
- Everybody's shadow still comes from the simple mesh, which now has a shadow material of its own: shadows swing their arms and no longer
  show things a person doesn't carry. People with a full body only cast their shadow from it.
- Carried things (phone, cup, bag, pushchair and the rest) are the simple people's, moved to each body's hand, back and head. Glasses are
  two thin frames and the headband is made to fit the head.
- WebGL counts every attribute a shader declares, with position, normal and uv, to 16: the full bodies use nine of their own.

## Cost
Level 2 on the phone tier, standing at a corner with every battle won: 10,000 to 17,000 more triangles and 5 to 7 more draws on the
street; 46,000 more triangles and 8 more draws in a battle. The budget sweep (`VIEW=city|eyes|bird pnpm sweep`) is unchanged in the city
and bird views, which were already at the line on `main` (297,000 to 304,000 between runs); the eyes view peaks at 296,000.

## Open
- Not seen on a phone: frame rate, and how long the worker takes to build the bodies there.
- Round hair on a full body is a close cut, not the simple people's round shape.
- The pushchair, skateboard and backpack are still the simple boxes.
