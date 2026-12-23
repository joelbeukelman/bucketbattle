/**
 * Film the cast drumming, to judge the arms in motion (docs/characters/DRUMMING.md).
 * Usage: pnpm drum-film [id…]   (default: every musician)
 * Writes OUT/drumming.mp4 with sound: BARS (5) at full speed, then a slow half bar; and OUT/drumming-strip.jpg, one accent frame by frame.
 * PATTERN, BPM and TURN (degrees) change what they play and the view. STRIP=1 skips the film; SIZE and EVERY set the strip's width per player and seconds per row. Needs ffmpeg.
 */
import { spawn, execFileSync } from 'node:child_process';
import { mkdirSync, readdirSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { studioPage } from './studio-page';

const dir = 'assets/data/characters';
const out = process.env.OUT ?? 'docs/progress/drumming';
const json = (path: string) => JSON.parse(readFileSync(path, 'utf8'));
const ids = process.argv.slice(2);
const defs = readdirSync(dir).filter((f) => f.endsWith('.json')).map((f) => json(`${dir}/${f}`)).filter((d) => (ids.length ? ids.includes(d.id) : d.instrument && d.instrument.kind !== 'none'));
const bpm = Number(process.env.BPM ?? 92);
const pattern = { pattern: process.env.PATTERN ?? '>R L R R >L R L L', stepsPerBeat: 4, bpm };
const FPS = 30;
mkdirSync(out, { recursive: true });
const { browser, page } = await studioPage();
const columns = Math.min(4, defs.length);
const rows = Math.ceil(defs.length / columns);
const open = (width: number, height: number, columns: number, who = defs) =>
  page.evaluate((r) => (window as any).reel(r), { defs: who, env: json('assets/data/environments/city-day.json'), pattern, width, height, columns, turn: (Number(process.env.TURN ?? 25) * Math.PI) / 180 });
const draw = async (t: number) => Buffer.from(((await page.evaluate((t) => (window as any).frame(t), t)) as string).split(',')[1]!, 'base64');
const bar = (4 * 60) / bpm;

if (!process.env.STRIP) {
  await open(columns * 270, rows * 460, columns);
  // [real seconds shown, speed]
  const parts = [[bar * Number(process.env.BARS ?? 5), 1], [bar / 2, 0.25]] as const;
  const names = defs.map((d, i) => `drawtext=text='${d.name.replace(/[^\w ]/g, '')} - ${d.drumming ?? 'street'}':fontsize=20:fontcolor=white:x=${(i % columns) * 270}+(270-text_w)/2:y=${Math.floor(i / columns) * 460 + 14}`).join(',');
  const silent = `${out}/silent.mp4`;
  const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', `${FPS}`, '-c:v', 'mjpeg', '-i', '-', '-vf', names, '-c:v', 'libx264', '-crf', '27', '-pix_fmt', 'yuv420p', silent], { stdio: ['pipe', 'inherit', 'inherit'] });
  const rate = 22050;
  const sound = new Float32Array(Math.ceil(rate * (parts.reduce((n, [s, v]) => n + s / v, 0) + 0.5)));
  let at = 0;
  let from = 0;
  for (const [seconds, speed] of parts) {
    for (let i = 0; i < Math.round((seconds / speed) * FPS); i++) ff.stdin.write(await draw(from + (i / FPS) * speed));
    const hits = (await page.evaluate(([a, b]) => (window as any).hits(a, b), [from, from + seconds] as const)) as { time: number; loudness: number; pad: string }[];
    for (const h of hits)
      for (let i = 0, k = Math.round((at + (h.time - from) / speed) * rate); i < rate * 0.12 && k + i < sound.length; i++) {
        const s = i / rate;
        sound[k + i]! += h.loudness ** 1.5 * 0.5 * (Math.sin(2 * Math.PI * (h.pad === 'low' ? 160 : 230) * s) * Math.exp(-s * 40) + (Math.random() - 0.5) * Math.exp(-s * 60));
      }
    at += seconds / speed;
    from += seconds;
  }
  ff.stdin.end();
  await new Promise((r) => ff.on('close', r));
  const raw = `${out}/sound.raw`;
  writeFileSync(raw, Buffer.from(sound.buffer));
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', silent, '-f', 'f32le', '-ar', `${rate}`, '-ac', '1', '-i', raw, '-c:v', 'copy', '-c:a', 'aac', '-shortest', `${out}/drumming.mp4`]);
  for (const f of [silent, raw]) rmSync(f);
}

// One accent, frame by frame: a column per player.
const every = Number(process.env.EVERY ?? 0.06);
const size = Number(process.env.SIZE ?? 200);
const shots = Math.round(0.6 / every);
await open(defs.length * size, size * 1.25, defs.length);
const step = 60 / bpm / 4;
const strip = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-c:v', 'mjpeg', '-i', '-', '-vf', `tile=1x${shots}`, '-frames:v', '1', '-q:v', '3', `${out}/drumming-strip.jpg`], { stdio: ['pipe', 'inherit', 'inherit'] });
for (let i = 0; i < shots; i++) strip.stdin.write(await draw(bar + step * 8 - 0.46 + i * every));
strip.stdin.end();
await new Promise((r) => strip.on('close', r));
await browser.close();
console.log(`${out}: ${defs.map((d) => d.name).join(', ')}`);
