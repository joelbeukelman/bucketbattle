import type { CharacterDef } from '@bb/schema';

/**
 * Everything a player can pick in the character creator, in the words the creator shows. The part kinds are the
 * cast's own (packages/schema/character.ts); this says what they are called, which of their colours can change and
 * what they start in. Whatever is picked here must build within the character budgets (wardrobe.test.ts).
 */
type Key = 'color' | 'color2' | 'color3' | 'under' | 'sole' | 'laces';
export interface ColorPart {
  key: Key;
  label: string;
  /** Colour it starts in. */
  start: string;
}
export interface Choice {
  id: string;
  /** The part kind in `CharacterDef`. Two choices may share one and differ in their colours, like a plain and a printed tee. */
  kind: string;
  label: string;
  parts: ColorPart[];
  /** Won with fans (ADR-0009), so never part of a random look. */
  prize?: true;
}
const part = (key: Key, label: string, start: string): ColorPart => ({ key, label, start });
const choice = (id: string, label: string, parts: ColorPart[] = [], kind = id): Choice => ({ id, kind, label, parts });

export type Slot = 'hair' | 'hat' | 'top' | 'bottom' | 'socks' | 'shoes';
const HAIR = [part('color', 'Hair', '#2b1a14')];
export const WARDROBE: Record<Slot, Choice[]> = {
  hair: [
    choice('none', 'Shaved'),
    choice('buzz', 'Buzz cut', HAIR),
    choice('afro', 'Afro', HAIR),
    choice('twists', 'Twists', HAIR),
    choice('dreads-up', 'Tied dreads', HAIR),
    choice('braids', 'Braids', HAIR),
    choice('long-straight', 'Long', HAIR),
    choice('tied-back', 'Tied back', HAIR),
  ],
  hat: [
    choice('none', 'No hat'),
    choice('snapback-back', 'Snapback', [part('color', 'Cap', '#2fc6b8')]),
    choice('beanie', 'Beanie', [part('color', 'Beanie', '#e5573f'), part('color2', 'Tag', '#f6b91f')]),
    choice('headband', 'Headband', [part('color', 'Headband', '#f1e7d0')]),
    choice('cowboy', 'Cowboy hat', [part('color', 'Hat', '#b08a5a'), part('color2', 'Band', '#6b4a2b')]),
    choice('shako', 'Marching hat', [part('color', 'Hat', '#35426e'), part('color2', 'Chevron', '#f6b91f'), part('color3', 'Badge', '#e5573f')]),
    { ...choice('bucket-hat', 'Bucket hat', [part('color', 'Hat', '#f6b91f'), part('color2', 'Band', '#2fc6b8')]), prize: true },
    { ...choice('crown', 'Crown', [part('color', 'Crown', '#efb52a'), part('color2', 'Gems', '#e5573f')]), prize: true },
  ],
  top: [
    choice('tee', 'Tee', [part('color', 'Shirt', '#f1e7d0')]),
    choice('band-tee', 'Band tee', [part('color', 'Shirt', '#1d1d22'), part('color2', 'Print', '#e0662a'), part('color3', 'Sleeves', '#9b3fc4')], 'tee'),
    choice('raglan', 'Baseball tee', [part('color', 'Body', '#f1e7d0'), part('color2', 'Sleeves', '#e5573f'), part('color3', 'Sun', '#f6b91f')]),
    choice('hoodie', 'Hoodie', [part('color', 'Hoodie', '#34607a'), part('color2', 'Cuffs', '#fb5a14')]),
    choice('flannel-open', 'Flannel', [part('color', 'Check', '#c62a2a'), part('color2', 'Second check', '#1f2a5c'), part('under', 'Tee', '#2ec4b0')]),
    choice('bomber', 'Bomber', [part('color', 'Jacket', '#c67d1e'), part('color2', 'Trim', '#2d2b33'), part('under', 'Hoodie', '#1f4340')]),
    choice('colorblock-jacket', 'Track jacket', [part('color', 'Jacket', '#2a9d95'), part('color2', 'Panels', '#f0b030'), part('color3', 'Trim', '#1f2a4a'), part('under', 'Tee', '#c2357a')]),
    choice('band-jacket', 'Marching jacket', [part('color', 'Jacket', '#12392e'), part('color2', 'Braid', '#e6b22a'), part('color3', 'Cuffs', '#1fc46a'), part('under', 'Collar', '#cf1520')]),
  ],
  bottom: [
    choice('shorts', 'Shorts', [part('color', 'Shorts', '#4a5233')]),
    choice('baggy-shorts', 'Baggy shorts', [part('color', 'Shorts', '#35426e')]),
    choice('skinny-jeans', 'Skinny jeans', [part('color', 'Jeans', '#3f5f8a')]),
    choice('ripped-jeans', 'Ripped jeans', [part('color', 'Jeans', '#3f8f8a'), part('color2', 'Rips', '#d9b8a0')], 'skinny-jeans'),
    choice('cargo-pants', 'Cargo pants', [part('color', 'Camo', '#56623a'), part('color2', 'Second camo', '#3a4527')]),
    choice('trousers', 'Trousers', [part('color', 'Trousers', '#26272c'), part('color2', 'Stripe', '#e5573f')]),
  ],
  socks: [
    choice('none', 'No socks'),
    choice('tube', 'Tube socks', [part('color', 'Socks', '#f4efe2'), part('color2', 'Stripes', '#2fc6b8')]),
    choice('striped', 'Striped socks', [part('color', 'Socks', '#2a9d95'), part('color2', 'Stripes', '#f0b030'), part('color3', 'More stripes', '#6a3a8a')]),
  ],
  shoes: [
    choice('hi-tops', 'Hi-tops', [part('color', 'Shoe', '#efe8d8'), part('color2', 'Trim', '#2fc6b8'), part('sole', 'Sole', '#fbf8f0'), part('laces', 'Laces', '#e5573f')]),
    choice('chunky-sneakers', 'Chunky sneakers', [part('color', 'Shoe', '#e8502a'), part('color2', 'Trim', '#1f2430'), part('sole', 'Sole', '#f4f1ea'), part('laces', 'Laces', '#d9b48a')]),
    choice('platform-sneakers', 'Platforms', [part('color', 'Shoe', '#26272c'), part('color2', 'Trim', '#d8402c'), part('sole', 'Sole', '#f0dcae'), part('laces', 'Laces', '#f4f1ea')]),
    choice('work-boots', 'Boots', [part('color', 'Boot', '#cf9444'), part('color2', 'Trim', '#b07a35'), part('sole', 'Sole', '#efe6d2'), part('laces', 'Laces', '#a8621f')]),
  ],
};

