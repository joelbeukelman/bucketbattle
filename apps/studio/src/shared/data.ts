import { BackingDef, CharacterDef, CurriculumDef, EnvironmentDef, GrooveDef, lessonsOf, MusicianDef, RudimentDef, StickDef, WorldDef } from '@bb/schema';
import backingFile from '../../../../assets/data/rudiments/backing.json';
import curriculumFile from '../../../../assets/data/rudiments/curriculum.json';
import grooveFile from '../../../../assets/data/rudiments/grooves.json';
import stickFile from '../../../../assets/data/sticks.json';
import rudimentFile from '../../../../assets/data/rudiments/pas-40.json';

/**
 * Every data file the studio edits, plus the concept crops, bundled at build time. In dev, changing
 * a JSON file (by hand or by Claude) hot-reloads the studio with it.
 */
const load = <T extends { id: string }>(files: Record<string, unknown>, parse: (raw: unknown) => T): T[] =>
  Object.values(files)
    .map(parse)
    .sort((a, b) => a.id.localeCompare(b.id));

export const characterFiles = load(import.meta.glob('../../../../assets/data/characters/*.json', { eager: true, import: 'default' }), (r) => CharacterDef.parse(r));
export const worldFiles = load(import.meta.glob('../../../../assets/data/worlds/*.json', { eager: true, import: 'default' }), (r) => WorldDef.parse(r));
export const environmentFiles = load(import.meta.glob('../../../../assets/data/environments/*.json', { eager: true, import: 'default' }), (r) => EnvironmentDef.parse(r));
export const musicians = load(import.meta.glob('../../../../assets/data/musicians/*.json', { eager: true, import: 'default' }), (r) => MusicianDef.parse(r));

/** In the order they hang in the shop. */
export const stickFiles = StickDef.array().parse(stickFile);

export const curriculum = CurriculumDef.parse(curriculumFile);
const rudiments = RudimentDef.array().parse(rudimentFile);
/** Every lesson, course by course, with its pattern filled in. */
export const lessonFiles = lessonsOf(curriculum, [...rudiments, ...GrooveDef.array().parse(grooveFile)]);
export const backings = BackingDef.array().parse(backingFile);
/** The band to play a lesson over, if it has them yet. */
export const backingFor = (id: string) => backings.find((b) => b.id === id);
/** Its number among the 40 standard rudiments, if it is one. */
export const rudimentNumber = (id: string) => rudiments.find((r) => r.id === id)?.n;

const refs = import.meta.glob('../../../../docs/references/images/char-*.jpg', { eager: true, query: '?url', import: 'default' });

/** Concept images by repo-relative path (`docs/references/images/…`). */
export const referenceUrls: Record<string, string> = Object.fromEntries(Object.entries(refs).map(([path, url]) => [path.replace(/^(\.\.\/)+/, ''), url as string]));

/** Every concept image for a character (turnaround, front crop, A-pose, expressions…). */
export function imagesFor(id: string) {
  return Object.entries(referenceUrls)
    .filter(([path]) => path.includes(`/char-${id}-`))
    .map(([path, url]) => ({ path, url, label: path.split(`char-${id}-`)[1]!.replace('.jpg', '') }))
    .sort((a, b) => (a.label === 'front' ? -1 : b.label === 'front' ? 1 : a.label.localeCompare(b.label)));
}
