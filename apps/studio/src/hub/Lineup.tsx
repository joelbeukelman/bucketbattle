import { useEffect, useMemo, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { applyPose, buildCharacter } from '@bb/characters';
import type { CharacterDef, EnvironmentDef } from '@bb/schema';
import { sunOffset } from '@bb/play';
import { LIGHTING } from '@bb/engine';
import { characters } from '../shared/docs';
import { href } from '../shared/route';

/** Width each character gets, in metres. The names below use the same equal columns, so they line up. */
const SLOT = 1.12;

/** The whole cast, live. Point at someone and they play. */
export function Lineup({ environment }: { environment: EnvironmentDef }) {
  const cast = characters.useAll();
  const dirty = characters.useDirty();
  const [active, setActive] = useState<string | null>(null);
  const { light } = environment;
  const sun = sunOffset(light, 8);
  return (
    <div className="lineup" onPointerLeave={() => setActive(null)}>
      <div className="lineup-inner">
        <Canvas className="lineup-canvas" orthographic dpr={[1, 2]} camera={{ position: [0, 1.6, 10], near: 0.1, far: 30 }} aria-hidden="true">
          <hemisphereLight args={[light.skyColor, light.groundColor, light.fillIntensity]} />
          <directionalLight position={[sun.x, sun.y, Math.abs(sun.z) * 1.5]} color={light.sunColor} intensity={light.sunIntensity} />
          <directionalLight position={[...LIGHTING.portraitFill.position]} color={LIGHTING.portraitFill.color} intensity={LIGHTING.portraitFill.intensity} />
          <Frame count={cast.length} />
          {cast.map((def, i) => (
            <Member key={def.id} def={def} x={(i - (cast.length - 1) / 2) * SLOT} playing={active === def.id} phase={i * 0.7} />
          ))}
        </Canvas>
        <ul className="lineup-names">
          {cast.map((c) => (
            <li key={c.id}>
              <a href={href('characters', c.id)} onPointerEnter={() => setActive(c.id)} onFocus={() => setActive(c.id)} onBlur={() => setActive(null)}>
                <b>
                  {c.name}
                  {dirty[c.id] ? <span className="dot" title="Unsaved edits" /> : null}
                </b>
                <small>{c.genre}</small>
              </a>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

/** Fits the row to the canvas width, feet near the bottom edge. */
function Frame({ count }: { count: number }) {
  const { camera, size } = useThree();
  useEffect(() => {
    const cam = camera as THREE.OrthographicCamera;
    cam.zoom = size.width / (count * SLOT);
    const height = size.height / cam.zoom;
    cam.position.set(0, height / 2 - 0.12 + 1.2, 10);
    cam.lookAt(0, height / 2 - 0.12, 0);
    cam.updateProjectionMatrix();
  }, [camera, size, count]);
  return null;
}

function Member({ def, x, playing, phase }: { def: CharacterDef; x: number; playing: boolean; phase: number }) {
  // Drums wait off stage until someone plays, so the row reads as a cast and not as kit.
  const idle = useMemo(() => buildCharacter({ ...def, instrument: { ...def.instrument, kind: 'none' } }, 'hero', 'idle'), [def]);
  // Built the first time someone points at them, then kept.
  const [wanted, setWanted] = useState(false);
  useEffect(() => void (playing && setWanted(true)), [playing]);
  // The kid has no drum yet, so they walk.
  const act = def.instrument.kind === 'none' ? 'walk' : 'drum';
  const drumming = useMemo(() => (wanted ? buildCharacter(def, 'hero', act) : null), [def, wanted, act]);
  useEffect(() => () => idle.dispose(), [idle]);
  useEffect(() => () => drumming?.dispose(), [drumming]);
  const still = useMemo(() => matchMedia('(prefers-reduced-motion: reduce)').matches, []);
  const show = playing && drumming ? drumming : idle;
  useFrame(({ clock }) => applyPose(show.rig, show === idle ? 'idle' : act, still ? 0 : clock.elapsedTime + phase));
  return <primitive object={show.root} position={[x, 0, 0]} dispose={null} />;
}