export type Extra = CharacterDef['accessories'][number];
export const EXTRAS: Choice[] = [
  choice('headphones', 'Headphones', [part('color', 'Band', '#dfe6ee'), part('color2', 'Cups', '#7fd6ff')]),
  choice('backpack', 'Backpack', [part('color', 'Bag', '#2fc6b8'), part('color2', 'Pocket', '#1f8f8a')]),
  choice('sunglasses', 'Shades', [part('color', 'Shades', '#17171a')]),
  choice('chain', 'Chain', [part('color', 'Chain', '#e0a51c')]),
  choice('earrings', 'Earrings', [part('color', 'Earrings', '#e0b030')]),
  choice('wristbands', 'Wristbands', [part('color', 'Wristbands', '#e5573f'), part('color2', 'Stripe', '#f6b91f')]),
  choice('suspenders', 'Suspenders', [part('color', 'Suspenders', '#26272c')]),
  choice('pencils', 'Pencils', [part('color', 'Pencils', '#f6b91f'), part('color2', 'Erasers', '#ef8fa3')]),
  { ...choice('medal', 'Medal', [part('color', 'Medal', '#efb52a'), part('color2', 'Ribbon', '#e5573f')]), prize: true },
];
/** A character stays readable, and inside the street budget, with this many. */
export const MAX_EXTRAS = 3;

export const SKINS = ['#f6d3b8', '#eebd98', '#dfa47c', '#cf8f60', '#b57c55', '#9a6542', '#8a573a', '#6b4330', '#54331f', '#3d2417'];
export const HAIR_COLORS = ['#15110f', '#2b1a14', '#4a2c1a', '#7a4424', '#a8642c', '#d8a552', '#efdcae', '#8c8c92', '#e5573f', '#ef6fa8', '#7a55c7', '#2f7fd1', '#2fc6b8'];
export const CLOTH_COLORS = ['#f4efe2', '#d9c7a0', '#9aa0a6', '#5a5d66', '#26272c', '#e5573f', '#b3262f', '#fb7a1e', '#f6b91f', '#8bbf3f', '#2f7d4f', '#2fc6b8', '#7fd6ff', '#2f7fd1', '#35426e', '#7a55c7', '#e94fb0', '#8a5a34'];

