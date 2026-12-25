import { useState, type ReactNode } from 'react';
import { StopDef, type PlaceKind, type StopPlay } from '@bb/schema';
import { RoomView } from '@bb/play';
import { Section, Segmented, Select, Slider, TextArea, TextField } from '@bb/ui';
import { DocActions } from '../shared/DocActions';
import { Editor } from '../shared/Editor';
import { characterFiles, rooms, stopFiles } from '../shared/data';
import { stops } from '../shared/docs';
import { href } from '../shared/route';
import { usePlayWorld } from '../shared/usePlayWorld';
import { everies, setEvery, turnBuild, turnCall, turnFoot, turnLayer, turnRhythm } from './beat';
import { StepGrid } from './StepGrid';

const PLAYS: Record<StopPlay, string> = {
  build: 'They knock and leave gaps. You fill each gap with something from the room, and any of it will do.',
  hold: 'You keep one thing going, steadily, until it carries on by itself under the next.',
  answer: 'They play a short phrase and you tap it back. The last one stays on.',
  quiet: 'Everything is on. You take things out until few enough are left.',
  march: 'An arcade game: visitors land in three lanes on the beat, and you hit each as it lands.',
  steps: 'Two shoes, two thumbs: you tap each pattern of left and right, then go faster.',
  layer: 'A bar goes round while you add to it in three inks. What you play is printed as a poster.',
};
const SAYS = [['hello', 'When you come in'], ['going', 'Part of the way'], ['full', 'Nearly there'], ['oops', 'After a slip'], ['after', 'Once your beat is playing']] as const;
/** Enough to buy anything: this is for looking round. */
const TIPS = 2000;
const bpm = (v: number) => `${v} bpm`;
const tips = (v: number) => `${v} tips`;

export function RoomEditor({ id }: { id: PlaceKind }) {
  return stopFiles.some((s) => s.id === id) ? <StopEditor id={id} /> : <ShopEditor id={id} />;
}

