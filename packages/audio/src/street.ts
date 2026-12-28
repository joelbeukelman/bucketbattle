import { createFoley, createKit, loadBand, playNote, type DrumKit, type FoleyPlayer } from '@bb/battle';
import type { InstrumentKind, StopSound } from '@bb/schema';
import { hitsBetween, notesBetween, type Groove } from './groove';
import { Radio } from './radio';
import { landing, takeoff, TAKES } from './wings';

/** Where a bird is, as you hear it: `pan` -1 (left) to 1 (right), `near` 0 (far off) to 1 (at your feet). */
export interface Heard {
  pan?: number;
  near?: number;
}

const LOOKAHEAD = 0.12;

/** One bar that goes round: what sounds on each step, on the same clock as everything else. */
export interface Loop {
  /** Seconds a step. */
  step: number;
  sounds: readonly (StopSound | null | readonly StopSound[])[];
}
export const soundsOf = (s: Loop['sounds'][number] | undefined) => (!s ? [] : typeof s === 'string' ? [s] : s);

type Part = [kind: 'noise', at: number, freq: number, q: number, gain: number, decay: number] | [kind: 'tone', at: number, from: number, to: number, gain: number, decay: number, type?: OscillatorType];
/** What each thing in a shop is made of. Each has a knock a phone speaker can play, not only a low thump. */
const THINGS: Record<StopSound, readonly Part[]> = {
  knock: [['tone', 0, 230, 130, 0.5, 0.13], ['noise', 0, 900, 1.4, 0.45, 0.05]],
  fridge: [['tone', 0, 150, 62, 0.7, 0.26], ['noise', 0, 420, 0.8, 0.6, 0.1], ['noise', 0.03, 1700, 2, 0.14, 0.07]],
  register: [['noise', 0, 2600, 1.2, 0.3, 0.05], ['tone', 0.045, 2093, 2090, 0.16, 0.42, 'triangle'], ['tone', 0.045, 3136, 3130, 0.1, 0.34, 'triangle']],
  can: [['tone', 0, 1250, 1020, 0.24, 0.09, 'triangle'], ['noise', 0, 3400, 3, 0.36, 0.04]],
  bell: [['tone', 0, 1568, 1566, 0.26, 0.7], ['tone', 0, 4220, 4210, 0.07, 0.4], ['noise', 0, 5200, 2, 0.1, 0.02]],
  slicer: [['noise', 0, 5200, 0.9, 0.3, 0.16], ['noise', 0.02, 2900, 5, 0.34, 0.2]],
  bag: [['noise', 0, 1500, 0.8, 0.4, 0.05], ['noise', 0.028, 2600, 0.8, 0.3, 0.05], ['noise', 0.06, 1900, 0.8, 0.34, 0.05], ['noise', 0.1, 3000, 0.8, 0.16, 0.05]],
  // Laundromat: a wet slosh with a thump in it, a zip going round a dry drum, change in the tray.
  washer: [['tone', 0, 170, 70, 0.7, 0.24], ['noise', 0, 520, 0.8, 0.5, 0.16], ['noise', 0.09, 900, 0.9, 0.22, 0.2]],
  dryer: [['tone', 0, 310, 190, 0.34, 0.12, 'triangle'], ['noise', 0, 1300, 1.6, 0.4, 0.06], ['noise', 0.05, 4200, 4, 0.14, 0.05]],
  coins: [['tone', 0, 2640, 2630, 0.12, 0.16, 'triangle'], ['tone', 0.05, 3320, 3310, 0.12, 0.2, 'triangle'], ['noise', 0, 5200, 3, 0.14, 0.04]],
  // Barbershop.
  scissors: [['noise', 0, 5600, 3, 0.3, 0.05], ['noise', 0.05, 7200, 4, 0.34, 0.06], ['tone', 0.05, 3900, 3800, 0.05, 0.09, 'triangle']],
  comb: [['noise', 0, 2100, 6, 0.4, 0.025], ['noise', 0.022, 2400, 6, 0.4, 0.025], ['noise', 0.044, 2750, 6, 0.4, 0.025], ['noise', 0.066, 3100, 6, 0.36, 0.03], ['noise', 0.088, 3500, 6, 0.3, 0.03]],
  spray: [['tone', 0, 420, 260, 0.2, 0.05], ['noise', 0.02, 4600, 0.6, 0.3, 0.2]],
  // Shoe repair: a wooden counter under a heel and a steel toe.
  heel: [['tone', 0, 260, 120, 0.6, 0.15], ['noise', 0, 700, 1.3, 0.55, 0.06]],
  toe: [['tone', 0, 1450, 1180, 0.2, 0.06, 'triangle'], ['noise', 0, 3000, 2.4, 0.45, 0.035]],
  brush: [['noise', 0, 2600, 0.7, 0.24, 0.1], ['noise', 0.07, 3600, 0.7, 0.2, 0.12]],
  // Soup counter: the big knife, the small one, and the lid of the pot.
  cleaver: [['tone', 0, 240, 110, 0.55, 0.12], ['noise', 0, 1100, 1, 0.55, 0.06]],
  knife: [['tone', 0, 900, 620, 0.2, 0.06, 'triangle'], ['noise', 0, 2700, 1.8, 0.42, 0.035]],
  pot: [['tone', 0, 830, 826, 0.2, 0.5, 'triangle'], ['tone', 0, 1990, 1980, 0.12, 0.35], ['noise', 0, 3600, 2, 0.22, 0.04]],
  // The Constant showroom: clean, tuned, and nobody in it.
  hum: [['tone', 0, 196, 195, 0.34, 0.3], ['tone', 0, 392, 391, 0.14, 0.26]],
  blip: [['tone', 0, 784, 784, 0.2, 0.12]],
  tick: [['noise', 0, 8200, 3, 0.26, 0.025]],
  chime: [['tone', 0, 1175, 1175, 0.16, 0.4], ['tone', 0, 2350, 2350, 0.05, 0.3]],
  clap: [['noise', 0, 1900, 1.6, 0.5, 0.09]],
  swell: [['tone', 0, 587, 587, 0.13, 0.34, 'triangle'], ['tone', 0.04, 988, 988, 0.1, 0.34, 'triangle']],
  // Arcade: three things an old cabinet can do.
  zap: [['tone', 0, 1320, 180, 0.16, 0.16, 'sawtooth'], ['noise', 0, 3200, 1, 0.12, 0.04]],
  hop: [['tone', 0, 260, 620, 0.17, 0.12, 'square'], ['noise', 0, 1200, 1.2, 0.14, 0.03]],
  'one-up': [['tone', 0, 988, 988, 0.12, 0.07, 'square'], ['tone', 0.07, 1319, 1319, 0.12, 0.26, 'square']],
  // Thrift shop: a zip run up fast, a press stud, a wire hanger on a rail.
  zip: [['noise', 0, 1500, 3, 0.3, 0.04], ['noise', 0.03, 2300, 3, 0.32, 0.04], ['noise', 0.06, 3300, 3, 0.34, 0.04], ['noise', 0.09, 4700, 3, 0.34, 0.06]],
  stud: [['tone', 0, 640, 320, 0.3, 0.05], ['noise', 0, 2300, 2.4, 0.5, 0.03]],
  hanger: [['tone', 0, 2217, 2210, 0.14, 0.3, 'triangle'], ['tone', 0, 3400, 3390, 0.08, 0.2, 'triangle'], ['noise', 0, 4200, 3, 0.16, 0.03]],
  // Print shop: the platen coming down, ink rolling out, the knife.
  press: [['tone', 0, 180, 66, 0.72, 0.24], ['noise', 0, 480, 0.9, 0.55, 0.12], ['noise', 0.12, 1500, 1, 0.24, 0.08]],
  roller: [['noise', 0, 900, 0.8, 0.26, 0.12], ['noise', 0.06, 1500, 0.8, 0.28, 0.14]],
  trimmer: [['noise', 0, 4800, 1.4, 0.26, 0.09], ['tone', 0.07, 520, 240, 0.3, 0.07], ['noise', 0.07, 2200, 1.6, 0.42, 0.05]],
  // Neon: gas in a tube, each at its own pitch, all from one low note.
  buzz: [['tone', 0, 220, 219, 0.11, 0.2, 'sawtooth'], ['noise', 0, 2400, 3, 0.1, 0.12]],
  fizz: [['noise', 0, 6200, 1.2, 0.22, 0.12]],
  plink: [['tone', 0, 1320, 1318, 0.16, 0.3, 'triangle'], ['noise', 0, 5200, 3, 0.14, 0.02]],
  glint: [['tone', 0, 1980, 1978, 0.11, 0.34, 'triangle'], ['tone', 0.03, 2640, 2638, 0.06, 0.26]],
  drone: [['tone', 0, 110, 109, 0.34, 0.4, 'triangle'], ['tone', 0, 330, 329, 0.14, 0.34, 'triangle']],
  flick: [['noise', 0, 3000, 3, 0.4, 0.025], ['tone', 0, 880, 700, 0.12, 0.04, 'square']],
  // The Majestic: everything a storm at sea is really made of.
  thunder: [['noise', 0, 180, 0.7, 0.8, 0.34], ['noise', 0.05, 620, 0.8, 0.4, 0.3], ['tone', 0, 120, 58, 0.5, 0.3]],
  coconut: [['tone', 0, 720, 520, 0.36, 0.07, 'triangle'], ['noise', 0, 1300, 2.4, 0.34, 0.04]],
  whistle: [['tone', 0, 700, 1500, 0.15, 0.24], ['noise', 0, 2800, 2, 0.05, 0.16]],
  crash: [['noise', 0, 3600, 0.7, 0.42, 0.24], ['tone', 0.02, 1600, 1500, 0.08, 0.14, 'triangle'], ['noise', 0.06, 5200, 1, 0.2, 0.2]],
  rain: [['noise', 0, 5200, 0.8, 0.16, 0.16], ['noise', 0.05, 6400, 0.8, 0.16, 0.18], ['noise', 0.1, 4600, 0.8, 0.12, 0.16]],
  creak: [['tone', 0, 190, 310, 0.12, 0.16, 'sawtooth'], ['noise', 0, 900, 5, 0.26, 0.14]],
  // Band room.
  boom: [['tone', 0, 160, 58, 0.85, 0.3], ['noise', 0, 700, 1, 0.34, 0.05]],
  triangle: [['tone', 0, 2794, 2792, 0.13, 0.8], ['tone', 0, 4699, 4695, 0.07, 0.6], ['noise', 0, 6400, 3, 0.08, 0.02]],
  jingle: [['noise', 0, 7600, 1.8, 0.24, 0.07], ['noise', 0.045, 8600, 1.8, 0.2, 0.09], ['tone', 0, 420, 300, 0.12, 0.04]],
  // Glasshouse: water into dry earth, a packet of seeds, a clay pot.
  pour: [['tone', 0, 380, 760, 0.13, 0.12], ['noise', 0, 1700, 0.8, 0.26, 0.2], ['tone', 0.08, 520, 900, 0.09, 0.1]],
  seeds: [['noise', 0, 5600, 1.6, 0.26, 0.04], ['noise', 0.05, 6400, 1.6, 0.2, 0.05]],
  flowerpot: [['tone', 0, 587, 580, 0.3, 0.2, 'triangle'], ['tone', 0, 1490, 1480, 0.12, 0.12], ['noise', 0, 1900, 2, 0.24, 0.03]],
  // Extra Life's own march, left foot and right, and the coin door.
  stomp: [['tone', 0, 110, 70, 0.42, 0.13, 'triangle'], ['noise', 0, 480, 1, 0.16, 0.03]],
  stamp: [['tone', 0, 147, 98, 0.36, 0.12, 'triangle'], ['noise', 0, 620, 1, 0.13, 0.03]],
  zonk: [['tone', 0, 233, 82, 0.13, 0.26, 'square'], ['noise', 0, 300, 1, 0.3, 0.12]],
  // The band behind you: a tuba, and everybody else. Both are in C, for `pitch` to move.
  oom: [['tone', 0, 131, 129, 0.5, 0.26, 'triangle'], ['tone', 0, 262, 260, 0.16, 0.2, 'triangle'], ['noise', 0, 420, 1.2, 0.12, 0.05]],
  toot: [['tone', 0, 523, 522, 0.15, 0.26, 'triangle'], ['tone', 0.01, 1047, 1045, 0.05, 0.2, 'triangle'], ['tone', 0, 784, 783, 0.05, 0.2]],
  tooth: [['noise', 0, 3000, 5, 0.34, 0.022], ['tone', 0, 900, 760, 0.05, 0.018, 'square']],
  // A drop in enamel, in glass, in a bucket.
  cup: [['tone', 0, 1175, 1168, 0.2, 0.16, 'triangle'], ['tone', 0.02, 1500, 1900, 0.08, 0.05]],
  jar: [['tone', 0, 1568, 1564, 0.18, 0.34], ['tone', 0, 3140, 3130, 0.07, 0.2], ['tone', 0.02, 900, 1500, 0.08, 0.06]],
  bucket: [['tone', 0, 294, 286, 0.36, 0.26, 'triangle'], ['tone', 0, 730, 715, 0.12, 0.16, 'triangle'], ['noise', 0, 1100, 1.4, 0.24, 0.05]],
};
const MACHINE: ReadonlySet<StopSound> = new Set<StopSound>(['hum', 'blip', 'tick', 'chime', 'clap', 'swell']);
/** Which step of a loop it is at a time on `now()`'s clock, counting from its very first. */
export const stepAt = (loop: Loop, time: number) => Math.floor(time / loop.step + 1e-6);

