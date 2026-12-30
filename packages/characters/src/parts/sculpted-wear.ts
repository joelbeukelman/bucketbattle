import * as THREE from 'three';
import type { CharacterDef } from '@bb/schema';
import type { Weigh } from '../consolidate';
import type { Dims, Rig } from '../rig';
import { add, box, cyl, loft, lump, mat, mix, noise, plate, rect, rng, shade, torus, type LoftOpts, type Ring } from '../geometry';
import { buildHair, eyeLayout } from './body';
import { buildAccessories } from './props';
import { buildHat, chestLocal, onTorso, print, stick, strap, strapAcross, zip } from './wear';
import { elbowed, hide, SIDES, step, yoke, type Put } from './sculpted';

/** Tops, hats, hair and trinkets of the sculpted form. Sizes are shares of standing height, measured off each turnaround. */

// ---------------------------------------------------------------- tops

/** [up from the hips (0) to the shoulder line (1), half width, half depth, forward] */
type Cut = [v: number, rx: number, rz: number, z?: number][];
/** [down from the shoulder (0) to the wrist (1), half width, half depth, outward] */
type Tube = [v: number, rx: number, rz: number, x?: number][];

export function dress(def: CharacterDef, d: Dims, rig: Rig, put: Put) {
  const { H, hipY, shoulderY: top } = d;
  const t = def.top;
  const wide = def.body.shoulders;
  const c2 = t.color2 ?? shade(t.color, -0.1);
  const cloth = (c: string) => mat(c, 'cloth');
  const cut = (rows: Cut, n = 2.7): Ring[] => rows.map(([v, rx, rz, z]) => ({ y: hipY + d.torsoLen * v, rx: H * rx * wide, rz: H * rz, z: H * (z ?? 0), n: v > 1 ? 2.2 : n }));
  /** Cloth is never one flat colour: each facet is a hair lighter or darker. */
  const weave = (c: string, seed = 4): LoftOpts['paint'] => ({ row, col }) => shade(c, (noise(row, col, seed) - 0.5) * 0.0072);
  /** Broad folds: columns break at different heights. */
  const fold = (amount: number): LoftOpts['shape'] => (p, _a, row, col) => void (row > 0 && row < 4 && (p.y += (noise(col % 14, row, 5) - 0.5) * H * amount));
  const shell = (rings: Ring[], c: string, o: LoftOpts = {}) => put('Spine2', loft(rings, { segments: 12, jitter: 0.04, seed: 6, capTop: false, shape: fold(0.03), paint: weave(c), ...o }), cloth(c), yoke(d));
  const crew = (c: string, r = 0.026) => {
    const g = torus(H * r, H * 0.0052, { radial: 4, tubular: 12 });
    g.rotateX(Math.PI / 2 - 0.16);
    g.translate(0, top + H * 0.008, H * 0.002);
    put('Spine2', g, cloth(c));
  };

  const y0 = top - d.armR * 1.3;
  const len = d.upperArm + d.foreArm;
  const elbow = y0 - d.upperArm;
  /** One layer on both arms, bending with the elbow and sharing the shoulder with the chest. */
  const sleeve = (line: Tube, c: string, o: LoftOpts & { skin?: boolean } = {}) => {
    for (const [side, sx] of SIDES) {
      const weigh: Weigh = (p) => {
        const fore = 1 - step(p.y, elbow - H * 0.03, elbow + H * 0.03);
        const chest = step(p.y, y0 - H * 0.035, y0 + H * 0.02) * 0.4;
        return [[`${side}Arm`, 1 - fore - chest], [`${side}ForeArm`, fore], [`${side}Shoulder`, chest]];
      };
      const rings = line.map(([v, rx, rz, x]): Ring => ({ y: y0 - v * len, rx: H * rx, rz: H * rz, x: sx * (d.shoulderX + H * (x ?? 0)), n: 2.5 })).reverse();
      put(`${side}Arm`, loft(elbowed(rings, elbow, H), { segments: 10, jitter: o.skin ? 0.03 : 0.06, seed: 4 + sx, paint: o.skin ? undefined : weave(c, 6 + sx), ...o }), o.skin ? mat(c) : cloth(c), weigh);
    }
  };
  /** Fills the shoulder when the arm goes up and the sleeve turns inside the chest. */
  const ball = (r: number, c: string) => {
    for (const [side, sx] of SIDES) put(`${side}Arm`, lump(H * r, H * r, H * r * 1.2, { detail: 1 }).translate(sx * (d.shoulderX - H * 0.008), y0 - H * 0.004, 0), cloth(c));
  };
  const a = d.armR / H;

  if (t.kind === 'tee' || t.kind === 'raglan') {
    if (t.kind === 'raglan') return baseballTee(def, d, rig, put, { cut, shell, sleeve, ball });
    const long = !!t.color3;
    const sleeves = t.color;
    // The long one hangs like a dress; the short one is tucked in.
    d.torso = long
      ? cut([[-0.13, 0.0705, 0.057], [0.1, 0.0675, 0.054], [0.45, 0.064, 0.05], [0.8, 0.061, 0.045], [0.95, 0.054, 0.039], [1.02, 0.037, 0.032], [1.06, 0.026, 0.026]])
      : cut([[0.22, 0.0585, 0.05], [0.33, 0.0605, 0.053], [0.5, 0.058, 0.05], [0.8, 0.057, 0.045], [0.94, 0.05, 0.038], [1.02, 0.034, 0.03], [1.06, 0.026, 0.025]]);
    shell(d.torso, t.color, { paint: weave(t.color) });
    crew(shade(sleeves, long ? 0.04 : -0.04));
    const end = long ? 0.425 : 0.29;
    sleeve([[-0.06, 0.011, 0.018, -0.03], [-0.01, 0.0195, 0.029, -0.015], [0.08, 0.025, 0.035, -0.005], [end * 0.6, 0.0275, 0.039], [end, long ? 0.032 : 0.029, long ? 0.045 : 0.038, 0.003]], sleeves, { capBottom: true });
    ball(0.021, sleeves);
    sleeve([[0.12, a * 1.2, a * 1.35], [0.28, a * 1.24, a * 1.38], [0.45, a * 1.02, a * 1.12], [0.64, a * 1.22, a * 1.34], [0.76, a * 1.1, a * 1.2], [0.94, a * 0.82, a * 0.96], [1.03, a * 0.84, a * 1.02]], def.skin, { segments: 8, skin: true });
    if (t.color2) print(def, d, rig);
  } else if (t.kind === 'bomber') {
    const under = t.under ?? '#1f4d3a';
    shell(cut([[-0.125, 0.094, 0.073], [0.1, 0.092, 0.072], [0.6, 0.074, 0.058], [0.95, 0.056, 0.042], [1.03, 0.034, 0.032]]), under);
    const gap = 0.4;
    const rows: Cut = [[0.075, 0.103, 0.083], [0.13, 0.1085, 0.09], [0.45, 0.1, 0.082], [0.8, 0.0935, 0.069], [0.93, 0.082, 0.058], [1.02, 0.056, 0.045], [1.07, 0.036, 0.036]];
    const outer = cut(rows, 3);
    shell(outer, t.color, { gap, segments: 16, shape: fold(0.018) });
    // Knitted waistband, with a tab of jacket cloth at each side of the zip.
    shell(cut([[-0.02, 0.0965, 0.079], [-0.005, 0.1, 0.0815], [0.09, 0.101, 0.082]], 3), c2, { gap, segments: 16, shape: undefined, paint: ({ col }) => (col < 3 || col > 15 ? t.color : col % 2 ? shade(c2, 0.015) : c2) });
    d.torso = outer;
    for (const sx of [1, -1]) zip(d, rig, cut([[-0.02, 0.099, 0.082], ...rows], 3), sx * gap, '#191a1d');
    collarHood(d, put, under);
    sleeve([[-0.06, 0.014, 0.022, -0.032], [-0.015, 0.026, 0.036, -0.014], [0.08, 0.032, 0.043, -0.005], [0.38, 0.035, 0.047], [0.7, 0.0415, 0.0525, 0.002], [0.85, 0.045, 0.056, 0.004], [0.905, 0.039, 0.049, 0.003]], t.color);
    ball(0.028, t.color);
    sleeve([[0.89, 0.0355, 0.0435, 0.003], [0.92, 0.0375, 0.0455, 0.003], [1.05, 0.0345, 0.042, 0.002]], under, { segments: 12 });
    if (t.color3) {
      const panel = cloth(t.color3);
      for (const sx of [1, -1]) stick(d, rig, plate(rect(H * 0.046, H * (sx > 0 ? 0.03 : 0.052), 0.08), H * 0.004), panel, sx * H * 0.066, hipY + d.torsoLen * (sx > 0 ? 0.8 : 0.765));
      for (const [side, sx] of SIDES) add(rig[`${side}Arm`], plate(rect(H * 0.06, H * 0.034, 0.1), H * 0.004, 0.95, H * 0.012), panel, [sx * H * 0.0335, -d.upperArm * 0.34, 0], [0, (sx * Math.PI) / 2, 0]);
    }
  } else if (t.kind === 'flannel-open') {
    const [red, navy] = [t.color, c2];
    // Buffalo check: bright where two red bands cross, plum where one does, navy where none do.
    const plaid = ({ row, col }: { row: number; col: number }) => {
      const [p, q] = [row % 2, Math.floor((col + 1) / 2) % 2];
      return p && q ? red : p || q ? mix(red, navy, 0.6) : navy;
    };
    const under = t.under ?? '#2ec4b6';
    shell(cut([[-0.005, 0.058, 0.052], [0.2, 0.057, 0.05], [0.7, 0.052, 0.042], [0.95, 0.043, 0.034], [1.03, 0.028, 0.028]]), under);
    crew(shade(under, -0.05), 0.024);
    const rows: Cut = [[-0.065, 0.081, 0.081], [0.2, 0.079, 0.072], [0.6, 0.077, 0.058], [0.86, 0.077, 0.049], [0.96, 0.07, 0.043], [1.03, 0.045, 0.036], [1.08, 0.03, 0.03]];
    const outer = cut(rows);
    shell(outer, red, { gap: 0.5, segments: 26, rows: 13, jitter: 0.012, shape: undefined, paint: plaid });
    d.torso = cut(rows.map(([v, rx, rz]) => [v, rx, rz * 0.94]));
    // Stand-up collar with two long points.
    put('Spine2', loft([{ y: top + H * 0.004, rx: H * 0.034, rz: H * 0.031 }, { y: top + H * 0.032, rx: H * 0.034, rz: H * 0.033, z: -H * 0.004 }, { y: top + H * 0.03, rx: H * 0.029, rz: H * 0.028, z: -H * 0.004 }], { segments: 10, gap: 0.75, capTop: false, capBottom: false, paint: ({ col }) => (col % 3 ? navy : mix(red, navy, 0.5)) }), cloth(navy));
    for (const sx of [1, -1]) {
      const pts: [number, number][] = [[-H * 0.004, -H * 0.028], [H * 0.03, -H * 0.012], [H * 0.02, H * 0.02], [-H * 0.006, H * 0.024]];
      const g = plate(sx > 0 ? pts : pts.map(([x, y]) => [-x, y] as [number, number]).reverse(), H * 0.005, 0.95, H * 0.004);
      g.rotateX(-0.45);
      g.rotateY(sx * 0.5);
      g.translate(sx * H * 0.024, top + H * 0.01, H * 0.034);
      put('Spine2', g, cloth(mix(red, navy, 0.55)));
    }
    sleeve([[-0.06, 0.011, 0.018, -0.03], [-0.01, 0.021, 0.03, -0.014], [0.08, 0.026, 0.0355, -0.004], [0.35, 0.028, 0.038], [0.65, 0.033, 0.043, 0.002], [0.8, 0.036, 0.046, 0.003]], red, { rows: 9, segments: 12, jitter: 0.02, paint: ({ row, col }) => plaid({ row: row + 1, col }) });
    ball(0.017, mix(red, navy, 0.6));
    sleeve([[0.775, 0.038, 0.049, 0.003], [0.795, 0.0405, 0.051, 0.003], [0.86, 0.0385, 0.048, 0.003], [0.865, 0.03, 0.038, 0.003]], navy, { segments: 12, capTop: true });
    // Dark undershirt cuffs and a gold band on each wrist.
    sleeve([[0.84, 0.0215, 0.0255], [0.9, 0.0225, 0.0265], [0.915, 0.02, 0.024], [0.93, 0.0225, 0.0265], [1.01, 0.0195, 0.0235]], '#23252b', { segments: 8 });
    for (const [side] of SIDES) add(rig[`${side}Hand`], cyl(H * 0.0195, H * 0.0205, H * 0.012, { segments: 8 }), mat('#d9a52c', 'metal'), [0, -H * 0.004, 0], [0.12, 0, 0.1]);
  } else if (t.kind === 'colorblock-jacket') {
    const under = t.under ?? '#c2357a';
    const navy = t.color3 ?? '#1f2a44';
    // Sweater with a band of jacket colour across the chest, cut in a V.
    shell(cut([[-0.03, 0.085, 0.068], [0.2, 0.082, 0.066], [0.55, 0.07, 0.056], [0.85, 0.058, 0.044], [0.97, 0.045, 0.035], [1.05, 0.028, 0.027]]), under, { rows: 12, segments: 14, shape: (p, r, row) => void (row >= 8 && row <= 11 && (p.y -= Math.max(0, Math.cos(r)) ** 6 * H * (row > 9 ? 0.02 : 0.004))), paint: ({ row }) => (row === 8 || row === 9 ? mix(t.color, '#ffffff', 0.06) : shade(under, (row % 2) * 0.012)) });
    crew(under, 0.024);
    shell(cut([[-0.1, 0.084, 0.069], [-0.085, 0.0875, 0.0715], [0.01, 0.088, 0.072]]), navy, { shape: undefined });
    const gap = 0.62;
    const rows: Cut = [[0.0, 0.1, 0.082], [0.06, 0.1045, 0.086], [0.4, 0.093, 0.074], [0.78, 0.077, 0.057], [0.93, 0.064, 0.047], [1.02, 0.046, 0.039], [1.08, 0.036, 0.035]];
    const outer = cut(rows);
    shell(outer, t.color, { gap, segments: 14, shape: fold(0.02) });
    for (const sx of [1, -1]) {
      zip(d, rig, outer, sx * gap, sx > 0 ? '#c8402a' : mix(c2, '#f3dfa8', 0.5));
      // Drawcord ends hanging below the hem.
      const g = box(H * 0.005, H * 0.026, H * 0.005, { anchor: 'top' });
      g.translate(sx * H * 0.062, hipY + H * 0.004, H * 0.074);
      put('Spine2', g, cloth(c2));
    }
    d.torso = outer;
    // Stand-up collar, and the hood lying in a thick roll behind it.
    put('Spine2', loft([{ y: top + H * 0.004, rx: H * 0.045, rz: H * 0.039 }, { y: top + H * 0.05, rx: H * 0.047, rz: H * 0.042, z: -H * 0.004 }, { y: top + H * 0.047, rx: H * 0.04, rz: H * 0.036, z: -H * 0.004 }, { y: top - H * 0.002, rx: H * 0.034, rz: H * 0.03 }], { segments: 10, gap: 0.85, capTop: false, capBottom: false }), cloth(navy));
    put('Spine2', loft([{ y: top - H * 0.012, rx: H * 0.07, rz: H * 0.062 }, { y: top + H * 0.02, rx: H * 0.078, rz: H * 0.074 }, { y: top + H * 0.066, rx: H * 0.077, rz: H * 0.077 }, { y: top + H * 0.08, rx: H * 0.068, rz: H * 0.068 }, { y: top + H * 0.05, rx: H * 0.048, rz: H * 0.046 }].map((r) => ({ ...r, z: -H * 0.092, n: 2.6 })), { segments: 11, jitter: 0.05, paint: weave(t.color, 9) }), cloth(t.color));
    sleeve([[-0.07, 0.012, 0.02, -0.03], [-0.015, 0.0225, 0.033, -0.013], [0.1, 0.029, 0.04, -0.003], [0.35, 0.0335, 0.0445, 0.002], [0.54, 0.0385, 0.049, 0.005]], c2, { capBottom: false });
    ball(0.025, c2);
    sleeve([[0.53, 0.0385, 0.049, 0.005], [0.68, 0.0455, 0.054, 0.008], [0.82, 0.0495, 0.0565, 0.01], [0.875, 0.043, 0.049, 0.008], [0.89, 0.028, 0.032, 0.004]], t.color, { capTop: false });
    sleeve([[0.87, 0.0255, 0.029, 0.004], [1.02, 0.0225, 0.026, 0.002]], navy, { segments: 14, paint: ({ col }) => (col % 2 ? shade(navy, 0.03) : navy) });
  } else if (t.kind === 'band-jacket') bandJacket(def, d, rig, put, { cut, shell, sleeve, ball });
}

