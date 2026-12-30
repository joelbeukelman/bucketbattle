import { memo, useRef, useState, type CSSProperties } from 'react';
import { lessonNotes, loopTrack } from '@bb/battle';
import type { LessonDef } from '@bb/schema';
import { Check, Segmented } from '@bb/ui';
import { backingFor, characterFiles, curriculum, imagesFor } from '../shared/data';
import { lessons } from '../shared/docs';
import { href } from '../shared/route';
import { HeadphonesButton } from './Headphones';
import { usePlayback } from './usePlayback';

/** Every strip shows two bars, so the patterns line up under each other. */
const BEATS = 8;
export const tierName = (tier: number) => (tier ? `Season ${tier}` : 'Corner');
export const teacherOf = (id: string) => characterFiles.find((c) => c.id === id)!;

type Group = { key: string; title: string; kind: string; about: string; image?: string; lessons: LessonDef[] };
const GROUPINGS: ['character' | 'tier', string][] = [['character', 'By character'], ['tier', 'By tier']];

function groupsOf(all: LessonDef[], by: 'character' | 'tier', only?: string): Group[] {
  if (by === 'tier' && !only)
    return curriculum.tiers.map(({ bars, turn }, tier) => ({
      key: String(tier),
      title: tierName(tier),
      kind: `${bars} bars, ${turn} at a time`,
      about: tier ? 'One visit to each of the six drummers.' : 'Where it all starts, on Gallon’s bucket corner.',
      lessons: all.filter((l) => l.tier === tier),
    }));
  return curriculum.courses
    .filter((c) => !only || c.characterId === only)
    .map((c) => {
      const { name, genre } = teacherOf(c.characterId);
      return { key: c.characterId, title: name, kind: `${genre}. ${c.focus}`, about: c.about, image: imagesFor(c.characterId)[0]?.url, lessons: all.filter((l) => l.characterId === c.characterId) };
    });
}

/** Every lesson, as strips of time you can play where they are. */
export function Directory({ characterId }: { characterId?: string }) {
  const all = lessons.useAll();
  const edited = lessons.useDirty();
  const [by, setBy] = useState<'character' | 'tier'>('character');
  const [click, setClick] = useState(true);
  const [band, setBand] = useState(true);
  const head = useRef<HTMLElement>(null);
  const loop = useRef(1);
  const { playing, start, stop, set } = usePlayback((t) => {
    if (head.current) head.current.style.left = `${((Math.max(0, t) % loop.current) / loop.current) * 100}%`;
  });
  const trackOf = (l: LessonDef, withClick: boolean, withBand: boolean) => {
    const track = loopTrack(l, BEATS, withClick, withBand ? backingFor(l.song) : undefined);
    loop.current = track.period!;
    return track;
  };
  const toggleClick = (on: boolean) => {
    setClick(on);
    const now = all.find((l) => l.id === playing);
    if (now) set(trackOf(now, on, band));
  };
  const toggleBand = (on: boolean) => {
    setBand(on);
    const now = all.find((l) => l.id === playing);
    if (now) set(trackOf(now, click, on));
  };

  return (
    <main className="directory">
      <div className="directory-bar">
        {!characterId && <Segmented label="Group lessons" value={by} options={GROUPINGS} onChange={setBy} />}
        <Check label="Click" checked={click} onChange={toggleClick} />
        <Check label="Backing" checked={band} onChange={toggleBand} />
        <HeadphonesButton onOpen={() => stop()} />
        <p className="note">
          Two bars each. Top line is the right hand, bottom line the left. Big dots are accents; a small dot just before a big one is the quiet tap of a flam.
        </p>
      </div>
      {groupsOf(all, by, characterId).map((g) => (
        <section className="course" key={g.key} aria-label={g.title}>
          <header>
            {g.image && <img src={g.image} alt="" />}
            <div>
              <h2>{g.title}</h2>
              <p>{g.kind}</p>
              <p className="note">{g.about}</p>
            </div>
          </header>
          <ul>
            {g.lessons.map((l) => {
              const on = playing === l.id;
              return (
                <li key={l.id} className={on ? 'on' : ''}>
                  <button type="button" className="play" aria-label={on ? `Stop ${l.name}` : `Play ${l.name}`} onClick={() => (on ? stop() : void start(l.id, teacherOf(l.characterId).instrument.kind, trackOf(l, click, band)))}>
                    <PlayIcon on={on} />
                  </button>
                  <a href={href('lessons', l.id)}>
                    <span className="what">
                      <b>
                        {l.name}
                        {edited[l.id] ? <span className="dot" title="Unsaved edits" /> : null}
                      </b>
                      <small>
                        {by === 'tier' && !characterId ? teacherOf(l.characterId).name : tierName(l.tier)}, {l.bpm} bpm
                      </small>
                    </span>
                    <span className="strip" aria-hidden="true">
                      <Dots lesson={l} />
                      {on && <i className="head" ref={head} />}
                    </span>
                  </a>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </main>
  );
}

export function PlayIcon({ on }: { on: boolean }) {
  return (
    <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
      <path d={on ? 'M4 4h8v8H4z' : 'M5 3l8 5-8 5z'} fill="currentColor" />
    </svg>
  );
}

const Dots = memo(function Dots({ lesson }: { lesson: LessonDef }) {
  const length = (BEATS * 60) / lesson.bpm;
  return (
    <>
      {lessonNotes(lesson, BEATS).map((n, i) => (
        // A flam on the very first beat starts just before the strip does.
        <i key={i} className={`${n.pad} ${n.grace ? 'grace' : n.accent ? 'accent' : ''}`} style={{ left: `${(n.time / length) * 100}%` } as CSSProperties} />
      ))}
    </>
  );
});
