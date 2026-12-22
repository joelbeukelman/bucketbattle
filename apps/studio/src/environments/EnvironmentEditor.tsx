import { useMemo, useState } from 'react';
import type { EnvironmentDef, Surfaces, WorldPoint } from '@bb/schema';
import { resolvePoint } from '@bb/world';
import { ColorField, Section, Segmented, Select, Slider } from '@bb/ui';
import { DocActions } from '../shared/DocActions';
import { Editor } from '../shared/Editor';
import { WorldStage } from '../shared/WorldStage';
import { environments, worlds } from '../shared/docs';
import { playHref } from '../shared/route';
import { usePlayWorld } from '../shared/usePlayWorld';
import { blockName } from '../maps/MapControls';

const CAMERAS: ['game' | 'free', string][] = [['game', "Player's view"], ['free', 'Look around']];
const SURFACES: [keyof Surfaces, string][] = [['asphalt', 'Streets'], ['sidewalk', 'Sidewalks'], ['roof', 'Roofs'], ['canopy', 'Trees'], ['center', 'Centre lines'], ['paint', 'Crosswalks']];
const degrees = (v: number) => `${Math.round(v)}°`;
const metres = (v: number) => `${v} m`;
const one = (v: number) => v.toFixed(2);

export function EnvironmentEditor({ id }: { id: string }) {
  const { def } = environments.useDoc(id);
  const maps = worlds.useAll();
  const world = maps.find((w) => w.id === def.map) ?? maps[0]!;
  const { play, error } = usePlayWorld(world.id, id);
  const [camera, setCamera] = useState<'game' | 'free'>('game');
  const update = (fn: (e: EnvironmentDef) => void) => environments.update(id, fn);
  const { light, atmosphere, camera: cam, surfaces, finish } = def;
  const usedBy = maps.filter((w) => w.environment === id);

  const focus = useMemo<[number, number]>(() => (play ? resolvePoint(play.layout, def.focus) : [0, 0]), [play?.layout, def.focus]);
  // Places on the map to frame. A focus set by hand in the file shows as its own option.
  const places = useMemo(() => {
    const { tileSize, blockSize, sidewalk } = world;
    const middle = [(blockSize[0] * tileSize) / 2 + sidewalk, (blockSize[1] * tileSize) / 2 + sidewalk] as [number, number];
    const list: { label: string; at: WorldPoint }[] = [
      { label: 'Start point', at: world.spawn.position },
      ...world.encounters.map((e) => ({ label: e.label, at: e.position })),
      ...world.blocks.flatMap((row, r) => row.map((_, c) => ({ label: blockName(world, r, c), at: { block: [r, c], offset: middle } as WorldPoint }))),
    ];
    return list.some((p) => same(p.at, def.focus)) ? list : [{ label: 'Set in the file', at: def.focus }, ...list];
  }, [world, def.focus]);

  return (
    <Editor
      notesLabel="Notes"
      edit={
        <>
          <Section title="Sun">
            <Slider label="Height" min={20} max={85} step={1} format={degrees} value={light.sunElevation} onChange={(v) => update((e) => void (e.light.sunElevation = v))} />
            <Slider label="Direction" min={-180} max={180} step={1} format={degrees} value={light.sunAzimuth} onChange={(v) => update((e) => void (e.light.sunAzimuth = v))} />
            <Slider label="Strength" min={0} max={6} step={0.05} format={one} value={light.sunIntensity} onChange={(v) => update((e) => void (e.light.sunIntensity = v))} />
            <ColorField label="Color" value={light.sunColor} onChange={(v) => update((e) => void (e.light.sunColor = v))} />
          </Section>
          <Section title="Shade and sky">
            <Slider label="Shade brightness" min={0} max={4} step={0.05} format={one} value={light.fillIntensity} onChange={(v) => update((e) => void (e.light.fillIntensity = v))} />
            <div className="swatches">
              <ColorField label="From the sky" value={light.skyColor} onChange={(v) => update((e) => void (e.light.skyColor = v))} />
              <ColorField label="From the ground" value={light.groundColor} onChange={(v) => update((e) => void (e.light.groundColor = v))} />
              <ColorField label="Haze" value={atmosphere.color} onChange={(v) => update((e) => void (e.atmosphere.color = v))} />
            </div>
            <Slider label="Haze starts" min={0} max={600} step={10} format={metres} value={atmosphere.fogNear} onChange={(v) => update((e) => void Object.assign(e.atmosphere, { fogNear: v, fogFar: Math.max(e.atmosphere.fogFar, v + 10) }))} />
            <Slider label="Haze is solid" min={10} max={900} step={10} format={metres} value={atmosphere.fogFar} onChange={(v) => update((e) => void Object.assign(e.atmosphere, { fogFar: v, fogNear: Math.min(e.atmosphere.fogNear, v - 10) }))} />
          </Section>
          <Section title="Finish">
            <Slider label="Exposure" min={0.4} max={2} step={0.05} format={one} value={finish.exposure} onChange={(v) => update((e) => void (e.finish.exposure = v))} />
            <Slider label="Glow of lit windows" min={0} max={1} step={0.05} format={one} value={finish.glow} onChange={(v) => update((e) => void (e.finish.glow = v))} />
            <div className="swatches">
              <ColorField label="Cloud shadows" value={finish.cloudColor} onChange={(v) => update((e) => void (e.finish.cloudColor = v))} />
              <ColorField label="Edge light on people" value={finish.rimColor} onChange={(v) => update((e) => void (e.finish.rimColor = v))} />
            </div>
            <p>The glow only shows in the playtest and the game.</p>
          </Section>
          <Section title="Camera">
            <Slider label="Distance" min={42} max={260} step={1} format={metres} value={cam.distance} onChange={(v) => update((e) => void (e.camera.distance = v))} />
            <Slider label="Tilt" min={20} max={60} step={1} format={degrees} value={cam.pitch} onChange={(v) => update((e) => void (e.camera.pitch = v))} />
            <Slider label="Lens" min={15} max={35} step={1} format={degrees} value={cam.fov} onChange={(v) => update((e) => void (e.camera.fov = v))} />
          </Section>
          <Section title="Surfaces">
            <div className="swatches">
              {SURFACES.map(([key, label]) => (
                <ColorField key={key} label={label} value={surfaces[key]} onChange={(v) => update((e) => void (e.surfaces[key] = v))} />
              ))}
            </div>
          </Section>
          <Section title="Place">
            <Select label="Framed around" value={String(places.findIndex((p) => same(p.at, def.focus)))} options={places.map((p, i) => [String(i), p.label] as const)} onChange={(v) => update((e) => void (e.focus = places[Number(v)]!.at))} />
          </Section>
        </>
      }
      toolbar={
        <>
          <Segmented label="Camera" value={camera} options={CAMERAS} onChange={setCamera} />
          <a className="btn small push" href={playHref(world.id, id)}>
            Play in this environment
          </a>
        </>
      }
      stage={play ? <WorldStage play={play} camera={camera} focus={focus} distance={cam.distance} /> : <p className="empty in-stage">This environment can't be shown: {error}.</p>}
      notes={
        <>
          <DocActions docs={environments} id={id} hint={`Matches ${id.replace(/^env\./, '').replace(/\./g, '-')}.json.`} />
          <div className="note-block">
            <h2>{def.name}</h2>
            <p>{def.summary}</p>
            <p>{usedBy.length ? `The game plays ${usedBy.map((w) => w.name).join(', ')} in this environment.` : 'No map uses this yet. Set it under Map in the map editor.'}</p>
          </div>
        </>
      }
    />
  );
}

const same = (a: WorldPoint, b: WorldPoint) => JSON.stringify(a) === JSON.stringify(b);
