import type { Met } from './cues';

/** The Majestic's film (ADR-0015): cut paper, two greys and one colour painted on by hand. Each thing in it has a place, and moves when it is wanted. */
export interface Film {
  on: 'idle' | 'play' | 'over';
  title: string;
  cues: readonly { at: number; id: string }[];
  met: Met;
  /** Steps in, and seconds a step. */
  t: number;
  step: number;
  /** Something played when nobody asked, and when, in seconds. */
  stray: { id: string; at: number } | null;
}
export const FILM = [480, 270] as const;
/** Seconds a ring takes to close. */
const WARN = 1.25;
const [PAPER, MID, SOFT, DARK, INK, TINT, GOLD] = ['#efe3c6', '#c9b792', '#a4947a', '#5d5048', '#2b2430', '#d9623a', '#f0bd4e'] as const;
/** Where each happens. */
const SPOT: Record<string, readonly [number, number]> = { thunder: [112, 66], rain: [236, 56], whistle: [352, 74], hooves: [84, 178], crash: [246, 200], door: [404, 184] };

type Pen = CanvasRenderingContext2D;
const shape = (c: Pen, color: string, points: readonly (readonly [number, number])[]) => {
  c.fillStyle = color;
  c.beginPath();
  points.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
  c.closePath();
  c.fill();
};
const round = (c: Pen, color: string, x: number, y: number, r: number, ry = r) => {
  c.fillStyle = color;
  c.beginPath();
  c.ellipse(x, y, r, ry, 0, 0, Math.PI * 2);
  c.fill();
};
const cloud = (c: Pen, x: number, y: number, s: number, color: string) => {
  for (const [dx, dy, r] of [[-34, 6, 17], [-12, -4, 24], [16, -2, 21], [36, 8, 14]] as const) round(c, color, x + dx * s, y + dy * s, r * s);
  c.fillStyle = color;
  c.fillRect(x - 46 * s, y + 4 * s, 92 * s, 18 * s);
};
const ease = (x: number) => Math.max(0, Math.min(1, x)) ** 2;