/** Big soft hood standing round the neck: high behind the head, folded down to a V at the throat. */
function collarHood(d: Dims, put: Put, color: string) {
  const { H, shoulderY: top } = d;
  const ring = (dy: number, rx: number, rz: number, z: number): Ring => ({ y: top + H * dy, rx: H * rx, rz: H * rz, z: H * z, n: 2.4 });
  put(
    'Spine2',
    loft([ring(-0.012, 0.074, 0.055, -0.004), ring(0.02, 0.094, 0.078, -0.012), ring(0.058, 0.0925, 0.08, -0.016), ring(0.092, 0.082, 0.071, -0.017), ring(0.1, 0.066, 0.057, -0.014), ring(0.06, 0.05, 0.044, -0.008), ring(0.0, 0.036, 0.034, 0)], {
      segments: 14,
      capBottom: false,
      capTop: false,
      jitter: 0.045,
      seed: 5,
      shape: (p, a, row) => {
        const front = Math.max(0, Math.cos(a));
        const back = Math.max(0, -Math.cos(a));
        p.y -= front ** 2 * H * [0.004, 0.022, 0.044, 0.064, 0.07, 0.046, 0.02][row]!;
        // The two halves meet in a notch.
        if (row > 0 && row < 5) p.z -= Math.max(0, Math.cos(a) - 0.9) * H * 0.12;
        if (row > 0 && row < 4) p.z -= back ** 1.5 * H * [0, 0.022, 0.016, 0.004][row]!;
      },
      paint: ({ row, col }) => (row >= 4 ? mix(color, '#04100e', 0.55) : shade(color, (noise(row, col, 8) - 0.5) * 0.009 + (row === 3 ? 0.02 : 0))),
    }),
    mat(color, 'cloth'),
  );
}

