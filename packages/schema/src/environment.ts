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
      distance: z.number().min(42).max(260),
    }),
    surfaces: Surfaces,
  })
  .refine((e) => e.atmosphere.fogFar > e.atmosphere.fogNear, { message: 'fog must end further away than it starts', path: ['atmosphere', 'fogFar'] });
export type EnvironmentDef = z.infer<typeof EnvironmentDef>;
