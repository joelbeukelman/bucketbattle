import type { WorldDef, WorldPoint } from '@bb/schema';
import { layoutWorld, resolvePoint } from './layout';
import type { Rect, WorldLayout } from './types';

export interface WorldIssue {
  /** `error` breaks the level (unreachable, stuck); `warning` breaks a visual principle. */
  level: 'error' | 'warning';
  message: string;
  block?: [number, number];
}

const inside = (r: Rect, x: number, z: number, pad = 0) => x > r.x - pad && x < r.x + r.w + pad && z > r.z - pad && z < r.z + r.d + pad;

/** Playability and principle checks beyond the schema. Shared by the tests and the studio's map editor. */
export function checkWorld(world: WorldDef, layout: WorldLayout = layoutWorld(world)): WorldIssue[] {
  const issues: WorldIssue[] = [];
  const spot = (label: string, p: WorldPoint) => {
    const [x, z] = resolvePoint(layout, p);
    if (!inside(layout.bounds, x, z)) issues.push({ level: 'error', message: `${label} is off the map` });
    else if (layout.colliders.some((c) => inside(c, x, z, 0.5))) issues.push({ level: 'error', message: `${label} is inside a building` });
  };
  spot('The start point', world.spawn.position);
  for (const e of world.encounters) spot(e.label, e.position);

  // Trees have no collider, so nothing else stops one growing through a musician.
  for (const e of world.encounters) {
    const [x, z] = resolvePoint(layout, e.position);
    // The camera always looks from the south-east (W5), so a tree close by on that side covers them (W2).
    const covered = layout.trees.some((t) => {
      const [dx, dz] = [t.x - x, t.z - z];
      const toCamera = (dx + dz) / Math.SQRT2;
      return Math.hypot(dx, dz) < 2 || (toCamera > 0 && toCamera < 7 && Math.abs(dx - dz) / Math.SQRT2 < 1.6);
    });
    if (covered) issues.push({ level: 'warning', message: `${e.label} is hidden by a tree (W2)` });
  }

  // A boss that needs more wins than the map can give would never open.
  const bosses = world.encounters.filter((e) => e.boss).sort((a, b) => a.boss!.wins - b.boss!.wins);
  let beatable = world.encounters.length - bosses.length;
  for (const e of bosses) {
    if (e.boss!.wins <= beatable) beatable++;
    else issues.push({ level: 'error', message: `${e.label} can never be unlocked: it takes ${e.boss!.wins} wins and only ${beatable} can come first` });
  }

  const ids = world.encounters.map((e) => e.id);
  if (new Set(ids).size !== ids.length) issues.push({ level: 'error', message: 'Two encounters share an id' });

  world.blocks.forEach((row, r) =>
    row.forEach((block, c) => {
      // Overlapping pinned lots would z-fight and double up colliders.
      block.lots.forEach((a, i) => {
        const [ax, az, aw, ad] = a.rect;
        if (block.lots.slice(i + 1).some(({ rect: [bx, bz, bw, bd] }) => ax < bx + bw && bx < ax + aw && az < bz + bd && bz < az + ad))
          issues.push({ level: 'error', message: 'Pinned lots overlap', block: [r, c] });
      });
      // W3: no two neighbouring blocks share a theme.
      for (const [dr, dc] of [[0, 1], [1, 0]] as const)
        if (world.blocks[r + dr]?.[c + dc]?.theme === block.theme) issues.push({ level: 'warning', message: `Neighbouring ${block.theme} blocks (W3)`, block: [r, c] });
      // W11: towers belong on the edge of the district.
      const edge = r === 0 || c === 0 || r === world.blocks.length - 1 || c === row.length - 1;
      if (block.theme === 'towers' && !edge) issues.push({ level: 'warning', message: 'Towers in the middle of the district (W11)', block: [r, c] });
    }),
  );
  return issues;
}

/** A world position as a block-anchored point on its nearest block, so it survives street-width changes. */
export function anchorPoint(layout: WorldLayout, x: number, z: number, step = 0.5): WorldPoint {
  const dist = (r: Rect) => Math.hypot(Math.max(r.x - x, 0, x - r.x - r.w), Math.max(r.z - z, 0, z - r.z - r.d));
  const b = layout.blocks.reduce((best, cur) => (dist(cur.outer) < dist(best.outer) ? cur : best));
  const snap = (v: number) => Math.round(v / step) * step;
  return { block: [b.row, b.col], offset: [snap(x - b.outer.x), snap(z - b.outer.z)] };
}
