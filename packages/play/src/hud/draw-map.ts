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

/** Moves markers `gap` pixels apart, each as little as it takes, and off the ones that stay where they are. */
export function spread(marks: readonly [number, number][], fixed: readonly [number, number][], gap: number): [number, number][] {
  const out = marks.map(([x, y]): [number, number] => [x, y]);
  for (let round = 0; round < 60; round++)
    out.forEach((a, i) =>
      [...out.slice(i + 1), ...fixed].forEach((b, j) => {
        const free = j < out.length - i - 1;
        const [dx, dy] = [a[0] - b[0] || 0.01, a[1] - b[1]];
        const away = Math.hypot(dx, dy);
        if (away >= gap) return;
        const push = ((gap - away) / away) * (free ? 0.5 : 1);
        a[0] += dx * push;
        a[1] += dy * push;
        if (!free) return;
        (b as [number, number])[0] -= dx * push;
        (b as [number, number])[1] -= dy * push;
      }),
    );
  return out;
}

/** What stands for each place on the map and in its legend: a disc in the first colour with something in the second drawn on it, `k` half its size. */
const DOORS: Record<PlaceKind, [disc: string, ink: string, draw: (ctx: CanvasRenderingContext2D, x: number, y: number, k: number) => void]> = {
  // Crossed sticks.
  'drum-shop': [palette.door, '#1d1d22', (ctx, x, y, k) => [-1, 1].forEach((s) => (ctx.moveTo(x - k * s, y + k), ctx.lineTo(x + k * s, y - k)))],
  // A record.
  'record-shop': ['#1d1d22', '#ff6b6b', (ctx, x, y, k) => ctx.arc(x, y, k * 0.5, 0, Math.PI * 2)],
  // A striped awning.
  'corner-store': ['#1f7a4f', palette.door, (ctx, x, y, k) => [-1, 0, 1].forEach((s) => (ctx.moveTo(x + s * k * 0.95, y - k), ctx.lineTo(x + s * k * 0.95, y + k)))],
  // The round door of a washing machine.
  laundromat: ['#37b3b8', '#ffffff', (ctx, x, y, k) => ctx.arc(x, y, k * 0.85, 0, Math.PI * 2)],
  // The stripes of a barber's pole.
  barbershop: ['#e23b46', '#ffffff', (ctx, x, y, k) => [-1, 1].forEach((s) => (ctx.moveTo(x - k, y + k * (0.55 + s * 0.6)), ctx.lineTo(x + k, y + k * (-0.55 + s * 0.6))))],
  // A boot.
  'shoe-repair': ['#c98a4a', '#2b1d14', (ctx, x, y, k) => (ctx.moveTo(x - k * 0.5, y - k), ctx.lineTo(x - k * 0.5, y + k * 0.7), ctx.lineTo(x + k, y + k * 0.7))],
  // A bowl.
  'soup-window': ['#ff9a3d', '#5a2410', (ctx, x, y, k) => (ctx.moveTo(x + k, y - k * 0.1), ctx.arc(x, y - k * 0.1, k, 0, Math.PI), ctx.closePath())],
  // A box, perfectly in the middle.
  showroom: ['#eef4f8', '#7f9bb0', (ctx, x, y, k) => ctx.rect(x - k * 0.6, y - k * 0.6, k * 1.2, k * 1.2)],
  // A joystick.
  arcade: ['#5b3fc4', '#7df3ff', (ctx, x, y, k) => (ctx.moveTo(x - k, y + k * 0.8), ctx.lineTo(x + k, y + k * 0.8), ctx.moveTo(x, y + k * 0.8), ctx.lineTo(x, y - k * 0.6), ctx.arc(x, y - k * 0.7, k * 0.2, Math.PI / 2, Math.PI * 2.5))],
  // A coat hanger.
  'thrift-shop': ['#f0a83c', '#4a2a10', (ctx, x, y, k) => (ctx.moveTo(x, y - k), ctx.lineTo(x, y - k * 0.3), ctx.lineTo(x + k * 1.1, y + k * 0.6), ctx.lineTo(x - k * 1.1, y + k * 0.6), ctx.lineTo(x, y - k * 0.3))],
  // Lines of type.
  'print-shop': ['#f6efe0', '#26303f', (ctx, x, y, k) => [-1, 0, 1].forEach((s) => (ctx.moveTo(x - k * 0.9, y + s * k * 0.8), ctx.lineTo(x + k * (s > 0 ? 0.2 : 0.9), y + s * k * 0.8)))],
  // A bolt, in tube.
  'neon-shop': ['#241a38', '#ff6ac1', (ctx, x, y, k) => (ctx.moveTo(x + k * 0.4, y - k), ctx.lineTo(x - k * 0.5, y + k * 0.1), ctx.lineTo(x + k * 0.5, y + k * 0.1), ctx.lineTo(x - k * 0.4, y + k))],
  // Curtains, open.
  theater: ['#b3263a', '#ffd76a', (ctx, x, y, k) => [-1, 1].forEach((s) => (ctx.moveTo(x, y - k), ctx.quadraticCurveTo(x + s * k * 0.2, y + k * 0.3, x + s * k, y + k)))],
  // A triangle, the kind you hit.
  'band-room': ['#3f8a5e', '#fff3cf', (ctx, x, y, k) => (ctx.moveTo(x + k * 0.5, y + k * 0.7), ctx.lineTo(x - k, y + k * 0.7), ctx.lineTo(x, y - k), ctx.lineTo(x + k, y + k * 0.7))],
  // A leaf.
  greenhouse: ['#b9e07a', '#2f5a2a', (ctx, x, y, k) => (ctx.moveTo(x - k * 0.8, y + k), ctx.lineTo(x + k * 0.8, y - k * 0.9), ctx.moveTo(x, y), ctx.lineTo(x + k * 0.9, y + k * 0.2), ctx.moveTo(x, y), ctx.lineTo(x - k * 0.3, y - k * 0.9))],
};
/** A door on the map. The legend says whose. */
export function drawDoor(ctx: CanvasRenderingContext2D, kind: PlaceKind, x: number, y: number, r: number) {
  const [disc, ink, draw] = DOORS[kind];
  ctx.lineCap = ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = disc;
  ctx.fill();
  ctx.strokeStyle = palette.door;
  ctx.lineWidth = r * 0.2;
  ctx.stroke();
  ctx.beginPath();
  draw(ctx, x, y, r * 0.46);
  ctx.strokeStyle = ctx.fillStyle = ink;
  ctx.lineWidth = r * 0.24;
  ctx.stroke();
  if (kind === 'record-shop' || kind === 'showroom') ctx.fill();
}

/** A coin: a corner you can street perform on for tips. */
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