/** A room with something to play: its words, its beat and what it pays. */
function StopEditor({ id }: { id: PlaceKind }) {
  const { def } = stops.useDoc(id);
  const update = (fn: (d: StopDef) => void) => stops.update(id, fn);
  const problem = StopDef.safeParse(def).error?.issues[0]?.message;
  return (
    <RoomPage
      id={id}
      edit={
        <>
          <Section title="What they say">
            {SAYS.map(([key, label]) => def.says[key] !== undefined && <TextArea key={key} label={label} value={def.says[key]!} maxLength={110} onChange={(v) => update((d) => void (d.says[key] = v))} />)}
          </Section>
          <Section title="The beat">
            <Slider label="Speed" min={60} max={160} step={1} format={bpm} value={def.bpm} onChange={(v) => update((d) => void (d.bpm = v))} />
            <Beat def={def} update={update} />
          </Section>
          <Section title="Tips">
            <Slider label="Paid the first time" min={1} max={50} step={1} format={tips} value={def.tips} onChange={(v) => update((d) => void (d.tips = v))} />
          </Section>
          <Section title="Things you play" closed>
            {def.things.map((t, i) => (
              <div className="pair" key={t.id}>
                <TextField label="Name" value={t.name} maxLength={18} onChange={(v) => update((d) => void (d.things[i]!.name = v))} />
                <TextField label="Sounds like" value={t.word} maxLength={6} onChange={(v) => update((d) => void (d.things[i]!.word = v))} />
              </div>
            ))}
            <p>These are the words on the buttons. The sounds themselves are made in code: describe a new one in the chat.</p>
          </Section>
        </>
      }
      notes={
        <>
          <DocActions docs={stops} id={id} hint="Matches stops.json." />
          <div className="note-block">
            <h2>How it plays</h2>
            <p>{PLAYS[def.play]}</p>
            <p>New words show at once. A new beat starts the room again.</p>
            {problem && <p className="problem">Can't be saved yet: {problem}.</p>}
          </div>
        </>
      }
    />
  );
}

/** Drum shop and record shop: they sell things, and what they sell has its own page or is in code. */
function ShopEditor({ id }: { id: PlaceKind }) {
  const sticks = id === 'drum-shop';
  return (
    <RoomPage
      id={id}
      edit={
        <Section title="For sale">
          {sticks ? (
            <p>
              Everything on this wall is a pair of sticks. Change names, prices and colors in <a href={href('sticks')}>Sticks</a>.
            </p>
          ) : (
            <p>Every record is a radio station. They can't be edited in the studio yet: describe the change in the chat.</p>
          )}
        </Section>
      }
      notes={
        <div className="note-block">
          <h2>How it plays</h2>
          <p>{sticks ? 'Tap a pair to look at it, buy it with tips and take it in your hands.' : 'Tap a record to hear it. Buy it and the radio plays it anywhere.'}</p>
          <p>You come in with {TIPS} tips here, so you can try buying.</p>
        </div>
      }
    />
  );
}

function RoomPage({ id, edit, notes }: { id: PlaceKind; edit: ReactNode; notes: ReactNode }) {
  const { name, keeperId, on } = rooms.find((r) => r.id === id)!;
  const { play, error } = usePlayWorld(on[0]!.id);
  const [frame, setFrame] = useState<'phone' | 'fill'>('phone');
  /** No room for both next to each other: either the controls are under the room, or it has the whole page. */
  const [small] = useState(() => matchMedia('(max-width: 1080px)').matches);
  const [run, setRun] = useState(0);
  return (
    <Editor
      notesLabel="Notes"
      edit={edit}
      toolbar={
        <>
          <Segmented label="Screen" value={frame} options={small ? [['phone', 'Edit'], ['fill', 'Play']] : [['phone', 'Phone'], ['fill', 'Full']]} onChange={setFrame} />
          <button type="button" className="btn small" onClick={() => setRun(run + 1)}>
            Start over
          </button>
        </>
      }
      stage={<div className={`play-frame room-frame ${frame}`}>{play ? <RoomView key={run} play={play} kind={id} tips={stopFiles.some((s) => s.id === id) ? 0 : TIPS} /> : <p className="empty in-stage">This room can't be opened: {error}.</p>}</div>}
      notes={
        <>
          {notes}
          <div className="note-block">
            <h2>{name}</h2>
            <p>
              Run by <a href={href('characters', keeperId)}>{characterFiles.find((c) => c.id === keeperId)!.name}</a>. On {on.map((w, i) => [i ? ' and ' : '', <a key={w.id} href={href('playtest', w.id)}>{w.name}</a>])}.
            </p>
            <p>The room itself, its furniture, colors and light, is made in code. Describe a change to it in the chat.</p>
          </div>
        </>
      }
    />
  );
}

/** The part of the beat each way of playing has of its own. */
function Beat({ def, update }: { def: StopDef; update: (fn: (d: StopDef) => void) => void }) {
  /** Edits the stop as the kind it is. */
  const edit = <P extends StopPlay>(play: P, fn: (d: Extract<StopDef, { play: P }>) => void) => update((d) => d.play === play && fn(d as Extract<StopDef, { play: P }>));
  const named = (id: string) => def.things.find((t) => t.id === id)!.name;
  const bar = <T,>(of: (step: number) => T) => Array.from({ length: def.steps }, (_, n) => of(n));
  const layers = (of: Record<string, number[]>) => def.things.map((t) => ({ id: t.id, label: t.name, cells: bar((n) => ({ text: of[t.id]!.includes(n) ? t.word : '', strong: of[t.id]!.includes(n) })) }));
  switch (def.play) {
    case 'build':
      return (
        <>
          <StepGrid label="The bar" rows={[{ id: 'bar', label: 'Filled: they knock. Outlined: a gap for you', cells: bar((n) => ({ text: def.knock.includes(n) ? 'knock' : def.gaps.includes(n) ? 'gap' : '', strong: def.knock.includes(n) })) }]} onStep={(_, n) => edit('build', (d) => turnBuild(d, n))} />
          <p>Click a step to change it. It needs a knock, and two to four gaps.</p>
        </>
      );
    case 'hold':
      return (
        <>
          {def.rounds.map((r, i) => (
            <div className="lot" key={i}>
              <h3>
                {i + 1}. {named(r.thing)}
              </h3>
              <Select label="Sounds" value={String(r.every)} options={everies(def.steps).map((n) => [String(n), n === 1 ? 'on every step' : n === def.steps ? 'once a bar' : `every ${n} steps`] as const)} onChange={(v) => edit('hold', (d) => setEvery(d, i, Number(v)))} />
              {r.every > 1 && <Slider label="First on step" min={1} max={r.every} step={1} value={r.from + 1} onChange={(v) => edit('hold', (d) => void (d.rounds[i]!.from = v - 1))} />}
              <Slider label="Steady taps needed" min={4} max={12} step={1} value={r.taps} onChange={(v) => edit('hold', (d) => void (d.rounds[i]!.taps = v))} />
            </div>
          ))}
        </>
      );
    case 'answer':
      return (
        <>
          {def.calls.map((call, i) => (
            <div className="lot" key={i}>
              <h3>Phrase {i + 1}</h3>
              <StepGrid label={`Phrase ${i + 1}`} rows={def.things.map((t) => ({ id: t.id, label: t.name, cells: bar((n) => ({ text: call.some(([s, id]) => s === n && id === t.id) ? t.word : '', strong: call.some(([s, id]) => s === n && id === t.id) })) }))} onStep={(row, n) => edit('answer', (d) => turnCall(d, i, d.things[row]!.id, n))} />
            </div>
          ))}
          <p>One thing at a time, and at least two in a phrase.</p>
        </>
      );
    case 'quiet':
      return (
        <>
          <Slider label="Quiet enough with" min={1} max={def.things.length - 1} step={1} format={(v) => `${v} left on`} value={def.leave} onChange={(v) => edit('quiet', (d) => void (d.leave = v))} />
          <StepGrid label="What each one plays" rows={layers(def.layers)} onStep={(row, n) => edit('quiet', (d) => turnLayer(d, d.things[row]!.id, n))} />
        </>
      );
    case 'march':
      return (
        <>
          <Slider label="Gets you on the board" min={50} max={1000} step={10} value={def.goal} onChange={(v) => edit('march', (d) => void (d.goal = v))} />
          <Slider label="Score to beat" min={100} max={5000} step={50} value={def.top} onChange={(v) => edit('march', (d) => void (d.top = v))} />
          <StepGrid label="How they land" rows={def.rhythms.map((r, i) => ({ id: String(i), label: i ? `Rhythm ${i + 1}` : 'Rhythm 1, the easiest', cells: [...r].map((c) => ({ text: c === 'x' ? 'lands' : '', strong: c === 'x' })) }))} onStep={(row, n) => edit('march', (d) => turnRhythm(d, row, n))} />
          <StepGrid label="At the door afterwards" rows={layers(def.layers)} onStep={(row, n) => edit('march', (d) => turnLayer(d, d.things[row]!.id, n))} />
          <p>The first grid is the game. The three buttons below it play at the door afterwards.</p>
        </>
      );
    case 'steps':
      return (
        <>
          <Slider label="Faster each time by" min={2} max={20} step={1} format={bpm} value={def.faster} onChange={(v) => edit('steps', (d) => void (d.faster = v))} />
          {def.rounds.map((r, i) => (
            <div className="lot" key={i}>
              <TextField label={`Step ${i + 1}`} value={r.name} maxLength={18} onChange={(v) => edit('steps', (d) => void (d.rounds[i]!.name = v))} />
              <StepGrid label={`Feet of step ${i + 1}`} rows={(['L', 'R'] as const).map((foot) => ({ id: foot, label: foot === 'L' ? 'Left' : 'Right', cells: [...r.feet].map((f) => ({ text: f === foot ? 'tap' : '', strong: f === foot })) }))} onStep={(_, n) => edit('steps', (d) => turnFoot(d, i, n))} />
            </div>
          ))}
        </>
      );
    case 'layer':
      return <TextField label="On the poster" value={def.poster} maxLength={12} onChange={(v) => edit('layer', (d) => void (d.poster = v))} />;
  }
}
