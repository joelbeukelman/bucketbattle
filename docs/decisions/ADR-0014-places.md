# ADR-0014: Places you go into

Date: 2026-12-25. Status: accepted. User: "I want the drum shop and the other mid game interactions to be on the street or by entering the buildings. These should be reflected on the map too."

## Decision
- Whatever you do between battles happens somewhere in the city: on the street (battles, busking) or behind a door. No menu opens a shop.
- A door is data: `places` in a world (`PlaceDef`: kind, label, where you stand, which way the door faces, who is behind the counter). `checkWorld` fails on a door nobody can reach.
- Standing at a door shows one button, Go in (E on a keyboard). Tapping the door, or its marker on the big map, walks you there and in, past any musician on the way.
- You are seen walking in while the camera comes closer, then a short dark moment (`places/Visit.tsx`). The room is its own small scene, so the street's budget (ADR-0008) is untouched, and the street is not drawn meanwhile. You come out where you went in.
- On both maps a door is crossed sticks on cream, on its building; the big map names it in place of the roof sign. Won corners that pay for busking show a coin. A line under the big map says what the markers mean.
- A new kind of place is an entry in `PlaceKind`, a room in `ROOMS` (`places/Visit.tsx`), and a line in a world file.

## The drum shop
- In the MUSIC store on level 2, beside Click. Every pair hangs on a pegboard with its price; pick one and it comes off the wall, try its colours, buy it, and it is in your hands. Rules in `places/shop.ts`, room in `places/ShopRoom.tsx`.
- The room is drawn from the user's photo of a shop packed to the ceiling: planks, a brass lamp, honey shelves full of drums on three sides, kits on a red rug.
- It rearranges itself for the free part of the screen (`planRoom`): pairs over your heads where it is tall, beside you where it is wide, never smaller than a finger. Pairs are real buttons laid over the scene, so a keyboard and a screen reader can use them.
- The Tuesday Sticks hang there and say "Ask". They can't be had.
- Shopkeepers have the role `shopkeeper`. This one is made of the cast's own parts and has no name or drawing yet.

## The record shop
- In the VINYL store, right where level 2 starts. Odette is behind the counter, as the user's side stops doc describes them.
- Six records on the wall. Tapping one plays its station, for free. Buying it (20 tips, the doc's price) puts that station on your radio, in this game and on the home screen.
- So the radio now comes with four stations (Bucket Line, Stoop Stroll, Open Hydrant, Streetlights On) and the other six are records. No new songs were made. A `record` in `assets/data/radio.json` is what makes a station something to buy.
- What you own is `purse.records`. A radio left on a station this game doesn't own plays its first one.
- Sleeves are drawn on a canvas (`places/covers.ts`); nothing on the walls is a real record or band.
- Every shop shares the stage, layout and card: `RoomStage.tsx`, `plan.ts`, `ShopFrame.tsx`. A new one brings its furniture, its wares and its rules.

## Planned rooms
The user sent a photo for one more. What you do in it is not decided.
- **Corner bodega** (not in the city yet): a long curved deli case, menu boards over it, shelves of snacks opposite, bottles along the floor, terracotta tiles with odd grey ones, a dark tin ceiling with light panels and fans, the street through the glass door.

## Open
- The user's docs "Bucket Battle side stops" and "Bucket Battle stick shop" (on claude.ai) name the drum shop Hinge & Daughter and its keeper Bea, a woman in her forties in a red bandana and denim apron. The shop in the game was built before that was found.
- The same doc sells imports and full-length tracks by the cast: new music, not made.
- Tune (40) and Show (60) from ADR-0012 are not sold: their playing effects are not built.
