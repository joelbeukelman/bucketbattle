import { ROWS, LIVES, waveAt, worth, type Course, type March } from '../march';
import { dots } from './kit';

/** What the machine at Extra Life is showing. The game changes it; the screen reads it every frame. */
export interface MarchShow {
  on: 'idle' | 'play' | 'over';
  course: Course;
  march: March;
  /** The game's own clock, in seconds. */
  now: () => number;
  /** The button hit last, and when, on that clock. */
  hit: { lane: number; at: number };
  /** The score to beat, and yours. */
  top: number;
  best: number;
  /** This score is your best. */
  record: boolean;
}

export const LANES = ['#ff5a66', '#ffd23f', '#5aa0ff'] as const;
const [CREAM, MINT, PINK, CYAN, GREY, ORANGE] = ['#fff6e0', '#4fe3c8', '#ff5fa8', '#7df3ff', '#4a4296', '#ff8a3f'];
/** A visitor for each lane, arms down and arms up. No two alike, whatever colours you can tell apart. */
const VISITORS = [
  [['..xxxx..', '.xxxxxx.', 'xx.xx.xx', 'xxxxxxxx', '..x..x..', '.x....x.'], ['..xxxx..', '.xxxxxx.', 'xx.xx.xx', 'xxxxxxxx', '.x.xx.x.', 'x......x']],
  [['.x....x.', '..xxxx..', '.x.xx.x.', '.xxxxxx.', '.x.xx.x.', '.xx..xx.'], ['x......x', '.xxxxxx.', '.x.xx.x.', '.xxxxxx.', '..x..x..', '.x....x.']],
  [['...xx...', '..xxxx..', '.x.xx.x.', 'xxxxxxxx', 'x.x..x.x', '..x..x..'], ['...xx...', '..xxxx..', '.x.xx.x.', '.xxxxxx.', '.xx..xx.', 'x......x']],
] as const;
const HEART = ['.x.x.', 'xxxxx', 'xxxxx', '.xxx.', '..x..'];

