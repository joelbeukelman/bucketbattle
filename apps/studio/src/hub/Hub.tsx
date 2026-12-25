import { useEffect, useMemo, useRef } from 'react';
import type { EnvironmentDef, WorldDef } from '@bb/schema';
import { createMapProjection, layoutWorld } from '@bb/world';
import { drawMap } from '@bb/play';
import { LineField } from '@bb/ui';
import { EXTRAS } from '@bb/play';
import { characterFiles, curriculum, rooms } from '../shared/data';
import { environments, lessons, sticks, stops, worlds } from '../shared/docs';
import { href, playHref } from '../shared/route';
import { Lineup } from './Lineup';

export function Hub() {
  const maps = worlds.useAll();
  const envs = environments.useAll();
  const mapEdits = worlds.useDirty();
  const envEdits = environments.useDirty();
  const lessonEdits = lessons.useDirty();
  const pairs = sticks.useAll();
  const pairEdits = sticks.useDirty();
  const stopEdits = stops.useDirty();
  const first = maps[0]!;
  const day = envs.find((e) => e.id === first.environment) ?? envs[0]!;
  const lookOf = (w: WorldDef) => envs.find((e) => e.id === w.environment) ?? envs[0]!;

  return (
    <main className="hub">
      <LineField />
      <h1 className="sr-only">Bucket Battle studio</h1>
      <Lineup environment={day} />
      <div className="hub-rows">
        <section className="hub-row">
          <h2>
            <a href={href('playtest')}>Playtest</a>
          </h2>
          <p>Play the game with your current edits, from the front door to the first challenge.</p>
          <ul className="hub-items">
            {maps.map((w) => (
              <li key={w.id}>
                <a href={href('playtest', w.id)}>{w.name}</a>
                {envs
                  .filter((e) => e.map === w.id && e.id !== w.environment)
                  .map((e) => (
                    <a key={e.id} href={playHref(w.id, e.id)}>
                      in {e.name}
                    </a>
                  ))}
              </li>
            ))}
          </ul>
        </section>
        <section className="hub-row">
          <h2>
            <a href={href('lessons')}>Lessons</a>
          </h2>
          <p>Every drum pattern in the game, by the character who teaches it. Hear it, play it back, change it.</p>
          <ul className="hub-items">
            {curriculum.courses.map((c) => (
              <li key={c.characterId}>
                <a href={href('lessons', c.characterId)}>
                  <span>
                    {characterFiles.find((f) => f.id === c.characterId)!.name}: {c.focus.toLowerCase()}
                    {c.lessons.some((l) => lessonEdits[l.pattern]) ? <span className="dot" title="Unsaved edits" /> : null}
                  </span>
                </a>
              </li>
            ))}
          </ul>
        </section>
        <section className="hub-row">
          <h2>
            <a href={href('sticks')}>Sticks</a>
          </h2>
          <p>Every pair of drumsticks: its colors, thickness, price and what it does when played. Start new pairs here as drafts.</p>
          <ul className="hub-items">
            {pairs.map((p) => (
              <li key={p.id}>
                <a href={href('sticks', p.id)}>
                  <span>
                    {p.name}
                    {p.from === 'draft' ? ' (draft)' : ''}
                    {pairEdits[p.id] ? <span className="dot" title="Unsaved edits" /> : null}
                  </span>
                </a>
              </li>
            ))}
          </ul>
        </section>
        <section className="hub-row">
          <h2>
            <a href={href('rooms')}>Rooms</a>
          </h2>
          <p>Every shop and side stop, from inside. Play it, then change what they say, the beat and the tips.</p>
          <ul className="hub-items">
            {rooms.map((r) => (
              <li key={r.id}>
                <a href={href('rooms', r.id)}>
                  <span>
                    {r.name}
                    {stopEdits[r.id] ? <span className="dot" title="Unsaved edits" /> : null}
                  </span>
                </a>
              </li>
            ))}
          </ul>
        </section>
        <section className="hub-row">
          <h2>
            <a href={href('extras')}>Extras</a>
          </h2>
          <p>Everyone who fills the city: people of every age doing their own thing, and their dogs and cats.</p>
          <ul className="hub-items">
            {[...EXTRAS.people, ...EXTRAS.pets].map((x) => (
              <li key={x.id}>
                <a href={href('extras', x.id)}>
                  <span>{x.name}</span>
                </a>
              </li>
            ))}
          </ul>
        </section>
        <section className="hub-row">
          <h2>
            <a href={href('maps')}>Maps</a>
          </h2>
          <p>Lay out blocks, streets and landmarks, and decide who stands where.</p>
          <ul className="hub-items">
            {maps.map((w) => (
              <li key={w.id}>
                <a href={href('maps', w.id)}>
                  <MapThumb world={w} environment={lookOf(w)} />
                  <span>
                    {w.name}
                    {mapEdits[w.id] ? <span className="dot" title="Unsaved edits" /> : null}
                  </span>
                </a>
              </li>
            ))}
          </ul>
        </section>
        <section className="hub-row">
          <h2>
            <a href={href('environments')}>Environments</a>
          </h2>
          <p>Set the light, haze, camera and street colours a map is played in.</p>
          <ul className="hub-items">
            {envs.map((e) => (
              <li key={e.id}>
                <a href={href('environments', e.id)}>
                  <Sky env={e} />
                  <span>
                    {e.name}
                    {envEdits[e.id] ? <span className="dot" title="Unsaved edits" /> : null}
                  </span>
                </a>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </main>
  );
}

function MapThumb({ world, environment }: { world: WorldDef; environment: EnvironmentDef }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const layout = useMemo(() => layoutWorld(world), [world]);
  const w = 232;
  const h = Math.round((w * layout.bounds.d) / layout.bounds.w);
  useEffect(() => {
    const ctx = ref.current!.getContext('2d')!;
    ctx.setTransform(2, 0, 0, 2, 0, 0);
    drawMap(ctx, createMapProjection(layout.bounds, { w, h }, 0, 0), layout, environment.surfaces);
  }, [layout, environment.surfaces, h]);
  return <canvas ref={ref} width={w * 2} height={h * 2} style={{ width: w, height: h }} aria-hidden="true" />;
}

/** An environment at a glance, drawn from its own numbers: haze, sun height and colour, street and sidewalk. */
function Sky({ env: { light, atmosphere, surfaces } }: { env: EnvironmentDef }) {
  const y = 66 - (light.sunElevation / 90) * 62;
  const x = 58 + Math.sin((light.sunAzimuth * Math.PI) / 180) * 40;
  return (
    <svg viewBox="0 0 116 84" width="116" height="84" aria-hidden="true">
      <rect width="116" height="84" fill={atmosphere.color} />
      <circle cx={x} cy={y} r="11" fill={light.sunColor} />
      <rect y="62" width="116" height="6" fill={surfaces.sidewalk} />
      <rect y="68" width="116" height="16" fill={surfaces.asphalt} />
      <path d="M4 76h20m12 0h20m12 0h20m12 0h20" stroke={surfaces.center} strokeWidth="2" />
    </svg>
  );
}
