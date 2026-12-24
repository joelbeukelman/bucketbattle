import type { BackingVoice } from '@bb/schema';
import { loadSample } from './samples';

/** The recorded notes, as MIDI numbers. The ones between are the nearest, sped up or slowed down a little. */
export const RECORDED: Record<BackingVoice, readonly number[]> = {
  bass: [34, 38, 45, 48],
  electric: [28, 33, 38],
  pick: [28, 33, 38],
  tuba: [29, 34, 39],
  keys: [55, 59, 63, 67],
  dust: [51, 59, 67],
  guitar: [41, 45, 49],
  chug: [40],
  strum: [43, 48, 50],
  strumstick: [55, 61, 67, 73],
  trombone: [46, 53, 60],
  trumpet: [60, 68, 74],
  synth: [60, 68, 76],
  swell: [55, 61, 67],
};
/** Voices that repeat a note fast take turns between a few recordings of it, or they'd sound like a machine. */
const TAKES: Partial<Record<BackingVoice, number>> = { chug: 3 };
/** Under the drums, never over them. */
const LEVEL: Record<BackingVoice, number> = {
  bass: 0.372,
  electric: 0.175,
  pick: 0.12,
  tuba: 0.24,
  keys: 0.105,
  dust: 0.08,
  guitar: 0.07,
  chug: 0.14,
  strum: 0.18,
  strumstick: 0.225,
  trombone: 0.124,
  trumpet: 0.229,
  synth: 0.12,
  swell: 0.057,
};
const RELEASE = 0.06;

const filesOf = (voice: BackingVoice, midi: number) => {
  const takes = TAKES[voice];
  return takes ? Array.from({ length: takes }, (_, i) => `${voice}-${midi}-${i + 1}`) : [`${voice}-${midi}`];
};
const notes = new Map<string, AudioBuffer>();
const loading = new Map<BackingVoice, Promise<void>>();
const turn: Partial<Record<BackingVoice, number>> = {};

/** Fetch these players' notes, once per page. Never rejects: a player without them stays silent, and the next call tries again. */
export async function loadBand(ctx: BaseAudioContext, voices: readonly BackingVoice[]): Promise<void> {
  const load = (voice: BackingVoice) => {
    const files = RECORDED[voice].flatMap((m) => filesOf(voice, m));
    return Promise.all(files.map(async (f) => [f, await loadSample(ctx, f)] as const)).then(
      (all) => all.forEach(([f, buffer]) => notes.set(f, buffer)),
      () => void loading.delete(voice),
    );
  };
  for (const v of voices) if (!loading.has(v)) loading.set(v, load(v));
  await Promise.all(voices.map((v) => loading.get(v)));
}

export const nearest = (voice: BackingVoice, midi: number) => RECORDED[voice].reduce((a, b) => (Math.abs(b - midi) < Math.abs(a - midi) ? b : a));

/** One note, `length` seconds long. Silent if the recordings aren't here: a stand-in would only get in the way. */
export function playNote(ctx: BaseAudioContext, out: AudioNode, voice: BackingVoice, midi: number, at: number, length: number) {
  const from = nearest(voice, midi);
  const files = filesOf(voice, from);
  const buffer = notes.get(files[(turn[voice] = ((turn[voice] ?? -1) + 1) % files.length)]!);
  if (!buffer) return;
  const s = ctx.createBufferSource();
  s.buffer = buffer;
  s.playbackRate.value = 2 ** ((midi - from) / 12);
  const g = ctx.createGain();
  g.gain.setValueAtTime(LEVEL[voice], at);
  g.gain.setValueAtTime(LEVEL[voice], at + length);
  g.gain.linearRampToValueAtTime(0, at + length + RELEASE);
  s.connect(g).connect(out);
  s.start(at);
  s.stop(at + length + RELEASE);
}