interface Kit {
  cut: (rows: Cut, n?: number) => Ring[];
  shell: (rings: Ring[], c: string, o?: LoftOpts) => void;
  sleeve: (line: Tube, c: string, o?: LoftOpts) => void;
  ball: (r: number, c: string) => void;
}

/** A boxy baseball tee: wide open sleeves in a second colour, a deep sewn hem and a star on the chest. */
function baseballTee(def: CharacterDef, d: Dims, rig: Rig, put: Put, { cut, shell, sleeve, ball }: Kit) {
  const { H, shoulderY: top } = d;
  const t = def.top;
  const c2 = t.color2 ?? shade(t.color, -0.1);
  const a = d.armR / H;
  d.torso = cut([[0.11, 0.0785, 0.068], [0.3, 0.0745, 0.0635], [0.6, 0.0655, 0.055], [0.85, 0.058, 0.0465], [0.96, 0.048, 0.038], [1.02, 0.034, 0.031], [1.06, 0.025, 0.025]]);
  // The seam climbs from the armpit to the collar.
  shell(d.torso, t.color, { paint: ({ v, a: r, row, col }) => shade(v > 0.62 && Math.abs(Math.sin(r)) > 1.45 - v * 0.75 ? c2 : t.color, (noise(row, col, 4) - 0.5) * 0.0072) });
  shell(cut([[0.085, 0.077, 0.0665], [0.095, 0.081, 0.0705], [0.185, 0.0805, 0.0695], [0.195, 0.077, 0.066]]), shade(t.color, 0.012), { shape: undefined });
  const collar = torus(H * 0.0255, H * 0.0055, { radial: 4, tubular: 12 });
  collar.rotateX(Math.PI / 2 - 0.16);
  collar.translate(0, top + H * 0.008, H * 0.002);
  put('Spine2', collar, mat(c2, 'cloth'));
  sleeve([[-0.07, 0.011, 0.018, -0.032], [-0.01, 0.0215, 0.029, -0.014], [0.08, 0.0265, 0.035, -0.004], [0.3, 0.0315, 0.0405, -0.001], [0.415, 0.034, 0.0425, 0]], c2);
  sleeve([[0.4, 0.0345, 0.043, 0], [0.41, 0.036, 0.0445, 0], [0.475, 0.0365, 0.045, 0.001], [0.48, 0.028, 0.036, 0]], shade(c2, 0.015), { capTop: false });
  ball(0.021, c2);
  sleeve([[0.12, a * 1.2, a * 1.3], [0.3, a * 1.2, a * 1.3], [0.45, a * 1.04, a * 1.14], [0.64, a * 1.2, a * 1.3], [0.8, a * 1.1, a * 1.2], [0.94, a * 0.96, a * 1.06], [1.03, a, a * 1.12]], def.skin, { segments: 8, skin: true } as LoftOpts);
  if (!t.color3) return;
  const star = (R: number) => Array.from({ length: 10 }, (_, i): [number, number] => [Math.sin((-i / 5) * Math.PI) * R * (i % 2 ? 0.47 : 1), Math.cos((-i / 5) * Math.PI) * R * (i % 2 ? 0.47 : 1)]);
  const y = d.hipY + d.torsoLen * 0.71;
  // Raised to a ridge along every arm: each half point catches the light its own way.
  const R = H * 0.042;
  const rim = star(R);
  const pos: number[] = [];
  const col: number[] = [];
  const c = new THREE.Color();
  rim.forEach((p, i) => {
    const q = rim[(i + 1) % rim.length]!;
    pos.push(0, 0, H * 0.011, p[0], p[1], 0, q[0], q[1], 0);
    c.set(shade(t.color3!, i % 2 ? 0.05 : -0.05));
    for (let k = 0; k < 3; k++) col.push(c.r, c.g, c.b);
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.computeVertexNormals();
  g.rotateX(-0.09);
  stick(d, rig, g, mat(t.color3), 0, y, { lift: 0.004 });
}

/** Frock coat: narrow chest, skirt flaring to the thigh, ladder of braid, fringed shoulders and deep turned-back cuffs. */
function bandJacket(def: CharacterDef, d: Dims, rig: Rig, put: Put, { cut, shell, sleeve, ball }: Kit) {
  const { H, hipY, shoulderY: top } = d;
  const t = def.top;
  d.torso = cut([[-0.065, 0.073, 0.062], [0.12, 0.0655, 0.057], [0.4, 0.057, 0.051], [0.75, 0.056, 0.049], [0.93, 0.053, 0.043], [1.02, 0.036, 0.034], [1.06, 0.027, 0.027]], 2.9);
  shell(d.torso, t.color, { segments: 14, jitter: 0.025 });
  const braid = t.color2 ?? '#d6a521';
  const gold = mat(braid, 'metal');
  strap(d, rig, mat(shade(t.color, -0.05), 'cloth'), [0, hipY - H * 0.018], [0, hipY + d.torsoLen * 0.4], H * 0.004, { steps: 4 });
  for (let i = 0; i < 13; i++) {
    const v = i / 12;
    const y = top - d.torsoLen * (0.1 + v * 0.48);
    const half = H * (0.044 - v * 0.007) * (0.95 + noise(i, 2) * 0.1);
    strapAcross(d, rig, gold, -half, half, y, H * 0.0062);
    for (const sx of [1, -1]) stick(d, rig, lump(H * 0.0055, H * 0.006, H * 0.005, { detail: 0 }), gold, sx * half, y - H * 0.002, { lift: 0.003 });
    if (i % 4 === 1) stick(d, rig, lump(H * 0.008, H * 0.008, H * 0.007, { detail: 0 }), gold, 0, y, { lift: 0.004 });
  }
  stick(d, rig, lump(H * 0.009, H * 0.013, H * 0.006, { detail: 0 }), gold, 0, top - d.torsoLen * 0.64, { lift: 0.003 });
  const red = t.under ?? '#cf1520';
  put('Spine2', loft([{ y: top - H * 0.006, rx: H * 0.034, rz: H * 0.032 }, { y: top + H * 0.036, rx: H * 0.026, rz: H * 0.0255, z: d.headZ * 0.5 }], { segments: 10, paint: ({ a }) => (Math.abs(a) < 0.4 ? '#17181b' : red) }), mat(red, 'cloth'));
  sleeve([[-0.06, 0.01, 0.017, -0.03], [-0.01, 0.0185, 0.027, -0.014], [0.1, 0.0225, 0.031, -0.004], [0.45, 0.0235, 0.032], [0.8, 0.027, 0.035]], t.color);
  ball(0.02, t.color);
  const cuff = t.color3 ?? '#1fc46a';
  sleeve([[0.735, 0.0375, 0.0415, 0.003], [0.75, 0.0415, 0.0455, 0.003], [0.98, 0.036, 0.0395, 0.002]], cuff, {
    rows: 4,
    jitter: 0,
    paint: ({ row, col }) => {
      const k = noise(row, col, 11);
      return k > 0.9 ? mix(cuff, '#6a4fd0', 0.55) : k > 0.74 ? mix(cuff, '#1fb8c4', 0.55) : k < 0.2 ? shade(cuff, -0.05) : cuff;
    },
  });
  sleeve([[0.765, 0.0425, 0.0465, 0.003], [0.815, 0.0415, 0.0455, 0.003]], red, { jitter: 0, capTop: true });
  for (const [side, sx] of SIDES) {
    for (const [dy, dz] of [[0.7, -0.9], [0.76, 0.5]] as const) add(rig[`${side}ForeArm`], lump(H * 0.006, H * 0.006, H * 0.006, { detail: 0 }), gold, [sx * H * 0.0395, -d.foreArm * dy, dz * H * 0.014]);
    const at: [number, number, number] = [sx * d.shoulderX * -0.25 + sx * H * 0.0765, top + H * 0.001 - (top - d.armR * 1.3), 0];
    const [rx, rz] = [H * 0.0455, H * 0.055];
    const slope: LoftOpts['shape'] = (p) => void (p.y -= Math.max(0, p.x * sx) * 0.12);
    const board: Ring[] = [{ y: 0, rx: rx * 1.03, rz: rz * 1.03, n: 2.8 }, { y: H * 0.008, rx: rx * 1.05, rz: rz * 1.05, n: 2.8 }, { y: H * 0.015, rx: rx * 0.86, rz: rz * 0.86, n: 2.8 }];
    add(rig[`${side}Shoulder`], loft(board, { segments: 16, shape: slope, paint: ({ row }) => (row === 1 ? shade(braid, 0.05) : braid) }), gold, at);
    const n = 36;
    add(rig[`${side}Shoulder`], loft([{ y: -H * 0.066, rx: rx * 1.03, rz: rz * 1.03, n: 2.8 }, { y: 0, rx, rz, n: 2.8 }], {
      segments: n,
      capTop: false,
      capBottom: false,
      shape: (p, a, row, col) => {
        slope(p, a, row, col);
        if (row === 0) p.y += (noise(col % n, 5) - 0.5) * H * 0.014;
        if (col % 2) (p.x *= 0.94), (p.z *= 0.94);
      },
      paint: ({ col }) => (col % 2 ? mix(braid, '#1a1206', 0.75) : braid),
    }), gold, at);
  }
}

// ---------------------------------------------------------------- hats

/** Run a classic builder that dresses the head, then settle its pieces on the sculpted skull. */
function borrow(rig: Rig, d: Dims, build: (rig: Rig) => void, o: { y?: number; z?: number; tilt?: number; scale?: [number, number, number] } = {}) {
  const Head = new THREE.Group();
  Head.userData.rest = rig.Head.userData.rest;
  build({ ...rig, Head });
  const h = d.headH;
  const m = new THREE.Matrix4().makeTranslation(0, h * (0.5 + (o.y ?? 0)), h * (0.0275 + (o.z ?? 0)) - d.headZ);
  m.multiply(new THREE.Matrix4().makeRotationX(o.tilt ?? 0)).multiply(new THREE.Matrix4().makeTranslation(0, -h * 0.5, 0));
  for (const child of [...Head.children]) {
    child.applyMatrix4(m);
    rig.Head.add(child);
  }
}

export function hat(def: CharacterDef, d: Dims, rig: Rig) {
  const { kind, color } = def.hat;
  const { headH: h, headW: w, H } = d;
  const head = rig.Head;
  const cloth = mat(color, 'cloth');
  const mid = h * 0.0275 - d.headZ;
  const ring = (y: number, k: number, z = 0, n = 2.4): Ring => ({ y: y * h, rx: w * k, rz: h * 0.98 * k, z: mid + z * h, n });
  if (kind === 'beanie') {
    // Ribbed knit, high on the forehead and low at the nape.
    const segments = 36;
    const slope = (rows: number[]): LoftOpts['shape'] => (p, _a, row, col) => {
      p.y += (p.z - mid) * (rows[row] ?? 0);
      const k = col % 2 ? 1.014 : 0.986;
      p.x *= k;
      p.z = mid + (p.z - mid) * k;
    };
    const knit = (c: string): LoftOpts['paint'] => ({ col }) => (col % 2 ? shade(c, -0.012) : shade(c, 0.006));
    if (!def.hat.cuff) {
      add(head, loft([ring(0.6, 0.525), ring(0.62, 0.55), ring(0.8, 0.553, -0.01), ring(0.95, 0.475, -0.03), ring(1.05, 0.31, -0.04), ring(1.085, 0.1, -0.05)], { segments, shape: slope([0.3, 0.3, 0.17, 0.06]), paint: knit(color) }), cloth);
      return;
    }
    const slouch = [ring(0.74, 0.53, -0.02), ring(0.9, 0.52, -0.05), ring(1.01, 0.43, -0.09), ring(1.08, 0.29, -0.12), ring(1.11, 0.1, -0.14)];
    add(head, loft(slouch, { segments, capBottom: false, shape: slope([0.2, 0.1, 0.02]), paint: knit(color) }), cloth);
    const cuff = shade(color, 0.018);
    add(head, loft([ring(0.6, 0.53), ring(0.615, 0.575, -0.005), ring(0.77, 0.592, -0.02), ring(0.82, 0.545, -0.03)], { segments, shape: slope([0.26, 0.26, 0.22, 0.2]), paint: knit(cuff) }), mat(cuff, 'cloth'));
    return;
  }
  if (kind === 'cowboy') {
    // A wide brim, curled up at the sides and drooping fore and aft, under a tall pinched crown. Cut wider than the face.
    const base = h * 0.865;
    const R = H * 0.184 * def.body.headScale;
    const curl: LoftOpts['shape'] = (p) => {
      const [x, z] = [p.x / R, (p.z - mid) / R];
      p.y += H * (0.026 * x * x * Math.abs(x) - 0.036 * z * z + 0.012 * z);
    };
    const flat = (r: number, dy: number): Ring => ({ y: base + H * dy, rx: R * r, rz: R * r, z: mid, n: 2 });
    add(head, loft([flat(0.3, -0.004), flat(0.65, -0.004), flat(0.985, -0.003), flat(1, 0.002), flat(0.65, 0.004), flat(0.3, 0.005)], { segments: 22, shape: curl, paint: ({ row, col }) => shade(color, row < 2 ? -0.1 : row === 2 ? 0.05 : (noise(col, row) - 0.5) * 0.006) }), cloth);
    const [cx, cz] = [H * 0.0625 * def.body.headScale, H * 0.092 * def.body.headScale];
    const c = (dy: number, k: number, n = 2.6): Ring => ({ y: base + H * dy, rx: cx * k, rz: cz * k, z: mid, n });
    add(head, loft([c(-0.012, 1), c(0.018, 0.99), c(0.074, 0.9, 2.8), c(0.092, 0.74, 2.8), c(0.078, 0.14)], {
      segments: 14,
      shape: (p, a, row) => {
        // Pinched towards the front, falling away behind, with a crease along the top.
        const f = (p.z - mid) / cz;
        if (row >= 2) (p.x *= 1 - Math.max(0, f) * 0.16), (p.y += f * H * 0.013);
        if (row >= 1 && row < 4 && Math.abs(a) < 0.3) p.z -= H * 0.004;
        if (row < 2) p.y += H * (0.012 * f - 0.02 * f * f);
      },
      paint: ({ row, col }) => shade(color, row === 3 ? -0.07 : (noise(col, 5) - 0.5) * 0.0135),
    }), cloth);
    return;
  }
  if (kind === 'headband') {
    add(head, loft([ring(0.6, 0.525), ring(0.605, 0.552), ring(0.755, 0.55), ring(0.765, 0.515)], { segments: 16, shape: (p) => void (p.y += (p.z - mid) * 0.17), paint: ({ col }) => shade(color, -(col % 2) * 0.012) }), cloth);
    return;
  }
  if (kind === 'shako') return borrow(rig, d, (r) => buildHat(def, { ...d, headW: h * 0.9 }, r), { y: 0.035, z: -0.01 });
  borrow(rig, d, (r) => buildHat(def, d, r), { tilt: -0.1 });
}

// ---------------------------------------------------------------- hair

export function hair(def: CharacterDef, d: Dims, rig: Rig) {
  const { kind, color } = def.hair;
  if (kind === 'none' || kind === 'buzz') return;
  const { headH: h, headW: w, H } = d;
  const head = rig.Head;
  const rand = rng(def.id + 'hair');
  const mid = h * 0.0275 - d.headZ;
  const tint = (k = 0.035) => mat(shade(color, (rand() - 0.3) * k), 'cloth');
  /** World height (share of H) to the head joint. */
  const local = (y: number) => H * y - d.headBase;
  /** A flat lock hanging from the skull at angle `a` down to a world height, blunt at the end. */
  const lock = (a: number, from: number, to: number, width: number, r = 1.05, thick = 0.02) => {
    const y1 = h * from;
    const y0 = local(to) + (rand() - 0.5) * H * 0.012;
    const n = 3;
    const rings: Ring[] = Array.from({ length: n + 1 }, (_, i) => ({ y: y0 + ((y1 - y0) * i) / n, rx: width * (0.94 + rand() * 0.1), rz: h * thick * (0.8 + rand() * 0.5), n: 3 }));
    add(head, loft(rings, { segments: 6 }), tint(), [Math.sin(a) * w * 0.5 * r, 0, mid + Math.cos(a) * h * 0.48 * r], [0, a, 0]);
  };
  const spread = (from: number, to: number, n: number, f: (a: number, i: number) => void) => {
    for (let i = 0; i < n; i++) f(from + ((to - from) * i) / Math.max(1, n - 1), i);
  };

  if (kind === 'afro' && ['none', 'headband'].includes(def.hat.kind)) {
    // A round, cut shape set back on the skull: its front edge slopes from the crown down behind the temples.
    const [cy, cz] = [h * 0.625, -h * 0.225];
    add(head, lump(h * 0.54, h * 0.53, h * 0.49, {
      detail: 3,
      jitter: 0.07,
      seed: 4,
      shape: (v) => {
        const edge = h * (0.085 + 0.44 * ((v.y + cy) / h)) - cz - h * 0.2;
        if (v.z > edge) v.z = edge + (v.z - edge) * 0.16;
        // Narrower towards the nape.
        if (v.y < 0) v.x *= 1 + (v.y / h) * 0.3;
      },
    }), tint(), [0, cy, cz - d.headZ]);
    return;
  }
  if (kind === 'long-straight') {
    // Curtains in front of the shoulders, a longer sheet behind them.
    for (const sx of [1, -1]) spread(0.78, 1.28, 5, (a, i) => lock(sx * a, 0.74, 0.425, H * 0.0085, 1.1 + (i % 2) * 0.03, 0.028));
    for (const k of [1.0, 1.08]) spread(1.95, Math.PI * 2 - 1.95, 13, (a) => lock(a + (k > 1 ? 0.08 : 0), 0.62, 0.41, H * 0.0125, k, 0.03));
    return;
  }
  if (kind === 'braids') {
    for (const k of [1.0, 1.08]) spread(1.85, Math.PI * 2 - 1.85, 14, (a) => lock(a + (k > 1 ? 0.08 : 0), 0.5, 0.318, H * 0.0115, k, 0.028));
    // One plait, on the right: lobes crossing over each other, a red tie, a fan of loose hair.
    const n = 19;
    const [y1, y0] = [h * 0.3, local(0.505)];
    const gap = (y1 - y0) / n;
    const at = (t: number) => [-(w * 0.5 + H * (0.012 * t - 0.008)), y1 + (y0 - y1) * t, mid + h * 0.12 + H * 0.02 * t] as const;
    for (let i = 0; i < n; i++) {
      const [x, y, z] = at((i + 0.5) / n);
      const k = i % 2 ? 1 : -1;
      add(head, lump(H * 0.0088, gap * 1.02, H * 0.0085, { detail: 0 }), tint(0.06), [x + k * H * 0.0036, y, z], [0, 0, k * 0.62]);
    }
    const [x, y, z] = at(1);
    add(head, cyl(H * 0.0085, H * 0.0085, H * 0.008, { segments: 7 }), mat('#d8432a'), [x, y, z]);
    add(head, loft([{ y: -H * 0.045, rx: H * 0.02, rz: H * 0.011, n: 3 }, { y: -H * 0.022, rx: H * 0.017, rz: H * 0.011, n: 3 }, { y: 0, rx: H * 0.0075, rz: H * 0.0075 }], { segments: 6, jitter: 0.15 }), tint(), [x, y, z], [0, 0, -0.12]);
    return;
  }
  if (kind === 'dreads-up') {
    /** A felted rope between two points, sagging or bowing on the way, cut blunt. */
    const rope = (a: THREE.Vector3, b: THREE.Vector3, r: number, bow = new THREE.Vector3()) => {
      // Players can wear these with anything, so theirs have fewer sides.
      const [n, sides] = def.role === 'player' ? [3, 5] : [4, 7];
      const c = a.clone().lerp(b, 0.5).add(bow);
      const curve = new THREE.QuadraticBezierCurve3(a, c, b);
      const g = new THREE.TubeGeometry(curve, n, r, sides, false).toNonIndexed();
      const p = g.attributes.position!;
      // Lumpy: every ring and corner a little off, matched by position so the skin stays closed.
      for (let i = 0; i < p.count; i++) {
        const k = noise(p.getX(i), p.getY(i) + p.getZ(i), 3) - 0.5;
        p.setXYZ(i, p.getX(i) + k * r * 0.3, p.getY(i) + k * r * 0.2, p.getZ(i) - k * r * 0.3);
      }
      g.deleteAttribute('uv');
      g.computeVertexNormals();
      const m = tint(0.05);
      add(head, g, m);
      for (const [q, dir] of [[b, curve.getTangent(1)], [a, curve.getTangent(0).negate()]] as const) {
        const cap = cyl(r * 0.72, r * 1.0, r * 0.35, { segments: sides });
        cap.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir));
        add(head, cap, m, [q.x, q.y, q.z]);
      }
    };
    const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
    if (def.hat.kind === 'none' || def.hat.kind === 'headband') {
      // Pulled up into a wrapped tail at the back of the crown, bursting out behind it.
      const knot = v(0, h * 1.0, mid - h * 0.27);
      const back = v(0, 0.62, -0.78).normalize();
      const wrap = loft([0, 0.25, 0.5, 0.75, 1].map((t, i): Ring => ({ y: (t - 0.6) * H * 0.036, rx: H * (0.052 - t * 0.004 + (i % 2) * 0.0025), rz: H * (0.036 - t * 0.002 + (i % 2) * 0.0025) })), { segments: 12, paint: ({ row }) => (row % 2 ? '#6b2f22' : '#7d3a2a') });
      wrap.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(v(0, 1, 0), back));
      add(head, wrap, mat('#74352a', 'cloth'), [knot.x, knot.y, knot.z]);
      const tips: [number, number, number][] = [[-0.2, -0.045, -0.02], [-0.165, 0.025, -0.045], [-0.15, 0.075, -0.05], [-0.07, 0.135, -0.05], [0.045, 0.14, -0.03], [0.155, 0.095, -0.045], [0.19, 0.012, -0.03], [0.14, -0.05, -0.05], [-0.125, -0.07, -0.075], [-0.03, 0.105, -0.14], [0.03, 0.04, -0.17], [-0.055, -0.01, -0.175], [0.07, -0.055, -0.15], [0.0, -0.085, -0.14], [0.09, 0.085, -0.115], [-0.105, 0.05, -0.125]];
      for (const [x, y, z] of tips) {
        const to = knot.clone().add(v(x * H, y * H, z * H));
        const from = knot.clone().addScaledVector(back, H * 0.008).add(v(x * H * 0.16, 0, 0));
        rope(from, to, H * 0.0175 * (0.9 + rand() * 0.2), v(0, H * 0.022, -H * 0.012));
      }
    }
    // Loose ones: three each side of the face, hung in front of the shoulders, and a few behind the neck.
    for (const sx of [1, -1])
      for (const [x, z, to] of sx > 0 ? ([[0.108, 0.075, 0.6], [0.124, 0.05, 0.555], [0.14, 0.028, 0.6]] as const) : ([[0.1, 0.078, 0.588], [0.118, 0.052, 0.612], [0.133, 0.03, 0.648]] as const))
        rope(v(sx * w * 0.5 * (0.92 + (x - 0.1) * 3), h * 0.66, mid + H * z), v(sx * H * x, local(to), mid + H * (z + 0.012)), H * 0.0128, v(sx * H * 0.006, 0, 0));
    spread(-0.9, 0.9, 6, (a) => rope(v(Math.sin(a) * w * 0.44, h * 0.3, mid - Math.cos(a) * h * 0.4), v(Math.sin(a) * w * 0.52, local(0.665 + rand() * 0.02), mid - Math.cos(a) * h * 0.34), H * 0.0105));
    return;
  }
  borrow(rig, d, (r) => buildHair(def, d, r), kind === 'tied-back' ? { y: 0.06, z: 0.17 } : {});
}

