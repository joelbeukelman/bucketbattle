import type { CharacterDef } from '@bb/schema';
import { computeDims } from '@bb/characters';

export type Area = 'all' | 'head' | 'upper' | 'top' | 'legs' | 'feet';
/** The part of a standing character worth looking at, in their own metres: its middle, height and width. */
export function crop(def: CharacterDef, area: Area) {
  const { headBase, headH, headW, H } = computeDims(def, 'hero');
  const tall = { none: 0.12, 'snapback-back': 0.12, headband: 0.12, beanie: 0.2, cowboy: 0.4, shako: 0.75, 'bucket-hat': 0.2, crown: 0.42 }[def.hat.kind];
  const hair = ['none', 'headband'].includes(def.hat.kind) ? ({ afro: def.form === 'sculpted' ? 0.18 : 0.5, 'dreads-up': 0.6 }[def.hair.kind as string] ?? 0.05) : 0;
  const crown = headBase + headH * (1 + Math.max(tall, hair));
  const [from, to, wide] = {
    all: [-0.05, crown + 0.04, H * 0.62],
    head: [headBase - headH * 0.3, crown + 0.02, headW * (def.hat.kind === 'cowboy' || def.hat.kind === 'bucket-hat' ? 2 : 1.7)],
    upper: [H * 0.34, crown + 0.02, H * 0.46],
    top: [H * 0.33, headBase + headH * 0.35, H * 0.46],
    legs: [-0.03, H * 0.5, H * 0.4],
    feet: [-0.03, H * 0.24, H * 0.36],
  }[area] as [number, number, number];
  return { y: (from + to) / 2, height: to - from, width: wide };
}
