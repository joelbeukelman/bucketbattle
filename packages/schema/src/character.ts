import { z } from 'zod';

/**
 * A character is data: proportions + palette + one choice per part slot (CLAUDE.md non-negotiable 1).
 * `packages/characters` turns it into a hard-faceted mesh (C7) in either rendition (ADR-0002).
 * Colors are hex strings. Part kinds are closed enums so a typo fails validation, not silently.
 */
const Hex = z.string().regex(/^#[0-9a-fA-F]{6}$/, 'expected #rrggbb');

export const HairKind = z.enum(['none', 'buzz', 'twists', 'long-straight', 'dreads-up', 'braids', 'afro', 'tied-back']);
export const HatKind = z.enum(['none', 'snapback-back', 'beanie', 'cowboy', 'shako', 'headband', 'bucket-hat', 'crown']);
export const TopKind = z.enum(['hoodie', 'tee', 'raglan', 'flannel-open', 'bomber', 'colorblock-jacket', 'band-jacket']);
export const BottomKind = z.enum(['shorts', 'baggy-shorts', 'skinny-jeans', 'cargo-pants', 'trousers']);
export const SockKind = z.enum(['none', 'tube', 'striped']);
export const ShoeKind = z.enum(['chunky-sneakers', 'hi-tops', 'work-boots', 'platform-sneakers']);
export const AccessoryKind = z.enum(['chain', 'sunglasses', 'backpack', 'suspenders', 'wristbands', 'earrings', 'sash', 'patches', 'headphones', 'pencils', 'medal', 'glasses', 'apron']);
export const InstrumentKind = z.enum(['none', 'snare', 'marching-snare', 'bucket-stack', 'double-bucket', 'practice-pad']);

export type InstrumentKind = z.infer<typeof InstrumentKind>;
/** The shapes a drumstick can have; each has a builder in `packages/characters/src/sticks`. */
export const StickShape = z.enum([
  'plain', 'metal', 'glow', 'takeout', 'broom', 'spoon', 'pencil', 'timber', 'bundle', 'whisk', 'puff',
  'candy', 'checker', 'paint', 'subway', 'neon', 'pixel', 'geode', 'ember', 'dragon', 'constant', 'tuesday',
]);
export type StickShape = z.infer<typeof StickShape>;
export const StickWidth = z.number().min(0.7).max(1.4);
/** A pair as it is drawn: a shape in its colours. */
export const StickLook = z.object({ shape: StickShape, colors: z.array(Hex).min(3).max(4), /** Against how the shape is drawn. */ width: StickWidth.optional() }).strict();
export type StickLook = z.infer<typeof StickLook>;

export const Instrument = z.object({ kind: InstrumentKind, color: Hex, color2: Hex.optional(), /** The player's sticks, carried in one hand when there is no drum (`none`). Musicians have plain ones. */ pair: StickLook.optional() });

export const DrummingStyle = z.enum(['street', 'lazy', 'windmill', 'shuffle', 'swing', 'parade', 'pop']);
export type DrummingStyle = z.infer<typeof DrummingStyle>;

/**
 * Proportions read off a character's turnaround, as shares of standing height (feet to the top of the skull, without
 * the hat). The defaults are Bap's. Widths are half-widths unless they say otherwise. See docs/characters/SCULPTED.md.
 */
const share = (d: number) => z.number().min(-0.2).max(1).default(d);
const times = (d = 1) => z.number().min(0.3).max(2.5).default(d);
export const Measured = z.object({
  hip: share(0.4),
  shoulder: share(0.711),
  chin: share(0.7745),
  /** Chin to crown. */
  head: share(0.2045),
  /** Full width of the skull. */
  headWidth: share(0.19),
  /** How far the head is carried in front of the body. */
  headForward: share(0.012),
  /** Depth of the back of the skull. */
  headBack: times(),
  /** How far the top of the forehead slopes back, as a share of head height. */
  forehead: share(0),
  knee: share(0.262),
  ankle: share(0.075),
  /** How far the ankles are set behind the body. */
  ankleBack: share(0.033),
  shoulderX: share(0.077),
  hipX: share(0.0515),
  /** How much further apart the ankles are than the hips. */
  stance: share(0.008),
  wrist: share(0.3725),
  hand: share(0.097),
  arm: share(0.0135),
  leg: share(0.0165),
  neck: share(0.0146),
  /** Full length and width of a shoe, and how far the toes turn out (radians). */
  footLength: share(0.226),
  footWidth: share(0.116),
  toeOut: share(0.37),
  /** Height of laced shoes, against the usual cut. */
  footHeight: times(),
  /** How far the heel of a laced shoe sticks out behind the ankle. */
  heel: share(0.042),
  /** How far the hands hang clear of the clothes. */
  armsOut: share(0.016),
  /** How far the backs of hanging hands turn to the front, in radians: 0 has the palms on the thighs. */
  handTurn: share(0.7),
  /** How curled the fingers of a hanging hand are. */
  curl: times(),
  /** Face, as shares of head height: 0 is the chin, 1 the crown. */
  eye: share(0.158),
  eyeY: share(0.485),
  /** Distance of each eye from the middle, as a share of head width. */
  eyeX: share(0.278),
  noseY: share(0.32),
  mouthY: share(0.158),
  earY: share(0.345),
  /** Ear size; the `earScale` slider multiplies it. */
  ear: times(),
  nose: times(),
  brow: times(),
  /** Skin between the brows, each side of the middle, as a share of head height. */
  browGap: share(0.012),
  /** Slope of the brows: positive drops the inner ends into a scowl. */
  scowl: share(0),
  /** Width of the mouth. */
  mouth: times(),
  /** How late a smile turns up: 1 is one even curve, more is a flat line with a tuck at the corners. */
  smirk: times(),
  /** Width of the chin: under 1 comes to a point, over 1 is square or round. */
  jaw: times(),
});
export type Measured = z.infer<typeof Measured>;

export const CharacterDef = z.object({
  id: z.string().regex(/^\d{2}-[a-z0-9-]+$/),
  name: z.string(),
  genre: z.string(),
  /** Exactly one character is the one you play. Musicians battle you; a shopkeeper stands in a `PlaceDef`. */
  role: z.enum(['musician', 'player', 'shopkeeper']).default('musician'),
  /**
   * How the battle rendition is built. `sculpted` follows the character's turnaround (docs/characters/SCULPTED.md);
   * New player characters share Pocket's measurements. `classic` is the older look, which nobody in the game uses in battle any more.
   */
  form: z.enum(['classic', 'sculpted']).default('classic'),
  /** How they stand when nothing is happening: hands in jacket pockets, a thumb in the belt, a hand on the hip, behind the back, or on the backpack straps. */
  stance: z.enum(['loose', 'pockets', 'belt', 'hip', 'behind', 'straps']).default('loose'),
  /** How they swing the sticks (docs/characters/DRUMMING.md). */
  drumming: DrummingStyle.default('street'),
  body: z.object({
    /** Standing height of the hero rendition in metres (teens ~1.4–1.9). */
    height: z.number().min(1.2).max(2.1),
    /** 1 = default big stylized head; >1 bigger. */
    headScale: z.number().min(0.7).max(1.5).default(1),
    /** Head width against its height: < 1 is a narrow face. */
    headWidth: z.number().min(0.7).max(1.3).default(1),
    /** Limb thickness multiplier. Lanky kids are < 1. */
    build: z.number().min(0.6).max(1.6).default(1),
    shoulders: z.number().min(0.7).max(1.4).default(1),
    /** Leg share of height multiplier. */
    legs: z.number().min(0.8).max(1.25).default(1),
    earScale: z.number().min(0.5).max(2.2).default(1),
    neck: z.number().min(0.5).max(2.2).default(1),
    /** Shoe size: longer, wider and taller together. */
    shoes: z.number().min(0.7).max(1.6).default(1),
    /** Features of the face, in the sculpted form. */
    eyes: z.number().min(0.6).max(1.4).default(1),
    brows: z.number().min(0.4).max(2).default(1),
    nose: z.number().min(0.5).max(2.2).default(1),
    jaw: z.number().min(0.5).max(1.4).default(1),
  }),
  /** Body sliders for the street version alone, where it is built differently from the battle version. */
  street: z
    .object({ headScale: z.number().min(0.7).max(1.5), headWidth: z.number().min(0.7).max(1.3), build: z.number().min(0.6).max(1.6), shoulders: z.number().min(0.7).max(1.4), legs: z.number().min(0.8).max(1.25), earScale: z.number().min(0.5).max(1.8) })
    .partial()
    .optional(),
  /** Only used by the sculpted form; the `body` sliders multiply it. */
  measured: Measured.default({}),
  skin: Hex,
  face: z
    .object({
      brows: Hex.default('#1d1a19'),
      /** Colour round the pupil; left out, the eyes are all pupil. Sculpted form only. */
      iris: Hex.optional(),
      /** 0 = wide open, 1 = eyes half covered (the deadpan heavy-lid look). */
      lids: z.number().min(0).max(1).default(0.45),
      /** Mouth corners: -1 = the cast's deadpan frown, 0 = straight, 1 = smile. */
      mouth: z.number().min(-1).max(1).default(-1),
      /** How full the lips are, battle version only: 1 = the cast's. */
      lips: z.number().min(0.3).max(1.4).default(1),
      beard: z.boolean().default(false),
      /** A tuft on the chin only. */
      goatee: z.boolean().default(false),
    })
    .default({}),
  hair: z.object({ kind: HairKind, color: Hex }),
  hat: z.object({ kind: HatKind, color: Hex, color2: Hex.optional(), color3: Hex.optional(), /** A beanie with its edge turned up. */ cuff: z.boolean().default(true) }),
  top: z.object({ kind: TopKind, color: Hex, color2: Hex.optional(), color3: Hex.optional(), under: Hex.optional() }),
  bottom: z.object({ kind: BottomKind, color: Hex, color2: Hex.optional(), /** Shorts length multiplier. */ length: z.number().min(0.5).max(1.4).default(1) }),
  socks: z.object({ kind: SockKind, color: Hex, color2: Hex.optional(), color3: Hex.optional() }),
  shoes: z.object({ kind: ShoeKind, color: Hex, color2: Hex.optional(), sole: Hex.optional(), laces: Hex.optional(), /** Toe box and ankle strap in their own colours (sculpted form only). */ toe: Hex.optional(), strap: Hex.optional() }),
  accessories: z.array(z.object({ kind: AccessoryKind, color: Hex, color2: Hex.optional(), /** Chain thickness multiplier. */ size: z.number().min(0.3).max(2).default(1) })).default([]),
  instrument: Instrument,
  /** Concept image this model is matched against in the studio (repo-relative). */
  reference: z.string().optional(),
  /** Change log, newest first. Claude appends an entry for every requested change. */
  history: z.array(z.object({ date: z.string(), note: z.string() })).default([]),
});
export type CharacterDef = z.infer<typeof CharacterDef>;
export type CharacterDefInput = z.input<typeof CharacterDef>;
export type Rendition = 'hero' | 'map';