// ---------------------------------------------------------------- trinkets

export function trinkets(def: CharacterDef, d: Dims, rig: Rig) {
  const { headH: h, headW: w, H } = d;
  const m = d.measured!;
  const rest: CharacterDef['accessories'] = [];
  for (const a of def.accessories) {
    if (a.kind === 'sunglasses') {
      // Slab shades wider than the face, lenses cut away at the nose.
      const z = h * 0.505 - d.headZ + h * 0.06;
      const y = h * 0.47;
      const [lw, lh] = [w * 0.485, h * 0.32];
      for (const sx of [1, -1]) {
        const lens = (k: number): [number, number][] => {
          const [x, yy] = [(lw / 2) * k, (lh / 2) * k];
          const p: [number, number][] = [[-x * 0.62, -yy], [x * 0.8, -yy], [x, -yy * 0.62], [x, yy], [-x, yy], [-x * 0.96, -yy * 0.1], [-x * 0.84, -yy * 0.72]];
          return sx > 0 ? p : p.map(([px, py]) => [-px, py] as [number, number]).reverse();
        };
        const at: [number, number, number] = [sx * w * 0.262, y, z];
        add(rig.Head, plate(lens(1), h * 0.05, 0.98, h * 0.02), mat(shade(a.color, 0.05), 'gloss'), at, [0, sx * 0.1, 0]);
        add(rig.Head, plate(lens(0.85), h * 0.006, 0.98), mat('#040405', 'gloss'), [at[0], at[1], at[2] + h * 0.049], [0, sx * 0.1, 0]);
        add(rig.Head, box(h * 0.035, h * 0.075, h * 0.62), mat(shade(a.color, 0.05), 'gloss'), [sx * w * 0.505, y + lh * 0.36, z - h * 0.29], [0, sx * 0.03, 0]);
      }
      add(rig.Head, box(w * 0.1, h * 0.05, h * 0.05), mat(shade(a.color, 0.05), 'gloss'), [0, y + lh * 0.4, z + h * 0.025]);
    } else if (a.kind === 'glasses') {
      // Big round wire frames, open, so the eyes do the talking.
      const eye = eyeLayout(d);
      const r = eye.r * 1.32;
      const z = eye.z + eye.r * 0.95 - d.headZ;
      for (const sx of [1, -1]) {
        add(rig.Head, torus(r, h * 0.014, { radial: 5, tubular: 22 }), mat(a.color, 'metal'), [sx * eye.x * 1.04, eye.y, z], [0, sx * 0.12, 0]);
        add(rig.Head, box(h * 0.022, h * 0.03, h * 0.6), mat(a.color, 'metal'), [sx * w * 0.505, eye.y + r * 0.25, z - h * 0.3]);
      }
      add(rig.Head, box(w * 0.1, h * 0.026, h * 0.026), mat(a.color, 'metal'), [0, eye.y + r * 0.2, z + h * 0.01]);
    } else if (a.kind === 'earrings') {
      // Hoops through the lobe, hanging clear below it.
      const e = d.earScale;
      for (const sx of [1, -1]) add(rig.Head, torus(H * 0.0135, H * 0.0036, { radial: 5, tubular: 10 }), mat(a.color, 'metal'), [sx * (w * 0.5 + h * 0.07 * e), h * (m.earY - 0.158 * e) - H * 0.009, -h * 0.09 - d.headZ], [0, sx * 0.95, 0]);
    } else if (a.kind === 'chain' && (a.color2 || a.size <= 0.7)) pendant(d, rig, a.color, a.color2 ?? a.color, a.size);
    else if (a.kind === 'headphones') headphones(d, rig, a.color, a.color2 ?? '#7fd6ff');
    else if (a.kind === 'pencils') pencils(d, rig, a.color, a.color2 ?? '#ef8fa3');
    else if (a.kind === 'backpack' && def.role === 'player') dayPack(d, rig, a.color, a.color2 ?? shade(a.color, 0.1));
    else if (a.kind === 'backpack') backpack(d, rig, a.color, a.color2 ?? shade(a.color, 0.1));
    else rest.push(a);
  }
  buildAccessories({ ...def, accessories: rest }, d, rig);
}

