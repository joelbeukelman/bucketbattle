import type { CharacterDef } from '@bb/schema';
import { apart, BEARDS, BODY, EXTRAS, HAIR_COLORS, MAX_EXTRAS, NAMES, SKINS, tidy, toggleExtra, WARDROBE, wear, wearing, type BodyKey, type Extra, type Slot } from './wardrobe';

/**
 * The ready-made choices of the character creator: figures, faces, outfits and colour sets that already look good
 * together. The dice roll the same ones. Single measurements and garment colours are the studio's.
 */
type Shape = Partial<Record<BodyKey, number>>;

/** Keys a face decides; the rest belong to the figure. */
const OF_FACE: BodyKey[] = ['headWidth', 'jaw', 'eyes', 'brows', 'nose', 'earScale'];
const PLAIN = (key: BodyKey) => (key === 'height' ? 1.5 : key === 'earScale' ? 1.15 : 1);

/** One thing about each is pushed far, and the rest leaves it room. The first is Pocket's own build. */
export const FIGURES: { id: string; label: string; body: Shape }[] = [
  { id: 'classic', label: 'Classic', body: { height: 1.44 } },
  { id: 'lanky', label: 'Lanky', body: { height: 1.8, build: 0.7, legs: 1.17, shoulders: 0.85, neck: 1.5 } },
  { id: 'sturdy', label: 'Sturdy', body: { height: 1.32, build: 1.4, legs: 0.88, shoulders: 1.3, neck: 0.6 } },
  { id: 'long-neck', label: 'Long neck', body: { neck: 1.9, shoulders: 0.85 } },
  { id: 'big-feet', label: 'Big feet', body: { shoes: 1.42, build: 0.74 } },
  { id: 'big-head', label: 'Big head', body: { headScale: 1.27, height: 1.34, build: 0.78 } },
  { id: 'broad', label: 'Broad', body: { headScale: 0.83, shoulders: 1.28, build: 1.2, height: 1.6 } },
];

export const FACES: { id: string; label: string; body: Shape; face: Pick<CharacterDef['face'], 'lids' | 'mouth' | 'lips'> }[] = [
  { id: 'classic', label: 'Classic', body: {}, face: { lids: 0.1, mouth: 0.42, lips: 0.42 } },
  { id: 'big-ears', label: 'Big ears', body: { earScale: 1.95 }, face: { lids: 0.08, mouth: 0.8, lips: 0.6 } },
  { id: 'wide-eyed', label: 'Wide-eyed', body: { eyes: 1.25, nose: 0.7, jaw: 0.7 }, face: { lids: 0.08, mouth: 0, lips: 1.2 } },
  { id: 'big-nose', label: 'Big nose', body: { eyes: 0.7, nose: 1.6, brows: 1.35 }, face: { lids: 0.4, mouth: 0.8, lips: 0.7 } },
  { id: 'heavy-brows', label: 'Heavy brows', body: { brows: 1.7, jaw: 1.25 }, face: { lids: 0.4, mouth: -1, lips: 1 } },
  { id: 'long-face', label: 'Long face', body: { headWidth: 0.84, nose: 1.5, jaw: 0.72 }, face: { lids: 0.72, mouth: 0, lips: 0.7 } },
  { id: 'square-jaw', label: 'Square jaw', body: { headWidth: 1.16, jaw: 1.28, eyes: 0.8 }, face: { lids: 0.4, mouth: 0.8, lips: 1.1 } },
];

