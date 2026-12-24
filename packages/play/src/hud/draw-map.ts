import type { Surfaces } from '@bb/schema';
import type { MapProjection, Rect, WorldLayout } from '@bb/world';
import { landmarkSign, openGround, wallColor } from '../palette';

export interface MapOptions {
  /** `row,col` keys of revealed blocks; the rest sit under cloud (W8). Leave out to show everything. */
  discovered?: ReadonlySet<string>;
  labels?: boolean;
}

/** The one 2D drawing of a city: minimap, full map, studio plan and hub previews (U3). */
export function drawMap(ctx: CanvasRenderingContext2D, proj: MapProjection, layout: WorldLayout, surfaces: Surfaces, { discovered, labels }: MapOptions = {}) {
  const poly = (r: Rect, fill: string) => {
    const pts = [proj.toMap(r.x, r.z), proj.toMap(r.x + r.w, r.z), proj.toMap(r.x + r.w, r.z + r.d), proj.toMap(r.x, r.z + r.d)];
    ctx.beginPath();
    pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
  };
  poly(layout.bounds, surfaces.asphalt);
  for (const b of layout.blocks) {
    poly(b.outer, surfaces.sidewalk);
    for (const lot of b.lots) {
      if (lot.kind === 'open') poly(lot.rect, openGround[lot.feature]);
      else poly({ x: lot.rect.x + 0.4, z: lot.rect.z + 0.4, w: lot.rect.w - 0.8, d: lot.rect.d - 0.8 }, lot.landmark ? landmarkSign[lot.landmark]! : shade(wallColor(lot.theme, lot.tint), lot.stories));
    }
    // Fog of war: undiscovered blocks are under cloud (W8).
    if (discovered && !discovered.has(`${b.row},${b.col}`)) poly({ x: b.outer.x - 6, z: b.outer.z - 6, w: b.outer.w + 12, d: b.outer.d + 12 }, 'rgba(246,243,236,0.92)');
  }
  if (!labels) return;
  ctx.font = "15px 'Bucket Cut', system-ui, sans-serif";
  ctx.textAlign = 'center';
  ctx.lineJoin = 'round';
  for (const lot of layout.blocks.flatMap((b) => b.lots)) {
    if (lot.kind !== 'building' || !lot.roofSign) continue;
    const [x, y] = proj.toMap(lot.rect.x + lot.rect.w / 2, lot.rect.z + lot.rect.d / 2);
    ctx.fillStyle = '#fff';
    ctx.strokeStyle = '#1d1d22';
    ctx.lineWidth = 4;
    ctx.strokeText(lot.roofSign, x, y - 10);
    ctx.fillText(lot.roofSign, x, y - 10);
  }
}

function shade(hex: string, stories: number) {
  // Taller = darker on the map, a cheap height cue.
  const n = parseInt(hex.slice(1), 16);
  const k = Math.max(0.55, 1 - stories * 0.03);
  const r = Math.round(((n >> 16) & 255) * k);
  const g = Math.round(((n >> 8) & 255) * k);
  const b = Math.round((n & 255) * k);
  return `rgb(${r},${g},${b})`;
}