/** Worn round the neck: big cups on the collarbones facing out to the sides, and the band sloping up behind. */
function headphones(d: Dims, rig: Rig, color: string, pad: string) {
  const { H } = d;
  const shell = mat(color, 'gloss');
  const y = chestLocal(d, d.shoulderY - H * 0.002);
  const R = H * 0.0345;
  const [x, z] = [H * 0.0475, H * 0.05];
  const pts = [[x * 1.15, y + R * 0.7, z - H * 0.004], [H * 0.067, y + H * 0.034, H * 0.012], [H * 0.056, y + H * 0.044, -H * 0.03], [0, y + H * 0.05, -H * 0.05]] as const;
  const curve = new THREE.CatmullRomCurve3([...pts, ...pts.slice(0, -1).map(([a, b, c]) => [-a, b, c] as const).reverse()].map((p) => new THREE.Vector3(...p)));
  // A flat band standing on edge.
  const n = 20;
  const rows = [[0, -1], [1, -1], [1, 1], [0, 1], [0, -1]].map(([out, up]) => Array.from({ length: n + 1 }, (_, i): [number, number, number] => {
    const p = curve.getPoint(i / n);
    const away = new THREE.Vector3(p.x, 0, p.z - H * 0.01).normalize().multiplyScalar(H * 0.007 * out!);
    return [p.x + away.x, p.y + H * 0.0115 * up!, p.z + away.z];
  }));
  add(rig.Spine2, hide(rows, (_, c) => shade(color, (c % 2) * -0.012)), shell);
  for (const sx of [1, -1]) {
    const cup = (r: number, from: number, to: number, m: THREE.Material, taper = 1) => {
      const g = cyl(r * taper, r, H * (to - from), { segments: 10 });
      g.translate(0, H * (to + from) * 0.5, 0);
      g.rotateZ((-sx * Math.PI) / 2);
      // Turned a little to the front, and in at the bottom.
      g.rotateY(-sx * 0.32);
      g.rotateZ(sx * 0.1);
      add(rig.Spine2, g, m, [sx * x, y, z]);
    };
    cup(R * 0.93, -0.024, -0.007, mat(mix(pad, '#ffffff', 0.25), 'cloth'), 1.04);
    cup(R * 0.55, -0.025, -0.02, mat('#23262e', 'cloth'));
    cup(R, -0.007, 0.012, shell);
    cup(R * 0.98, 0.012, 0.019, shell, 0.8);
    cup(R * 0.62, 0.019, 0.0215, mat(pad, 'gloss'), 0.92);
  }
}

