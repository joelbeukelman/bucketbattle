import { BlockTheme, LandmarkKind, OpenFeature, type BlockDef, type LandmarkKind as Landmark, type LotDef, type StreetClass, type WorldDef } from '@bb/schema';
import { generateLots } from '@bb/world';
import { Check, Section, Segmented, Select, Slider, TextField } from '@bb/ui';
import { environments } from '../shared/docs';
import { characterFiles, musicians } from '../shared/data';
import { words } from '../shared/words';
import type { Selection } from './PlanView';

type Edit = (fn: (w: WorldDef) => void) => void;
interface Props {
  world: WorldDef;
  update: Edit;
  selection: Selection;
  onSelect: (s: Selection) => void;
}

const STREETS: [StreetClass, string][] = [['avenue', 'Avenue'], ['street', 'Street']];
export const blockName = (world: WorldDef, r: number, c: number) => `Row ${r + 1}, block ${c + 1}: ${words(world.blocks[r]![c]!.theme)}`;
const castName = (musicianId: string) => characterFiles.find((c) => c.id === musicians.find((m) => m.id === musicianId)?.characterId)?.name ?? musicianId;

export function MapControls({ world, update, selection, onSelect }: Props) {
  return (
    <>
      {selection?.kind === 'block' && world.blocks[selection.block[0]]?.[selection.block[1]] ? (
        <BlockSection key={selection.block.join()} world={world} update={update} at={selection.block} />
      ) : selection?.kind === 'point' ? (
        <PointSection key={selection.id} world={world} update={update} id={selection.id} onSelect={onSelect} />
      ) : (
        <p className="empty in-panel">Pick a block to change what's on it, or drag a person to move them.</p>
      )}

      <Section title="On this map">
        <Select
          label="Block"
          value={selection?.kind === 'block' ? selection.block.join() : ''}
          options={[['', 'None selected'], ...world.blocks.flatMap((row, r) => row.map((_, c) => [`${r},${c}`, blockName(world, r, c)] as const))]}
          onChange={(v) => {
            const [r, c] = v.split(',').map(Number);
            onSelect(v ? { kind: 'block', block: [r!, c!] } : null);
          }}
        />
        <Select
          label="Person"
          value={selection?.kind === 'point' ? selection.id : ''}
          options={[['', 'None selected'], ['spawn', 'Start point'], ...world.encounters.map((e) => [e.id, e.label] as const)]}
          onChange={(v) => onSelect(v ? { kind: 'point', id: v } : null)}
        />
        <Select
          label="Add a musician"
          value=""
          options={[['', 'Choose who'], ...musicians.map((m) => [m.id, castName(m.id)] as const)]}
          onChange={(musicianId) => {
            if (!musicianId) return;
            const id = newEncounterId(world, musicianId);
            // Lands on the corner of the selected block (or the first), ready to drag.
            const block: [number, number] = selection?.kind === 'block' ? selection.block : [0, 0];
            update((w) => void w.encounters.push({ id, musicianId, label: castName(musicianId), position: { block, offset: [1.5, 1.5] }, facing: 0, radius: 5, battleView: 0, battleShift: 0 }));
            onSelect({ kind: 'point', id });
          }}
        />
      </Section>

      <Section title="Map" closed>
        <TextField label="Name" value={world.name} onChange={(v) => update((w) => void (w.name = v))} />
        <EnvironmentSelect world={world} update={update} />
        <Slider label="Sidewalk width" min={2} max={6} step={0.5} format={(v) => `${v} m`} value={world.sidewalk} onChange={(v) => update((w) => void (w.sidewalk = v))} />
      </Section>

      <Section title="Streets" closed>
        {(['columns', 'rows'] as const).map((axis) => (
          <div className="streets" key={axis}>
            <h3>{axis === 'columns' ? 'Up and down, left to right' : 'Across, top to bottom'}</h3>
            {world.streets[axis].map((cls, i) => (
              <div className="street" key={i}>
                <span>{i + 1}</span>
                <Segmented label={`${axis === 'columns' ? 'Vertical' : 'Horizontal'} street ${i + 1}`} value={cls} options={STREETS} onChange={(v) => update((w) => void (w.streets[axis][i] = v))} />
              </div>
            ))}
          </div>
        ))}
      </Section>
    </>
  );
}

function EnvironmentSelect({ world, update }: { world: WorldDef; update: Edit }) {
  const envs = environments.useAll();
  return <Select label="Played in" value={world.environment} options={envs.map((e) => [e.id, e.name] as const)} onChange={(v) => update((w) => void (w.environment = v))} />;
}

function newEncounterId(world: WorldDef, musicianId: string) {
  const base = `enc.${world.id.split('.').at(-1)}.${musicianId.split('.')[1]}`;
  let id = base;
  for (let n = 2; world.encounters.some((e) => e.id === id); n++) id = `${base}-${n}`;
  return id;
}

