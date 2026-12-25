import { useMemo } from 'react';
import { create } from 'zustand';
import { CharacterDef, EnvironmentDef, LessonDef, StickDef, StopDef, WorldDef } from '@bb/schema';
import { characterFiles, environmentFiles, lessonFiles, stickFiles, stopFiles, worldFiles } from './data';

interface Draft<T> {
  /** The file contents the draft started from. If the file changes, the file wins. */
  base: string;
  def: T;
}

/** Edits within this window become one undo step, so dragging a slider undoes in one go. */
const COALESCE_MS = 500;

/**
 * Drafts over a set of data files: edits stay in this browser until saved to the repo or
 * discarded. One instance per kind of file; every editor and the playtest read through it.
 */
function createDocs<T extends { id: string }>(kind: string, storageKey: string, files: T[], schema: { safeParse: (raw: unknown) => { success: boolean } }) {
  const fileOf = (id: string) => files.find((f) => f.id === id)!;

  const load = (): Record<string, Draft<T>> => {
    try {
      const all = JSON.parse(localStorage.getItem(storageKey) ?? '{}') as Record<string, Draft<T>>;
      // Drop drafts whose file has since changed (e.g. Claude edited it), or that no longer validate.
      return Object.fromEntries(Object.entries(all).filter(([id, d]) => JSON.stringify(fileOf(id)) === d.base && schema.safeParse(d.def).success));
    } catch {
      return {};
    }
  };

  const store = create<{ drafts: Record<string, Draft<T>>; past: Record<string, T[]> }>(() => ({ drafts: load(), past: {} }));
  let last = { id: '', at: 0 };

  const write = (id: string, def: T | null, past: T[]) => {
    const drafts = { ...store.getState().drafts };
    if (def) drafts[id] = { base: JSON.stringify(fileOf(id)), def };
    else delete drafts[id];
    store.setState({ drafts, past: { ...store.getState().past, [id]: past } });
    try {
      localStorage.setItem(storageKey, JSON.stringify(drafts));
    } catch {}
  };
  const current = (id: string) => store.getState().drafts[id]?.def ?? fileOf(id);

  const update = (id: string, fn: (def: T) => void) => {
    const before = current(id);
    const def = structuredClone(before);
    fn(def);
    const past = store.getState().past[id] ?? [];
    const now = performance.now();
    const sameStep = last.id === id && now - last.at < COALESCE_MS && past.length > 0;
    last = { id, at: now };
    write(id, def, sameStep ? past : [...past.slice(-49), before]);
  };
  const undo = (id: string) => {
    const past = store.getState().past[id] ?? [];
    const prev = past.at(-1);
    if (!prev) return;
    last = { id: '', at: 0 };
    write(id, JSON.stringify(prev) === JSON.stringify(fileOf(id)) ? null : prev, past.slice(0, -1));
  };
  const reset = (id: string) => {
    last = { id: '', at: 0 };
    write(id, null, [...(store.getState().past[id] ?? []), current(id)]);
  };

  return {
    kind,
    files,
    update,
    undo,
    /** Back to the file. Undoable. */
    reset,
    /** One document as currently edited (draft if any, else the file). */
    useDoc(id: string) {
      const draft = store((s) => s.drafts[id]);
      const canUndo = store((s) => !!s.past[id]?.length);
      return { def: draft?.def ?? fileOf(id), dirty: !!draft, canUndo };
    },
    /** All documents as currently edited. */
    useAll(): T[] {
      const drafts = store((s) => s.drafts);
      return useMemo(() => files.map((f) => drafts[f.id]?.def ?? f), [drafts]);
    },
    useDrafts: () => store((s) => s.drafts),
    useDirty: () => store((s) => s.drafts) as Record<string, unknown>,
  };
}
export type Docs<T extends { id: string }> = ReturnType<typeof createDocs<T>>;

export const characters = createDocs<CharacterDef>('characters', 'bb-workshop-drafts-v1', characterFiles, CharacterDef);
export const worlds = createDocs<WorldDef>('worlds', 'bb-map-drafts-v1', worldFiles, WorldDef);
export const environments = createDocs<EnvironmentDef>('environments', 'bb-environment-drafts-v1', environmentFiles, EnvironmentDef);
export const lessons = createDocs<LessonDef>('lessons', 'bb-lesson-drafts-v1', lessonFiles, LessonDef);
export const sticks = createDocs<StickDef>('sticks', 'bb-stick-drafts-v1', stickFiles, StickDef);
export const stops = createDocs<StopDef>('stops', 'bb-stop-drafts-v1', stopFiles, StopDef);
export const ALL_DOCS = [characters, worlds, environments, lessons, sticks, stops];
