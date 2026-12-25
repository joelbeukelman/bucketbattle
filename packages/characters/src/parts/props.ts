import * as THREE from 'three';
import type { CharacterDef } from '@bb/schema';
import type { Dims, Pose, Rig } from '../rig';
import { add, box, cyl, decal, disc, loft, lump, mat, plate, rect, rng, shade, torus } from '../geometry';
import { buildSunglasses, chestLocal, onTorso, stick, strap } from './wear';
import { stickSize, type Strikes } from '../drumming';
import { buildStick, STICK_LENGTH } from '../sticks';

const PATCH_COLORS = ['#d94a4a', '#3aa6a6', '#e6c84a', '#ece8df', '#8a5cc2', '#4f7d3a', '#e07b2e'];

/** Curb chain: real interlocking links in battle size, a simple loop on the street. */
function chain(d: Dims, rig: Rig, m: THREE.Material, o: { width: number; low: number; link: number; heavy?: boolean }) {
  // The heavy curb chain sits up on the neck, above the hood; fine chains lie on the collar.
  const top = d.shoulderY + d.H * (o.heavy && d.hero ? 0.03 : 0.014);
  const pts: THREE.Vector3[] = [new THREE.Vector3(0, chestLocal(d, top + d.H * 0.008), -d.torsoD * 0.42)];
  const front: [number, number][] = o.heavy ? [[-0.8, 0], [-1, 0.22], [-1, 0.6], [-0.72, 0.88], [0, 1], [0.72, 0.88], [1, 0.6], [1, 0.22], [0.8, 0]] : [[-0.98, 0.0], [-1, 0.3], [-0.86, 0.68], [-0.45, 0.94], [0, 1], [0.45, 0.94], [0.86, 0.68], [1, 0.3], [0.98, 0.0]];
  for (const [u, v] of front) {
    const { p, n } = onTorso(d, u * o.width, top - (top - o.low) * v);
    pts.push(p.addScaledVector(n, o.link * 0.9 + (v < 0.35 ? d.H * (o.heavy && d.hero ? 0.018 : 0.012) : 0)));
  }
  const curve = new THREE.CatmullRomCurve3(pts, true);
  if (!d.hero) return void add(rig.Spine2, new THREE.TubeGeometry(curve, 14, o.link * 1.1, 3, true), m);
  const n = Math.round(curve.getLength() / (o.link * (o.heavy ? 1.75 : 1.55)));
  const at = new THREE.Vector3();
  const X = new THREE.Vector3(1, 0, 0);
  for (let i = 0; i < n; i++) {
    curve.getPointAt(i / n, at);
    const g = torus(o.link, o.link * (o.heavy ? 0.36 : 0.36), { radial: 4, tubular: 7 });
    g.scale(1.25, o.heavy ? 1 : 0.82, 1);
    // Curb links all lean the same way and overlap; fine chains alternate.
    if (o.heavy) g.rotateZ(0.38);
    g.rotateX(o.heavy ? 0.62 : i % 2 ? 0.75 : -0.75);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(X, curve.getTangentAt(i / n)));
    add(rig.Spine2, g, m, [at.x, at.y, at.z]);
  }
}