/** A sharpened pencil behind each ear, eraser up and back: the first pair of sticks. */
function pencils(d: Dims, rig: Rig, color: string, rubber: string) {
  const { headH: h } = d;
  const r = h * 0.031;
  const wood = '#e8c08a';
  for (const sx of [1, -1]) {
    const piece = (g: THREE.BufferGeometry, y: number, m: THREE.Material) => {
      g.translate(0, h * y, 0);
      g.rotateX(-1.12);
      g.rotateY(sx * -0.42);
      add(rig.Head, g, m, [sx * h * 0.53, h * 0.615, -h * 0.1 - d.headZ]);
    };
    piece(cyl(r, r, h * 0.27, { segments: 6 }), 0, mat(color));
    piece(cyl(r, h * 0.009, h * 0.07, { segments: 6 }), -0.17, mat(wood));
    piece(cyl(h * 0.009, h * 0.001, h * 0.022, { segments: 6 }), -0.216, mat('#26221f'));
    piece(cyl(r * 1.06, r * 1.06, h * 0.03, { segments: 6 }), 0.15, mat('#c9ccd0', 'metal'));
    piece(cyl(r * 0.92, r, h * 0.05, { segments: 6 }), 0.19, mat(rubber));
  }
}

/** The player's school pack: a round-topped bag with a zipped front pocket, side pouches, a handle and wide straps. */
function dayPack(d: Dims, rig: Rig, color: string, accent: string) {
  const { H, hipY, torsoLen } = d;
  const y0 = chestLocal(d, hipY + torsoLen * 0.11);
  const tall = torsoLen * 0.95;
  const front = -d.torso.reduce((m, r) => Math.max(m, r.rz ?? r.rx), 0) + H * 0.02;
  const cloth = mat(color, 'cloth');
  /** [up, half width, front, back], both measured behind the body. */
  const bag = (rows: [v: number, rx: number, near: number, far: number][], c: string, x = 0, seed = 2) =>
    add(rig.Spine2, loft(rows.map(([v, rx, near, far]) => ({ y: tall * v, rx: H * rx, rz: (H * (far - near)) / 2, z: front - (H * (far + near)) / 2, n: 3 })), { segments: 12, jitter: 0.03, seed, paint: ({ row, col }) => shade(c, (noise(row, col, seed) - 0.5) * 0.0066) }), cloth, [x, y0, 0]);
  bag([[0, 0.078, 0.008, 0.09], [0.04, 0.09, 0, 0.102], [0.4, 0.0915, -0.004, 0.105], [0.7, 0.085, -0.014, 0.098], [0.86, 0.073, -0.02, 0.087], [0.96, 0.052, -0.016, 0.072], [1, 0.03, -0.006, 0.054]], color);
  bag([[0.03, 0.06, 0.08, 0.13], [0.06, 0.07, 0.08, 0.146], [0.36, 0.071, 0.08, 0.143], [0.47, 0.058, 0.08, 0.127], [0.53, 0.034, 0.08, 0.11]], shade(color, 0.012), 0, 5);
  for (const sx of [1, -1]) {
    bag([[0.03, 0.016, 0.018, 0.076], [0.07, 0.024, 0.012, 0.084], [0.33, 0.0235, 0.012, 0.082], [0.37, 0.018, 0.018, 0.074]], shade(color, 0.02), sx * H * 0.094, 7);
    add(rig.Spine2, box(H * 0.006, H * 0.017, H * 0.015), mat(accent, 'cloth'), [sx * H * 0.118, y0 + tall * 0.26, front - H * 0.05]);
    strap(d, rig, cloth, [sx * d.torsoW * 0.385, hipY + torsoLen * 0.24], [sx * d.torsoW * 0.29, d.shoulderY - H * 0.002], H * 0.027, { lift: 0.007, steps: 10 });
  }
  // Zips: over the top of the bag and of its pocket.
  const zipper = (rx: number, v: number, rise: number, out: number) => {
    const pts = Array.from({ length: 9 }, (_, i) => ((a) => new THREE.Vector3(-Math.cos(a) * H * rx, y0 + tall * (v + Math.sin(a) * rise), front - H * (out - Math.sin(a) * 0.012)))((i / 8) * Math.PI));
    add(rig.Spine2, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 12, H * 0.003, 4).toNonIndexed(), mat(accent, 'cloth'));
  };
  zipper(0.052, 0.37, 0.115, 0.139);
  zipper(0.058, 0.62, 0.24, 0.1);
  const handle = torus(H * 0.02, H * 0.0055, { radial: 4, tubular: 8, arc: Math.PI });
  add(rig.Spine2, handle, cloth, [0, y0 + tall * 0.97, front - H * 0.028]);
}

