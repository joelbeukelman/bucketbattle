/**
 * For checks that play as someone who hears late (`page.addInitScript(ears)`), by the sound card's own clock and not the game's.
 * Every drum is a recording and the metronome is a tone of its own pitch. So this sees what is played, and when.
 */
export const ears = () => {
  const w = window as any;
  w.__tones = new Map<BaseAudioContext, number[]>();
  w.__played = 0;
  const pitch = AudioParam.prototype.setValueAtTime;
  AudioParam.prototype.setValueAtTime = function (value, at) {
    (this as any).__from ??= value;
    return pitch.call(this, value, at);
  };
  const tone = OscillatorNode.prototype.start;
  OscillatorNode.prototype.start = function (at = 0) {
    if ([1700, 1250].includes((this.frequency as any).__from)) w.__tones.set(this.context, [...(w.__tones.get(this.context) ?? []), at]);
    tone.call(this, at);
  };
  const buffer = AudioBufferSourceNode.prototype.start;
  AudioBufferSourceNode.prototype.start = function (...args: any[]) {
    w.__played++;
    (buffer as any).apply(this, args);
  };
  /** The metronome that is on now. */
  w.__metronome = () => [...w.__tones].reverse().find(([ctx, at]: any) => ctx.state === 'running' && at.length >= 4);
  /** Presses at `at` seconds on that sound card's clock. Returns by a promise how many sounds it made. A real touch carries the time it happened; so do these. */
  w.__press = (ctx: AudioContext, at: number, spot: () => { el: Element; x: number; y: number } | null) =>
    new Promise<number>((done) => {
      const wait = (at - ctx.currentTime) * 1000;
      const stamp = performance.now() + wait;
      setTimeout(() => {
        const to = spot();
        if (!to) return done(0);
        const tap = new PointerEvent('pointerdown', { clientX: to.x, clientY: to.y, bubbles: true, pointerType: 'touch' });
        Object.defineProperty(tap, 'timeStamp', { value: stamp });
        const before = w.__played;
        to.el.dispatchEvent(tap);
        done(w.__played - before);
      }, wait);
    });
};
