import type { PlaceKind } from '@bb/schema';
import type { Surfaces } from '@bb/schema';
import type { MapProjection, Rect, WorldLayout } from '@bb/world';
import { landmarkSign, openGround, palette, wallColor } from '../palette';

export interface MapOptions {
  /** `row,col` keys of revealed blocks; the rest sit under cloud (W8). Leave out to show everything. */
  discovered?: ReadonlySet<string>;
  labels?: boolean;
  /** Spots that carry a name of their own: the sign of that building is left out. */
  named?: readonly [number, number][];
}

/** The one 2D drawing of a city: minimap, full map, studio plan and hub previews (U3). */
export function drawMap(ctx: CanvasRenderingContext2D, proj: MapProjection, layout: WorldLayout, surfaces: Surfaces, { discovered, labels, named = [] }: MapOptions = {}) {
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
    if (named.some(([x, z]) => x > lot.rect.x && x < lot.rect.x + lot.rect.w && z > lot.rect.z && z < lot.rect.z + lot.rect.d)) continue;
    const [x, y] = proj.toMap(lot.rect.x + lot.rect.w / 2, lot.rect.z + lot.rect.d / 2);
    ctx.fillStyle = '#fff';
    ctx.strokeStyle = '#1d1d22';
    ctx.lineWidth = 4;
    ctx.strokeText(lot.roofSign, x, y - 10);
    ctx.fillText(lot.roofSign, x, y - 10);
  }
}

/** Where a place is marked: on its building, clear of whoever plays at the door. */
export const markOf = ({ at: [x, z], facing }: { at: [number, number]; facing: number }): [number, number] => {
  const out = (facing * Math.PI) / 180;
  return [x - Math.sin(out) * 7, z - Math.cos(out) * 7];
};

/** A door on the map: crossed sticks for the drum shop, a record for the record shop, an awning for the corner store, with its name on the full map. */
export function drawDoor(ctx: CanvasRenderingContext2D, kind: PlaceKind, x: number, y: number, r: number, label?: string, others: readonly [number, number][] = []) {
  const disc = (radius: number, fill: string) => {
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fillStyle = fill;
    ctx.fill();
  };
  ctx.strokeStyle = '#1d1d22';
  disc(r, palette.door);
  ctx.lineWidth = r * 0.2;
  ctx.stroke();
  if (kind === 'record-shop') {
    disc(r * 0.72, '#1d1d22');
    disc(r * 0.32, '#ff6b6b');
  } else if (kind === 'corner-store') {
    // A striped awning.
    ctx.save();
    ctx.beginPath();
    ctx.arc(x, y, r * 0.72, 0, Math.PI * 2);
    ctx.clip();
    for (let i = 0; i < 5; i++) {
      ctx.fillStyle = i % 2 ? '#fff1d6' : '#1f7a4f';
      ctx.fillRect(x + r * (-0.72 + i * 0.288), y - r, r * 0.29, r * 2);
    }
    ctx.restore();
  } else {
    ctx.lineCap = 'round';
    ctx.lineWidth = r * 0.24;
    const k = r * 0.46;
    ctx.beginPath();
    for (const s of [-1, 1]) {
      ctx.moveTo(x - k * s, y + k);
      ctx.lineTo(x + k * s, y - k);
    }
    ctx.stroke();
  }
  if (!label) return;
  ctx.font = "15px 'Bucket Cut', system-ui, sans-serif";
  ctx.textAlign = 'center';
  ctx.lineJoin = 'round';
  ctx.lineWidth = 4;
  ctx.fillStyle = palette.door;
  // Kept on the map when the door is at its edge.
  const half = ctx.measureText(label).width / 2 + 6;
  const at = Math.max(half, Math.min(ctx.canvas.width / ctx.getTransform().a - half, x));
  // Under the marker, unless something else on the map is there: then over it.
  const taken = others.some(([ox, oy]) => (ox !== x || oy !== y) && Math.abs(ox - at) < half + r && oy > y && oy < y + r * 2 + 22);
  const line = taken ? y - r - 7 : y + r + 16;
  ctx.strokeText(label, at, line);
  ctx.fillText(label, at, line);
}

/** A coin: a corner that pays you for busking. */
export function drawCoin(ctx: CanvasRenderingContext2D, x: number, y: number, r: number) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = palette.accent;
  ctx.strokeStyle = '#1d1d22';
  ctx.lineWidth = r * 0.28;
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x, y - r * 0.42);
  ctx.lineTo(x, y + r * 0.42);
  ctx.stroke();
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