/** What the swatches are called, for people who can't see them. */
export const COLOR_NAMES: Record<string, string> = {
  '#f6d3b8': 'Porcelain', '#eebd98': 'Peach', '#dfa47c': 'Sand', '#cf8f60': 'Honey', '#b57c55': 'Caramel', '#9a6542': 'Amber', '#8a573a': 'Chestnut', '#6b4330': 'Cocoa', '#54331f': 'Espresso', '#3d2417': 'Ebony',
  '#15110f': 'Black', '#2b1a14': 'Dark brown', '#4a2c1a': 'Brown', '#7a4424': 'Auburn', '#a8642c': 'Copper', '#d8a552': 'Blond', '#efdcae': 'Platinum', '#8c8c92': 'Silver', '#ef6fa8': 'Pink',
  '#f4efe2': 'Cream', '#d9c7a0': 'Khaki', '#9aa0a6': 'Grey', '#5a5d66': 'Slate', '#26272c': 'Charcoal', '#e5573f': 'Coral', '#b3262f': 'Red', '#fb7a1e': 'Orange', '#f6b91f': 'Yellow', '#8bbf3f': 'Lime', '#2f7d4f': 'Green', '#2fc6b8': 'Teal', '#7fd6ff': 'Sky', '#2f7fd1': 'Blue', '#35426e': 'Navy', '#7a55c7': 'Purple', '#e94fb0': 'Magenta', '#8a5a34': 'Tan',
};

/** Sliders over `CharacterDef.body`, wide enough for a caricature. `BUILD` is the figure, `FEATURES` the head. */
export const BUILD = [
  { key: 'height', label: 'Height', min: 1.26, max: 1.86 },
  { key: 'build', label: 'Build', min: 0.65, max: 1.5 },
  { key: 'shoulders', label: 'Shoulders', min: 0.78, max: 1.36 },
  { key: 'legs', label: 'Legs', min: 0.85, max: 1.22 },
  { key: 'neck', label: 'Neck', min: 0.55, max: 2.1 },
  { key: 'shoes', label: 'Shoe size', min: 0.75, max: 1.5 },
] as const;
export const FEATURES = [
  { key: 'headScale', label: 'Head', min: 0.8, max: 1.32 },
  { key: 'headWidth', label: 'Face width', min: 0.82, max: 1.2 },
  { key: 'jaw', label: 'Jaw', min: 0.6, max: 1.35 },
  { key: 'eyes', label: 'Eye size', min: 0.65, max: 1.3 },
  { key: 'brows', label: 'Brow size', min: 0.5, max: 1.8 },
  { key: 'nose', label: 'Nose', min: 0.6, max: 1.75 },
  { key: 'earScale', label: 'Ears', min: 0.7, max: 2.07 },
] as const;
export const BODY = [...BUILD, ...FEATURES] as const;
export type BodyKey = (typeof BODY)[number]['key'];
export const EYES = [
  { id: 'wide', label: 'Wide', lids: 0.08 },
  { id: 'easy', label: 'Easy', lids: 0.4 },
  { id: 'sleepy', label: 'Sleepy', lids: 0.72 },
];
export const MOUTHS = [
  { id: 'smile', label: 'Smile', mouth: 0.8 },
  { id: 'straight', label: 'Straight', mouth: 0 },
  { id: 'deadpan', label: 'Deadpan', mouth: -1 },
];
export const BEARDS = [
  { id: 'none', label: 'Clean', beard: false, goatee: false },
  { id: 'goatee', label: 'Goatee', beard: false, goatee: true },
  { id: 'beard', label: 'Beard', beard: true, goatee: false },
];

const COLOR_KEYS: Key[] = ['color', 'color2', 'color3', 'under', 'sole', 'laces'];
type Colors = Partial<Record<Key, string>>;

