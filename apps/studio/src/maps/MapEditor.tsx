import { useEffect, useMemo, useState } from 'react';
import type { WorldPoint } from '@bb/schema';
import { checkWorld, resolvePoint } from '@bb/world';
import { Segmented } from '@bb/ui';
import { DocActions } from '../shared/DocActions';
import { Editor } from '../shared/Editor';
import { WorldStage } from '../shared/WorldStage';
import { worlds } from '../shared/docs';
import { href } from '../shared/route';
import { usePlayWorld } from '../shared/usePlayWorld';
import { blockName, MapControls } from './MapControls';
import { PlanView, type Selection } from './PlanView';

const VIEWS: ['plan' | '3d', string][] = [['plan', 'Plan'], ['3d', '3D']];

export function MapEditor({ id }: { id: string }) {
  const { def: world } = worlds.useDoc(id);
  const { play, error } = usePlayWorld(id);
  const [view, setView] = useState<'plan' | '3d'>('plan');
  const [selection, setSelection] = useState<Selection>(null);
  useEffect(() => setSelection(null), [id]);
  const issues = useMemo(() => (play ? checkWorld(world, play.layout) : []), [world, play]);
  const update = (fn: Parameters<typeof worlds.update>[1]) => worlds.update(id, fn);

  const move = (point: string, to: WorldPoint) =>
    update((w) => {
      if (point === 'spawn') w.spawn.position = to;
      else w.encounters.find((e) => e.id === point)!.position = to;
    });

  // The 3D view starts on whatever is selected on the plan.
  const focus = useMemo<[number, number]>(() => {
    if (!play) return [0, 0];
    const { bounds } = play.layout;
    if (selection?.kind === 'point') return selection.id === 'spawn' ? play.spawn : (play.encounters.find((e) => e.id === selection.id)?.at ?? play.spawn);
    return [bounds.w / 2, bounds.d / 2];
  }, [play?.layout.bounds.w, play?.layout.bounds.d, view, selection?.kind === 'point' ? selection.id : '']);

  return (
    <Editor
      notesLabel="Checks"
      edit={<MapControls world={world} update={update} selection={selection} onSelect={setSelection} />}
      toolbar={
        <>
          <Segmented label="View" value={view} options={VIEWS} onChange={setView} />
          {view === '3d' && <span className="note">Drag to orbit, right-drag to pan, scroll to zoom</span>}
          <a className="btn small push" href={href('playtest', id)}>
            Play this map
          </a>
        </>
      }
      stage={
        !play ? (
          <p className="empty in-stage">This map can't be shown: {error}. Undo the last change.</p>
        ) : view === 'plan' ? (
          <PlanView play={play} selection={selection} onSelect={setSelection} onMove={move} />
        ) : (
          <WorldStage
            haze={false}
            play={play}
            camera="free"
            focus={focus}
            distance={selection?.kind === 'point' ? 90 : 300}
            selected={selection?.kind === 'block' ? selection.block : null}
            onPickBlock={(block) => setSelection({ kind: 'block', block })}
          />
        )
      }
      notes={
        <>
          <DocActions docs={worlds} id={id} hint={`Matches ${id.split('.').at(-1)}.json.`} />
          <div className="note-block">
            <h2>{issues.length ? `${issues.length} to look at` : 'No problems found'}</h2>
            {issues.length ? (
              <ul className="issues">
                {issues.map((i, n) => (
                  <li key={n} data-level={i.level}>
                    {i.message}
                    {i.block && (
                      <button className="btn ghost small" onClick={() => setSelection({ kind: 'block', block: i.block! })}>
                        {blockName(world, ...i.block)}
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            ) : (
              <p>The start point and every musician can be reached, no lots overlap, and no neighbouring blocks repeat.</p>
            )}
          </div>
          {play && (
            <div className="note-block">
              <h2>Size</h2>
              <dl className="facts">
                <dt>Blocks</dt>
                <dd>{play.layout.blocks.length}</dd>
                <dt>Buildings</dt>
                <dd>{play.layout.colliders.length}</dd>
                <dt>Ground</dt>
                <dd>
                  {play.layout.bounds.w} × {play.layout.bounds.d} m
                </dd>
                {play.encounters.map((e) => {
                  const [x, z] = resolvePoint(play.layout, world.spawn.position);
                  return [
                    <dt key={`${e.id}-t`}>Start to {e.label}</dt>,
                    <dd key={e.id}>{Math.round(Math.hypot(e.at[0] - x, e.at[1] - z))} m</dd>,
                  ];
                })}
              </dl>
            </div>
          )}
        </>
      }
    />
  );
}
