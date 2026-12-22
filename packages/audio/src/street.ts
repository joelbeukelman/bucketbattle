import { hitsBetween, type Groove, type Voice } from './groove';

const LOOKAHEAD = 0.12;

/**
 * Street sound, all synthesised (no audio files). The groove is scheduled on the audio clock and
 * `now()` returns that same clock, so animation follows the sound, not the other way round.
 * Before the first user gesture (browser rule) `now()` runs on the page clock.
 */
export class StreetAudio {
  private ctx: AudioContext | null = null;
  private master!: GainNode;
  private band!: GainNode;
  private noise!: AudioBuffer;
  private timer = 0;
  private scheduledTo = 0;
  /** ctx time + offset = groove time, chosen so the beat doesn't jump when audio starts. */
  private offset = 0;
  private level = 0;
  muted = false;

  constructor(private groove: Groove) {}

  now(): number {
    return this.ctx && this.ctx.state === 'running' ? this.ctx.currentTime + this.offset : performance.now() / 1000;
  }

  /** Call from a user gesture. Safe to call repeatedly. */
  unlock() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended' && !document.hidden) void this.ctx.resume();
      return;
    }
    const pageNow = performance.now() / 1000;
    const ctx = (this.ctx = new AudioContext({ latencyHint: 'interactive' }));
    this.offset = pageNow - ctx.currentTime;
    this.master = ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 0.8;
    const limiter = ctx.createDynamicsCompressor();
    this.master.connect(limiter).connect(ctx.destination);
    this.band = ctx.createGain();
    this.band.gain.value = this.level;
    this.band.connect(this.master);
    this.noise = ctx.createBuffer(1, ctx.sampleRate * 0.5, ctx.sampleRate);
    const d = this.noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    this.scheduledTo = this.now();
    this.timer = window.setInterval(() => this.pump(), 30);
    document.addEventListener('visibilitychange', this.onVisibility);
  }

  private onVisibility = () => {
    if (document.hidden) void this.ctx?.suspend();
    else void this.ctx?.resume();
  };

  dispose() {
    clearInterval(this.timer);
    document.removeEventListener('visibilitychange', this.onVisibility);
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
    if (this.ctx) this.band.gain.setTargetAtTime(v, this.ctx.currentTime, 0.08);
  }

  private pump() {
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running') return;
    const now = this.now();
    // After a suspend, skip what was missed instead of playing it all at once.
    const from = Math.max(this.scheduledTo, now);
    const to = now + LOOKAHEAD;
    if (to <= from) return;
    if (this.level > 0.01) for (const { time, hit } of hitsBetween(this.groove, from, to)) this.bucket(hit.voice, Math.max(ctx.currentTime, time - this.offset), hit.accent ? 1 : 0.6);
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

  private bucket(voice: Voice, at: number, vel: number) {
    if (voice === 'low') {
      this.tone(this.band, at, 190, 82, 0.9 * vel, 0.2);
      this.burst(this.band, at, 700, 1.2, 0.5 * vel, 0.05);
    } else if (voice === 'tap') {
      this.tone(this.band, at, 430, 330, 0.35 * vel, 0.09, 'triangle');
      this.burst(this.band, at, 2100, 1.6, 0.8 * vel, 0.06);
    } else {
      this.tone(this.band, at, 1480, 1440, 0.22 * vel, 0.3, 'triangle');
      this.tone(this.band, at, 2310, 2290, 0.12 * vel, 0.22);
    }
  }

  private ready() {
    return this.ctx?.state === 'running' ? this.ctx.currentTime : null;
  }
  footstep() {
    const t = this.ready();
    if (t !== null) this.burst(this.master, t, 380, 0.9, 0.12, 0.06);
  }
  tap() {
    const t = this.ready();
    if (t !== null) this.tone(this.master, t, 620, 880, 0.12, 0.1, 'triangle');
  }
  flutter() {
    const t = this.ready();
    if (t !== null) for (let i = 0; i < 7; i++) this.burst(this.master, t + i * 0.055, 950, 1.1, 0.11 * (1 - i / 9), 0.045);
  }
  /** A short fill, on the beat grid of "now": the musician answers a challenge. */
  fill() {
    const t = this.ready();
    if (t !== null) [0, 0.07, 0.14, 0.21, 0.32].forEach((d, i) => this.bucket(i === 4 ? 'low' : 'tap', t + d, 0.7 + i * 0.08));
  }
}
