import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Switcher, TopBar, type SwitchItem } from '@bb/ui';
import { EXTRAS } from '@bb/play';
import { CharacterEditor } from './characters/CharacterEditor';
import { EnvironmentEditor } from './environments/EnvironmentEditor';
import { ExtrasPage } from './extras/ExtrasPage';
import { Hub } from './hub/Hub';
import { Directory } from './lessons/Directory';
import { LessonEditor } from './lessons/LessonEditor';
import { MapEditor } from './maps/MapEditor';
import { Playtest } from './play/Playtest';
import { StickEditor } from './sticks/StickEditor';
import { RoomEditor } from './rooms/RoomEditor';
import { SendEdits } from './shared/SendEdits';
import { characterFiles, curriculum, environmentFiles, lessonFiles, rooms, stickFiles, worldFiles } from './shared/data';
import { characters, environments, lessons, sticks, stops, worlds } from './shared/docs';
import { href, pick, pickPlay, slug, useRoute, type Section } from './shared/route';

const ITEMS: SwitchItem[] = [
  { href: href('hub'), name: 'Hub', note: 'Everything in one place' },
  { href: href('playtest'), name: 'Playtest', note: 'The game, with your current edits' },
  { href: href('characters'), name: 'Characters', note: `${characterFiles.length} in the cast` },
  { href: href('sticks'), name: 'Sticks', note: `${stickFiles.length} pairs` },
  { href: href('rooms'), name: 'Rooms', note: `${rooms.length} to walk into` },
  { href: href('extras'), name: 'Extras', note: `${EXTRAS.people.length} kinds of people, ${EXTRAS.pets.length} animals` },
  { href: href('maps'), name: 'Maps', note: worldFiles.map((w) => w.name).join(', ') },
  { href: href('environments'), name: 'Environments', note: environmentFiles.map((e) => e.name).join(', ') },
  { href: href('lessons'), name: 'Lessons', note: `${lessonFiles.length} in ${curriculum.courses.length} courses` },
];
/** Shown inside the bklmn hub, which has its own header right above this page. */
const IN_HUB = new URLSearchParams(location.search).get('in') === 'binary' && window.parent !== window;
if (IN_HUB) document.documentElement.dataset.in = 'hub';
const TEACHERS = curriculum.courses.map((c) => characterFiles.find((f) => f.id === c.characterId)!);

function Picks({ section, items, current, dirty }: { section: Section; items: { id: string; name: string }[]; current: string; dirty: Record<string, unknown> }) {
  const nav = useRef<HTMLElement>(null);
  // On a phone the list scrolls sideways: keep the open one in sight.
  useEffect(() => void nav.current?.querySelector('[aria-current]')?.scrollIntoView({ block: 'nearest', inline: 'nearest' }), [current]);
  if (items.length < 2) return null;
  return (
    <nav className="picks" aria-label={section} ref={nav}>
      {items.map((it) => (
        <a key={it.id} href={href(section, it.id)} aria-current={it.id === current ? 'page' : undefined}>
          {it.name}
          {dirty[it.id] ? <span className="dot" title="Unsaved edits" /> : null}
        </a>
      ))}
    </nav>
  );
}

export function App() {
  const { section, item } = useRoute();
  const [open, setOpen] = useState(false);
  useEffect(() => setOpen(false), [section, item]);
  const edits = { characters: characters.useDirty(), maps: worlds.useDirty(), environments: environments.useDirty(), lessons: lessons.useDirty(), sticks: sticks.useDirty(), rooms: stops.useDirty() };

  // In the hub, the studio's front page lists everything itself: it only needs a bar for edits to send.
  const bar = !IN_HUB || section !== 'hub' || Object.values(edits).some((e) => Object.keys(e).length > 0);

  let nav: ReactNode = null;
  let page: ReactNode = <Hub />;
  if (section === 'characters') {
    const id = pick(characterFiles, item);
    nav = <Picks section={section} items={characterFiles} current={id} dirty={edits.characters} />;
    page = <CharacterEditor id={id} />;
  } else if (section === 'maps') {
    const id = pick(worldFiles, item);
    nav = <Picks section={section} items={worldFiles} current={id} dirty={edits.maps} />;
    page = <MapEditor id={id} />;
  } else if (section === 'environments') {
    const id = pick(environmentFiles, item);
    nav = <Picks section={section} items={environmentFiles} current={id} dirty={edits.environments} />;
    page = <EnvironmentEditor id={id} />;
  } else if (section === 'lessons') {
    const lesson = lessonFiles.find((l) => l.id === item);
    const teacher = TEACHERS.find((c) => c.id === lesson?.characterId || slug(c.id) === item);
    const dirty = Object.fromEntries(lessonFiles.filter((l) => edits.lessons[l.id]).map((l) => [l.characterId, true]));
    nav = <Picks section={section} items={[{ id: '', name: 'All' }, ...TEACHERS]} current={teacher?.id ?? ''} dirty={dirty} />;
    page = lesson ? <LessonEditor key={lesson.id} id={lesson.id} /> : <Directory characterId={teacher?.id} />;
  } else if (section === 'sticks') {
    const id = pick(stickFiles, item);
    nav = <Picks section={section} items={stickFiles} current={id} dirty={edits.sticks} />;
    page = <StickEditor key={id} id={id} />;
  } else if (section === 'rooms') {
    const id = pick(rooms, item);
    nav = <Picks section={section} items={rooms} current={id} dirty={edits.rooms} />;
    page = <RoomEditor key={id} id={id} />;
  } else if (section === 'extras') {
    page = <ExtrasPage item={item} />;
  } else if (section === 'playtest') {
    page = <Playtest {...pickPlay(worldFiles, environmentFiles, item)} />;
  }

  return (
    <div className="app">
      {bar && (
        <TopBar crumb={section !== 'hub' ? section : IN_HUB ? 'sections' : 'bucket battle'} onSwitch={() => setOpen(true)}>
          {nav}
          <div className="right">
            <SendEdits />
            {section === 'hub' ? (
              <a className="btn primary" href={href('playtest')}>
                Play
              </a>
            ) : (
              <a className="btn ghost" href={href('hub')}>
                {IN_HUB ? 'All' : 'Hub'}
              </a>
            )}
          </div>
        </TopBar>
      )}
      {page}
      <Switcher items={ITEMS} open={open} setOpen={setOpen} />
    </div>
  );
}