export function buildAccessories(def: CharacterDef, d: Dims, rig: Rig) {
  const rand = rng(def.id + 'acc');
  const { hero, H } = d;
  for (const a of def.accessories) {
    const m = mat(a.color, a.kind === 'chain' || a.kind === 'earrings' ? 'metal' : 'matte');
    const c2 = a.color2 ?? shade(a.color, 0.1);
    if (a.kind === 'chain') {
      // A pendant means the longer, finer chain; without one it's the heavy rope.
      const pendant = !!a.color2;
      const low = d.shoulderY - d.torsoLen * (pendant ? 0.56 : 0.43);
      chain(d, rig, m, { heavy: !pendant, width: d.torsoW * (pendant ? 0.2 : 0.23), low, link: H * (pendant ? 0.0095 : 0.0135) * a.size });
      if (pendant) {
        stick(d, rig, plate(rect(H * 0.034 * a.size, H * 0.045 * a.size, 0.2), H * 0.016 * a.size), mat(a.color2!, 'metal'), 0, low - H * 0.026, { lift: 0.006 });
        if (hero) chain(d, rig, m, { width: d.torsoW * 0.15, low: d.shoulderY - d.torsoLen * 0.36, link: H * 0.0065 * a.size });
      }
    } else if (a.kind === 'medal') {
      const low = d.shoulderY - d.torsoLen * 0.4;
      for (const sx of [1, -1]) strap(d, rig, mat(c2, 'cloth'), [sx * d.torsoW * 0.03, low], [sx * d.torsoW * 0.23, d.shoulderY - H * 0.004], H * 0.022, { lift: 0.014 });
      const coin = (r: number, depth: number, color: string, lift: number) => stick(d, rig, plate(disc(r, r, hero ? 14 : 8), depth), mat(color, 'metal'), 0, low - H * 0.022, { lift });
      coin(H * 0.036, H * 0.01, a.color, 0.014);
      if (hero) coin(H * 0.024, H * 0.006, shade(a.color, 0.09), 0.025);
    } else if (a.kind === 'sunglasses') {
      buildSunglasses(d, rig, a.color);
    } else if (a.kind === 'backpack') {
      const y = chestLocal(d, d.hipY + d.torsoLen * 0.12);
      const z = -d.torsoD * 1.0;
      const [w, h, dp] = [d.torsoW * 0.5, d.torsoLen * 0.82, d.torsoD * 0.38];
      add(rig.Spine2, loft([{ y: 0, rx: w * 0.92, rz: dp * 0.9, n: 3.4 }, { y: h * 0.1, rx: w, rz: dp, n: 3.4 }, { y: h * 0.75, rx: w * 0.95, rz: dp * 0.9, n: 3.2 }, { y: h, rx: w * 0.6, rz: dp * 0.6, n: 2.6 }], { segments: hero ? 12 : 8, jitter: 0.03 }), m, [0, y, z]);
      add(rig.Spine2, loft([{ y: 0, rx: w * 0.72, rz: dp * 0.4, n: 3.4 }, { y: h * 0.32, rx: w * 0.7, rz: dp * 0.36, n: 3.4 }], { segments: 8 }), mat(c2), [0, y + h * 0.08, z - dp * 0.85]);
      for (const sx of [1, -1]) {
        strap(d, rig, m, [sx * d.torsoW * 0.44, d.hipY + d.torsoLen * 0.42], [sx * d.torsoW * 0.36, d.shoulderY - H * 0.004], H * 0.03, { lift: 0.012 });
        if (hero) stick(d, rig, plate(rect(H * 0.034, H * 0.016), H * 0.008), mat(c2), sx * d.torsoW * 0.42, d.hipY + d.torsoLen * 0.62, { lift: 0.018 });
      }
    } else if (a.kind === 'apron') {
      // Striped bib from the hips to the chest, a band across the top and one round the neck.
      const n = hero ? 9 : 5;
      const [low, top] = [d.hipY - H * 0.004, d.hipY + d.torsoLen * 0.74];
      const half = d.torsoW * 0.36;
      const w = (half * 2) / n;
      for (let i = 0; i < n; i++) {
        const x = -half + w * (i + 0.5);
        strap(d, rig, i % 2 ? mat(c2) : m, [x * 1.12, low], [x * 0.82, top], w * 1.14, { lift: 0.005 });
      }
      for (const sx of [1, -1]) strap(d, rig, m, [sx * half * 0.74, top - H * 0.004], [sx * d.torsoW * 0.2, d.shoulderY + H * 0.004], H * 0.014, { lift: 0.004 });
    } else if (a.kind === 'suspenders') {
      for (const sx of [1, -1]) {
        for (const back of [false, true]) strap(d, rig, m, [sx * d.torsoW * 0.3, d.hipY + H * 0.012], [sx * d.torsoW * 0.27, d.shoulderY + H * 0.004], H * 0.017, { back, lift: 0.002 });
        if (hero) stick(d, rig, plate(rect(H * 0.024, H * 0.016), H * 0.008), mat('#b9bcc2', 'metal'), sx * d.torsoW * 0.3, d.hipY + H * 0.03, { lift: 0.006 });
      }
    } else if (a.kind === 'wristbands') {
      // A messy stack of bands, different on each wrist.
      for (const side of ['Left', 'Right'] as const) {
        const n = hero ? 7 : 2;
        for (let i = 0; i < n; i++) {
          const c = i % 3 === 0 ? a.color : i % 3 === 1 ? c2 : PATCH_COLORS[Math.floor(rand() * PATCH_COLORS.length)]!;
          const r = d.armR * (d.sculpted ? 1.7 + rand() * 0.55 : 1.5 + rand() * 0.45);
          const h = d.foreArm * (0.36 / n);
          add(rig[`${side}ForeArm`], cyl(r, r, h * 0.95, { segments: hero ? 9 : 5 }), mat(c), [0, -d.foreArm * 0.6 - i * h * 1.05, 0], [(rand() - 0.5) * 0.25, 0, (rand() - 0.5) * 0.25]);
        }
      }
    } else if (a.kind === 'earrings') {
      const e = d.earScale;
      for (const sx of [1, -1]) add(rig.Head, torus(d.headH * 0.062, d.headH * 0.018, { radial: hero ? 5 : 3, tubular: hero ? 10 : 6 }), m, [sx * (d.headW * 0.485 + d.headH * 0.07 * e), d.headH * (0.4 - 0.135 * e - 0.045), d.headD * 0.0], [0, sx * 0.5, 0]);
    } else if (a.kind === 'sash') {
      // Over the character's right shoulder to the left hip, front and back.
      for (const back of [false, true]) strap(d, rig, m, [d.torsoW * 0.44, d.hipY + d.torsoLen * 0.06], [-d.torsoW * 0.2, d.shoulderY - H * 0.002], H * 0.04, { back, lift: 0.004, steps: hero ? 12 : 6 });
    } else if (a.kind === 'headphones') {
      // Worn round the neck: band behind, cups resting on the collarbones.
      const shellMat = mat(a.color, 'gloss');
      const y = chestLocal(d, d.shoulderY + H * 0.012);
      const [rx, rz] = [d.torsoW * 0.36, d.torsoD * 0.6];
      const open = 0.75;
      const pts = Array.from({ length: hero ? 13 : 7 }, (_, i, all = hero ? 12 : 6) => {
        const t = open + ((Math.PI * 2 - open * 2) * i) / all;
        return new THREE.Vector3(Math.sin(t) * rx, y + (1 - Math.cos(t)) * H * 0.012, Math.cos(t) * rz - d.torsoD * 0.04);
      });
      add(rig.Spine2, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), hero ? 20 : 8, H * 0.0095, hero ? 6 : 3), shellMat);
      const R = H * (hero ? 0.034 : 0.04);
      for (const sx of [1, -1]) {
        const at: [number, number, number] = [sx * Math.sin(open) * rx * 1.06, y - R * 0.55, Math.cos(open) * rz + R * 0.35];
        const cup = (r: number, depth: number, out: number, m2: THREE.Material) => {
          const g = cyl(r * 0.9, r, depth, { segments: hero ? 12 : 7 });
          g.translate(0, out, 0);
          g.rotateX(Math.PI / 2 - 0.35);
          g.rotateY(sx * 0.35);
          add(rig.Spine2, g, m2, at);
        };
        if (hero) cup(R * 0.92, R * 0.4, -R * 0.35, mat('#23262e', 'cloth'));
        cup(R, R * 0.55, 0, shellMat);
        cup(R * 0.62, R * 0.12, R * 0.33, mat(c2, 'gloss'));
      }
    } else if (a.kind === 'pencils') {
      // Two pencils pushed through the hair, crossing at the back: the first pair of sticks.
      const { headH: h, headD: dd } = d;
      const seg = hero ? 6 : 4;
      const r = h * (hero ? 0.026 : 0.034);
      const len = h * 1.0; // the points stay buried in the hair
      for (const sx of [1, -1]) {
        const piece = (geo: THREE.BufferGeometry, y: number, m2: THREE.Material) => {
          geo.translate(0, y, 0);
          geo.rotateZ(sx * -0.85);
          geo.rotateX(-0.12);
          add(rig.Head, geo, m2, [sx * h * 0.24, h * 1.24, -dd * (sx > 0 ? 0.24 : 0.34)]);
        };
        piece(cyl(r, r, len, { segments: seg }), 0, m);
        piece(cyl(r * 1.08, r * 1.08, h * 0.05, { segments: seg }), len / 2, mat('#b9bcc2', 'metal'));
        piece(cyl(r, r, h * 0.08, { segments: seg }), len / 2 + h * 0.06, mat(c2));
      }
    } else if (a.kind === 'patches') {
      // Badges sewn on the jacket: plate + inset motif. [x, height up the torso, round?, size]
      const spots: [number, number, boolean, number][] = [[0.4, 0.56, false, 1], [0.38, 0.33, false, 0.95], [0.36, 0.93, true, 0.7], [-0.38, 0.4, false, 0.9], [-0.36, 0.14, false, 0.65]];
      const badge = (color: string, inset: string, round: boolean, s: number, place: (g: THREE.BufferGeometry, m: THREE.Material, lift: number) => void) => {
        const outline = (k: number) => (round ? disc(s * 0.5 * k, s * 0.5 * k, 8) : rect(s * 1.15 * k, s * 0.9 * k));
        place(hero ? plate(outline(1), H * 0.007) : decal(outline(1), H * 0.006), mat(color), 0);
        if (hero) {
          place(plate(outline(0.68), H * 0.002), mat(inset), H * 0.007);
          place(plate(rect(s * 0.4, s * 0.14), H * 0.002), mat(color), H * 0.009);
        }
      };
      const cols = [...PATCH_COLORS];
      const pick = () => cols[Math.floor(rand() * cols.length)]!;
      const s = H * 0.046;
      for (const [x, y, round, k] of spots) badge(pick(), pick(), round, s * k, (g, mm, lift) => stick(d, rig, g, mm, x * d.torsoW, d.hipY + d.torsoLen * y, { lift: lift / H }));
      for (const [x, y, round, k] of [[-0.25, 0.75, false, 1], [0.2, 0.62, true, 1], [-0.1, 0.45, true, 0.8]] as [number, number, boolean, number][]) badge(pick(), pick(), round, s * k, (g, mm, lift) => stick(d, rig, g, mm, x * d.torsoW, d.hipY + d.torsoLen * y, { back: true, lift: lift / H }));
      for (const side of ['Left', 'Right'] as const) {
        const sx = side === 'Left' ? 1 : -1;
        const out = d.armR * (d.sculpted ? 2.45 : 3.05);
        badge(pick(), pick(), true, s * 0.95, (g, mm, lift) => add(rig[`${side}Arm`], g, mm, [sx * (out + lift), -d.upperArm * 0.12, 0], [0, (sx * Math.PI) / 2, 0]));
        badge(pick(), pick(), false, s * 0.85, (g, mm, lift) => add(rig[`${side}Arm`], g, mm, [sx * (out + d.armR * 0.12 + lift), -d.upperArm * 0.88, 0], [0, (sx * Math.PI) / 2, 0]));
      }
    }
  }
}