/** What each does `k` seconds from its moment: before is under 0. `ok` is false once it went by in silence. */
const ACTS: Record<string, (c: Pen, k: number, ok: boolean) => void> = {
  thunder(c, k, ok) {
    const [x, y] = SPOT.thunder!;
    const near = ease(1 + k / WARN) * Number(k < 0.9);
    cloud(c, x, y - 12, 1 + near * 0.16, near > 0.5 ? DARK : SOFT);
    if (k >= 0 && k < 0.45) shape(c, ok ? GOLD : MID, [[x + 6, y + 8], [x - 16, y + 48], [x - 1, y + 46], [x - 14, y + 88], [x + 22, y + 38], [x + 6, y + 40], [x + 20, y + 8]]);
  },
  rain(c, k, ok) {
    const [x, y] = SPOT.rain!;
    cloud(c, x, y - 10, 0.92, k > -WARN && k < 1.1 ? DARK : MID);
    if (k < 0 || k > 1.1) return;
    c.strokeStyle = ok ? '#4f7f94' : MID;
    c.lineWidth = 3;
    for (let i = 0; i < 12; i++) {
      const [dx, dy] = [(i * 7.4) % 84, (i * 29 + k * 190) % 90];
      c.beginPath();
      c.moveTo(x - 42 + dx, y + 14 + dy);
      c.lineTo(x - 46 + dx, y + 26 + dy);
      c.stroke();
    }
  },
  whistle(c, k, ok) {
    // A gull that dives, and pulls up just in time.
    const [x, y] = SPOT.whistle!;
    const away = Math.min(1.4, Math.abs(k));
    const [gx, gy] = [x + k * 46, y + 34 - away * 52];
    const flap = Math.abs(k) < 0.5 ? 4 : 13;
    c.lineWidth = 6;
    c.lineCap = 'round';
    c.strokeStyle = ok ? INK : SOFT;
    c.beginPath();
    c.moveTo(gx - 26, gy - flap);
    c.quadraticCurveTo(gx - 10, gy - 12, gx, gy);
    c.quadraticCurveTo(gx + 10, gy - 12, gx + 26, gy - flap);
    c.stroke();
    round(c, INK, gx, gy + 2, 8, 6);
    shape(c, TINT, [[gx + 7, gy], [gx + 17, gy + 3], [gx + 7, gy + 5]]);
  },
  hooves(c, k, ok) {
    // Over the fence, and down on it.
    const [x, y] = SPOT.hooves!;
    const run = Math.max(-1.3, Math.min(0.9, k));
    const [hx, hy] = [x + run * 74, y + 12 - (run < 0 ? Math.sin(Math.min(1, -run / 0.7) * Math.PI) * 36 : 0)];
    if (k > 0.85 || k < -1.25) return;
    const color = ok ? INK : SOFT;
    shape(c, color, [[hx - 27, hy - 20], [hx + 16, hy - 22], [hx + 28, hy - 45], [hx + 45, hy - 36], [hx + 42, hy - 29], [hx + 32, hy - 31], [hx + 22, hy - 5], [hx - 24, hy - 4]]);
    const kick = run < 0 ? 12 : Math.sin(k * 24) * 7;
    c.strokeStyle = color;
    c.lineWidth = 6;
    for (const [dx, s] of [[-20, -1], [-13, 1], [12, -1], [18, 1]] as const) {
      c.beginPath();
      c.moveTo(hx + dx, hy - 8);
      c.lineTo(hx + dx + s * kick, hy + 13);
      c.stroke();
    }
    shape(c, TINT, [[hx - 5, hy - 23], [hx + 9, hy - 24], [hx + 5, hy - 46], [hx - 3, hy - 46]]);
    round(c, PAPER, hx + 1, hy - 51, 7);
  },
  crash(c, k, ok) {
    // Barrels on the quay. They were never going to stay up.
    const [x, y] = SPOT.crash!;
    const lean = k < 0 ? Math.max(0, 1 + k / WARN) * 0.16 * (1 + Math.sin(k * 16) * 0.3) : Math.min(1.45, 0.16 + k * 7);
    for (const n of [0, 1, 2]) {
      const [h, a] = [n * 27, lean * (n ? 1 : 0.15)];
      const [bx, by] = [x + Math.sin(a) * (h + 14), y + 34 - Math.cos(a) * (h + 14) + (a > 1 ? n * 2 : 0)];
      c.save();
      c.translate(bx, by);
      c.rotate(a);
      c.fillStyle = [DARK, SOFT, DARK][n]!;
      c.fillRect(-15, -13, 30, 26);
      c.fillStyle = n === 1 ? TINT : MID;
      c.fillRect(-16, -7, 32, 3);
      c.fillRect(-16, 4, 32, 3);
      c.restore();
    }
    if (k > 0.1 && k < 0.5 && ok) for (let i = 0; i < 6; i++) round(c, GOLD, x + 30 + Math.cos(i * 1.05) * k * 90, y + 22 - Math.abs(Math.sin(i * 1.05)) * k * 90, 4);
  },
  door(c, k, ok) {
    const [x, y] = SPOT.door!;
    // Somebody in a nightcap, with a candle.
    const open = k < 0 ? 0 : Math.min(1, k * 5) * Number(k < 1) + Math.max(0, 1 - (k - 1) * 5) * Number(k >= 1);
    c.fillStyle = open ? (ok ? GOLD : MID) : INK;
    c.fillRect(x - 15, y - 2, 30, 44);
    if (open) {
      round(c, INK, x + 2, y + 18, 7);
      c.fillStyle = INK;
      c.fillRect(x - 6, y + 24, 16, 18);
      shape(c, TINT, [[x - 6, y + 14], [x + 10, y + 14], [x + 14, y - 1]]);
    }
    c.fillStyle = TINT;
    c.fillRect(x - 15, y - 2, 30 * (1 - open * 0.78), 44);
    const knocking = k > -WARN && k < 0 ? Math.sin(k * 40) * 1.5 : 0;
    round(c, GOLD, x + 9 - open * 20 + knocking, y + 22, 3);
  },
};