/**
 * Street sound: recorded drums (`packages/battle`), everything else synthesised. The nearest musician's groove is scheduled on the audio clock and
 * `now()` returns that same clock, so animation follows the sound, not the other way round.
 * Before the first user gesture (browser rule) `now()` runs on the page clock.
 */
export class StreetAudio {
  private ctx: AudioContext | null = null;
  private master!: GainNode;
  private bandGain!: GainNode;
  private loopGain!: GainNode;
  private loop: Loop | null = null;
  private loopLevel = 0;
  private noise!: AudioBuffer;
  private timer = 0;
  private scheduledTo = 0;
  /** ctx time + offset = groove time, chosen so the beat doesn't jump when audio starts. */
  private offset = 0;
  private level = 0;
  private playing: { groove: Groove; drum: InstrumentKind } | null = null;
  private drums!: DrumKit;
  /** Yours, at full strength next to the band. */
  private yours!: DrumKit;
  /** Recorded footsteps (samples/README.md). */
  private foley: FoleyPlayer | null = null;
  private radio: Radio | null = null;
  private songs: readonly string[] = [];
  private radioHeld = false;
  /** Pigeon takes (wings.ts), made once the sound is awake. */
  private wings: { up: AudioBuffer[]; down: AudioBuffer[] } | null = null;
  private wingTake = 0;
  muted = false;
  private paused = false;

