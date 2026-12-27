/**
 * Timing check. Usage:
 *   pnpm dev   (in another shell)
 *   pnpm timing-check [url] [lesson]
 * Renders the first full-speed round of every lesson in the curriculum, somebody playing it back included, and measures the sound itself:
 * every click and teacher's note is on the beat, playing doesn't turn the metronome down, the metronome is heard over the drums and the band
 * (the count-off included, which the band plays through),
 * your own drum sounds at once, and nothing crackles. Takes about half a minute.
 */
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const url = process.argv[2] ?? 'http://localhost:5173';
const only = process.argv[3] ?? '';
const root = `/@fs${fileURLToPath(new URL('..', import.meta.url))}`;
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined, args: ['--no-sandbox'] });

interface Found { id: string; /** Furthest a click or a note is from its beat, ms. */ off: number; /** How much your playing turns the click down, dB. */ duck: number; /** The click against all else while you play, dB: usually, and at its worst. */ over: number; worst: number; /** Your drum, ms after the tap. */ tap: number; peak: number }
/** In the page, as text: tsx rewrites functions into something a page doesn't have. */
const measure = (part: number, parts: number) => `(async () => {
  const B = await import('${root}packages/battle/src/index.ts');
  const S = await import('${root}packages/battle/src/samples.ts');
  const Band = await import('${root}packages/battle/src/band.ts');
  const read = async (f) => (await fetch('${root}assets/data/' + f + '.json')).json();
  const curriculum = await read('rudiments/curriculum');
  const patterns = [...(await read('rudiments/pas-40')), ...(await read('rudiments/grooves'))];
  const backings = await read('rudiments/backing');
  const RATE = 48000;
  const LATE = 0.006; // the compressor's, the same for everything but your own drum
  const db = (v) => 20 * Math.log10(v + 1e-9);
  // Where a wood block lives, and a phone's speaker too.
  const middle = async (x) => {
    const c = new OfflineAudioContext(1, x.length, RATE);
    const s = c.createBufferSource();
    s.buffer = c.createBuffer(1, x.length, RATE);
    s.buffer.copyToChannel(x, 0);
    const [low, high] = [c.createBiquadFilter(), c.createBiquadFilter()];
    low.type = 'highpass'; low.frequency.value = 900; high.type = 'lowpass'; high.frequency.value = 2200;
    s.connect(low).connect(high).connect(c.destination);
    s.start();
    return (await c.startRendering()).getChannelData(0);
  };
  const kits = {};
  for (const { characterId } of curriculum.courses) kits[characterId] = (await read('characters/' + characterId)).instrument.kind;
  const todo = curriculum.courses.flatMap((course) => course.lessons.map((l) => ({ ...patterns.find((p) => p.id === l.pattern), ...l, id: l.pattern, pattern: patterns.find((p) => p.id === l.pattern).pattern, teacher: course.characterId })));
  const found = [];
  for (const lesson of todo.filter((l, i) => i % ${parts} === ${part} && l.id.includes('${only}'))) {
    const plan = B.planBattle([lesson], curriculum.tiers[lesson.tier]);
    const track = B.battleTrack(plan, [backings.find((b) => b.id === lesson.song)]);
    const r = plan.rounds[1];
    const theirs = kits[lesson.teacher];
    const mine = lesson.teacher === '00-busker' ? 'bucket-stack' : 'snare';
    const render = async (from, to, keep, play) => {
      const c = new OfflineAudioContext(1, Math.ceil((to - from + 0.4) * RATE), RATE);
      await Promise.all([S.loadHits(c, theirs), S.loadHits(c, mine), Band.loadBand(c, B.playersOf(track))]);
      const mix = B.createMix(c);
      for (const q of B.cuesBetween(track, from + 0.05, to)) {
        if (!keep(q)) continue;
        const at = q.at - from;
        if ('pad' in q) mix.hit(theirs, q.pad, at, q.loudness);
        else if ('voice' in q) mix.note(q.voice, q.midi, at, q.length);
        else mix.click(at, q.click !== 'beat');
      }
      const rendering = [];
      if (play) for (const n of r.notes) if (!n.grace) {
        // A tap plays now, so stop the clock there.
        const at = Math.round(((n.time + r.reply - from) * RATE) / 128) * 128 / RATE;
        if (rendering.includes(at)) continue;
        rendering.push(at);
        const both = r.notes.filter((m) => !m.grace && Math.abs(m.time - n.time) < 1e-6);
        c.suspend(at).then(() => { for (const m of both) mix.tap(mine, m.pad); c.resume(); });
      }
      return (await c.startRendering()).getChannelData(0);
    };
    const onset = (x, from, at) => {
      const i = Math.round((at - from) * RATE);
      let peak = 0;
      for (let k = i; k < i + 1440; k++) peak = Math.max(peak, Math.abs(x[k] || 0));
      for (let k = i - 960; k < i + 1440; k++) if (Math.abs(x[k] || 0) > peak * 0.1) return ((k - i) / RATE) * 1000;
      return 99;
    };
    // The grid: their turn and yours, click and drums each on their own.
    const from = r.call - 0.05;
    const clicks = await render(from, r.end, (q) => 'click' in q, false);
    const drums = await render(from, r.end, (q) => 'pad' in q, false);
    const cues = B.cuesBetween(track, from + 0.05, r.end - 1e-6);
    let off = 0;
    for (const q of cues) {
      if ('click' in q) off = Math.max(off, Math.abs(onset(clicks, from, q.at) - LATE * 1000));
      // Notes that ring into each other hide the next one's start: only look where there is room.
      else if ('pad' in q && !cues.some((o) => 'pad' in o && o !== q && q.at - o.at < 0.3 && o.at - q.at < 0.04 && Math.abs(o.at - q.at) > 1e-6)) {
        let d = Math.abs(onset(drums, from, q.at) - LATE * 1000);
        // A loud low bucket can still ring past 0.3 s and hide a soft hit's start: then hear that hit on its own.
        if (d > 1) d = Math.abs(onset(await render(from, r.end, (x) => 'pad' in x && Math.abs(x.at - q.at) < 1e-6, false), from, q.at) - LATE * 1000);
        off = Math.max(off, d);
      }
    }
    // Your turn. The click is what is left of the full sound without the sound without it.
    const start = r.ready - 0.05;
    const click = (q) => 'click' in q;
    const all = () => true;
    const none = (q) => !click(q);
    const odd = (pad) => r.notes.filter((n) => !n.grace && n.pad === pad).length % 2;
    const [played, unclicked] = [await render(start, r.end, all, true), await render(start, r.end, none, true)];
    const [quiet, silent] = [await render(start, r.end, all, false), await render(start, r.end, none, false)];
    const minus = (a, b) => middle(a.map((v, i) => v - b[i]));
    const [heard, rest, alone] = [await minus(played, unclicked), await middle(unclicked), await minus(quiet, silent)];
    const level = (x, at) => {
      const i = Math.round((at - start + LATE) * RATE);
      let sum = 0;
      for (let k = i; k < i + 960; k++) sum += (x[k] || 0) ** 2;
      return db(Math.sqrt(sum / 960));
    };
    // The count-off too: the band plays on under it now, and the four counts still have to come through.
    const beats = Array.from({ length: Math.round((r.end - r.ready) / r.beat) }, (_, i) => r.ready + i * r.beat);
    const sorted = (f) => beats.map(f).sort((a, b) => a - b);
    const over = sorted((t) => level(heard, t) - level(rest, t));
    const first = r.notes.find((n) => !n.grace);
    const mineOnly = await render(start, r.end, () => false, true);
    let peak = 0;
    for (const v of played) peak = Math.max(peak, Math.abs(v));
    const landed = Math.round(((first.time + r.reply - start) * RATE) / 128) * 128 / RATE + start;
    found.push({ id: lesson.id, off, duck: -sorted((t) => level(heard, t) - level(alone, t))[0], over: over[over.length >> 1], worst: over[0], tap: onset(mineOnly, start, landed), peak });
  }
  return found;
})()`;
const PARTS = 3;
const results = await Promise.all(
  Array.from({ length: PARTS }, async (_, i) => {
    const page = await browser.newPage();
    // Only the game's address: the game itself would keep the machine busy.
    await page.route('**/blank', (r) => r.fulfill({ contentType: 'text/html', body: '<!doctype html>' }));
    await page.goto(`${url}/blank`);
    return (await page.evaluate(measure(i, PARTS))) as Found[];
  }),
);
await browser.close();
const bad: string[] = [];
for (const f of results.flat()) {
  const wrong = [f.off > 1 && 'off the beat', f.duck > 1.5 && 'the metronome is turned down', f.over < -3 && 'the metronome is usually buried', f.worst < -9 && 'a beat of the metronome is lost', f.tap > 2 && 'your drum is slow', f.peak > 1 && 'crackles'].filter(Boolean);
  console.log(`${wrong.length ? 'FAIL' : 'ok  '} ${f.id.padEnd(26)} off ${f.off.toFixed(1)} ms, metronome ${f.over.toFixed(0)} dB over the rest (worst ${f.worst.toFixed(0)}), turned down ${f.duck.toFixed(1)} dB, your drum after ${f.tap.toFixed(1)} ms, peak ${f.peak.toFixed(2)}${wrong.length ? `: ${wrong.join(', ')}` : ''}`);
  if (wrong.length) bad.push(f.id);
}
if (bad.length || !results.flat().length) {
  console.error(`TIMING CHECK FAILED: ${bad.join(', ') || 'no lesson by that name'}`);
  process.exit(1);
}
console.log(`TIMING CHECK PASSED: ${results.flat().length} lessons`);
