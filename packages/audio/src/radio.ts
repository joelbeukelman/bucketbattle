const VOLUME = 0.42;
/** What is left of the radio right next to somebody playing. */
const UNDER_BAND = 0.12;

/** How loud the radio is while a musician is heard at `band` (0..1): their drums always win. */
export const radioLevel = (band: number) => VOLUME * (1 - (1 - UNDER_BAND) * Math.min(1, Math.max(0, band)));

/**
 * Plays a station's songs in turn. They stream from a media element, not a decoded buffer: a minute of
 * decoded stereo is over 20 MB. Nothing here is on the beat, so the audio clock (ADR-0006) isn't involved.
 */
export class Radio {
  private el = new Audio();
  private gain: GainNode;
  private track = 0;
  /** Songs in a row that wouldn't load; a station where none do goes quiet instead of spinning. */
  private failed = 0;
  private songs: readonly string[] = [];
  private held = false;

  constructor(
    private ctx: AudioContext,
    out: AudioNode,
  ) {
    this.gain = ctx.createGain();
    this.gain.gain.value = radioLevel(0);
    ctx.createMediaElementSource(this.el).connect(this.gain).connect(out);
    this.el.onplaying = () => void (this.failed = 0);
    this.el.onended = () => this.next();
    this.el.onerror = () => {
      if (this.songs.length && ++this.failed < this.songs.length) this.next();
    };
  }

  /** Tune in; no songs is off. */
  tune(songs: readonly string[]) {
    this.songs = songs;
    this.track = -1;
    this.failed = 0;
    this.el.pause();
    if (songs.length) this.next();
  }

  /** Silence it without losing the place in the song. */
  hold(on: boolean) {
    this.held = on;
    this.resume();
  }

  duck(band: number) {
    this.gain.gain.setTargetAtTime(radioLevel(band), this.ctx.currentTime, 0.25);
  }

  /** Play if it should be playing. Browsers refuse until there has been a gesture, so every gesture calls this again. */
  resume() {
    if (this.held || document.hidden || !this.songs.length) this.el.pause();
    else if (this.el.paused && this.failed < this.songs.length) this.el.play().catch(() => {});
  }

  close() {
    this.el.onerror = this.el.onended = null;
    this.el.pause();
    this.el.removeAttribute('src');
    this.el.load();
  }

  private next() {
    this.track = (this.track + 1) % this.songs.length;
    this.el.src = this.songs[this.track]!;
    this.resume();
  }
}
