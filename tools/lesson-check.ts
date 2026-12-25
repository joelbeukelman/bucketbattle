/**
 * Lesson check. Usage:
 *   pnpm studio   (in another shell)
 *   pnpm lesson-check [url] [headphones]
 * Opens the lesson directory, plays a strip, then plays back lessons with triplets, flams and both hands by key press,
 * sets up wireless headphones and plays as someone who hears 0.28 s late, edits one, asks a stand-in for Claude, and saves nothing. Run it on its own: a busy machine presses the keys late.
 */
import { chromium, type Page } from 'playwright';
import { ears } from './ears';

const url = process.argv[2] ?? 'http://localhost:5174';
const errors: string[] = [];
const check = (ok: unknown, what: string) => void (console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`), ok || errors.push(what));
const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });

async function open(hash: string): Promise<Page> {
  const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
  page.setDefaultTimeout(30000);
  page.on('pageerror', (e) => errors.push(`${hash}: ${e.message}`));
  page.on('console', (m) => m.type() === 'error' && errors.push(`${hash}: ${m.text()}`));
  await page.goto(`${url}/#${hash}`);
  return page;
}

async function directory() {
  const page = await open('lessons');
  await page.waitForSelector('.course');
  check((await page.locator('.course').count()) === 7, 'seven courses');
  check((await page.locator('.course li').count()) === 38, '38 lessons');
  const fetched = new Set<string>();
  page.on('request', (r) => r.resourceType() === 'fetch' && /\/(bass|keys|dust|electric)-\d+.*\.flac/.test(r.url()) && fetched.add(r.url()));
  await page.getByRole('button', { name: 'Play Gallop', exact: true }).click();
  const at = () => page.locator('.strip .head').evaluate((e) => parseFloat((e as HTMLElement).style.left));
  await page.waitForTimeout(900);
  const a = await at();
  await page.waitForTimeout(700);
  check((await at()) > a, 'the playhead moves along the strip');
  await page.getByRole('button', { name: 'Play Herta', exact: true }).click();
  check((await page.locator('.strip .head').count()) === 1, 'starting one lesson stops the other');
  check(fetched.size === 0, 'nobody fetches the players before their lesson');
  await page.getByRole('button', { name: 'Play Single Paradiddle', exact: true }).click();
  await page.waitForTimeout(800);
  check(fetched.size === 8, 'a lesson with a backing fetches its eight recorded notes');
  await page.getByRole('button', { name: 'Play The And', exact: true }).click();
  await page.waitForTimeout(800);
  check(fetched.size === 14, 'another band fetches only its own six');
  await page.getByRole('button', { name: 'By tier' }).click();
  check((await page.locator('.course').count()) === 6, 'six tiers');
}

/** Presses the keys on time (or `late` seconds after), flams with both thumbs at once. */
async function playBack(id: string, late: number) {
  const page = await open(`lessons-${id}`);
  await page.getByRole('button', { name: 'Play it back' }).click();
  await page.evaluate(
    (lag) =>
      new Promise<void>((done) => {
        const w = window as any;
        const { plan } = w.__bbLesson;
        const due = plan.rounds.flatMap((r: any) => r.notes.map((n: any) => ({ key: n.pad === 'low' ? 'f' : 'j', at: r.reply + n.time + (n.grace ? 0.03 : 0) + lag }))).sort((a: any, b: any) => a.at - b.at);
        // No named functions in here: tsx rewrites them into something the page doesn't have.
        const timer = setInterval(() => {
          const t = w.__bbLesson.time ?? -1;
          while (due[0] && due[0].at <= t) window.dispatchEvent(new KeyboardEvent('keydown', { key: due.shift().key }));
          if (due.length) return;
          clearInterval(timer);
          done();
        }, 4);
      }),
    late,
  );
  await page.getByText(/^(Passed|Not yet)/).waitFor();
  const said = await page.locator('.lesson-say p').innerText();
  check(Number(/(\d+)%/.exec(said)![1]) >= (late ? 60 : 90), `${id}${late ? ' played late' : ''}: ${said}`);
  check(/2 of 2 turns/.test(said), 'every turn is scored');
  check(/ (late|early)/.test(said) === !!late, late ? 'says you were late' : 'doesn’t call it early or late');
}

async function edit() {
  const page = await open('lessons-gallop');
  const text = page.getByLabel('As text');
  const before = await text.inputValue();
  await page.getByRole('button', { name: /^Right hand, bar 1, step 2:/ }).click();
  const after = await text.inputValue();
  check(after !== before, `a click edits the pattern: ${before} → ${after}`);
  check(await page.getByText('Unsaved edits, kept').isVisible(), 'the edit is a draft');
  await page.keyboard.press('Control+z');
  check((await text.inputValue()) === before, 'undo brings it back');
  await text.fill('R L zR');
  await text.press('Enter');
  check(await page.getByText(/^Not used:/).isVisible(), 'a pattern that can’t be played is turned down');
}

