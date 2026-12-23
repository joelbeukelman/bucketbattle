/**
 * Lesson check. Usage:
 *   pnpm studio   (in another shell)
 *   pnpm lesson-check [url]
 * Opens the lesson directory, plays a strip, then plays back lessons with triplets, flams and both hands by key press,
 * edits one, asks a stand-in for Claude, and saves nothing. Run it on its own: a busy machine presses the keys late.
 */
import { chromium, type Page } from 'playwright';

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
  page.on('request', (r) => r.resourceType() === 'fetch' && /\/(bass|keys|pick|guitar|chug)-\d+.*\.flac/.test(r.url()) && fetched.add(r.url()));
  await page.getByRole('button', { name: 'Play Swing', exact: true }).click();
  const at = () => page.locator('.strip .head').evaluate((e) => parseFloat((e as HTMLElement).style.left));
  await page.waitForTimeout(900);
  const a = await at();
  await page.waitForTimeout(700);
  check((await at()) > a, 'the playhead moves along the strip');
  await page.getByRole('button', { name: 'Play Shuffle', exact: true }).click();
  check((await page.locator('.strip .head').count()) === 1, 'starting one lesson stops the other');
  check(fetched.size === 0, 'a lesson without a backing doesn’t fetch one');
  await page.getByRole('button', { name: 'Play Single Paradiddle', exact: true }).click();
  await page.waitForTimeout(800);
  check(fetched.size === 8, 'a lesson with a backing fetches its eight recorded notes');
  await page.getByRole('button', { name: 'Play Gallop', exact: true }).click();
  await page.waitForTimeout(800);
  check(fetched.size === 17, 'another band fetches only its own nine');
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

await Promise.all([directory(), edit(), ask(), playBack('three-over-two', 0), playBack('flam', 0), playBack('shuffle', 0.05)]);
await browser.close();
if (errors.length) {
  console.error(errors.join('\n'));
  process.exit(1);
}
console.log('Lessons work.');