/** Which choice a character is wearing. */
export function wearing(def: CharacterDef, slot: Slot): Choice {
  const now = def[slot] as Colors & { kind: string };
  const same = WARDROBE[slot].filter((c) => c.kind === now.kind);
  const worn = COLOR_KEYS.filter((k) => k !== 'color' && now[k]).length;
  return same.find((c) => c.parts.filter((p) => p.key !== 'color').length === worn) ?? same.at(-1) ?? WARDROBE[slot][0]!;
}

/** Put something on. Colours you already picked carry over where the new piece has the same part. */
export function wear(def: CharacterDef, slot: Slot, id: string): CharacterDef {
  const next = WARDROBE[slot].find((c) => c.id === id)!;
  const { length, ...now } = def[slot] as Colors & { kind: string; length?: number };
  const colors = Object.fromEntries(next.parts.map((p) => [p.key, now[p.key] ?? p.start]));
  return tidy({ ...def, [slot]: { ...(length !== undefined && { length }), color: now.color, ...colors, kind: next.kind } } as CharacterDef);
}

export const recolor = (def: CharacterDef, slot: Slot, key: string, color: string): CharacterDef => ({ ...def, [slot]: { ...def[slot], [key]: color } });

/** Pencils only hold in big hair with nothing on top. */
export const canWear = (def: CharacterDef, extra: string) => extra !== 'pencils' || ((def.hair.kind === 'afro' || def.hair.kind === 'dreads-up') && ['none', 'headband'].includes(def.hat.kind));
/** Hands only go in pockets that are there. */
const POCKETS = ['bomber', 'colorblock-jacket'];
const tidy = (def: CharacterDef): CharacterDef => {
  const next = def.stance === 'pockets' && !POCKETS.includes(def.top.kind) ? { ...def, stance: 'loose' as const } : def;
  return next.accessories.every((a) => canWear(next, a.kind)) ? next : { ...next, accessories: next.accessories.filter((a) => canWear(next, a.kind)) };
};

export function toggleExtra(def: CharacterDef, id: string): CharacterDef {
  if (def.accessories.some((a) => a.kind === id)) return { ...def, accessories: def.accessories.filter((a) => a.kind !== id) };
  if (def.accessories.length >= MAX_EXTRAS || !canWear(def, id)) return def;
  const extra = EXTRAS.find((c) => c.id === id)!;
  return { ...def, accessories: [...def.accessories, { ...Object.fromEntries(extra.parts.map((p) => [p.key, p.start])), kind: id, size: 1 } as Extra] };
}

/** Street names for drummers. Nobody in the cast uses these. */
export const NAMES = ['Tempo', 'Paradiddle', 'Flam', 'Rimshot', 'Ruckus', 'Ghost', 'Stix', 'Boom', 'Shuffle', 'Rattle', 'Backbeat', 'Clave', 'Tumble', 'Thump', 'Buzz', 'Ratchet', 'Swing', 'Offbeat'];
export const NAME_LENGTH = 14;

/** How different two colours are, 0 to 441. */
const apart = (a: string, b: string) => Math.hypot(...[1, 3, 5].map((i) => parseInt(a.slice(i, i + 2), 16) - parseInt(b.slice(i, i + 2), 16)));

/** Set one body slider. A character with its own street build follows the slider there too. */
export function reshape(def: CharacterDef, key: BodyKey, value: number): CharacterDef {
  const { [key as 'build']: _, ...street } = def.street ?? {};
  return { ...def, body: { ...def.body, [key]: value }, ...(def.street && { street }) };
}

