import { readFileSync, writeFileSync } from 'node:fs';
import type { StopDef } from '@bb/schema';

/** The order the file has them in. Everything up to `poster` goes on the first line. */
const FIRST = ['id', 'play', 'bpm', 'steps', 'knock', 'gaps', 'tips', 'leave', 'faster', 'goal', 'top', 'poster'];
const REST = ['rounds', 'calls', 'rhythms', 'layers', 'things', 'says'];
const SAYS = ['hello', 'going', 'full', 'oops', 'after'];

const flat = (v: unknown, pad = ''): string => {
  if (Array.isArray(v)) return `[${v.map((x) => flat(x, pad)).join(', ')}]`;
  if (v && typeof v === 'object') return `{${pad}${Object.entries(v).map(([k, x]) => `"${k}": ${flat(x, pad)}`).join(', ')}${pad}}`;
  return JSON.stringify(v);
};
const lines = (open: string, all: string[], close: string) => `${open}\n${all.map((l) => `      ${l}`).join(',\n')}\n    ${close}`;

/** One stop as it stands in stops.json: written by hand, a line for each thing, round and sentence. */
function write(stop: StopDef): string {
  const all = stop as unknown as Record<string, any>;
  const lost = Object.keys(all).filter((k) => all[k] !== undefined && !FIRST.includes(k) && !REST.includes(k));
  if (lost.length) throw new Error(`save-stop.ts doesn't know where "${lost.join('", "')}" goes`);
  const field = (k: string): string => {
    const v = all[k];
    if (k === 'says') return lines('{', SAYS.filter((s) => v[s] !== undefined).map((s) => `"${s}": ${JSON.stringify(v[s])}`), '}');
    if (k === 'things') return lines('[', v.map((t: unknown) => flat(t, ' ')), ']');
    // Starting on the first step goes without saying.
    if (k === 'rounds') return lines('[', v.map(({ from, ...r }: { from?: number }) => flat('taps' in r && from ? { thing: (r as any).thing, every: (r as any).every, from, taps: r.taps } : r)), ']');
    if (k === 'calls') return lines('[', v.map((c: unknown) => flat(c)), ']');
    return flat(v);
  };
  const has = (k: string) => all[k] !== undefined;
  return `  {\n    ${[FIRST.filter(has).map((k) => `"${k}": ${field(k)}`).join(', '), ...REST.filter(has).map((k) => `"${k}": ${field(k)}`)].join(',\n    ')}\n  }`;
}

/** Puts a stop back where it was. New ones need a room built first, so there is nothing to add them to. */
export function saveStop(path: string, stop: StopDef): string {
  const all = JSON.parse(readFileSync(path, 'utf8')) as StopDef[];
  const at = all.findIndex((s) => s.id === stop.id);
  if (at < 0) throw new Error(`"${stop.id}" has no room yet`);
  all[at] = stop;
  writeFileSync(path, `[\n${all.map(write).join(',\n')}\n]\n`);
  return path.replace(/^.*(assets\/data)/, '$1');
}
