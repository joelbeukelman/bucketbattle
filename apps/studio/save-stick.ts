import { readFileSync, writeFileSync } from 'node:fs';
import type { StickDef } from '@bb/schema';
import { formatData } from './format-data';

/** A sound without the values it has anyway, so the file stays short. */
const short = ({ sound, ...rest }: StickDef) => {
  const usual: Record<string, unknown> = { rate: 1, gain: 1, amount: 0 };
  const pair = { ...rest, sound: sound && Object.fromEntries(Object.entries(sound).filter(([k, v]) => usual[k] !== v)) };
  // In the order the rest of the file has them.
  const { show, colors, sound: heard, ...first } = pair;
  return { ...first, sound: heard, show, colors };
};

/** Puts a pair back in the catalogue where it was. One that isn't in there yet goes last, and only as a draft. */
export function saveStick(path: string, pair: StickDef): string {
  const all = JSON.parse(readFileSync(path, 'utf8')) as StickDef[];
  const at = all.findIndex((p) => p.id === pair.id);
  if (at < 0 && pair.from !== 'draft') throw new Error(`"${pair.id}" is new, so it has to start as a draft`);
  if (at < 0) all.push(short(pair) as StickDef);
  else all[at] = short(pair) as StickDef;
  writeFileSync(path, formatData(all, 160));
  return path.replace(/^.*(assets\/data)/, '$1');
}
