import { z } from 'zod';
import { Instrument } from './character';

/** Asset/entity IDs follow `<kind>.<family>.<name>` (CLAUDE.md conventions). */
export const AssetId = z.string().regex(/^[a-z]+(\.[a-z0-9-]+)+$/, 'expected <kind>.<family>.<name>');

/** Block themes are shared by every city; a city kit decides how each one looks (ADR-0003). */
export const BlockTheme = z.enum([
  'home',
  'houses',
  'apartments',
  'shops',
  'school',
  'towers',
  'park',
  'garden',
  'court',
  'skate',
  'plaza',
]);
export type BlockTheme = z.infer<typeof BlockTheme>;

export const OpenFeature = z.enum(['court', 'skate', 'garden', 'plaza', 'park', 'yard']);
export type OpenFeature = z.infer<typeof OpenFeature>;

export const LandmarkKind = z.enum(['home', 'school', 'vinyl-shop', 'music-store', 'corner-store', 'laundromat', 'barbershop', 'shoe-repair', 'soup-window', 'showroom', 'arcade', 'thrift-shop', 'print-shop', 'neon-shop', 'theater']);
export type LandmarkKind = z.infer<typeof LandmarkKind>;

/** Rectangle in tiles, relative to the block interior (inside the sidewalk). [x, z, w, d] */
export const TileRect = z.tuple([z.number().int().min(0), z.number().int().min(0), z.number().int().min(1), z.number().int().min(1)]);
export type TileRect = z.infer<typeof TileRect>;

export const LotDef = z.discriminatedUnion('kind', [
  z.object({
    kind: z.literal('building'),
    rect: TileRect,
    stories: z.number().int().min(1).max(40),
    landmark: LandmarkKind.optional(),
    /** Roof signage readable from the overview camera (W10). */
    roofSign: z.string().max(12).optional(),
  }),
  z.object({
    kind: z.literal('open'),
    rect: TileRect,
    feature: OpenFeature,
  }),
]);
export type LotDef = z.infer<typeof LotDef>;

export const BlockDef = z.object({
  theme: BlockTheme,
  seed: z.number().int(),
  /** Height zoning (W11). Generator never exceeds it. */
  maxStories: z.number().int().min(1).max(40).optional(),
  /** Authored lots are kept as-is; the generator fills the remaining space. */
  lots: z.array(LotDef).default([]),
});
export type BlockDef = z.infer<typeof BlockDef>;

export const StreetClass = z.enum(['avenue', 'street']);
export type StreetClass = z.infer<typeof StreetClass>;

/**
 * A point on the map in metres. Either absolute world (x, z), or anchored to a block:
 * `offset` is measured from that block's outer (sidewalk) min-x/min-z corner and may be
 * negative to reach into the surrounding street. Anchors survive street-width changes.
 */
export const WorldPoint = z.union([
  z.tuple([z.number(), z.number()]),
  z.object({ block: z.tuple([z.number().int().min(0), z.number().int().min(0)]), offset: z.tuple([z.number(), z.number()]) }),
]);
export type WorldPoint = z.infer<typeof WorldPoint>;

/** Things that dress a street. Lamps, signals, cars… are also placed automatically from the grid. */
export const PropKind = z.enum([
  'lamp', 'signal', 'car', 'hydrant', 'trash-can', 'newspaper-box', 'planter', 'bench',
  'rug', 'tip-bucket', 'record-crate', 'sandwich-board', 'boombox', 'neon-record', 'string-lights', 'steam-grate', 'manhole', 'chalk-notes',
  // School yard, skate park and court; open lots place these themselves.
  'court-paint', 'skate-paint', 'yard-paint', 'clock-tower', 'flagpole', 'tree-box', 'fence', 'low-wall', 'mural',
  'quarter-pipe', 'funbox', 'grind-rail', 'ledge', 'hoop', 'bleachers', 'bike-rack', 'school-bus',
  // Garden and park.
  'path', 'path-circle', 'raised-bed', 'garden-shed', 'greenhouse', 'scarecrow', 'sunflowers', 'picket-fence', 'hay-bales', 'picnic-table',
  'bandstand', 'pond', 'flower-bed', 'bushes', 'picnic-blanket',
  // Casey's corner of the garden.
  'plank-deck', 'quilt-stage', 'rail-planter', 'garden-arch', 'coop', 'wheelbarrow', 'meadow',
  // Outside the music store.
  'dance-floor', 'speaker-stack', 'neon-note', 'music-letters', 'vinyl-letters',
  // Shopfronts of the music store, the record shop and the corner store; placed by the layout, one per bay.
  'music-window', 'music-door', 'vinyl-window', 'vinyl-door', 'deli-window', 'deli-door',
  'wash-window', 'wash-door', 'cuts-window', 'cuts-door', 'shoe-window', 'shoe-door', 'soup-window', 'soup-door', 'white-window', 'white-door',
  'game-window', 'game-door', 'rag-window', 'rag-door', 'ink-window', 'ink-door', 'tube-window', 'tube-door', 'show-window', 'show-door',
]);
export type PropKind = z.infer<typeof PropKind>;

export const PropDef = z.object({
  kind: PropKind,
  position: WorldPoint,
  /** Height above the sidewalk in metres. */
  y: z.number().default(0),
  /** Degrees; 0 faces +z like every character. */
  facing: z.number().default(0),
  /** 0..1 picks the colour variant. */
  variant: z.number().min(0).max(1).default(0),
  /** String lights: offset [x, y, z] to the far end. Yard, skate and court equipment: size [w, h, d] before turning. Picket fences, raised beds: [length, 0, 0]. Ponds, beds, circles: [diameter, 0, 0]. Paths: [length, 0, depth]. */
  span: z.tuple([z.number(), z.number(), z.number()]).optional(),
});
export type PropDef = z.infer<typeof PropDef>;

