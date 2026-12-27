import { useEffect, useState } from 'react';
import { checkWorld } from '@bb/world';
import { Game, teleport, useGame, type Milestone } from '@bb/play';
import { Segmented, Select } from '@bb/ui';
import { environments, worlds } from '../shared/docs';
import { href, playHref } from '../shared/route';
import { usePlayWorld } from '../shared/usePlayWorld';

const FLOW: [Milestone, string, string][] = [
  ['walked', 'Start walking', 'Tap the street, or use WASD or the arrow keys.'],
  ['opened-map', 'Check the map', 'Press M, or tap the round map.'],
  ['found-musician', 'Find a musician', 'Follow the yellow arrow at the screen edge.'],
  ['challenged', 'Challenge them', 'Walk up to them, then choose Battle.'],
  ['won', 'Win the battle', 'Listen, then tap the beat back on the two drums, or use the F and J keys.'],
];

/** The real game, playing whatever is in the editors right now. */
export function Playtest({ id, environmentId: chosen }: { id: string; environmentId?: string }) {
  const { def: world } = worlds.useDoc(id);
  const envs = environments.useAll();
  const environmentId = chosen ?? world.environment;
  const [frame, setFrame] = useState<'fill' | 'phone'>('fill');
  const [run, setRun] = useState(0);
  const [reached, setTier] = useState(world.tiers[0]!);
  // Another map may not teach the tier you were on.
  const tier = world.tiers.includes(reached) ? reached : world.tiers[0]!;
  const { play, error } = usePlayWorld(id, environmentId, tier);
  const done = useGame((s) => s.milestones);
  const won = useGame((s) => s.won);
  const problems = play ? checkWorld(world, play.layout).filter((i) => i.level === 'error') : [];
  const next = FLOW.find(([m]) => !done.has(m))?.[0];

  return (
    <main className="playtest">
      <div className={`play-frame ${frame}`}>
        {play ? <Game key={`${id}-${run}`} play={play} onTier={setTier} onNext={world.next ? () => void (location.hash = playHref(world.next!)) : undefined} /> : <p className="empty in-stage">This map can't be played: {error}. Undo the last change in the map editor.</p>}
      </div>
      <aside className="panel panel-play" aria-label="Playtest">
        <div className="note-block">
          <h2>{world.name}</h2>
          <Select label="Environment" value={environmentId} options={envs.map((e) => [e.id, e.id === world.environment ? `${e.name} (this map's own)` : e.name] as const)} onChange={(e) => void (location.hash = playHref(id, e === world.environment ? undefined : e))} />
          {world.tiers.length > 1 && <Select label="Lessons" value={String(tier)} options={world.tiers.map((t) => [String(t), `Season ${t}`] as const)} onChange={(t) => setTier(Number(t))} />}
          <div className="rowwrap">
            <Segmented label="Screen" value={frame} options={[['fill', 'Full'], ['phone', 'Phone']]} onChange={setFrame} />
            <button className="btn small" onClick={() => setRun(run + 1)}>
              Start over
            </button>
          </div>
          {problems.map((p, i) => (
            <p className="problem" key={i}>
              {p.message}. <a href={href('maps', id)}>Fix it on the map</a>
            </p>
          ))}
        </div>

        <div className="note-block">
          <h2>The flow so far</h2>
          <ol className="flow">
            {FLOW.map(([m, title, how]) => (
              <li key={m} className={done.has(m) ? 'done' : m === next ? 'next' : ''}>
                <b>{title}</b>
                <span>{done.has(m) ? 'Done' : how}</span>
              </li>
            ))}
          </ol>
        </div>

        {play && (
          <div className="note-block">
            <h2>Jump to</h2>
            <div className="rowwrap">
              <button className="btn small" onClick={() => teleport(...play.spawn)}>
                Start point
              </button>
              {play.encounters.map((e) => (
                <button className="btn small" key={e.id} onClick={() => teleport(e.at[0], e.at[1] + 2.5)}>
                  {e.label}
                </button>
              ))}
            </div>
            {play.encounters.some((e) => e.boss) && play.encounters.some((e) => !e.boss && !won.has(e.id)) && (
              <button className="btn small" onClick={() => play.encounters.filter((e) => !e.boss).forEach((e) => useGame.getState().win(e.id, 0.95))}>
                Beat everyone but the bosses
              </button>
            )}
          </div>
        )}

        <div className="note-block">
          <h2>Tweak</h2>
          <div className="rowwrap">
            <a className="btn small" href={href('maps', id)}>
              This map
            </a>
            <a className="btn small" href={href('environments', environmentId)}>
              This environment
            </a>
            {play?.encounters.map((e) => (
              <a className="btn small" key={e.id} href={href('characters', e.character.id)}>
                {e.character.name}
              </a>
            ))}
          </div>
          <RenderCost key={run} />
        </div>
      </aside>
    </main>
  );
}

function RenderCost() {
  const [s, setS] = useState<{ calls: number; triangles: number; fps: number } | undefined>();
  useEffect(() => {
    const t = setInterval(() => setS(window.__bbStats && { ...window.__bbStats }), 1000);
    return () => clearInterval(t);
  }, []);
  if (!s) return null;
  return (
    <dl className="facts">
      <dt>Frames per second</dt>
      <dd>{s.fps}</dd>
      <dt>Draw calls, of 150</dt>
      <dd>{s.calls}</dd>
      <dt>Triangles, of 300,000</dt>
      <dd>{s.triangles.toLocaleString()}</dd>
    </dl>
  );
}
