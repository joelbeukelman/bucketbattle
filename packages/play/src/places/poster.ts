import type { StopOf } from '@bb/schema';
import { dice } from './sets/kit';

/** Bold Type (ADR-0015): one row an ink, a 1 for every step it is pressed on. What goes round is what is printed. */
export type Inks = readonly string[];
export const blank = (stop: StopOf<'layer'>): Inks => stop.things.map(() => '0'.repeat(stop.steps));
export const isBlank = (inks: Inks) => inks.every((row) => !row.includes('1'));
/** Every ink is on it. */
export const allInks = (inks: Inks) => inks.every((row) => row.includes('1'));
export const marked = (inks: Inks, i: number, step: number, on = true): Inks => inks.map((row, r) => (r === i ? row.slice(0, step) + (on ? '1' : '0') + row.slice(step + 1) : row));
/** The number at the foot of it. Another beat, another number. */
export const numberOf = (inks: Inks) => [...inks.join('')].reduce((n, c) => (n * 31 + (c === '1' ? 7 : 1)) % 9973, 17);

export const SHEET = { w: 288, h: 400, cell: 64, edge: 16 };
const [PAPER, INK] = ['#fbf4e0', '#26303f'];
export const INKS = ['#e8503a', '#2f9fce', '#f7c62f'] as const;
/** Where step n is on the sheet: four rows of four, a row a beat. */
export const cellOf = (n: number): [x: number, y: number] => [SHEET.edge + (n % 4) * SHEET.cell, SHEET.edge + Math.floor(n / 4) * SHEET.cell];

/** Prints it. Where two inks meet they make a third, as they do on paper. */
export function drawPoster(ctx: CanvasRenderingContext2D, inks: Inks, title: string) {
  const { w, h, cell, edge } = SHEET;
  ctx.globalCompositeOperation = 'source-over';
  ctx.fillStyle = PAPER;
  ctx.fillRect(0, 0, w, h);
  // Pencilled squares to lay it out by, until there is something on them.
  ctx.fillStyle = 'rgba(38,48,63,.16)';
  for (let n = 0; n < 16; n++) ctx.fillRect(cellOf(n)[0] + cell / 2 - 2, cellOf(n)[1] + cell / 2 - 2, 4, 4);
  ctx.globalCompositeOperation = 'multiply';
  inks.forEach((row, ink) => {
    ctx.fillStyle = INKS[ink]!;
    // No two inks ever go down in quite the same place.
    const [ox, oy] = ([[0, 0], [2, -1.5], [-1.5, 2]] as const)[ink]!;
    ctx.beginPath();
    [...row].forEach((on, n) => {
      if (on !== '1') return;
      const [x, y] = [cellOf(n)[0] + ox, cellOf(n)[1] + oy];
      if (ink === 0) {
        // The press: a round as big as it gets.
        ctx.moveTo(x + cell * 1.08, y + cell / 2);
        ctx.arc(x + cell / 2, y + cell / 2, cell * 0.58, 0, Math.PI * 2);
      } else if (ink === 1) {
        // The roller: three bands. Next to each other they run on.
        for (const b of [0, 1, 2]) ctx.rect(x, y + cell * (0.08 + b * 0.32), cell, cell * 0.2);
      } else {
        // The trimmer: a corner cut off, a different one each beat.
        const [a, b, c, d] = [[x, y], [x + cell, y], [x + cell, y + cell], [x, y + cell]] as const;
        const cut = [[a, b, d], [a, b, c], [b, c, d], [a, c, d]][(n + Math.floor(n / 4)) % 4]!;
        cut.forEach(([px, py], i) => (i ? ctx.lineTo(px, py) : ctx.moveTo(px, py)));
        ctx.closePath();
      }
    });
    ctx.fill();
  });
  // Paper that shows through: it was wood that printed this.
  ctx.globalCompositeOperation = 'source-over';
  ctx.fillStyle = PAPER;
  const pick = dice(numberOf(inks));
  for (let i = 0; i < 260; i++) ctx.fillRect(edge + pick(w - edge * 2), edge + pick(cell * 4), 1 + pick(2), 1 + pick(2));
  if (isBlank(inks)) return;
  ctx.fillStyle = INK;
  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = 'left';
  // As wide as the sheet, whatever it says.
  ctx.font = `400 60px 'Bucket Cut', ui-rounded, sans-serif`;
  const wide = ctx.measureText(title).width || 1;
  const size = Math.min(84, (60 * (w - edge * 2)) / wide);
  ctx.font = `400 ${size}px 'Bucket Cut', ui-rounded, sans-serif`;
  ctx.fillText(title, edge, edge + cell * 4 + 14 + size * 0.78);
  ctx.fillRect(edge, h - 44, w - edge * 2, 4);
  ctx.font = `400 20px 'Bucket Cut', ui-rounded, sans-serif`;
  ctx.fillText(`No. ${numberOf(inks)}`, edge, h - 17);
}