  /** Who is playing nearby; null = nobody. */
  setBand(groove: Groove | null, drum: InstrumentKind = 'bucket-stack') {
    this.playing = groove && { groove, drum };
    if (groove && this.ctx) this.load(groove, drum);
  }
  /** Their drum, and the players of their band if they have one. */
  private load(groove: Groove, drum: InstrumentKind) {
    void this.drums.load(drum);
    if (groove.notes?.length) void loadBand(this.ctx!, [...new Set(groove.notes.map((n) => n.voice))]);
  }

  /** The songs of the station you're tuned to, as URLs; none is off. */
  setStation(songs: readonly string[]) {
    // Between the home screen and the street the song plays on.
    if (songs.join() === this.songs.join()) return;
    this.songs = songs;
    this.radio?.tune(songs);
  }

  /** Battles are played by ear, so the radio waits for them to end. */
  holdRadio(on: boolean) {
    this.radioHeld = on;
    this.radio?.hold(on || this.paused);
  }

  /** Seconds before wireless headphones let you hear what is played, as measured (`delayOf`); null without them. */
  wireless: number | null = null;

  /** Groove time as you hear it. Everything you see, and every tap, goes by this. */
  now(): number {
    return this.clock() - (this.ctx?.state === 'running' ? (this.wireless ?? 0) : 0);
  }