/** One upturned bucket (wider at the ground), lip ring on the bottom edge. */
function bucket(parent: THREE.Object3D, d: Dims, color: string, x: number, y: number, z: number, scale = 1) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  const h = d.H * 0.13 * scale;
  const R = d.H * 0.088 * scale;
  const seg = d.hero ? 16 : 9;
  // Moulded lip and two ribs, slightly dished base on top, wire handle at the side.
  const rings: [number, number][] = [[0, 1.05], [0.07, 1.06], [0.08, 0.99], [0.2, 0.975], [0.22, 1.02], [0.28, 1.01], [0.3, 0.955], [0.93, 0.84], [1, 0.8], [1, 0.7], [0.97, 0.68]];
  add(g, loft((d.hero ? rings : rings.filter((_, i) => [0, 1, 2, 7, 8].includes(i))).map(([yy, r]) => ({ y: yy * h, rx: R * r })), { segments: seg, capBottom: d.hero, paint: ({ row }) => (d.hero ? (row === 0 || row === 4 ? shade(color, -0.07) : row >= 8 ? shade(color, -0.04) : color) : row === 0 ? shade(color, -0.07) : color) }), mat(color, 'gloss'));
  if (d.hero) add(g, torus(R * 0.98, d.H * 0.0022, { radial: 4, tubular: 12, arc: Math.PI }), mat('#8d9096', 'metal'), [0, h * 0.25, 0], [-Math.PI / 2 + 0.25, 0, Math.PI]);
  parent.add(g);
  return h;
}

