import { useEffect, useMemo, useState, type CSSProperties } from 'react';
import { StickDef, StickShape, type StickLook } from '@bb/schema';
import { buildStick, STICK_PARTS, type StickDetail } from '@bb/characters';
import { Check, ColorField, Section, Segmented, Select, Slider, TextField } from '@bb/ui';
import { DocActions } from '../shared/DocActions';
import { Editor } from '../shared/Editor';
import { environments, sticks } from '../shared/docs';
import { href } from '../shared/route';
import { words } from '../shared/words';
import { freeId, newPair } from './new-pair';
import { StickView, type StickViewKind } from './StickView';

const VIEWS: [StickViewKind, string][] = [['pair', 'Close up'], ['hero', 'In hand'], ['map', 'On the street']];
const FROM: [StickDef['from'], string][] = [['draft', 'Draft: only in the studio'], ['shop', 'Bought with tips'], ['fans', 'Won with fans'], ['start', 'Everybody has them'], ['story', 'Locked: part of a story']];
const SETS = (['found', 'bench', 'street', 'strange'] as const).map((s): [StickDef['set'], string] => [s, words(s)]);
const SHAPES = StickShape.options.map((s): [StickShape, string] => [s, words(s)]);
const DETAILS: [StickDetail, string, number][] = [['hand', 'Close up', 1100], ['battle', 'In a battle', 130], ['street', 'On the street', 48]];
const PLAIN_SOUND = { like: 'like plain wood', kit: 'bucket-stack', rate: 1, gain: 1, amount: 0 } as const;
const PLAIN_SHOW = { trail: '', burst: '', effect: 'spark' } as const;