  /** Groove time as the sound card has it: what is queued goes by this. */
  clock(): number {
    return this.ctx && this.ctx.state === 'running' ? this.ctx.currentTime + this.offset : performance.now() / 1000;
  }

  /** Seconds before what is played is heard: a speaker is always a little behind. What was measured is in `now()` already. */
  get late(): number {
    return this.ctx && this.wireless === null ? this.ctx.outputLatency || this.ctx.baseLatency || 0 : 0;
  }

  /** False while the sound is held or waking up: `now()` jumps when it comes back. */
  get steady(): boolean {
    return !this.ctx || this.ctx.state === 'running';
  }

  /** Call from a user gesture. Safe to call repeatedly. */
  unlock() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended' && !document.hidden && !this.paused) void this.ctx.resume();
      this.radio?.resume();
      return;
    }
    const pageNow = performance.now() / 1000;
    const ctx = (this.ctx = new AudioContext({ latencyHint: 'interactive' }));
    this.offset = pageNow - ctx.currentTime;
    this.master = ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 0.8;
    const limiter = ctx.createDynamicsCompressor();
    this.master.connect(limiter).connect(ctx.destination);
    this.bandGain = ctx.createGain();
    this.bandGain.gain.value = this.level;
    this.bandGain.connect(this.master);
    this.loopGain = ctx.createGain();
    this.loopGain.gain.value = this.loopLevel;
    this.loopGain.connect(this.master);
    this.drums = createKit(ctx, this.bandGain);
    this.yours = createKit(ctx, this.master);
    this.foley = createFoley(ctx, this.master);
    void this.foley.load('step-hard').then(() => this.foley?.load('step-soft'));
    if (this.playing) this.load(this.playing.groove, this.playing.drum);
    this.noise = ctx.createBuffer(1, ctx.sampleRate * 0.5, ctx.sampleRate);
    const d = this.noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    this.radio = new Radio(ctx, this.master);
    this.duck();
    this.radio.hold(this.radioHeld || this.paused);
    this.radio.tune(this.songs);
    this.scheduledTo = this.clock();
    this.timer = window.setInterval(() => this.pump(), 30);
    // A few milliseconds of work: not in the tap that woke the sound.
    window.setTimeout(() => this.makeWings(), 300);
    document.addEventListener('visibilitychange', this.onVisibility);
  }

  private onVisibility = () => {
    if (document.hidden) void this.ctx?.suspend();
    else if (!this.paused) void this.ctx?.resume();
    this.radio?.resume();
  };

  /** Hold everything, clock included, until it is let go. */
  setPaused(p: boolean) {
    this.paused = p;
    this.radio?.hold(p || this.radioHeld);
    this.onVisibility();
    if (p) void this.ctx?.suspend();
  }

  dispose() {
    clearInterval(this.timer);
    document.removeEventListener('visibilitychange', this.onVisibility);
    this.radio?.close();
    this.radio = null;
    void this.ctx?.close();
    this.ctx = null;
  }

  setMuted(m: boolean) {
    this.muted = m;
    if (this.ctx) this.master.gain.setTargetAtTime(m ? 0 : 0.8, this.ctx.currentTime, 0.03);
  }

  /** 0..1, how loud the musician is from here. */
  setBandLevel(v: number) {
    if (Math.abs(v - this.level) < 0.01) return;
    this.level = v;
    if (this.ctx) this.bandGain.gain.setTargetAtTime(v, this.ctx.currentTime, 0.08);
    this.duck();
  }
  get bandLevel() {
    return this.level;
  }

  /** A shop's own beat: heard in it and at its door. */
  setLoop(loop: Loop | null) {
    this.loop = loop;
  }
  setLoopLevel(v: number) {
    if (Math.abs(v - this.loopLevel) < 0.01 && (v || !this.loopLevel)) return;
    this.loopLevel = v;
    if (this.ctx) this.loopGain.gain.setTargetAtTime(v, this.ctx.currentTime, 0.08);
    this.duck();
  }
  /** One of its sounds, `wait` seconds from now, `pitch` semitones up. */
  thing(sound: StopSound, wait = 0, pitch = 0) {
    const t = this.ready();
    if (t !== null) this.make(sound, this.master, t + wait, 1, 2 ** (pitch / 12));
  }
  private duck() {
    this.radio?.duck(Math.max(this.level, this.loopLevel));
  }

  private pump() {
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running') return;
    const now = this.clock();
    // After a suspend, skip what was missed instead of playing it all at once.
    const from = Math.max(this.scheduledTo, now);
    const to = now + LOOKAHEAD;
    if (to <= from) return;
    if (this.level > 0.01 && this.playing) {
      for (const { time, hit } of hitsBetween(this.playing.groove, from, to)) this.drums.hit(this.playing.drum, hit.pad, Math.max(ctx.currentTime, time - this.offset), hit.loudness);
      for (const { time, length, note } of notesBetween(this.playing.groove, from, to)) playNote(ctx, this.bandGain, note.voice, note.midi, Math.max(ctx.currentTime, time - this.offset), length);
    }
    if (this.loop && this.loopLevel > 0.01)
      for (let n = Math.ceil(from / this.loop.step - 1e-6); n * this.loop.step < to; n++) {
        // The first beat of the bar leans a little.
        for (const sound of soundsOf(this.loop.sounds[n % this.loop.sounds.length])) this.make(sound, this.loopGain, Math.max(ctx.currentTime, n * this.loop.step - this.offset), n % this.loop.sounds.length ? 0.85 : 1);
      }
    this.scheduledTo = to;
  }

  private burst(out: AudioNode, at: number, freq: number, q: number, gain: number, decay: number) {
    const ctx = this.ctx!;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    const f = ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = freq;
    f.Q.value = q;
    const g = ctx.createGain();
    g.gain.setValueAtTime(gain, at);
    g.gain.exponentialRampToValueAtTime(0.0008, at + decay);
    src.connect(f).connect(g).connect(out);
    src.start(at, 0, decay + 0.02);
  }

  private tone(out: AudioNode, at: number, from: number, to: number, gain: number, decay: number, type: OscillatorType = 'sine') {
    const ctx = this.ctx!;
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(from, at);
    o.frequency.exponentialRampToValueAtTime(to, at + decay * 0.5);
    const g = ctx.createGain();
    g.gain.setValueAtTime(gain, at);
    g.gain.exponentialRampToValueAtTime(0.0008, at + decay);
    o.connect(g).connect(out);
    o.start(at);
    o.stop(at + decay + 0.02);
  }

  /** One of the things in a shop. */
  private make(sound: StopSound, out: AudioNode, t: number, loud: number, up = 1) {
    // No two alike, or a loop grates: a little louder or softer, and the knocks a little higher or lower. Notes stay in tune. The Constant never varies.
    const by = (range: number) => (MACHINE.has(sound) ? 1 : 1 + (Math.random() - 0.5) * range);
    const [strength, pitch, bend] = [loud * by(0.24), by(0.16) * up, by(0.012) * up];
    for (const part of THINGS[sound])
      if (part[0] === 'noise') this.burst(out, t + part[1], part[2] * pitch, part[3], part[4] * strength, part[5]);
      else this.tone(out, t + part[1], part[2] * bend, part[3] * bend, part[4] * strength, part[5], part[6]);
  }

  private ready() {
    return this.ctx?.state === 'running' ? this.ctx.currentTime : null;
  }
  /** Your own drums out on the street, right now. */
  strike(drum: InstrumentKind, pad: 'low' | 'high') {
    // Through wireless headphones it would come as an echo.
    if (this.wireless === null && this.ready() !== null) this.yours.hit(drum, pad);
  }
  /** Get those drums' recordings ready. */
  tune(drum: InstrumentKind) {
    if (this.ctx) void this.yours.load(drum);
  }
  /** One step, on `ground` that is hard (pavement, road, courts) or soft (grass, sand). */
  footstep(ground: 'hard' | 'soft' = 'hard') {
    const t = this.ready();
    if (t === null) return;
    // Under the radio, but there. No two steps alike: another take, a little louder or softer, a slightly bigger or smaller foot.
    const loud = 0.85 + Math.random() * 0.3;
    if (this.foley?.play(ground === 'soft' ? 'step-soft' : 'step-hard', t, (ground === 'soft' ? 0.2 : 0.17) * loud, 0.94 + Math.random() * 0.12)) return;
    // Until the recordings are in.
    this.burst(this.master, t, 380 * (0.9 + Math.random() * 0.2), 0.9, 0.45 * loud, 0.06);
  }
  tap() {
    const t = this.ready();
    if (t !== null) this.tone(this.master, t, 620, 880, 0.12, 0.1, 'triangle');
  }
  /** Static between two stations. */
  static() {
    const t = this.ready();
    if (t !== null) for (let i = 0; i < 3; i++) this.burst(this.master, t + i * 0.05, 1500 + i * 600, 0.6, 0.1, 0.09);
  }
  /** A basketball meeting the ground; `force` 0..1. */
  bounce(force: number) {
    const t = this.ready();
    if (t === null) return;
    this.tone(this.master, t, 190, 85, 0.14, 0.32 * force, 'sine');
    // The slap of the skin: a phone speaker can't play the thump.
    this.burst(this.master, t, 750, 0.9, 0.2 * force, 0.05);
  }
  /** `birds` pigeons going up together, each a moment after the last, as a startled flock does. */
  flutter(birds = 1, where: Heard = {}) {
    const t = this.ready();
    if (t === null || birds < 1) return;
    let wait = 0;
    for (let i = 0; i < Math.min(birds, 6); i++) {
      this.wing('up', t + wait, where, 0.55 / Math.sqrt(Math.min(birds, 6)));
      wait += 0.03 + Math.random() * 0.09;
    }
  }
  /** One pigeon coming back down. */
  settle(where: Heard = {}) {
    const t = this.ready();
    if (t !== null) this.wing('down', t, where, 0.32);
  }
  /** One more take, `way` or whichever is shortest; false once all are made. A take is a few milliseconds of work, so they come one at a time. */
  private makeTake(way?: 'up' | 'down') {
    const ctx = this.ctx;
    if (!ctx) return false;
    const w = (this.wings ??= { up: [], down: [] });
    const which = way ?? (w.up.length <= w.down.length ? 'up' : 'down');
    const takes = w[which];
    // The shortest is full, so both are.
    if (takes.length >= TAKES) return false;
    const x = (which === 'up' ? takeoff : landing)(ctx.sampleRate, takes.length);
    const b = ctx.createBuffer(1, x.length, ctx.sampleRate);
    b.getChannelData(0).set(x);
    takes.push(b);
    return true;
  }
  private makeWings() {
    if (this.makeTake()) window.setTimeout(() => this.makeWings(), 60);
  }
  private wing(way: 'up' | 'down', at: number, { pan = 0, near = 1 }: Heard, loud: number) {
    const ctx = this.ctx!;
    if (!this.wings?.[way].length) this.makeTake(way);
    const takes = this.wings![way];
    const src = ctx.createBufferSource();
    src.buffer = takes[this.wingTake++ % takes.length]!;
    // A bigger bird or a smaller one.
    src.playbackRate.value = 0.9 + Math.random() * 0.2;
    const g = ctx.createGain();
    // Quieter further off.
    g.gain.value = loud * Math.max(0, Math.min(1, near));
    let out: AudioNode = g;
    if (ctx.createStereoPanner) {
      const p = ctx.createStereoPanner();
      p.pan.value = Math.max(-1, Math.min(1, pan));
      g.connect(p);
      out = p;
    }
    out.connect(this.master);
    src.connect(g);
    src.start(at);
  }
}