function BlockSection({ world, update, at: [r, c] }: { world: WorldDef; update: Edit; at: [number, number] }) {
  const block = world.blocks[r]![c]!;
  const edit = (fn: (b: BlockDef) => void) => update((w) => fn(w.blocks[r]![c]!));
  const lot = (i: number, fn: (l: LotDef) => void) => edit((b) => fn(b.lots[i]!));
  const free = generateLots(block, world.blockSize).length - block.lots.length;
  return (
    <Section title={`Row ${r + 1}, block ${c + 1}`}>
      <Select label="Theme" value={block.theme} options={BlockTheme.options.map((t) => [t, words(t)] as const)} onChange={(v) => edit((b) => void (b.theme = v))} />
      <Slider label="Tallest building" min={1} max={20} format={(v) => `${v} floors`} value={block.maxStories ?? 20} onChange={(v) => edit((b) => void (b.maxStories = v))} />
      <div className="rowwrap">
        <button className="btn small" onClick={() => edit((b) => void (b.seed = Math.floor(Math.random() * 1e6)))}>
          Shuffle buildings
        </button>
        <button className="btn small" disabled={!free} onClick={() => edit((b) => void (b.lots = generateLots(b, world.blockSize)))}>
          Pin all lots
        </button>
      </div>
      <p className="note">
        {free ? `${free} generated ${free === 1 ? 'lot changes' : 'lots change'} when you shuffle. Pin them to edit each one.` : 'Every lot is pinned, so shuffling only varies roofs and trees.'}
      </p>
      {block.lots.map((l, i) => (
        <div className="lot" key={i}>
          <div className="lot-head">
            <h3>{l.kind === 'open' ? words(l.feature) : l.landmark ? words(l.landmark) : `Building ${i + 1}`}</h3>
            <span>
              {l.rect[2] * world.tileSize} × {l.rect[3] * world.tileSize} m
            </span>
            <button className="btn ghost small" onClick={() => edit((b) => void b.lots.splice(i, 1))}>
              Unpin
            </button>
          </div>
          {l.kind === 'open' ? (
            <Select label="Open space" value={l.feature} options={OpenFeature.options.map((f) => [f, words(f)] as const)} onChange={(v) => lot(i, (x) => x.kind === 'open' && (x.feature = v))} />
          ) : (
            <>
              <Slider label="Floors" min={1} max={20} value={l.stories} onChange={(v) => lot(i, (x) => x.kind === 'building' && (x.stories = v))} />
              <Select
                label="Landmark"
                value={l.landmark ?? ''}
                options={[['', 'None'], ...LandmarkKind.options.map((k) => [k, words(k)] as const)]}
                onChange={(v) =>
                  lot(i, (x) => {
                    if (x.kind !== 'building') return;
                    if (v) x.landmark = v as Landmark;
                    else delete x.landmark;
                  })
                }
              />
              <TextField
                label="Roof sign"
                value={l.roofSign ?? ''}
                maxLength={12}
                onChange={(v) =>
                  lot(i, (x) => {
                    if (x.kind !== 'building') return;
                    if (v) x.roofSign = v.toUpperCase();
                    else delete x.roofSign;
                  })
                }
              />
            </>
          )}
        </div>
      ))}
    </Section>
  );
}

function PointSection({ world, update, id, onSelect }: { world: WorldDef; update: Edit; id: string; onSelect: (s: Selection) => void }) {
  const degrees = (v: number) => `${v}°`;
  if (id === 'spawn')
    return (
      <Section title="Start point">
        <p className="note">Where a new game begins. Drag it on the plan.</p>
        <Slider label="Facing" min={-180} max={180} step={5} format={degrees} value={world.spawn.facing} onChange={(v) => update((w) => void (w.spawn.facing = v))} />
      </Section>
    );
  const e = world.encounters.find((x) => x.id === id);
  if (!e) return null;
  const edit = (fn: (x: WorldDef['encounters'][number]) => void) => update((w) => fn(w.encounters.find((x) => x.id === id)!));
  return (
    <Section title={e.label}>
      <TextField label="Name shown in the game" value={e.label} onChange={(v) => edit((x) => void (x.label = v))} />
      <Select label="Character" value={e.musicianId} options={musicians.map((m) => [m.id, castName(m.id)] as const)} onChange={(v) => edit((x) => void (x.musicianId = v))} />
      <Slider label="Facing" min={-180} max={180} step={5} format={degrees} value={e.facing} onChange={(v) => edit((x) => void (x.facing = v))} />
      <Slider label="Challenge range" min={2} max={12} step={0.5} format={(v) => `${v} m`} value={e.radius} onChange={(v) => edit((x) => void (x.radius = v))} />
      <Slider label="Battle camera turn" min={-45} max={45} step={5} format={(v) => `${v}°`} value={e.battleView} onChange={(v) => edit((x) => void (x.battleView = v))} />
      <Slider label="Battle moved sideways" min={-4} max={4} step={0.2} format={(v) => `${v} m`} value={e.battleShift} onChange={(v) => edit((x) => void (x.battleShift = v))} />
      <Check label="Boss, locked at first" checked={!!e.boss} onChange={(on) => edit((x) => void (on ? (x.boss = { wins: Math.max(1, world.encounters.filter((o) => !o.boss && o.id !== id).length) }) : delete x.boss))} />
      {e.boss && <Slider label="Wins to unlock" min={1} max={Math.max(2, world.encounters.length - 1)} step={1} format={String} value={e.boss.wins} onChange={(v) => edit((x) => void (x.boss = { wins: v }))} />}
      <button
        className="btn small"
        onClick={() => {
          update((w) => void (w.encounters = w.encounters.filter((x) => x.id !== id)));
          onSelect(null);
        }}
      >
        Remove from map
      </button>
    </Section>
  );
}
