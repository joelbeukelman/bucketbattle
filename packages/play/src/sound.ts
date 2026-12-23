import { StreetAudio } from '@bb/audio';
import { createKit, type DrumKit, type Pad } from '@bb/battle';
import { useGame } from './store';

/** One street mixer per page. Silent until `unlock()`, so editors that show the city stay quiet. */
export const audio = new StreetAudio();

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
  /** A roll of the dice. */
  shake: [['high', 0, 0.2, 1.3], ['high', 0.055, 0.26, 1.2], ['high', 0.11, 0.32, 1.1], ['low', 0.19, 0.45, 1.05]],
  /** The fill into the game: five strokes that land as the drumhead covers the screen. */
  go: [['high', 0, 0.35, 1], ['high', 0.08, 0.45, 1], ['low', 0.16, 0.5, 1.1], ['high', 0.24, 0.65, 1], ['low', 0.38, 1, 0.92]],
} satisfies Record<string, Note[]>;

let ui: { ctx: AudioContext; kit: DrumKit } | null = null;
/** Has its own audio context: the pause menu clicks while everything else is held. Call from a tap or key press. */
export function play(sound: keyof typeof SOUNDS) {
  if (useGame.getState().muted) return;
  if (!ui) {
    const ctx = new AudioContext({ latencyHint: 'interactive' });
    const out = ctx.createGain();
    out.gain.value = 0.6;
    out.connect(ctx.destination);
    ui = { ctx, kit: createKit(ctx, out) };
    void ui.kit.load('bucket-stack');
  }
  const { ctx, kit } = ui;
  if (ctx.state !== 'running') void ctx.resume();
  // Never twice exactly the same, like a hand.
  const human = () => 0.96 + Math.random() * 0.08;
  for (const [pad, at, loudness, rate] of SOUNDS[sound]) kit.hit('bucket-stack', pad, ctx.currentTime + at, loudness * human(), rate * human());
}