/** Round metal stand: a plate for the bucket, a brace ring and four legs. */
function bucketStand(parent: THREE.Object3D, d: Dims, x: number, height: number) {
  const steel = mat('#9a9da3', 'metal');
  const r = d.H * 0.078;
  add(parent, cyl(r * 1.15, r * 1.15, d.H * 0.012, { anchor: 'top', segments: d.hero ? 10 : 6 }), steel, [x, height, 0]);
  if (d.hero) add(parent, torus(r, d.H * 0.005, { radial: 4, tubular: 10 }), steel, [x, height * 0.35, 0], [Math.PI / 2, 0, 0]);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4 + 0.125) * Math.PI * 2;
    add(parent, cyl(d.H * 0.007, d.H * 0.007, height, { anchor: 'bottom', segments: d.hero ? 5 : 3, open: !d.hero }), steel, [x + Math.sin(a) * r, 0, Math.cos(a) * r]);
  }
}

/**
 * Instruments sit on the ground beside the character in A-pose / idle (sheet-style), and in
 * front at playing height for the drum pose. Sticks appear in the hands only when playing;
 * returns where they should land (see solveDrumming).
 */
export function buildInstrument(def: CharacterDef, d: Dims, rig: Rig, root: THREE.Object3D, pose: Pose): Strikes | null {
  const ins = def.instrument;
  if (ins.kind === 'none') return null;
  const playing = pose === 'drum';
  const g = new THREE.Group();
  g.name = 'instrument';
  root.add(g);
  const side = d.torsoW * 1.6 + d.H * 0.1;
  const rim = mat(ins.color2 ?? '#c8c8c8', 'metal');
  const headSkin = mat('#efe9dc');
  /** Playing surface relative to the instrument group: height, and each stick's distance from centre. */
  let top = 0;
  let spread = 0;

  const drum = (r: number, h: number, y: number) => {
    if (!d.hero) {
      // One painted loft: hoop, shell, hoop, skin.
      const skin = '#efe9dc';
      const rows: [number, number, string][] = [[0, 1.05, '#3f464c'], [0.14, 1.05, '#3f464c'], [0.14, 1, ins.color], [0.86, 1, '#3f464c'], [0.86, 1.05, '#3f464c'], [1.04, 1.05, skin]];
      add(g, loft(rows.map(([yy, k]) => ({ y: y + h * yy, rx: r * k })), { segments: 11, capBottom: false, paint: ({ row, v }) => (v === 1 ? skin : rows[row]![2]) }), mat(ins.color, 'gloss'));
      return;
    }
    const seg = d.hero ? 20 : 12;
    add(g, cyl(r, r, h, { anchor: 'bottom', segments: seg }), mat(ins.color, 'gloss'), [0, y, 0]);
    const hoop = mat('#3f464c', 'gloss');
    for (const yy of [y, y + h - h * 0.12]) add(g, cyl(r * 1.05, r * 1.05, h * 0.14, { anchor: 'bottom', segments: seg }), hoop, [0, yy, 0]);
    add(g, cyl(r * 0.96, r * 0.96, h * 0.02, { anchor: 'bottom', segments: seg }), headSkin, [0, y + h * 1.02, 0]);
    // Tension rods with a lug at each end.
    const lugs = d.hero ? 10 : 6;
    for (let i = 0; i < lugs; i++) {
      const a = (i / lugs) * Math.PI * 2;
      const [x, z] = [Math.sin(a) * r * 1.05, Math.cos(a) * r * 1.05];
      add(g, box(d.H * 0.006, h * 0.86, d.H * 0.006), rim, [x, y + h / 2, z], [0, a, 0]);
      if (d.hero) for (const k of [0.27, 0.73]) add(g, box(d.H * 0.012, h * 0.16, d.H * 0.012), rim, [x, y + h * k, z], [0, a, 0]);
    }
  };

  if (ins.kind === 'snare' || ins.kind === 'marching-snare') {
    const r = d.H * (ins.kind === 'snare' ? 0.085 : 0.1);
    const h = d.H * (ins.kind === 'snare' ? 0.055 : 0.085);
    if (playing) {
      // Slung low and a little forward, so the elbows can hang and the sticks angle down onto it.
      g.position.set(0, d.hipY - h * 0.5 - d.H * 0.09, d.torsoD * 0.9 + r + d.H * 0.07);
    } else {
      g.position.set(side, 0, 0.05);
    }
    drum(r, h, 0);
    top = h * 1.04;
    spread = r * 0.3;
  } else if (ins.kind === 'bucket-stack' || ins.kind === 'double-bucket') {
    if (playing) g.position.set(0, 0, d.torsoD + d.H * 0.13);
    else g.position.set(side, 0, 0.05);
    if (ins.kind === 'bucket-stack') {
      const h1 = bucket(g, d, ins.color, 0, 0, 0, 1.1);
      bucket(g, d, ins.color2 ?? shade(ins.color, 0.2), d.H * 0.2, 0, -d.H * 0.04, 0.85);
      top = h1 + bucket(g, d, ins.color2 ?? shade(ins.color, 0.2), 0, h1, 0, 0.8);
      spread = d.H * 0.025;
      add(g, cyl(d.H * 0.08, d.H * 0.08, d.H * 0.01, { segments: d.hero ? 10 : 7 }), mat('#d8c27a', 'metal'), [-d.H * 0.17, d.H * 0.25, 0], [0.2, 0, 0.1]);
      add(g, cyl(d.H * 0.005, d.H * 0.005, d.H * 0.25, { anchor: 'bottom', segments: d.hero ? 5 : 3, open: !d.hero }), mat('#666666', 'metal'), [-d.H * 0.17, 0, 0]);
    } else {
      // On low stands, rigged like a double-bass kit, so a tall standing drummer can reach.
      const lift = d.hipY * 0.4;
      for (const sx of [-1, 1]) bucketStand(g, d, sx * d.H * 0.1, lift);
      top = lift + bucket(g, d, ins.color, -d.H * 0.1, lift, 0);
      spread = d.H * 0.1;
      bucket(g, d, ins.color2 ?? ins.color, d.H * 0.1, lift, 0);
    }
  } else if (ins.kind === 'practice-pad') {
    const y = playing ? d.hipY - d.H * 0.07 : d.H * 0.32;
    g.position.set(playing ? 0 : side, 0, playing ? d.torsoD + d.H * 0.14 : 0.05);
    add(g, cyl(d.H * 0.006, d.H * 0.01, y, { anchor: 'bottom', segments: 5 }), mat('#333333', 'metal'));
    add(g, cyl(d.H * 0.055, d.H * 0.055, d.H * 0.014, { anchor: 'bottom', segments: 10 }), mat(ins.color), [0, y, 0]);
    add(g, cyl(d.H * 0.045, d.H * 0.045, d.H * 0.006, { anchor: 'bottom', segments: 10 }), mat(ins.color2 ?? '#2a2a2a'), [0, y + d.H * 0.014, 0]);
    top = y + d.H * 0.02;
    spread = d.H * 0.02;
  }

  if (!playing) return null;
  for (const s of ['Left', 'Right'] as const) holdStick(def, d, rig[`${s}Hand`]);
  const at = (x: number) => new THREE.Vector3(x, top, 0).add(g.position);
  return { Left: at(spread), Right: at(-spread) };
}

