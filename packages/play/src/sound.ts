import { StreetAudio } from '@bb/audio';
import { createKit, type DrumKit, type Pad } from '@bb/battle';
import type { InstrumentKind } from '@bb/schema';
import { useGame } from './store';
import { waitFor } from './wireless';

/** One street mixer per page. Silent until `unlock()`, so editors that show the city stay quiet. */
export const audio = new StreetAudio();
audio.wireless = waitFor(useGame.getState());
useGame.subscribe((s) => void (audio.wireless = waitFor(s)));

export function setMuted(muted: boolean) {
  useGame.setState({ muted });
  audio.setMuted(muted);
}

/** Menu sounds are the game's own drums, hit lightly (F5). [pad, seconds from now, loudness, pitch]. */
type Note = [pad: Pad, at: number, loudness: number, rate: number];
const SOUNDS = {
  /** Something picked. */
  pick: [['high', 0, 0.34, 1.12]],
  /** A colour: softer, there are many. */
  color: [['high', 0, 0.2, 1.45]],
  back: [['low', 0, 0.3, 1.05]],
  open: [['high', 0, 0.36, 1], ['low', 0.085, 0.42, 1]],
  close: [['low', 0, 0.34, 1.05], ['high', 0.085, 0.42, 1.1]],
  /** The stars of a win land one by one, up a major chord. */
  star1: [['high', 0, 0.42, 1]],
  star2: [['high', 0, 0.5, 1.26]],
  star3: [['high', 0, 0.62, 1.5], ['low', 0, 0.5, 1]],
  /** People running up: a quick soft roll. */
  crowd: Array.from({ length: 14 }, (_, i): Note => [i % 3 ? 'low' : 'high', i * 0.06, 0.1 + i * 0.016, 1.25 + (i % 4) * 0.06]),
  /** Coins in a bucket. */
  tips: [['high', 0, 0.2, 2.3], ['high', 0.07, 0.16, 2.7], ['high', 0.12, 0.2, 2.1], ['high', 0.21, 0.14, 2.5]],
  /** The bell over a shop door. */
  door: [['high', 0, 0.16, 3.1], ['high', 0.09, 0.2, 3.7], ['high', 0.2, 0.12, 3.1]],
  /** Something new to keep. */
  prize: [['high', 0, 0.4, 0.75], ['high', 0.1, 0.46, 1], ['high', 0.2, 0.52, 1.26], ['low', 0.32, 0.8, 1.05], ['high', 0.32, 0.6, 1.5]],
  /** A roll of the dice. */
  shake: [['high', 0, 0.2, 1.3], ['high', 0.055, 0.26, 1.2], ['high', 0.11, 0.32, 1.1], ['low', 0.19, 0.45, 1.05]],
  /** The fill into the game: five strokes that land as the drumhead covers the screen. */
  go: [['high', 0, 0.35, 1], ['high', 0.08, 0.45, 1], ['low', 0.16, 0.5, 1.1], ['high', 0.24, 0.65, 1], ['low', 0.38, 1, 0.92]],
} satisfies Record<string, Note[]>;

let ui: { ctx: AudioContext; kit: DrumKit } | null = null;
/** A drum on its own, to choose its sound by. */
export function hear(kit: InstrumentKind) {
  const it = wake();
  if (!it) return;
  // The recordings may still be on their way the first time.
  void it.kit.load(kit).then(() => {
    const t = it.ctx.currentTime + 0.02;
    for (const [pad, at] of [['low', 0], ['high', 0.18], ['high', 0.36], ['low', 0.54]] as const) it.kit.hit(kit, pad, t + at, 0.7);
  });
}

/** Has its own audio context: the pause menu clicks while everything else is held. Call from a tap or key press. */
export function play(sound: keyof typeof SOUNDS) {
  const it = wake();
  if (!it) return;
  const { ctx, kit } = it;
  // Never twice exactly the same, like a hand.
  const human = () => 0.96 + Math.random() * 0.08;
  for (const [pad, at, loudness, rate] of SOUNDS[sound]) kit.hit('bucket-stack', pad, ctx.currentTime + at, loudness * human(), rate * human());
}
function wake() {
  if (useGame.getState().muted) return null;
  if (!ui) {
    const ctx = new AudioContext({ latencyHint: 'interactive' });
    const out = ctx.createGain();
    out.gain.value = 0.6;
    out.connect(ctx.destination);
    ui = { ctx, kit: createKit(ctx, out) };
    void ui.kit.load('bucket-stack');
  }
  if (ui.ctx.state !== 'running') void ui.ctx.resume();
  return ui;
}
