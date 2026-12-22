import { CURB_HEIGHT, PAD, solidFor, type BuildingLot, type PlacedProp, type Rect, type WorldLayout } from '@bb/world';
import type { PlacedEncounter } from '../play-world';

/** People in a battle are life-size; on the street they are drawn larger. This makes a 1.6 m drummer as tall as they are on the map. */
export const STAGE_SCALE = 1.37;
/** The pair stands a little out from the musician's spot, so walls and awnings stay behind them. */
const STEP_OUT = 0.9;
/** How far around the spot the city is kept: past this it is haze. */
const REACH = 62;

/** Painted ground can't block the view. */
const FLAT = new Set<PlacedProp['kind']>(['rug', 'chalk-notes', 'manhole', 'steam-grate', 'court-paint', 'skate-paint', 'yard-paint', 'path', 'path-circle', 'picnic-blanket', 'dance-floor']);

export interface Stage {
  /** Where the two drummers stand, and which way local +z (towards the camera) points. */
  position: [number, number, number];
  yaw: number;
  /** The city as seen from that camera: nothing left standing in front of the drummers. */
  layout: WorldLayout;
}

/**
 * Battles happen where the musician was met (user decision: "both views" show the same places). The camera
 * looks the way the street camera does (W5), since only those sides of buildings are detailed; `battleView` turns it a little
 * and `battleShift` slides the pair along.
 */
export function battleStage(layout: WorldLayout, encounter: Pick<PlacedEncounter, 'at' | 'battleView'> & Partial<Pick<PlacedEncounter, 'battleShift'>>): Stage {
  const yaw = Math.PI / 4 + ((encounter.battleView ?? 0) * Math.PI) / 180;
  const shift = encounter.battleShift ?? 0;
  const [sin, cos] = [Math.sin(yaw), Math.cos(yaw)];
  const x = encounter.at[0] + sin * STEP_OUT + cos * shift;
  const z = encounter.at[1] + cos * STEP_OUT - sin * shift;
  /** Metres towards the camera, and to the side. */
  const view = (px: number, pz: number) => ({ near: (px - x) * sin + (pz - z) * cos, side: (px - x) * cos - (pz - z) * sin });
  const close = (px: number, pz: number, pad = 0) => Math.hypot(px - x, pz - z) < REACH + pad;
  /** In the wedge between camera and drummers, or right on top of them. */
  const blocks = (px: number, pz: number, behind: number, wide: number) => {
    const { near, side } = view(px, pz);
    return near > -behind && Math.abs(side) < wide;
  };
  const inWay = (r: Rect) => {
    for (let near = 0; near <= 12; near += 1)
      for (const side of [-2.5, 0, 2.5]) {
        const [px, pz] = [x + sin * near + cos * side, z + cos * near - sin * side];
        if (px > r.x && px < r.x + r.w && pz > r.z && pz < r.z + r.d) return true;
      }
    return false;
  };
  const gone = layout.blocks.flatMap((b) => b.lots.filter((l): l is BuildingLot => l.kind === 'building' && inWay(l.rect)));
  const ofGone = (px: number, pz: number) => gone.some(({ rect: r }) => px > r.x - 1.5 && px < r.x + r.w + 1.5 && pz > r.z - 1.5 && pz < r.z + r.d + 1.5);
  const inLot = layout.blocks.some((b) => b.lots.some(({ kind, rect: r }) => kind === 'open' && x > r.x && x < r.x + r.w && z > r.z && z < r.z + r.d));

  return {
    position: [x, CURB_HEIGHT + (inLot ? PAD + 0.05 : 0.006), z],
    yaw,
    layout: {
      ...layout,
      blocks: layout.blocks.map((b) => ({ ...b, lots: b.lots.filter((l) => l.kind === 'open' || (!gone.includes(l) && close(l.rect.x + l.rect.w / 2, l.rect.z + l.rect.d / 2, 10))) })),
      facades: layout.facades.filter((f) => close(f.x, f.z) && !ofGone(f.x, f.z)),
      roofProps: layout.roofProps.filter((r) => close(r.x, r.z) && !ofGone(r.x, r.z)),
      props: layout.props.filter((p) => {
        if (!close(p.x, p.z)) return false;
        if (FLAT.has(p.kind) || p.y > 3) return true;
        const s = solidFor(p);
        const reach = s ? Math.max(s.w, s.d) / 2 : 0.4;
        return !blocks(p.x, p.z, 0.4 + Math.min(reach, 2), 6.5 + reach);
      }),
      trees: layout.trees.filter((t) => close(t.x, t.z) && !blocks(t.x, t.z, 3.2, 7)),
    },
  };
}
