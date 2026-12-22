import { z } from 'zod';
import { AssetId, WorldPoint } from './world';

const Hex = z.string().regex(/^#[0-9a-f]{6}$/i, 'expected #rrggbb');

/** Colours of the city's shared surfaces. The 2D map reads the same values (U3). */
export const Surfaces = z.object({
  asphalt: Hex,
  sidewalk: Hex,
  roof: Hex,
  /** Yellow centre lines. */
  center: Hex,
  /** Crosswalks, lane dashes and court lines. */
  paint: Hex,
  canopy: Hex,
});
export type Surfaces = z.infer<typeof Surfaces>;

/**
 * A play environment: how a place on a map looks and is framed (W4, W5). The same map can be
 * played in several environments; `WorldDef.environment` names the one the game uses.
 */
export const EnvironmentDef = z
  .object({
    id: AssetId,
    name: z.string().min(1),
    summary: z.string(),
    /** `WorldDef.id` this environment is previewed on, and the spot it is framed around. */
    map: z.string(),
    focus: WorldPoint,
    light: z.object({
      sunColor: Hex,
      sunIntensity: z.number().min(0).max(6),
      /** Degrees around the scene, measured from +z towards +x. */
      sunAzimuth: z.number().min(-180).max(180),
      /** Degrees above the horizon. Lower = longer shadows. */
      sunElevation: z.number().min(20).max(85),
      skyColor: Hex,
      groundColor: Hex,
      fillIntensity: z.number().min(0).max(4),
    }),
    atmosphere: z.object({ color: Hex, fogNear: z.number().min(0).max(600), fogFar: z.number().min(10).max(900) }),
    camera: z.object({
      fov: z.number().min(15).max(35),
      /** Degrees above the ground (W5: about 30-35). */
      pitch: z.number().min(20).max(60),
      /** Default follow distance in metres; players can still zoom. */
      distance: z.number().min(26).max(260),
    }),
    surfaces: Surfaces,
    /** Finish that follows the light (F1). Optional in files, so older environments keep loading. */
    finish: z
      .object({
        exposure: z.number().min(0.4).max(2).default(1),
        /** Tint of drifting cloud shadows. White = none. */
        cloudColor: Hex.default('#c4c4e6'),
        /** Rim light that keeps people readable in shade (F2). */
        rimColor: Hex.default('#fff1d8'),
        /** How much lit windows, neon and lamps glow. */
        glow: z.number().min(0).max(1).default(0.35),
      })
      .default({}),
  })
  .refine((e) => e.atmosphere.fogFar > e.atmosphere.fogNear, { message: 'fog must end further away than it starts', path: ['atmosphere', 'fogFar'] });
export type EnvironmentDef = z.infer<typeof EnvironmentDef>;
