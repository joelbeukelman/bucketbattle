# ADR-0017: A library of extras
Status: built 2026-12-25, awaiting user review in the studio (`#extras`) and the playtest. Close up, people now have full bodies: ADR-0018.

User, 2026-12-25: "all the other npc players are super basic. Can you make a library of extras and add pets and a variety of people
types across ages and activities."

## Before
Everyone who came to a corner was the same body in other colours, with one of four hairstyles, standing and dancing. The pavements
were empty until a corner woke up.

## The library (`assets/data/extras.json`, `ExtrasFile` in `packages/schema/src/extras.ts`)
- **People**: 21 kinds. Each has an age (child, teen, adult, elder), an activity (`watch`, `phone`, `coffee`, `shopping`, `book`,
  `ball`, `balloon`, `cane`, `stroller`, `skate`, `jog`, `dog`), things worn (`backpack`, `glasses`, `headband`), where they turn up
  (`corner` crowd, `street` pavements), how often (`weight`), and optional colour lists for clothes, hair and what they carry.
- **Animals**: 8, dogs and cats. A breed is a shape: length and height against a middling dog, floppy or pointy ears, tail up, down or
  long. Coats and a second colour for face, chest and paws. Walked on a lead, sitting in a crowd, or lying by a door.
- A new kind is a line in the file. The studio's Extras page shows them all, or one kind in five colourings, walking on the spot.

## Drawn (`packages/play/src/scene/people.ts`, `pets.ts`)
- Still one draw for all people. The mesh now also holds every carried thing (phone, cup, shopping bag, ball, book, cane, balloon,
  skateboard, pushchair) and every worn one; the vertex shader shows only what each person has. A child's head is drawn bigger for its
  size; an elder stoops from the hips. 15 vertex attributes, inside WebGL's 16.
- Animals are a second instanced mesh of about 200 triangles each, stretched to their breed, with legs, a wag, a head that turns, and
  sitting or lying down in the shader. Leads are one draw of lines.

## Where they are (`crowd.ts`, `street-life.ts`)
- The crowds at the corners are drawn from the library: children with balloons, students on their phones, elders who remember. Their
  hands stay on what they hold; they dance with the rest. Every third corner has a dog sitting in the crowd, wagging on the beat.
- Two or three people walk round every block from the start, at their own pace, on a path along the middle of the pavement that steers
  round what stands there and never through a drummer. They slow and step round you. Phone users and dog walkers stop now and then;
  the dog sits when they do. Skaters and joggers only pass.
- A cat or a sleepy dog lies by a door on most blocks, and sits up to watch you go by.
- Nobody is drawn in front of a battle, as before.

## Open
- Not yet seen on a phone: frame rate with about 20 more people and 20 animals on the street.
- Walkers pass through each other and through the crowd at a corner.
- Shadows show the people and animals without their swing (as before for the people).
