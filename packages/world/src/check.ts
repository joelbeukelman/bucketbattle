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
  const stops = [...world.encounters, ...world.places];
  for (const e of stops) spot(e.label, e.position);

  // Ramps, fences and railings are solid: make sure nobody is walled in.
  const reach = reachable(layout, resolvePoint(layout, world.spawn.position));
  for (const e of stops) if (!reach(...resolvePoint(layout, e.position), e.radius)) issues.push({ level: 'error', message: `${e.label} can't be reached on foot` });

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

  // A boss that needs more wins than its tier can give would never open. Each tier (season) counts only who battles in it.
  for (const tier of world.tiers) {
    const here = world.encounters.filter((e) => !e.tiers || e.tiers.includes(tier));
    const bosses = here.filter((e) => e.boss).sort((a, b) => a.boss!.wins - b.boss!.wins);
    let beatable = here.length - bosses.length;
    for (const e of bosses) {
      if (e.boss!.wins <= beatable) beatable++;
      else issues.push({ level: 'error', message: `${e.label} can never be unlocked: it takes ${e.boss!.wins} wins and only ${beatable} can come first` });
    }
  }

  const ids = stops.map((e) => e.id);
  if (new Set(ids).size !== ids.length) issues.push({ level: 'error', message: 'Two encounters or places share an id' });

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

/** Flood fill from the start on a half-metre grid; answers whether any spot within `radius` of a point can be walked to. */
function reachable({ bounds, colliders }: WorldLayout, [sx, sz]: [number, number]) {
  const cell = 0.5;
  const body = 0.55; // a little wider than the player
  const cols = Math.ceil(bounds.w / cell);
  const rows = Math.ceil(bounds.d / cell);
  const at = (x: number, z: number) => Math.floor((z - bounds.z) / cell) * cols + Math.floor((x - bounds.x) / cell);
  // 0 free, 1 solid, 2 reached
  const grid = new Uint8Array(cols * rows);
  for (const c of colliders) {
    const x1 = Math.min(cols - 1, Math.floor((c.x + c.w + body - bounds.x) / cell - 0.5));
    const z1 = Math.min(rows - 1, Math.floor((c.z + c.d + body - bounds.z) / cell - 0.5));
    for (let z = Math.max(0, Math.ceil((c.z - body - bounds.z) / cell - 0.5)); z <= z1; z++)
      for (let x = Math.max(0, Math.ceil((c.x - body - bounds.x) / cell - 0.5)); x <= x1; x++) grid[z * cols + x] = 1;
  }
  const queue: number[] = [];
  const visit = (i: number) => {
    if (grid[i] !== 0) return;
    grid[i] = 2;
    queue.push(i);
  };
  // The start itself may sit in a cell a wall just touches.
  for (const dx of [0, -cell, cell]) for (const dz of [0, -cell, cell]) if (inside(bounds, sx + dx, sz + dz)) visit(at(sx + dx, sz + dz));
  while (queue.length) {
    const i = queue.pop()!;
    const x = i % cols;
    if (x > 0) visit(i - 1);
    if (x < cols - 1) visit(i + 1);
    if (i >= cols) visit(i - cols);
    if (i < cols * (rows - 1)) visit(i + cols);
  }
  return (x: number, z: number, radius: number) => {
    for (let dz = -radius; dz <= radius; dz += cell) for (let dx = -radius; dx <= radius; dx += cell) if (Math.hypot(dx, dz) <= radius && inside(bounds, x + dx, z + dz) && grid[at(x + dx, z + dz)] === 2) return true;
    return false;
  };
}

/** A world position as a block-anchored point on its nearest block, so it survives street-width changes. */
export function anchorPoint(layout: WorldLayout, x: number, z: number, step = 0.5): WorldPoint {
  const dist = (r: Rect) => Math.hypot(Math.max(r.x - x, 0, x - r.x - r.w), Math.max(r.z - z, 0, z - r.z - r.d));
  const b = layout.blocks.reduce((best, cur) => (dist(cur.outer) < dist(best.outer) ? cur : best));
  const snap = (v: number) => Math.round(v / step) * step;
  return { block: [b.row, b.col], offset: [snap(x - b.outer.x), snap(z - b.outer.z)] };
}