type Clothes = Record<string, string>;
interface Outfit {
  id: string;
  label: string;
  /** Wardrobe ids, each with its colours in the order of the garment's parts. */
  hat: [string, ...string[]];
  top: [string, ...string[]];
  bottom: [string, ...string[]];
  socks: [string, ...string[]];
  shoes: [string, ...string[]];
  extras: [string, ...string[]][];
}
export const OUTFITS: Outfit[] = [
  { id: 'sunny', label: 'Sunny day', hat: ['none'], top: ['raglan', '#ecd3a0', '#ee5f4e', '#f0a41e'], bottom: ['baggy-shorts', '#2f5068'], socks: ['tube', '#ecd8ac', '#0c5a57'], shoes: ['hi-tops', '#f0dcb0', '#0c5a57', '#0a4f4b', '#d6463c'], extras: [['headphones', '#e6ece9', '#a9dbd6'], ['backpack', '#0c5a57', '#23857c']] },
  { id: 'corner', label: 'Street corner', hat: ['beanie', '#35426e', '#f6b91f'], top: ['bomber', '#c67d1e', '#2d2b33', '#1f4340'], bottom: ['cargo-pants', '#56623a', '#3a4527'], socks: ['none'], shoes: ['hi-tops', '#26272c', '#e5573f', '#f4efe2', '#e5573f'], extras: [] },
  { id: 'headliner', label: 'Headliner', hat: ['none'], top: ['band-tee', '#1d1d22', '#e0662a', '#9b3fc4'], bottom: ['ripped-jeans', '#3f5f8a', '#d9b8a0'], socks: ['none'], shoes: ['work-boots', '#26272c', '#5a5d66', '#17171a', '#e0662a'], extras: [['chain', '#e0a51c'], ['wristbands', '#26272c', '#9aa0a6']] },
  { id: 'ranch', label: 'Ranch', hat: ['cowboy', '#b08a5a', '#6b4a2b'], top: ['flannel-open', '#c62a2a', '#1f2a5c', '#f4efe2'], bottom: ['skinny-jeans', '#3f5f8a'], socks: ['none'], shoes: ['work-boots', '#cf9444', '#b07a35', '#efe6d2', '#a8621f'], extras: [] },
  { id: 'drumline', label: 'Drumline', hat: ['shako', '#12392e', '#e6b22a', '#cf1520'], top: ['band-jacket', '#12392e', '#e6b22a', '#1fc46a', '#cf1520'], bottom: ['trousers', '#f4efe2', '#e6b22a'], socks: ['none'], shoes: ['platform-sneakers', '#26272c', '#e6b22a', '#f0dcae', '#f4f1ea'], extras: [] },
  { id: 'track', label: 'Track star', hat: ['headband', '#f1e7d0'], top: ['colorblock-jacket', '#2a9d95', '#f0b030', '#1f2a4a', '#c2357a'], bottom: ['shorts', '#1f2a4a'], socks: ['striped', '#f4efe2', '#f0b030', '#c2357a'], shoes: ['chunky-sneakers', '#e8502a', '#1f2430', '#f4f1ea', '#d9b48a'], extras: [['wristbands', '#c2357a', '#f0b030']] },
  { id: 'skater', label: 'Skater', hat: ['snapback-back', '#2fc6b8'], top: ['hoodie', '#7a55c7', '#fb7a1e'], bottom: ['baggy-shorts', '#26272c'], socks: ['tube', '#f4efe2', '#fb7a1e'], shoes: ['chunky-sneakers', '#2fc6b8', '#26272c', '#f4f1ea', '#f4efe2'], extras: [['backpack', '#fb7a1e', '#b3262f']] },
  { id: 'studio', label: 'Night shift', hat: ['none'], top: ['tee', '#b3262f'], bottom: ['cargo-pants', '#5a5d66', '#26272c'], socks: ['none'], shoes: ['platform-sneakers', '#f4efe2', '#b3262f', '#f4efe2', '#b3262f'], extras: [['sunglasses', '#17171a'], ['headphones', '#26272c', '#e5573f'], ['suspenders', '#26272c']] },
];

/** Colour sets for a whole outfit: the main colour, a second one, a pop, and a light one for socks and shoes. */
export const PALETTES = [
  { id: 'sunset', label: 'Sunset', main: '#e5573f', second: '#35426e', pop: '#f6b91f', light: '#f4efe2' },
  { id: 'ocean', label: 'Ocean', main: '#2fc6b8', second: '#2a3f7a', pop: '#fb7a1e', light: '#f4efe2' },
  { id: 'forest', label: 'Forest', main: '#2f7d4f', second: '#6b4a2b', pop: '#f6b91f', light: '#d9c7a0' },
  { id: 'candy', label: 'Candy', main: '#e94fb0', second: '#7a55c7', pop: '#7fd6ff', light: '#f4efe2' },
  { id: 'citrus', label: 'Citrus', main: '#fb7a1e', second: '#2f7d4f', pop: '#d9e04a', light: '#f4efe2' },
  { id: 'midnight', label: 'Midnight', main: '#26272c', second: '#5a5d66', pop: '#e5573f', light: '#f4efe2' },
];
export type Palette = (typeof PALETTES)[number];

const CLOTHES = ['hat', 'top', 'bottom', 'socks', 'shoes'] as const;
const prizes = new Set([...WARDROBE.hat, ...EXTRAS].filter((c) => c.prize).map((c) => c.id));
const same = (a: number, b: number) => Math.abs(a - b) < 0.002;

/** Set some measurements. A character with its own street build follows there too. */
function shaped(def: CharacterDef, body: Shape): CharacterDef {
  const street = Object.fromEntries(Object.entries(def.street ?? {}).filter(([k]) => !(k in body)));
  return { ...def, body: { ...def.body, ...body }, ...(def.street && { street }) };
}
const whole = (shape: Shape, ofFace: boolean): Shape => Object.fromEntries(BODY.filter((b) => OF_FACE.includes(b.key) === ofFace).map(({ key }) => [key, shape[key] ?? PLAIN(key)]));
const fits = (def: CharacterDef, shape: Shape) => Object.entries(shape).every(([k, v]) => same(def.body[k as BodyKey], v));

