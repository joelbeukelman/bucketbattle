import { useEffect, useState } from 'react';
import type { Pose } from '@bb/characters';
import type { CharacterDef, Rendition } from '@bb/schema';
import { Segmented, Select } from '@bb/ui';
import { Editor } from '../shared/Editor';
import { DocActions } from '../shared/DocActions';
import { characters, environments } from '../shared/docs';
import { imagesFor, referenceUrls } from '../shared/data';
import { Controls } from './Controls';
import { stats, Viewport } from './Viewport';
import { useView, type View } from './view';

const POSES: [Pose, string][] = [['apose', 'A-pose'], ['idle', 'Idle'], ['walk', 'Walking'], ['drum', 'Drumming']];
const VIEWS: [View, string][] = [['hero', 'Battle'], ['map', 'Street'], ['both', 'Both']];
const REFS: ['side' | 'overlay' | 'off', string][] = [['side', 'Beside'], ['overlay', 'Overlay'], ['off', 'Off']];

function Stats() {
  const [s, setS] = useState({ ...stats });
  useEffect(() => {
    const t = setInterval(() => setS({ ...stats }), 500);
    return () => clearInterval(t);
  }, []);
  return (
    <span className="stats" title="Budget: 15,000 triangles in battle, 2,000 on the street">
      {s.triangles.toLocaleString()} triangles, {s.height.toFixed(2)} m
    </span>
  );
}

/** Local studio only: the hosted page can't start downloads. */
async function download(def: CharacterDef, rendition: Rendition) {
  const { exportGlb } = await import('@bb/characters/export');
  const url = URL.createObjectURL(new Blob([await exportGlb(def, rendition)], { type: 'model/gltf-binary' }));
  const a = Object.assign(document.createElement('a'), { href: url, download: `${def.id}-${rendition}.glb` });
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

export function CharacterEditor({ id }: { id: string }) {
  const { def } = characters.useDoc(id);
  const envs = environments.useAll();
  const { pose, view, turntable, refMode, refOpacity, light, set } = useView();
  const [chosen, setChosen] = useState<string | null>(null);
  useEffect(() => setChosen(null), [id]);
  const images = imagesFor(id);
  const reference = chosen ?? (def.reference ? referenceUrls[def.reference] : images[0]?.url);

  return (
    <Editor
      notesLabel="Reference"
      edit={<Controls def={def} update={(fn) => characters.update(id, fn)} />}
      toolbar={
        <>
          <Segmented label="Pose" value={pose === 'drum' && def.instrument.kind === 'none' ? 'idle' : pose} options={def.instrument.kind === 'none' ? POSES.filter(([p]) => p !== 'drum') : POSES} onChange={(pose) => set({ pose })} />
          <Segmented label="Version" value={view} options={VIEWS} onChange={(view) => set({ view })} />
          <button className={`btn small ${turntable ? 'on' : ''}`} aria-pressed={turntable} onClick={() => set({ turntable: !turntable })}>
            Turntable
          </button>
          <Stats />
        </>
      }
      stage={
        <>
          <Viewport def={def} environment={envs.find((e) => e.id === light) ?? envs[0]!} />
          {refMode === 'overlay' && reference && <img className="ref-overlay" src={reference} alt="" style={{ opacity: refOpacity }} />}
        </>
      }
      notes={
        <>
          <DocActions docs={characters} id={id} hint={`Matches ${id}.json.`} />
          <div className="note-block">
            <div className="rowwrap">
              <Segmented label="Reference image" value={refMode} options={REFS} onChange={(refMode) => set({ refMode })} />
              {refMode === 'overlay' && <input type="range" min={0.1} max={0.9} step={0.05} value={refOpacity} aria-label="Overlay strength" onChange={(e) => set({ refOpacity: Number(e.target.value) })} />}
            </div>
            {refMode !== 'off' && (reference ? <img className="ref-main" src={reference} alt={`${def.name} concept`} /> : <p className="empty">No concept image yet. Send Claude a turnaround and it will appear here.</p>)}
            {images.length > 1 && (
              <div className="thumbs">
                {images.map((img) => (
                  <button key={img.path} className={reference === img.url ? 'on' : ''} onClick={() => setChosen(img.url)} aria-label={img.label} title={img.label}>
                    <img src={img.url} alt="" />
                  </button>
                ))}
              </div>
            )}
            <Select label="Lit by" value={light} options={envs.map((e) => [e.id, e.name] as const)} onChange={(light) => set({ light })} />
          </div>
          {import.meta.env.DEV && (
            <div className="note-block">
              <h2>3D file</h2>
              <p>A GLB for Blender or another engine, with the skeleton and its idle, walking and drumming loops.</p>
              <div className="rowwrap">
                <button className="btn small" onClick={() => void download(def, 'hero')}>
                  Battle version
                </button>
                <button className="btn small" onClick={() => void download(def, 'map')}>
                  Street version
                </button>
              </div>
            </div>
          )}
          <div className="note-block">
            <h2>Ask for changes</h2>
            <p>
              Describe it in the chat, for example “{def.name}: bigger ears, thicker chain”. Claude edits <code>{id}.json</code> and updates this page.
            </p>
          </div>
          <div className="note-block">
            <h2>History</h2>
            <ol className="history">
              {def.history.map((h, i) => (
                <li key={i}>
                  <time>{h.date}</time>
                  {h.note}
                </li>
              ))}
            </ol>
          </div>
        </>
      }
    />
  );
}