/** Bigger than life on the street, where a real one would be a pixel wide. */
const BIG = { hero: { long: 1, thick: 1.15 }, map: { long: 1.35, thick: 1.9 } };

/** One stick in a fist, running along the hand. `lean` tips it sideways, for two in one hand. */
function holdStick(def: CharacterDef, d: Dims, hand: THREE.Object3D, lean = 0) {
  const { start, length } = stickSize(d);
  const { pair } = def.instrument;
  if (!pair) {
    // The band's own.
    add(hand, cyl(d.H * 0.006, d.H * 0.008, length, { anchor: 'top', segments: d.hero ? 5 : 3 }), mat('#d9a05c'), [0, -start, 0]);
    if (d.hero) add(hand, lump(d.H * 0.0095, d.H * 0.013, d.H * 0.0095, { detail: 0 }), mat('#e3b476'), [0, -start - length + d.H * 0.012, 0]);
    return;
  }
  const { long, thick } = BIG[d.hero ? 'hero' : 'map'];
  const k = (length / STICK_LENGTH) * long;
  const wide = (length / STICK_LENGTH) * thick;
  const g = buildStick(pair, d.hero ? 'battle' : 'street');
  // The tip is away from the hand.
  g.scale(wide, k, wide).translate(0, -length * long, 0).rotateX(lean);
  add(hand, g, mat('#ffffff'), [0, -start, 0]);
}

/** Out and about, a drummer keeps both sticks in the right hand. */
export const carries = (def: CharacterDef, pose: Pose) => def.instrument.kind === 'none' && !!def.instrument.pair && (pose === 'idle' || pose === 'walk');
export function carrySticks(def: CharacterDef, d: Dims, rig: Rig) {
  for (const lean of [-0.15, 0.15]) holdStick(def, d, rig.RightHand, lean);
}
