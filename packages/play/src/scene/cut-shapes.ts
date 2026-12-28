import * as THREE from 'three';

type V3 = [number, number, number];

/** A box with its edges cut off, standing on y = 0: 44 triangles. The cut facets come last. */
export function cutBox(w: number, h: number, d: number, b: number) {
  const [x, y, z] = [w / 2, h / 2, d / 2];
  const out: number[] = [];
  const v = (sx: number, sy: number, sz: number, flat: 0 | 1 | 2): V3 => [sx * (x - (flat === 0 ? 0 : b)), sy * (y - (flat === 1 ? 0 : b)) + y, sz * (z - (flat === 2 ? 0 : b))];
  const middle = new THREE.Vector3(0, y, 0);
  const [A, B, C, N, M] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  const tri = (a: V3, b2: V3, c: V3) => {
    A.set(...a), B.set(...b2), C.set(...c);
    N.crossVectors(B.clone().sub(A), C.clone().sub(A));
    M.copy(A).add(B).add(C).divideScalar(3).sub(middle);
    out.push(...a, ...(N.dot(M) > 0 ? [...b2, ...c] : [...c, ...b2]));
  };
  const quad = (a: V3, b2: V3, c: V3, e: V3) => (tri(a, b2, c), tri(a, c, e));
  const S = [-1, 1] as const;
  for (const s of S) {
    quad(v(s, -1, -1, 0), v(s, 1, -1, 0), v(s, 1, 1, 0), v(s, -1, 1, 0));
    quad(v(-1, s, -1, 1), v(1, s, -1, 1), v(1, s, 1, 1), v(-1, s, 1, 1));
    quad(v(-1, -1, s, 2), v(1, -1, s, 2), v(1, 1, s, 2), v(-1, 1, s, 2));
  }
  for (const s of S)
    for (const t of S) {
      quad(v(s, t, -1, 0), v(s, t, 1, 0), v(s, t, 1, 1), v(s, t, -1, 1));
      quad(v(s, -1, t, 0), v(s, 1, t, 0), v(s, 1, t, 2), v(s, -1, t, 2));
      quad(v(-1, s, t, 1), v(1, s, t, 1), v(1, s, t, 2), v(-1, s, t, 2));
      for (const u of S) tri(v(s, t, u, 0), v(s, t, u, 1), v(s, t, u, 2));
    }
  return bare(out);
}
/** A cylinder with its two rims cut off, standing on y = 0. The rims come last. */
export function cutCylinder(r1: number, r2: number, h: number, seg: number, b: number) {
  const rings: [r: number, y: number][] = [[r2 - b, 0], [r2, b], [r1, h - b], [r1 - b, h]];
  const at = ([r, y]: [number, number], i: number): V3 => [Math.sin((i / seg) * Math.PI * 2) * r, y, Math.cos((i / seg) * Math.PI * 2) * r];
  const [sides, rims]: number[][] = [[], []];
  for (let i = 0; i < seg; i++) {
    for (const [n, list] of [[1, sides], [0, rims], [2, rims]] as const) {
      const [a, c, e, f] = [at(rings[n]!, i), at(rings[n]!, i + 1), at(rings[n + 1]!, i + 1), at(rings[n + 1]!, i)];
      list!.push(...a, ...c, ...e, ...a, ...e, ...f);
    }
    sides!.push(...at([0, 0], 0), ...at(rings[0]!, i + 1), ...at(rings[0]!, i), ...at([0, h], 0), ...at(rings[3]!, i), ...at(rings[3]!, i + 1));
  }
  return bare([...sides!, ...rims!]);
}
export function bare(points: number[]) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  g.computeVertexNormals();
  return g;
}
