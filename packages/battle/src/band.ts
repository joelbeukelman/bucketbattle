import type { BackingNote } from '@bb/schema';
import { loadSample } from './samples';

type Voice = BackingNote['voice'];
/** The recorded notes, as MIDI numbers. The ones between are the nearest, sped up or slowed down a little. */
export const RECORDED: Record<Voice, readonly number[]> = { bass: [34, 38, 45, 48], keys: [55, 59, 63, 67] };
/** Under the drums, never over them. */
const LEVEL: Record<Voice, number> = { bass: 0.3, keys: 0.1 };
const RELEASE = 0.06;

let notes: Map<string, AudioBuffer> | null = null;
let loading: Promise<void> | null = null;

/** Fetch the band's notes, once per page. Never rejects: without them there is no backing, and the next call tries again. */
export function loadBand(ctx: BaseAudioContext): Promise<void> {
  return (loading ??= Promise.all((['bass', 'keys'] as const).flatMap((v) => RECORDED[v].map(async (m) => [`${v}-${m}`, await loadSample(ctx, `${v}-${m}`)] as const))).then(
    (all) => void (notes = new Map(all)),
    () => void (loading = null),
  ));
}

export const nearest = (voice: Voice, midi: number) => RECORDED[voice].reduce((a, b) => (Math.abs(b - midi) < Math.abs(a - midi) ? b : a));

/** One note, `length` seconds long. Silent if the recordings aren't here: a stand-in would only get in the way. */
export function playNote(ctx: BaseAudioContext, out: AudioNode, voice: Voice, midi: number, at: number, length: number) {
  const from = nearest(voice, midi);
  const buffer = notes?.get(`${voice}-${from}`);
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