/** Everything on the sheet at this moment. */
export function drawFilm(c: Pen, film: Film, seconds: number, clock = performance.now() / 1000) {
  const [W, H] = FILM;
  c.lineJoin = 'round';
  c.fillStyle = PAPER;
  c.fillRect(0, 0, W, H);
  round(c, '#f7efda', 300, 120, 74);
  // Hills, sea in two strips, the quay, a house.
  const sway = film.on === 'play' ? 7 : 3;
  shape(c, MID, [[0, 190], [0, 142], [70, 118], [150, 150], [210, 190]]);
  for (const [n, color] of [SOFT, '#8a7c68'].entries()) {
    const off = Math.sin(seconds * 1.4 + n * 2) * sway;
    c.fillStyle = color;
    c.beginPath();
    c.moveTo(0, H);
    for (let x = -30; x <= W + 30; x += 30) {
      c.lineTo(x + off, 192 + n * 18);
      c.quadraticCurveTo(x + 20 + off, 178 + n * 18, x + 30 + off, 192 + n * 18);
    }
    c.lineTo(W, H);
    c.fill();
  }
  const by = 184 + Math.sin(seconds * 1.4) * sway * 0.5;
  shape(c, INK, [[292, by], [346, by], [336, by + 16], [302, by + 16]]);
  shape(c, '#f7efda', [[320, by - 4], [320, by - 48], [346, by - 6]]);
  shape(c, TINT, [[316, by - 4], [316, by - 40], [298, by - 6]]);
  shape(c, DARK, [[0, 206], [150, 206], [176, 234], [W, 226], [W, H], [0, H]]);
  shape(c, '#7d6d5c', [[356, 228], [356, 150], [452, 150], [452, 228]]);
  shape(c, INK, [[344, 152], [404, 106], [464, 152]]);
  for (const x of [366, 430]) (c.fillStyle = MID), c.fillRect(x, 176, 14, 18);

  for (const [id, act] of Object.entries(ACTS)) {
    // The one that matters most to it now.
    let [k, ok] = [-9, true];
    film.cues.forEach((cue, n) => {
      if (cue.id !== id) return;
      const at = (film.t - cue.at) * film.step;
      if (at > -WARN && at < 1.2 && (k === -9 || Math.abs(at) < Math.abs(k))) [k, ok] = [at, film.met[n] !== false];
    });
    if (film.stray?.id === id && clock - film.stray.at < 0.5 && k === -9) k = clock - film.stray.at;
    act(c, film.on === 'play' || k !== -9 ? k : -9, ok);
  }
  if (film.on === 'play') film.cues.forEach((cue, n) => {
    const k = (film.t - cue.at) * film.step;
    const [x, y] = SPOT[cue.id]!;
    if (k > -WARN && !(n in film.met)) {
      // As at the start of a reel: a ring that closes.
      const left = Math.max(0, -k / WARN);
      c.lineWidth = 7;
      c.strokeStyle = INK;
      c.beginPath();
      c.arc(x, y + 10, 24 + left * 46, 0, Math.PI * 2);
      c.stroke();
      c.lineWidth = 4;
      c.strokeStyle = left < 0.17 ? GOLD : TINT;
      c.stroke();
      c.setLineDash([5, 6]);
      c.strokeStyle = INK;
      c.lineWidth = 2.5;
      c.beginPath();
      c.arc(x, y + 10, 24, 0, Math.PI * 2);
      c.stroke();
      c.setLineDash([]);
    } else if (film.met[n] && k < 0.6) for (let i = 0; i < 8; i++) {
      const [a, r] = [(i * Math.PI) / 4, 30 + Math.max(0, k + 0.2) * 40];
      c.strokeStyle = GOLD;
      c.lineWidth = 5;
      c.beginPath();
      c.moveTo(x + Math.cos(a) * r, y + 10 + Math.sin(a) * r);
      c.lineTo(x + Math.cos(a) * (r + 10), y + 10 + Math.sin(a) * (r + 10));
      c.stroke();
    }
  });
  else {
    // A card, as they had between scenes.
    c.fillStyle = INK;
    c.fillRect(70, 74, W - 140, 112);
    c.strokeStyle = PAPER;
    c.lineWidth = 3;
    c.strokeRect(80, 84, W - 160, 92);
    c.fillStyle = PAPER;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.font = '600 34px Georgia, serif';
    c.fillText(film.on === 'over' ? 'The End' : film.title, W / 2, 132);
  }
  // Worn edges, and a scratch that wanders.
  const edge = c.createRadialGradient(W / 2, H / 2, 130, W / 2, H / 2, 290);
  edge.addColorStop(0, 'rgba(60,36,30,0)');
  edge.addColorStop(1, 'rgba(60,36,30,.5)');
  c.fillStyle = edge;
  c.fillRect(0, 0, W, H);
  c.fillStyle = 'rgba(43,36,48,.16)';
  c.fillRect((Math.floor(seconds * 1.5) * 137) % W, 0, 1.5, H);
}