type Range = [min: number, max: number];
type Shape = Partial<Record<BodyKey, Range>>;
/** What a random character is before anything is exaggerated. */
const CALM: Record<BodyKey, Range> = {
  height: [1.42, 1.62], build: [0.88, 1.08], shoulders: [0.94, 1.06], legs: [0.96, 1.05], neck: [0.85, 1.2], shoes: [0.94, 1.08],
  headScale: [0.96, 1.06], headWidth: [0.94, 1.05], jaw: [0.88, 1.08], eyes: [0.9, 1.06], brows: [0.8, 1.1], nose: [0.85, 1.25], earScale: [0.85, 1.2],
};
/** One of each is pushed far, so everyone is remembered for something and the rest leaves it room. */
const FIGURES: Shape[] = [
  { height: [1.74, 1.86], build: [0.65, 0.76], legs: [1.12, 1.22], shoulders: [0.8, 0.9], neck: [1.4, 1.8] },
  { height: [1.26, 1.36], build: [1.3, 1.5], legs: [0.85, 0.91], shoulders: [1.22, 1.36], neck: [0.55, 0.7] },
  { neck: [1.75, 2.1], shoulders: [0.8, 0.9] },
  { shoes: [1.34, 1.5], build: [0.68, 0.8] },
  { headScale: [1.22, 1.32], height: [1.28, 1.4], build: [0.7, 0.85] },
  { headScale: [0.8, 0.86], shoulders: [1.2, 1.34], build: [1.1, 1.3] },
];
const FACES: Shape[] = [
  { earScale: [1.75, 2.07] },
  { eyes: [1.2, 1.3], nose: [0.6, 0.8], jaw: [0.62, 0.78] },
  { eyes: [0.65, 0.74], nose: [1.45, 1.75], brows: [1.2, 1.5] },
  { brows: [1.55, 1.8], jaw: [1.15, 1.35] },
  { headWidth: [0.82, 0.87], nose: [1.4, 1.7], jaw: [0.65, 0.8] },
  { headWidth: [1.13, 1.2], jaw: [1.2, 1.35], eyes: [0.75, 0.88] },
];

/** A whole new look, dressed from the wardrobe. `rand` returns 0 to 1. */
export function randomLook(like?: Pick<CharacterDef, 'form' | 'measured'>, rand: () => number = Math.random): CharacterDef {
  const pick = <T,>(from: readonly T[]) => from[Math.floor(rand() * from.length) % from.length]!;
  const skin = pick(SKINS);
  // Clothes share a few colours, so a random outfit still looks chosen, and none of them is lost against the skin.
  const cloth = CLOTH_COLORS.filter((c) => apart(c, skin) > 95);
  const theme = [pick(cloth), pick(cloth), pick(['#f4efe2', '#26272c', '#f6b91f'])];
  const dress = (slot: Slot, choices = WARDROBE[slot]) => {
    const c = pick(choices);
    return { color: theme[0]!, ...Object.fromEntries(c.parts.map((p, i) => [p.key, rand() < 0.3 ? p.start : theme[(i + Math.floor(rand() * 2)) % 3]!])), kind: c.kind };
  };
  const hairColor = rand() < 0.75 ? pick(HAIR_COLORS.slice(0, 5)) : pick(HAIR_COLORS);
  const shape: Record<BodyKey, Range> = { ...CALM, ...pick(FIGURES), ...pick(FACES) };
  let def = {
    id: '07-kid',
    name: pick(NAMES),
    genre: 'Player',
    role: 'player',
    form: like?.form ?? 'classic',
    ...(like?.measured && { measured: like.measured }),
    stance: pick(['loose', 'loose', 'pockets', 'hip', 'belt', 'behind']),
    body: Object.fromEntries(BODY.map(({ key }) => [key, +(shape[key][0] + (shape[key][1] - shape[key][0]) * rand()).toFixed(3)])),
    skin,
    face: { brows: hairColor === '#efdcae' ? '#a8642c' : hairColor, lids: pick([0.08, 0.08, 0.4, 0.72]), mouth: pick([0.8, 0.8, 0, -1]), lips: pick([0.45, 0.7, 1, 1.25]), beard: false, goatee: rand() < 0.1 },
    hair: { kind: pick(WARDROBE.hair.slice(1)).kind, color: hairColor },
    // Half of them bareheaded, and the marching hat only by choice.
    hat: rand() < 0.5 ? { kind: 'none', color: theme[0]! } : dress('hat', WARDROBE.hat.slice(1, 5)),
    top: dress('top'),
    bottom: { ...dress('bottom'), length: 1 },
    socks: dress('socks'),
    shoes: dress('shoes'),
    accessories: [],
    instrument: { kind: 'none', color: '#f6b91f' },
    history: [],
  } as unknown as CharacterDef;
  def = tidy(def);
  for (let n = Math.floor(rand() * 3); n > 0; n--) def = toggleExtra(def, pick(EXTRAS.filter((e) => !e.prize)).id);
  return def;
}