/** School bag against the back: flap over the top, buckled straps, a pocket and pouches at the sides. */
function backpack(d: Dims, rig: Rig, color: string, accent: string) {
  const { H, hipY, torsoLen } = d;
  const y0 = hipY + torsoLen * 0.02;
  const tall = torsoLen * 0.98;
  const back = -d.torso.reduce((m, r) => Math.max(m, r.rz ?? r.rx), 0);
  const [w, dp] = [H * 0.093, H * 0.058];
  const z = back - dp * 0.72;
  const bag = (rows: [v: number, rx: number, rz: number, dz?: number][], c: string) =>
    loft(rows.map(([v, rx, rz, dz]) => ({ y: tall * v, rx: w * rx, rz: dp * rz, z: dp * (dz ?? 0), n: 3.4 })), { segments: 12, jitter: 0.03, paint: ({ row, col }) => shade(c, (noise(row, col, 2) - 0.5) * 0.006) });
  const at: [number, number, number] = [0, chestLocal(d, y0), z];
  const cloth = mat(color, 'cloth');
  add(rig.Spine2, bag([[0, 0.86, 0.8], [0.06, 1, 0.98], [0.45, 1, 1], [0.8, 0.92, 0.86], [0.92, 0.7, 0.6]], color), cloth, at);
  add(rig.Spine2, bag([[0.56, 0.98, 1.06, -0.08], [0.6, 1.03, 1.1, -0.06], [0.84, 0.97, 0.94], [0.97, 0.72, 0.62]], shade(color, 0.025)), cloth, at);
  add(rig.Spine2, bag([[0.07, 0.62, 0.32, -0.98], [0.1, 0.68, 0.4, -0.98], [0.38, 0.66, 0.38, -0.98], [0.42, 0.56, 0.28, -0.98]], shade(color, 0.018)), cloth, at);
  const gold = mat(accent, 'cloth');
  const patch = (g: THREE.BufferGeometry, x: number, v: number, out: number, m: THREE.Material) => {
    g.rotateY(Math.PI);
    add(rig.Spine2, g, m, [x * w, at[1] + tall * v, z - dp * out]);
  };
  for (const sx of [1, -1]) {
    patch(plate(rect(H * 0.015, tall * 0.26), H * 0.006), sx * 0.52, 0.52, 1.08, gold);
    patch(plate(rect(H * 0.023, H * 0.012), H * 0.006), sx * 0.52, 0.44, 1.14, mat(shade(accent, 0.08), 'metal'));
    add(rig.Spine2, bag([[0.05, 0.16, 0.5], [0.1, 0.2, 0.58], [0.34, 0.2, 0.58], [0.37, 0.15, 0.46]], shade(color, 0.03)), cloth, [sx * w * 1.02, at[1], at[2]]);
    strap(d, rig, cloth, [sx * d.torsoW * 0.44, hipY + torsoLen * 0.42], [sx * d.torsoW * 0.36, d.shoulderY - H * 0.004], H * 0.03, { lift: 0.012 });
    stick(d, rig, plate(rect(H * 0.034, H * 0.016), H * 0.008), gold, sx * d.torsoW * 0.42, hipY + torsoLen * 0.62, { lift: 0.018 });
  }
  patch(plate(rect(H * 0.02, H * 0.02), H * 0.005), -0.2, 0.31, 1.36, gold);
}