/** The prompt box, with a stand-in for Claude: first an answer that can't be played, then a good one. */
async function ask() {
  const page = await (await browser.newContext()).newPage();
  page.on('pageerror', (e) => errors.push(`ask: ${e.message}`));
  await page.addInitScript(`{
    const answers = [{ pattern: 'R R R R', stepsPerBeat: 8, bpm: 160, why: 'Faster.' }, { pattern: 'R - R L - L', stepsPerBeat: 3, bpm: 90, why: 'It swings now.' }];
    const sample = Object.assign(() => {}, { limits: async () => ({}), json: async (prompt) => { window.__prompt = prompt; return answers.shift(); } });
    window.claude = { use: async () => sample };
  }`);
  await page.goto(`${url}/#lessons-gallop`);
  const box = page.getByLabel('Change it with a prompt');
  const before = await page.getByLabel('As text').inputValue();
  await box.fill('Make it swing');
  await page.getByRole('button', { name: 'Ask Claude' }).click();
  await page.getByText(/nothing changed/).waitFor();
  check((await page.getByLabel('As text').inputValue()) === before && (await box.inputValue()) === 'Make it swing', 'an answer that can’t be played changes nothing and keeps the prompt');
  await page.getByRole('button', { name: 'Ask Claude' }).click();
  await page.getByText(/It swings now/).waitFor();
  check((await page.getByLabel('As text').inputValue()) === 'R - R L - L', 'a good answer becomes a draft');
  const prompt = await page.evaluate('window.__prompt');
  check(/Make it swing/.test(String(prompt)) && /Deuce, Metal/.test(String(prompt)), 'Claude gets the request, the lesson and the teacher');
}

/** Headphones that are `late` seconds late, set up here: the playhead goes by what you hear, and so does the score. */
async function wireless(late: number) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();
  page.setDefaultTimeout(30000);
  page.on('pageerror', (e) => errors.push(`headphones: ${e.message}`));
  await page.addInitScript(ears);
  await page.goto(`${url}/#lessons-shuffle`);
  await page.getByRole('button', { name: 'Headphones: off' }).click();
  await page.getByRole('button', { name: 'Start' }).click();
  await page.waitForFunction(() => (window as any).__metronome());
  await page.evaluate((late) => {
    const w = window as any;
    const [ctx, clicks] = w.__metronome();
    clicks.slice(2, 12).forEach((at: number, i: number) => w.__press(ctx, at + late + [0.012, -0.02, 0.004, 0.022, -0.015][i % 5]!, () => {
      const el = document.querySelector('.phones-pad');
      return el && { el, x: 0, y: 0 };
    }));
  }, late);
  await page.getByRole('button', { name: 'Turn off' }).waitFor();
  const measured = Number(/([\d.]+) seconds/.exec((await page.locator('.phones p').textContent()) ?? '')?.[1]);
  check(Math.abs(measured - late) <= 0.03, `headphones: measured ${measured} s for ${late} s`);
  await page.getByRole('button', { name: 'Done' }).click();
  check(await page.getByRole('button', { name: 'Headphones: on' }).isVisible(), 'headphones: the button says so');

  await page.getByRole('button', { name: 'Play it back' }).click();
  await page.waitForFunction(() => (window as any).__metronome());
  const { ahead, sounds } = await page.evaluate(async (late) => {
    const w = window as any;
    const { plan } = w.__bbLesson;
    const [ctx, clicks] = w.__metronome();
    // The first click is the first beat. It is queued 6 ms on, to come out together with the band.
    const start = clicks[0] - plan.rounds[0].start;
    const all: Promise<number>[] = [];
    for (const round of plan.rounds)
      for (const note of round.notes)
        if (!note.grace) all.push(w.__press(ctx, start + round.reply + note.time + late, () => ({ el: document.getElementById(`pad-${note.pad}`)!, x: 0, y: 0 })));
    const offs: number[] = [];
    for (let i = 0; i < 20; i++) {
      await new Promise((r) => setTimeout(r, 100));
      await new Promise(requestAnimationFrame);
      offs.push(w.__bbLesson.time - (ctx.currentTime - start - late));
    }
    offs.sort((a, b) => a - b);
    return { ahead: offs[10]!, sounds: await Promise.all(all) };
  }, late);
  check(Math.abs(ahead) < 0.04, `headphones: the playhead is ${Math.round(ahead * 1000)} ms from what you hear`);
  check(!sounds.some(Boolean), `headphones: your own drum is silent (${sounds.length} taps)`);
  await page.getByText(/^(Passed|Not yet)/).waitFor();
  const said = await page.locator('.lesson-say p').innerText();
  check(Number(/(\d+)%/.exec(said)![1]) >= 90 && !/ (late|early)/.test(said), `headphones: ${said}`);
  // With nothing playing there is nothing to be late for.
  const played = await page.evaluate(async () => {
    const w = window as any;
    const before = w.__played;
    document.getElementById('pad-low')!.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
    await new Promise((r) => setTimeout(r, 300));
    return w.__played - before;
  });
  check(played > 0, 'headphones: a drum on its own still sounds');
  // The keys that tap along are not a drum behind the dialog.
  await page.getByRole('button', { name: 'Headphones: on' }).click();
  const quiet = await page.evaluate('window.__played');
  await page.keyboard.press('f');
  check((await page.evaluate('window.__played')) === quiet, 'headphones: no drum behind the dialog');
  await page.getByRole('button', { name: 'Turn off' }).click();
  await page.keyboard.press('Escape');
  await page.reload();
  check(await page.getByRole('button', { name: 'Headphones: off' }).isVisible(), 'headphones: off is remembered');
}

const wanted = process.argv[3];
if (wanted === 'headphones') await wireless(0.28);
else await Promise.all([directory(), edit(), ask(), playBack('three-over-two', 0), playBack('flam', 0), playBack('shuffle', 0.05)]).then(() => wireless(0.28));
await browser.close();
if (errors.length) {
  console.error(errors.join('\n'));
  process.exit(1);
}
console.log('Lessons work.');