export const setFigure = (def: CharacterDef, id: string) => shaped(def, whole(FIGURES.find((f) => f.id === id)!.body, false));
export const figureOf = (def: CharacterDef) => FIGURES.find((f) => fits(def, whole(f.body, false)))?.id;
export function setFace(def: CharacterDef, id: string): CharacterDef {
  const f = FACES.find((f) => f.id === id)!;
  return shaped({ ...def, face: { ...def.face, ...f.face } }, whole(f.body, true));
}
export const faceOf = (def: CharacterDef) => FACES.find((f) => fits(def, whole(f.body, true)) && same(def.face.lids, f.face.lids) && same(def.face.mouth, f.face.mouth))?.id;

/** Hair, with brows to match: platinum ones would vanish. */
export const dye = (def: CharacterDef, color: string): CharacterDef => ({ ...def, hair: { ...def.hair, color }, face: { ...def.face, brows: color === '#efdcae' ? '#a8642c' : color } });

const colored = (parts: { key: string }[], colors: string[]) => Object.fromEntries(parts.map((p, i) => [p.key, colors[i]!]));

type Outer = (typeof CLOTHES)[number];
/** Put these pieces of an outfit on, in its own colours. */
function clothe(def: CharacterDef, o: Outfit, slots: readonly Outer[]): CharacterDef {
  return slots.reduce((next, slot) => {
    const [id, ...colors] = o[slot];
    const on = wear(next, slot, id);
    return { ...on, [slot]: { ...on[slot], ...colored(wearing(on, slot).parts, colors) } };
  }, def);
}
const extra = ([kind, ...colors]: string[]) => ({ ...colored(EXTRAS.find((e) => e.id === kind)!.parts, colors), kind, size: 1 }) as Extra;

/** Everything to wear at once. Your own prizes stay on, and so does the colour set you had picked. */
export function setOutfit(def: CharacterDef, id: string): CharacterDef {
  const o = OUTFITS.find((o) => o.id === id)!;
  const palette = paletteOf(def);
  const accessories = [...def.accessories.filter((a) => prizes.has(a.kind)), ...o.extras.map(extra)].slice(0, MAX_EXTRAS);
  const next = tidy({ ...clothe(def, o, CLOTHES.filter((slot) => slot !== 'hat' || !prizes.has(def.hat.kind))), accessories });
  return palette ? setPalette(next, palette) : next;
}
export const outfitOf = (def: CharacterDef) => OUTFITS.find((o) => (['top', 'bottom', 'socks', 'shoes'] as const).every((slot) => wearing(def, slot).id === o[slot][0]))?.id;

/** What each part of a garment takes from a colour set. Rips stay skin, and metal stays metal. */
function dyed(slot: Slot | 'extra', id: string, p: Palette): Clothes {
  switch (slot) {
    case 'top': return { color: p.main, color2: p.pop, color3: p.second, under: p.second };
    case 'bottom': return id === 'ripped-jeans' ? { color: p.second } : { color: p.second, color2: id === 'cargo-pants' ? p.main : p.pop };
    case 'socks': return { color: p.light, color2: p.main, color3: p.pop };
    case 'shoes': return { color: p.light, color2: p.main, sole: p.second, laces: p.pop };
    case 'hat': return { color: p.pop, color2: p.main, color3: p.second };
    default: return ['backpack', 'headphones', 'wristbands', 'suspenders'].includes(id) ? { color: p.second, color2: p.pop } : {};
  }
}
const only = (parts: { key: string }[], colors: Clothes) => Object.fromEntries(parts.filter((p) => colors[p.key]).map((p) => [p.key, colors[p.key]!]));