export const WIDE = 96;
/** `lanes`: the middle of each, in pixels. */
export function drawScreen(ctx: CanvasRenderingContext2D, high: number, lanes: readonly number[], s: MarchShow, clock: number, still: boolean) {
  const put = (c: string, x: number, y: number, w: number, h: number) => ((ctx.fillStyle = c), ctx.fillRect(Math.round(x), Math.round(y), w, h));
  const shape = (rows: readonly string[], x: number, y: number, c: string) => rows.forEach((row, r) => [...row].forEach((on, n) => on === 'x' && put(c, Math.round(x - row.length / 2) + n, Math.round(y) + r, 1, 1)));
  /** `y` is its middle; `u` the size of a dot. */
  const say = (word: string, x: number, y: number, c: string, u = 1) => {
    for (const [dx, dy] of dots(word, 0, 0, u)) put(c, Math.floor(x + dx - u / 2 + 0.01), Math.floor(y - dy - u / 2 + 0.01), u, u);
  };
  const mid = WIDE / 2;
  put('#150f3a', 0, 0, WIDE, high);
  // Stars, a long way off.
  for (let i = 0; i < 22; i++) put(i % 4 ? '#2c2570' : '#5a50b8', (i * 37) % WIDE, still ? (i * 23) % high : ((i * 23) % high + clock * (1 + (i % 3))) % high, 1, 1);
  const line = high - 14;
  const hero = (x: number, up: boolean) => {
    put(ORANGE, x - 3, high - 7, 6, 5);
    put(CREAM, x - 4, high - 8, 8, 1);
    for (const e of [-1, 1]) for (let i = 0; i < 4; i++) put(CREAM, x + e * (4 + (up ? i * 0.5 : i)) - (e < 0 ? 1 : 0), high - 9 - (up ? i : i * 0.5), 1, 1);
  };

  if (s.on !== 'play') {
    const beat = Math.floor(clock * 2);
    if (s.on === 'over') {
      say(s.record ? 'NEW BEST' : 'GAME OVER', mid, high * 0.2, s.record ? '#ffd23f' : PINK, 2);
      say(String(s.march.score), mid, high * 0.47, CREAM, 3);
    } else {
      say('TUES', mid - 22, high * 0.14, '#ffd23f');
      say(String(s.top), mid + 22, high * 0.14, '#ffd23f');
      say('YOU', mid - 22, high * 0.26, s.best ? MINT : '#9a90f0');
      say(s.best ? String(s.best) : '000', mid + 22, high * 0.26, s.best ? MINT : '#9a90f0');
      const walk = still ? 2 : [0, 1, 2, 3, 4, 3, 2, 1][beat % 8]!;
      for (let i = 0; i < 3; i++) shape(VISITORS[i]![still ? 0 : beat % 2]!, mid + (i - 1) * 20 + (walk - 2) * 4, high * 0.4, LANES[i]!);
    }
    // Slow enough to read, and never a flicker.
    if (still || clock % 1.4 < 1) say(s.on === 'over' ? 'AGAIN' : 'PLAY', mid, high * 0.72, CYAN);
    hero(mid, !still && beat % 2 === 0);
    return;
  }

  const { course, march, hit } = s;
  const t = s.now();
  const wave = waveAt(course, t);
  const { step } = course.waves[wave]!;
  // Where they land: a pad under each lane, alight as you hit it.
  lanes.forEach((x, l) => {
    const age = t - hit.at;
    const lit = hit.lane === l && age >= 0 && age < 0.12;
    const stuck = t < march.stuck[l]!;
    put(stuck ? GREY : LANES[l]!, x - 7, line, 14, 2);
    if (lit) put(CREAM, x - 7, line, 14, 2);
    if (stuck) for (const e of [-1, 1]) put(GREY, x + e * 5 - 1, line - 2, 2, 2);
    for (let y = 9; y < line - 1; y += 4) put('#2a2370', x, y, 1, 1);
  });
  course.visitors.forEach((v, i) => {
    const { step } = course.waves[v.wave]!;
    const row = (t - v.at) / step + ROWS;
    const met = march.met[i];
    if (row < 0 || v.at < t - 2) return;
    const x = lanes[v.lane]!;
    const [top, apart] = [8, (line - 6 - 8) / ROWS];
    if (met?.how === 'hit') {
      const age = t - met.at;
      if (age > 0.45) return;
      const y = line - 4;
      if (!still) for (let n = 0; n < 8; n++) put(n % 2 ? CREAM : LANES[v.lane]!, x + Math.cos((n * Math.PI) / 4) * (3 + age * 34), y + Math.sin((n * Math.PI) / 4) * (3 + age * 26), age < 0.2 ? 2 : 1, age < 0.2 ? 2 : 1);
      return say(String(met.paid), x, y - 4 - age * (still ? 0 : 16), CREAM);
    }
    if (met) {
      // Past you, and away down the side.
      const age = t - met.at;
      if (age < 0.5) shape(VISITORS[v.lane]![1], x, line - 6 + age * 40, GREY);
      return;
    }
    // A hop from row to row, down as the beat comes down.
    const whole = Math.min(ROWS, Math.floor(row));
    const part = whole === ROWS ? 0 : row % 1;
    const go = still ? 0 : Math.max(0, (part - 0.55) / 0.45);
    shape(VISITORS[v.lane]![whole % 2]!, x, top + (whole + go * go) * apart - Math.sin(go * Math.PI) * 2, LANES[v.lane]!);
  });
  // You, under whichever you hit last.
  const near = t - hit.at;
  hero(lanes[hit.lane] ?? mid, near > 0.09);
  // Along the top: lives, the score, what each is worth.
  for (let i = 0; i < LIVES; i++) shape(HEART, 5 + i * 7, 1, i < march.lives ? PINK : '#3a2f7a');
  say(String(march.score), mid, 3.5, CREAM);
  if (march.streak >= 8) say(`X${worth(march.streak) / 10}`, WIDE - 8, 3.5, '#ffd23f');
  // Counting you in, and the number of the wave as it comes.
  const { from } = course.waves[wave]!;
  if (t < -ROWS * step) say(String(Math.min(3, Math.ceil((-ROWS * step - t) / (step * 2)))), mid, high * 0.42, CREAM, 4);
  else if (wave && t < from) say(`WAVE ${wave + 1}`, mid, high * 0.3, MINT);
}