export const EncounterDef = z.object({
  id: z.string(),
  musicianId: AssetId,
  label: z.string(),
  position: WorldPoint,
  facing: z.number().default(0),
  radius: z.number().positive().default(4),
  /** Turns the battle camera, degrees; 0 looks the way the street camera does. Past ±45 the undetailed sides of buildings show. */
  battleView: z.number().min(-45).max(45).default(0),
  /** A boss: only battles you once you have won this many battles on the same map. Everyone else is open, in any order. */
  boss: z.object({ wins: z.number().int().min(1) }).optional(),
  /**
   * The level's tiers (seasons, ADR-0020) this musician battles in; all of `WorldDef.tiers` if left out. Before the first they are not
   * in town yet; after the last, beaten, they stay on their corner and play their old battles again.
   */
  tiers: z.array(z.number().int().min(0)).min(1).optional(),
});
export type EncounterDef = z.infer<typeof EncounterDef>;

/** What is behind the door. Each kind has a room of its own in `packages/play/src/places`. */
export const PlaceKind = z.enum([
  'drum-shop', 'record-shop', 'corner-store', 'laundromat', 'barbershop', 'shoe-repair', 'soup-window', 'showroom',
  'arcade', 'thrift-shop', 'print-shop', 'neon-shop', 'theater', 'band-room', 'greenhouse',
]);
export type PlaceKind = z.infer<typeof PlaceKind>;

/** Somewhere you can go in from the street (ADR-0014): a ring at its door, a marker on the map, and a room inside. */
export const PlaceDef = z.object({
  id: z.string(),
  kind: PlaceKind,
  /** On the map and at the door. */
  label: z.string().max(20),
  /** Where you stand at the door, on the pavement. */
  position: WorldPoint,
  /** Which way the door faces, degrees; 0 is +z. You walk in the other way. */
  facing: z.number().default(0),
  radius: z.number().positive().default(2),
  /** Who is behind the counter: a character with the role `shopkeeper`. */
  keeperId: z.string(),
});
export type PlaceDef = z.infer<typeof PlaceDef>;

export const WorldDef = z
  .object({
    id: z.string(),
    name: z.string(),
    cityKit: AssetId,
    /** `EnvironmentDef.id`: light, atmosphere, camera and surface colours the game plays this map in. */
    environment: AssetId,
    /** Metres per tile. Change only via ADR. */
    tileSize: z.number().positive().default(4),
    /** Block interior size in tiles (excluding sidewalk). */
    blockSize: z.tuple([z.number().int().min(2), z.number().int().min(2)]),
    /** Sidewalk width in metres around every block. */
    sidewalk: z.number().positive().default(3),
    /** Street class for each grid line: columns run along z, rows along x. Length = blocks + 1. */
    streets: z.object({ columns: z.array(StreetClass), rows: z.array(StreetClass) }),
    /** blocks[row][col] */
    blocks: z.array(z.array(BlockDef).min(1)).min(1),
    spawn: z.object({ position: WorldPoint, facing: z.number().default(0) }),
    encounters: z.array(EncounterDef).default([]),
    places: z.array(PlaceDef).default([]),
    props: z.array(PropDef).default([]),
    /** Tiers of the curriculum taught here, in order: everyone battles with their own lessons from one (`CurriculumDef`), and beating them all opens the next. */
    tiers: z
      .array(z.number().int().min(0))
      .min(1)
      .refine((t) => new Set(t).size === t.length, 'a tier is taught once'),
    /** What the player drums on in this level's battles: each level brings a new drum (NARRATIVE). */
    playerInstrument: Instrument,
    /** `WorldDef.id` that opens once every battle here is won. */
    next: AssetId.optional(),
    /** Stars the player needs, over the whole game, before what comes after this level opens (ADR-0009). */
    nextStars: z.number().int().min(0).default(0),
  })
  .superRefine((w, ctx) => {
    const cols = w.blocks[0]!.length;
    if (w.blocks.some((r) => r.length !== cols)) ctx.addIssue({ code: 'custom', message: 'all block rows need the same length' });
    if (w.streets.columns.length !== cols + 1) ctx.addIssue({ code: 'custom', message: `streets.columns needs ${cols + 1} entries` });
    if (w.streets.rows.length !== w.blocks.length + 1) ctx.addIssue({ code: 'custom', message: `streets.rows needs ${w.blocks.length + 1} entries` });
    w.encounters.forEach((e, i) => {
      if (e.tiers?.some((t) => !w.tiers.includes(t))) ctx.addIssue({ code: 'custom', path: ['encounters', i, 'tiers'], message: 'a tier this level doesn’t teach' });
    });
    const [bw, bd] = w.blockSize;
    w.blocks.forEach((row, r) =>
      row.forEach((b, c) =>
        b.lots.forEach((lot, i) => {
          const [x, z, lw, ld] = lot.rect;
          if (x + lw > bw || z + ld > bd)
            ctx.addIssue({ code: 'custom', path: ['blocks', r, c, 'lots', i], message: 'lot exceeds block interior' });
        }),
      ),
    );
  });
export type WorldDef = z.infer<typeof WorldDef>;
export type WorldDefInput = z.input<typeof WorldDef>;
