import type { StickDef } from '@bb/schema';

/** An id made from what somebody typed, not taken yet. */
export function freeId(name: string, taken: string[]) {
  const id = name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'new';
  if (!taken.includes(id)) return id;
  for (let n = 2; ; n++) if (!taken.includes(`${id}-${n}`)) return `${id}-${n}`;
}

/** A draft that starts out as a copy of another pair. */
export function newPair(like: StickDef, name: string, all: StickDef[]): StickDef {
  const { price: _, ...rest } = structuredClone(like);
  return { ...rest, id: freeId(name, all.map((p) => p.id)), name, from: 'draft', line: '' };
}
