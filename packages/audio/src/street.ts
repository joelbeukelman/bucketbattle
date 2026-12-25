import { createKit, type DrumKit } from '@bb/battle';
import type { InstrumentKind, StopSound } from '@bb/schema';
import { hitsBetween, type Groove } from './groove';
import { Radio } from './radio';

const LOOKAHEAD = 0.12;

/** One bar that goes round: what sounds on each step, on the same clock as everything else. */
export interface Loop {
  /** Seconds a step. */
  step: number;
  sounds: readonly (StopSound | null)[];
}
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
  private radio: Radio | null = null;
  private songs: readonly string[] = [];
  private radioHeld = false;
  muted = false;
  private paused = false;

  /** Who is playing nearby; null = nobody. */
  setBand(groove: Groove | null, drum: InstrumentKind = 'bucket-stack') {
    this.playing = groove && { groove, drum };
    if (groove && this.ctx) void this.drums.load(drum);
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

  now(): number {
    return this.ctx && this.ctx.state === 'running' ? this.ctx.currentTime + this.offset : performance.now() / 1000;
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
    if (this.playing) void this.drums.load(this.playing.drum);
    this.noise = ctx.createBuffer(1, ctx.sampleRate * 0.5, ctx.sampleRate);
    const d = this.noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    this.radio = new Radio(ctx, this.master);
    this.duck();
    this.radio.hold(this.radioHeld || this.paused);
    this.radio.tune(this.songs);
    this.scheduledTo = this.now();
    this.timer = window.setInterval(() => this.pump(), 30);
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
  /** One of its sounds, now. */
  thing(sound: StopSound) {
    const t = this.ready();
    if (t !== null) this.make(sound, this.master, t, 1);
  }
  private duck() {
    this.radio?.duck(Math.max(this.level, this.loopLevel));
  }

  private pump() {
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running') return;
    const now = this.now();
    // After a suspend, skip what was missed instead of playing it all at once.
    const from = Math.max(this.scheduledTo, now);
    const to = now + LOOKAHEAD;
    if (to <= from) return;
    if (this.level > 0.01 && this.playing) for (const { time, hit } of hitsBetween(this.playing.groove, from, to)) this.drums.hit(this.playing.drum, hit.pad, Math.max(ctx.currentTime, time - this.offset), hit.loudness);
    if (this.loop && this.loopLevel > 0.01)
      for (let n = Math.ceil(from / this.loop.step - 1e-6); n * this.loop.step < to; n++) {
        const sound = this.loop.sounds[n % this.loop.sounds.length];
        // The first beat of the bar leans a little.
        if (sound) this.make(sound, this.loopGain, Math.max(ctx.currentTime, n * this.loop.step - this.offset), n % this.loop.sounds.length ? 0.85 : 1);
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

  /** The things in a shop. Each has a knock a phone speaker can play, not only a low thump. */
  private make(sound: StopSound, out: AudioNode, t: number, loud: number) {
    const g = (v: number) => v * loud;
    switch (sound) {
      case 'knock':
        this.tone(out, t, 230, 130, g(0.5), 0.13);
        return this.burst(out, t, 900, 1.4, g(0.45), 0.05);
      case 'fridge':
        this.tone(out, t, 150, 62, g(0.7), 0.26);
        this.burst(out, t, 420, 0.8, g(0.6), 0.1);
        return this.burst(out, t + 0.03, 1700, 2, g(0.14), 0.07);
      case 'register':
        this.burst(out, t, 2600, 1.2, g(0.3), 0.05);
        this.tone(out, t + 0.045, 2093, 2090, g(0.16), 0.42, 'triangle');
        return this.tone(out, t + 0.045, 3136, 3130, g(0.1), 0.34, 'triangle');
      case 'can':
        this.tone(out, t, 1250, 1020, g(0.24), 0.09, 'triangle');
        return this.burst(out, t, 3400, 3, g(0.36), 0.04);
      case 'bell':
        this.tone(out, t, 1568, 1566, g(0.26), 0.7);
        this.tone(out, t, 4220, 4210, g(0.07), 0.4);
        return this.burst(out, t, 5200, 2, g(0.1), 0.02);
      case 'slicer':
        this.burst(out, t, 5200, 0.9, g(0.3), 0.16);
        return this.burst(out, t + 0.02, 2900, 5, g(0.34), 0.2);
      case 'bag':
        for (const [at, f, v] of [[0, 1500, 0.4], [0.028, 2600, 0.3], [0.06, 1900, 0.34], [0.1, 3000, 0.16]] as const) this.burst(out, t + at, f, 0.8, g(v), 0.05);
    }
  }

  private ready() {
    return this.ctx?.state === 'running' ? this.ctx.currentTime : null;
  }
  /** Your own drums out on the street, right now. */
  strike(drum: InstrumentKind, pad: 'low' | 'high') {
    if (this.ready() !== null) this.yours.hit(drum, pad);
  }
  /** Get those drums' recordings ready. */
  tune(drum: InstrumentKind) {
    if (this.ctx) void this.yours.load(drum);
  }
  footstep() {
    const t = this.ready();
    // Under the radio, but there. No two steps alike.
    if (t !== null) this.burst(this.master, t, 380 * (0.9 + Math.random() * 0.2), 0.9, 0.45 * (0.85 + Math.random() * 0.3), 0.06);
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
  flutter() {
    const t = this.ready();
    if (t !== null) for (let i = 0; i < 7; i++) this.burst(this.master, t + i * 0.055, 950, 1.1, 0.3 * (1 - i / 9), 0.045);
  }
}
