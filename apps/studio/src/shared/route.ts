import { useSyncExternalStore } from 'react';

export type Section = 'hub' | 'playtest' | 'characters' | 'maps' | 'environments' | 'lessons' | 'sticks' | 'rooms' | 'extras';
const SECTIONS: Section[] = ['playtest', 'characters', 'maps', 'environments', 'lessons', 'sticks', 'rooms', 'extras'];

/** Ids carry dots; page links may only hold letters, digits and hyphens (artifact pages pass nothing else through). */
export const slug = (id: string) => id.replace(/[^a-z0-9]+/gi, '-');
export const href = (section: Section, id?: string) => (section === 'hub' ? '#hub' : `#${section}${id ? `-${slug(id)}` : ''}`);

/** Playtest a map, optionally in another environment than its own: `#playtest-<map>-in-<environment>`. */
export const playHref = (worldId: string, environmentId?: string) => href('playtest', worldId) + (environmentId ? `-in-${slug(environmentId)}` : '');

const subscribe = (cb: () => void) => {
  window.addEventListener('hashchange', cb);
  return () => window.removeEventListener('hashchange', cb);
};

export function useRoute(): { section: Section; item: string } {
  const hash = useSyncExternalStore(subscribe, () => location.hash.slice(1));
  const section = SECTIONS.find((s) => hash === s || hash.startsWith(`${s}-`)) ?? 'hub';
  return { section, item: hash.slice(section.length + 1) };
}

/** The document a link points at, or the first one. */
export const pick = <T extends { id: string }>(files: T[], item: string): T['id'] => (files.find((f) => slug(f.id) === item) ?? files[0]!).id;

export function pickPlay(worlds: { id: string; environment: string }[], environments: { id: string }[], item: string) {
  const [map = '', env] = item.split('-in-');
  const id = pick(worlds, map);
  return { id, environmentId: environments.find((e) => slug(e.id) === env)?.id };
}