export function setPalette(def: CharacterDef, id: string): CharacterDef {
  const p = PALETTES.find((p) => p.id === id)!;
  let next = def;
  for (const slot of CLOTHES) {
    const worn = wearing(def, slot);
    if (!prizes.has(worn.id)) next = { ...next, [slot]: { ...next[slot], ...only(worn.parts, dyed(slot, worn.id, p)) } };
  }
  return { ...next, accessories: def.accessories.map((a) => ({ ...a, ...only(EXTRAS.find((e) => e.id === a.kind)?.parts ?? [], dyed('extra', a.kind, p)) })) };
}
export function paletteOf(def: CharacterDef) {
  const parts = wearing(def, 'top').parts;
  return PALETTES.find((p) => Object.entries(only(parts, dyed('top', '', p))).every(([k, v]) => (def.top as Clothes)[k] === v))?.id;
}
const starts = (parts: { key: string; start: string }[]) => Object.fromEntries(parts.map((p) => [p.key, p.start]));
/** One garment in the colours it was made for: this outfit's, else the first outfit that has it, else its own. */
function original(def: CharacterDef, slot: Outer, id: string, outfit?: Outfit): CharacterDef {
  const o = [outfit, ...OUTFITS].find((o) => o?.[slot][0] === id);
  if (o) return clothe(def, o, [slot]);
  const on = wear(def, slot, id);
  return { ...on, [slot]: { ...on[slot], ...starts(wearing(on, slot).parts) } };
}
/** What is worn, back in the colours it came in. */
export function ownColors(def: CharacterDef): CharacterDef {
  const o = OUTFITS.find((o) => o.id === outfitOf(def));
  const clothed = CLOTHES.reduce((next, slot) => original(next, slot, wearing(def, slot).id, o), def);
  const accessories = def.accessories.map((a) => {
    const made = o?.extras.find(([kind]) => kind === a.kind);
    return made ? extra(made) : { ...a, ...starts(EXTRAS.find((e) => e.id === a.kind)?.parts ?? []) };
  });
  return { ...clothed, accessories };
}

export type Piece = Exclude<Outer, 'hat'>;
/** Long legs hide socks, so there is nothing to swap. */
export const showsSocks = (def: CharacterDef) => def.bottom.kind === 'shorts' || def.bottom.kind === 'baggy-shorts';
/** Change one garment and keep the rest. It joins the colour set being worn. */
export function swapPiece(def: CharacterDef, slot: Piece, id: string): CharacterDef {
  const palette = paletteOf(def);
  const next = original(def, slot, id, OUTFITS.find((o) => o.id === outfitOf(wear(def, slot, id))));
  return palette ? setPalette(next, palette) : next;
}

/** Add or change one hat or extra, in the colour set being worn. */
export function addOn(def: CharacterDef, slot: 'hat' | 'extra', id: string): CharacterDef {
  const palette = paletteOf(def);
  let next = slot === 'extra' ? toggleExtra(def, id) : wear(def, 'hat', id);
  if (slot === 'hat') next = { ...next, hat: { ...next.hat, ...starts(wearing(next, 'hat').parts) } };
  return palette ? setPalette(next, palette) : next;
}

/** A whole new look out of the ready-made choices. `rand` returns 0 to 1. */
export function randomLook(like?: Pick<CharacterDef, 'form' | 'measured'>, rand: () => number = Math.random): CharacterDef {
  const pick = <T,>(from: readonly T[]) => from[Math.floor(rand() * from.length) % from.length]!;
  const skin = pick(SKINS);
  let def = {
    id: '07-kid',
    name: pick(NAMES),
    genre: 'Player',
    role: 'player',
    form: like?.form ?? 'classic',
    ...(like?.measured && { measured: like.measured }),
    stance: pick(['loose', 'loose', 'pockets', 'hip', 'belt', 'behind']),
    body: Object.fromEntries(BODY.map(({ key }) => [key, PLAIN(key)])),
    skin,
    face: { brows: HAIR_COLORS[0], lids: 0, mouth: 0, lips: 1, ...(({ beard, goatee }) => ({ beard, goatee }))(BEARDS[rand() < 0.1 ? 1 : 0]!) },
    hair: { kind: pick(WARDROBE.hair.slice(1)).kind, color: '' },
    hat: { kind: 'none', color: '#f4efe2' },
    top: { kind: 'tee', color: '#000000' },
    bottom: { kind: 'shorts', color: '#000000', length: 1 },
    socks: { kind: 'none', color: '#f4efe2' },
    shoes: { kind: 'hi-tops', color: '#f4efe2' },
    accessories: [],
    instrument: { kind: 'none', color: '#f6b91f' },
    history: [],
  } as unknown as CharacterDef;
  def = dye(def, rand() < 0.75 ? pick(HAIR_COLORS.slice(0, 5)) : pick(HAIR_COLORS));
  // Nobody rolls the plain figure or face, so everyone is remembered for something.
  def = setFace(setFigure(def, pick(FIGURES.slice(1)).id), pick(FACES.slice(1)).id);
  def = setOutfit(def, pick(OUTFITS).id);
  // Half in the colours the outfit came in, unless the shirt would be lost against the skin.
  const sets = PALETTES.filter((p) => apart(p.main, skin) > 95 && apart(p.second, skin) > 60);
  if (rand() < 0.5 || apart(def.top.color, skin) < 60) def = setPalette(def, pick(sets).id);
  return def;
}
