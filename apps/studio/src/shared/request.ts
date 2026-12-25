const REPO = 'joelbeukelman/bucketbattle';
/** Long links get cut off or refused on the way. */
const LONGEST = 7000;

/** Where each kind of document is kept, for whoever makes the change. */
const FILES: Record<string, string> = {
  characters: 'assets/data/characters',
  worlds: 'assets/data/worlds',
  environments: 'assets/data/environments',
  lessons: 'assets/data/rudiments (the pattern is in grooves.json or pas-40.json, the tempo in curriculum.json)',
  sticks: 'assets/data/sticks.json',
  stops: 'assets/data/stops.json',
};

export interface Edit {
  kind: string;
  id: string;
  from: object;
  to: object;
}

const isObject = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);

/** What differs, one line per value: `body.height: 1.6 -> 1.7`. Lists that grew or shrank are given whole. */
export function changes(from: unknown, to: unknown, path = ''): string[] {
  if (JSON.stringify(from) === JSON.stringify(to)) return [];
  const at = (k: string | number) => (path ? `${path}.${k}` : `${k}`);
  if (isObject(from) && isObject(to)) return [...new Set([...Object.keys(from), ...Object.keys(to)])].flatMap((k) => changes(from[k], to[k], at(k)));
  if (Array.isArray(from) && Array.isArray(to) && from.length === to.length) return from.flatMap((v, i) => changes(v, to[i], at(i)));
  const show = (v: unknown) => (v === undefined ? 'not set' : JSON.stringify(v));
  return [`${path}: ${show(from)} -> ${show(to)}`];
}

const RULES = `Change only these values and keep each file's formatting. Run pnpm test and pnpm typecheck. If a check refuses a value, tell me instead of changing it. Then push a branch and open a pull request. Don't merge it.`;

export const editsPrompt = (edits: Edit[]) =>
  `Put my edits from the Bucket Battle studio into the repo as a pull request.\n\n${edits
    .map((e) => `"${e.id}" in ${FILES[e.kind]}:\n${changes(e.from, e.to).map((c) => `- ${c}`).join('\n')}`)
    .join('\n\n')}\n\n${RULES}`;

export const newPairPrompt = (pair: object) => `Add this new pair of drumsticks from the Bucket Battle studio to the end of ${FILES.sticks}, as a draft, in a pull request.\n\n${JSON.stringify(pair)}\n\n${RULES}`;

/** Claude Code on the web with the repo picked and the prompt filled in; nothing starts until it is sent there. */
export function requestLink(prompt: string): { href: string; fits: boolean } {
  const base = `https://claude.ai/code?repositories=${encodeURIComponent(REPO)}`;
  const href = `${base}&prompt=${encodeURIComponent(prompt)}`;
  return href.length <= LONGEST ? { href, fits: true } : { href: base, fits: false };
}