export function StickEditor({ id }: { id: string }) {
  const { def } = sticks.useDoc(id);
  const all = sticks.useAll();
  const envs = environments.useAll();
  const update = (fn: (d: StickDef) => void) => sticks.update(id, fn);
  const [view, setView] = useState<StickViewKind>('pair');
  const [turn, setTurn] = useState(true);
  const [picked, setPicked] = useState(def.colors[0]!.id);
  const at = Math.max(0, def.colors.findIndex((c) => c.id === picked));
  const color = def.colors[at]!;
  const look = useMemo<StickLook>(() => ({ shape: def.shape, colors: color.of, width: def.width }), [def.shape, color.of, def.width]);
  const triangles = useMemo(
    () =>
      DETAILS.map(([detail]) => {
        const g = buildStick(look, detail);
        const n = g.attributes.position!.count / 3;
        g.dispose();
        return n;
      }),
    [look],
  );

  /** Only pairs in the shop have a price, and they need something to upgrade to. */
  const setFrom = (from: StickDef['from']) =>
    update((d) => {
      d.from = from;
      if (from === 'shop') Object.assign(d, { price: d.price ?? 50, sound: d.sound ?? { ...PLAIN_SOUND }, show: d.show ?? { ...PLAIN_SHOW } });
      else delete d.price;
    });
  const addColor = () => {
    const name = `Color ${def.colors.length + 1}`;
    const next = { id: freeId(name, def.colors.map((c) => c.id)), name, of: [...color.of] };
    update((d) => void d.colors.push(next));
    setPicked(next.id);
  };
  const problem = StickDef.safeParse(def).error?.issues[0]?.message;

  return (
    <Editor
      notesLabel="Notes"
      edit={
        <>
          <Section title="Pair">
            <TextField label="Name" value={def.name} maxLength={20} onChange={(v) => update((d) => void (d.name = v))} />
            <TextField label="On the tag" value={def.line} maxLength={100} onChange={(v) => update((d) => void (d.line = v))} />
            <Select label="How you get it" value={def.from} options={FROM} onChange={setFrom} />
            {def.price !== undefined && <Slider label="Price" min={10} max={300} step={5} format={(v) => `${v} tips`} value={def.price} onChange={(v) => update((d) => void (d.price = v))} />}
            <Select label="Hangs with" value={def.set} options={SETS} onChange={(v) => update((d) => void (d.set = v))} />
          </Section>
          <Section title="Shape">
            <Select label="Built as" value={def.shape} options={SHAPES} onChange={(v) => update((d) => void (d.shape = v))} />
            <Slider label="Thickness" min={0.7} max={1.4} step={0.05} format={(v) => `${Math.round(v * 100)}%`} value={def.width ?? 1} onChange={(v) => update((d) => (v === 1 ? void delete d.width : void (d.width = v)))} />
            <p>For a shape that isn't here, make the pair with the closest one and describe the new shape in the chat.</p>
          </Section>
          <Section title="Colors">
            <div className="chips" role="group" aria-label="Colors it comes in">
              {def.colors.map((c) => (
                <button key={c.id} type="button" className="btn small" aria-pressed={c === color} style={{ '--c': stripes(c.of) } as CSSProperties} onClick={() => setPicked(c.id)}>
                  <i aria-hidden="true" />
                  {c.name}
                </button>
              ))}
              {def.colors.length < 4 && (
                <button type="button" className="btn small ghost" onClick={addColor}>
                  Add colors
                </button>
              )}
            </div>
            <TextField label="Name of these colors" value={color.name} maxLength={16} onChange={(v) => update((d) => void (d.colors[at]!.name = v))} />
            <div className="swatches">
              {STICK_PARTS[def.shape].map((part, i) => (
                <ColorField key={part} label={part} value={color.of[i] ?? color.of[2]} onChange={(v) => update((d) => void (d.colors[at]!.of[i] = v))} />
              ))}
            </div>
            {def.colors.length > 1 && (
              <button type="button" className="btn small" onClick={() => update((d) => void d.colors.splice(at, 1))}>
                Remove {color.name}
              </button>
            )}
          </Section>
          <Section title="When played">
            <TextField label="Tune: sounds like" value={def.sound?.like ?? ''} maxLength={40} onChange={(v) => update((d) => void (d.sound = { ...PLAIN_SOUND, ...d.sound, like: v }))} />
            <TextField label="Show: leaves in the air" value={def.show?.trail ?? ''} maxLength={40} onChange={(v) => update((d) => void (d.show = { ...PLAIN_SHOW, ...d.show, trail: v }))} />
            <TextField label="Show: flies off a hit" value={def.show?.burst ?? ''} maxLength={40} onChange={(v) => update((d) => void (d.show = { ...PLAIN_SHOW, ...d.show, burst: v }))} />
            <TextField label="Show: the big moment" value={def.show?.idea ?? ''} maxLength={200} onChange={(v) => update((d) => void (d.show = { ...PLAIN_SHOW, ...d.show, idea: v || undefined }))} />
            <p>Nothing plays these yet. They are the plan the effects get built from.</p>
          </Section>
        </>
      }
      toolbar={
        <>
          <Segmented label="View" value={view} options={VIEWS} onChange={setView} />
          <Check label="Turn" checked={turn} onChange={setTurn} />
        </>
      }
      stage={<StickView look={look} view={view} turn={turn} environment={envs.find((e) => e.id === 'env.city.day') ?? envs[0]!} />}
      notes={
        <>
          <DocActions docs={sticks} id={id} hint="Matches sticks.json." />
          <div className="note-block">
            <h2>{def.name || 'No name yet'}</h2>
            {problem ? <p className="problem">Can't be saved yet: {problem}.</p> : <p>{FROM.find(([v]) => v === def.from)![1]}.</p>}
            <dl className="facts">
              {DETAILS.map(([detail, label, most], i) => [<dt key={`${detail}-t`}>{label}</dt>, <dd key={detail}>{`${triangles[i]} of ${most} triangles`}</dd>])}
            </dl>
          </div>
          <NewPair like={def} all={all} />
        </>
      }
    />
  );
}

/** Copies the open pair into a new draft. On the live page there is no repo to write to, so it goes on the clipboard. */
function NewPair({ like, all }: { like: StickDef; all: StickDef[] }) {
  const [name, setName] = useState('');
  const [status, setStatus] = useState('');
  useEffect(() => setStatus(''), [name]);
  const make = async () => {
    const pair = newPair(like, name.trim(), all);
    if (!import.meta.env.DEV) {
      await navigator.clipboard.writeText(JSON.stringify(pair, null, 2)).then(
        () => setStatus('Copied. Paste it into the chat to have Claude add it.'),
        () => setStatus('The browser blocked copying. Describe the pair in the chat instead.'),
      );
      return;
    }
    // The page reloads with the new file, straight to the new pair.
    const before = location.hash;
    location.hash = href('sticks', pair.id);
    const res = await fetch('/__studio/save/sticks', { method: 'POST', body: JSON.stringify(pair) }).catch(() => null);
    if (res?.ok) return;
    location.hash = before;
    setStatus(`Not added: ${res ? await res.text() : 'the dev server is not answering'}`);
  };
  return (
    <div className="note-block">
      <h2>New pair</h2>
      <p>Starts as a copy of {like.name}. It stays a draft, out of the game, until you change how you get it.</p>
      <TextField label="Name" value={name} maxLength={20} onChange={setName} />
      <div className="rowwrap">
        <button type="button" className="btn small" disabled={!name.trim()} onClick={() => void make()}>
          {import.meta.env.DEV ? 'Add draft' : 'Copy draft'}
        </button>
      </div>
      <p className="note" role="status">
        {status}
      </p>
    </div>
  );
}

const stripes = (of: string[]) => `linear-gradient(120deg, ${of.map((c, i) => `${c} ${(i / of.length) * 100}% ${((i + 1) / of.length) * 100}%`).join(', ')})`;
