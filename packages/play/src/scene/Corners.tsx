import { useEffect, useMemo, useRef, type MutableRefObject } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { CURB_HEIGHT, PAD } from '@bb/world';
import { stageSpot, type StageSpot } from '../battle/stage-layout';
import { reducedMotion } from '../battle/transition';
import type { Performance } from '../battle/BattleStage';
import { usePlay, type PlacedEncounter } from '../play-world';
import { useQuality } from '../quality';
import { live, useGame } from '../store';
import { applyCity } from './city-material';
import { cornerOf, CROWD, FOLLOWERS, wakeOf } from './corner';
import { crowd, disperse, drawCrowd, gather, stepCrowd } from './crowd';
import { People, PERFORM_DETAIL, STREET_DETAIL } from './people';
import { Pets } from './pets';
import { leadLines } from './leads';
import { PropKit } from './props';

/** The city waking up on the street (ADR-0009): the people, the lights, and the paint, which city-material.ts draws. */
export function Corners() {
  const play = usePlay();
  useMemo(() => gather(play), [play]);
  useEffect(() => disperse, []);
  return (
    <>
      <Crowd grow />
      <Festoons />
    </>
  );
}

/** The same people and lights behind a battle, moving to its beat. */
export function BattleCorners({ encounter, performance }: { encounter: PlacedEncounter; performance: MutableRefObject<Performance> }) {
  const { encounters } = usePlay();
  const corner = encounters.indexOf(encounter);
  const at = useMemo(() => stageSpot(encounter), [encounter]);
  useEffect(() => () => void (crowd.battle = null), []);
  useFrame(() => {
    const { beats, winner } = performance.current;
    crowd.battle = { corner, beats, cheer: winner === 'you' };
  });
  return (
    <>
      <Crowd at={at} />
      <Festoons />
    </>
  );
}

function Crowd({ grow = false, at }: { grow?: boolean; /** The battle they are seen behind. */ at?: StageSpot }) {
  const { encounters } = usePlay();
  // Room for the corners, whoever follows you, and everyone out on the pavements (street-life.ts).
  const people = useMemo(() => new People(encounters.length * CROWD + FOLLOWERS + WALKERS, !grow), [encounters.length, grow]);
  const pets = useMemo(() => new Pets(PETS), []);
  const leads = useMemo(() => leadLines(32), []);
  useEffect(() => () => people.dispose(), [people]);
  // The corners' crowds first, then whoever is out walking.
  useEffect(() => people.prepare([...crowd.fans, ...crowd.followers, ...crowd.walkers].map((s) => s.look.body)), [people]);
  useEffect(() => () => (pets.dispose(), leads.dispose()), [pets, leads]);
  useFrame(({ camera, size }) => {
    stepCrowd(grow && !useGame.getState().battle, reducedMotion());
    // Zoomed right out they are specks, and their shadows would be a second draw of everyone.
    people.shadows = pets.mesh.castShadow = !grow || live.cameraDist < 80;
    // Performing, the camera looks straight at the crowd (ADR-0023): the front rows get the battle build where there is room.
    if (grow) people.detail = useGame.getState().busking ? PERFORM_DETAIL : STREET_DETAIL;
    people.view(camera, size.height, useQuality.getState().tier);
    drawCrowd(people, pets, leads, at);
  });
  return (
    <>
      <primitive object={people.object} dispose={null} />
      <primitive object={pets.mesh} dispose={null} />
      <primitive object={leads.object} dispose={null} />
    </>
  );
}

/** Most people out walking, and animals (street-life.ts). */
const WALKERS = 22;
const PETS = 40;

const FLAGS = ['#e5573f', '#f6b91f', '#2fc6b8', '#7a55c7', '#e94fb0'];
const HEIGHT = 4.7;
/** How far into its battles a corner gets its lights. */
const LIT = 0.4;

/** Lights and flags strung up behind the corners that are well awake. All of them in two draws. */
function Festoons() {
  const { layout, encounters, world } = usePlay();
  const won = useGame((s) => s.won);
  const which = encounters.map((e) => (wakeOf(e, world.tiers.length, won) >= LIT ? 1 : 0)).join('');
  const { lit, glow } = useMemo(() => {
    const kit = new PropKit();
    kit.soft = true;
    encounters.forEach((e, n) => {
      const { poles } = cornerOf(layout, e);
      if (which[n] !== '1' || !poles.length) return;
      const base = CURB_HEIGHT;
      for (const [x, z] of poles) {
        kit.at(x, base, z, 0, 1, true);
        kit.cyl(0.3, 0.36, 0.22, '#3b3f58', [0, 0, 0], undefined, 6);
        kit.cyl(0.06, 0.09, HEIGHT + PAD, '#f4efe2', [0, 0, 0], undefined, 5);
      }
      const [[ax, az], [bx, bz]] = poles as [[number, number], [number, number]];
      const long = Math.hypot(bx - ax, bz - az);
      const facing = Math.atan2(-(bz - az), bx - ax);
      kit.at(ax, base, az, facing);
      for (const [top, sag, glows] of [[HEIGHT, 0.9, true], [HEIGHT - 0.75, 0.6, false]] as const) {
        const y = (k: number) => top - 4 * sag * k * (1 - k);
        const parts = Math.max(6, Math.round(long / 0.85));
        for (let i = 0; i < parts; i++) {
          const [a, b] = [i / parts, (i + 1) / parts];
          const run = Math.hypot((b - a) * long, y(b) - y(a));
          // A strip facing the camera: nobody sees the other sides of a string.
          kit.add(new THREE.PlaneGeometry(run, 0.045), '#2b2c36', [((a + b) / 2) * long, (y(a) + y(b)) / 2, 0], [0, 0, Math.atan2(y(b) - y(a), (b - a) * long)]);
          const at = ((a + b) / 2) * long;
          const hang = (y(a) + y(b)) / 2;
          if (glows) kit.add(new THREE.OctahedronGeometry(0.15, 0), i % 2 ? '#ffd98a' : '#ffb765', [at, hang - 0.14, 0], [0, 0, 0], 1.25);
          else kit.add(flag(), FLAGS[(i + n) % FLAGS.length]!, [at, hang, 0], [0.12, 0, 0]);
        }
      }
    });
    return kit.build();
  }, [layout, encounters.length, which]);
  useEffect(() => () => [lit, glow].forEach((g) => g.dispose()), [lit, glow]);
  const { litMat, glowMat } = useMemo(() => ({
    litMat: applyCity(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, side: THREE.DoubleSide }), { cutaway: true }),
    glowMat: applyCity(new THREE.MeshBasicMaterial({ vertexColors: true }), { cutaway: true }),
  }), []);
  useEffect(() => () => [litMat, glowMat].forEach((m) => m.dispose()), [litMat, glowMat]);
  const bulbs = useRef<THREE.Mesh>(null);
  useFrame(({ clock }) => {
    // Breathing, not blinking.
    if (!reducedMotion()) bulbs.current && glowMat.color.setScalar(1 + Math.sin(clock.elapsedTime * 1.7) * 0.12);
  });
  if (!lit.attributes.position) return null;
  return (
    <>
      <mesh geometry={lit} material={litMat} receiveShadow />
      <mesh ref={bulbs} geometry={glow} material={glowMat} />
    </>
  );
}

function flag() {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([-0.24, 0, 0, 0, -0.5, 0, 0.24, 0, 0], 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 0, 0, 0, 0], 2));
  g.computeVertexNormals();
  return g;
}