/** Two fine chains hanging in a V, square links turned edge-on every other one, and a tag on the longer. */
function pendant(d: Dims, rig: Rig, color: string, tag: string, size: number) {
  const { H, shoulderY: top, torsoLen } = d;
  const gold = [mat(mix(color, '#ffe07a', 0.25), 'metal'), mat(mix(color, '#5a2c00', 0.35), 'metal')];
  const link = H * 0.0125 * size;
  const low = top - torsoLen * 0.5;
  for (const [end, half] of [[low, H * 0.036], [top - torsoLen * 0.36, H * 0.028]] as const) {
    const pts: THREE.Vector3[] = [];
    for (const [u, v] of [[1, 0], [0.98, 0.3], [0.74, 0.65], [0.34, 0.93], [0, 1]] as const) {
      const { p, n } = onTorso(d, u * half, top + H * 0.006 - (top + H * 0.006 - end) * v);
      pts.push(p.addScaledVector(n, H * 0.005));
    }
    const behind = [new THREE.Vector3(half * 0.85, chestLocal(d, top + H * 0.022), -H * 0.004), new THREE.Vector3(0, chestLocal(d, top + H * 0.03), -H * 0.026)];
    const right = [...behind.slice(0, 1), ...pts];
    const left = right.slice(0, -1).map((p) => new THREE.Vector3(-p.x, p.y, p.z)).reverse();
    const curve = new THREE.CatmullRomCurve3([behind[1]!, ...right, ...left], true);
    const count = Math.round(curve.getLength() / (link * 1.25));
    for (let i = 0; i < count; i++) {
      const along = curve.getTangentAt(i / count);
      const at = curve.getPointAt(i / count);
      const away = new THREE.Vector3(at.x * 0.4, 0, at.z || H * 0.01).normalize();
      const up = away.addScaledVector(along, -away.dot(along)).normalize();
      const flat = i % 2 === 0;
      const g = box(link * 1.5, link * (flat ? 0.95 : 0.4), link * (flat ? 0.4 : 0.8));
      g.applyMatrix4(new THREE.Matrix4().makeBasis(along, up.clone().cross(along), up));
      add(rig.Spine2, g, gold[i % 2]!, [at.x, at.y, at.z]);
    }
  }
  stick(d, rig, plate(rect(H * 0.034, H * 0.038, 0.12), H * 0.01), mat(tag, 'metal'), 0, low - H * 0.02, { lift: 0.004 });
}
