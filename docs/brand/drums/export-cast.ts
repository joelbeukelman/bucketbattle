// Exports the website's drummers, posed, to PLY for render.py (CAST=<dir>). Copy to packages/play/.scratch/ and run there: npx tsx .scratch/export-cast.ts <out dir>
/** Scratch: export posed characters (skinning applied) to PLY, by material, for offline renders. */
import * as THREE from 'three';
import { writeFileSync, readFileSync } from 'node:fs';
import { CharacterDef } from '@bb/schema';
import { buildCharacter } from '@bb/characters';

const OUT = process.argv[2]!;
const parts: Record<string, { file: string; roughness: number; metalness: number; height: number }[]> = {};
const lin2s = (c: number) => Math.round(Math.min(1, Math.max(0, new THREE.Color().setRGB(c, c, c).convertLinearToSRGB().r)) * 255);
function exportChar(key: string, def: CharacterDef, pose: 'apose' | 'idle' | 'drum', onlySkinned = false) {
  const built = buildCharacter(CharacterDef.parse(def), 'hero', pose);
  const root = built.root; root.updateMatrixWorld(true);
  const by = new Map<string, { P: number[]; C: number[]; r: number; m: number }>();
  const v = new THREE.Vector3();
  root.traverse((o: any) => {
    if (!o.isMesh) return;
    if (onlySkinned && !o.isSkinnedMesh) return;
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    const g = o.geometry as THREE.BufferGeometry;
    const pos = g.attributes.position!, col = g.attributes.color;
    const idx = g.index ? Array.from(g.index.array) : [...Array(pos.count).keys()];
    if (o.isSkinnedMesh) o.skeleton.update();
    const groups = g.groups.length ? g.groups : [{ start: 0, count: idx.length, materialIndex: 0 }];
    for (const grp of groups) {
      const mat = mats[grp.materialIndex ?? 0] as THREE.MeshStandardMaterial;
      const r = mat.roughness ?? 0.6, m = mat.metalness ?? 0;
      const k = `${r.toFixed(2)}_${m.toFixed(2)}`;
      if (!by.has(k)) by.set(k, { P: [], C: [], r, m });
      const b = by.get(k)!;
      const base = mat.color ?? new THREE.Color(1, 1, 1);
      for (let t = grp.start; t < grp.start + grp.count; t++) {
        const i = idx[t]!;
        v.fromBufferAttribute(pos as any, i);
        if (o.isSkinnedMesh) o.applyBoneTransform(i, v);
        v.applyMatrix4(o.matrixWorld);
        b.P.push(v.x, v.y, v.z);
        if (col) b.C.push(col.getX(i) * (mat.vertexColors ? 1 : base.r), col.getY(i) * (mat.vertexColors ? 1 : base.g), col.getZ(i) * (mat.vertexColors ? 1 : base.b));
        else b.C.push(base.r, base.g, base.b);
      }
    }
  });
  parts[key] = [];
  let n = 0;
  for (const [, b] of by) {
    const vn = b.P.length / 3, f = vn / 3;
    let s = `ply\nformat ascii 1.0\nelement vertex ${vn}\nproperty float x\nproperty float y\nproperty float z\nproperty uchar red\nproperty uchar green\nproperty uchar blue\nelement face ${f}\nproperty list uchar int vertex_indices\nend_header\n`;
    const lines: string[] = [];
    for (let i = 0; i < vn; i++) lines.push(`${b.P[i * 3]!.toFixed(5)} ${b.P[i * 3 + 1]!.toFixed(5)} ${b.P[i * 3 + 2]!.toFixed(5)} ${lin2s(b.C[i * 3]!)} ${lin2s(b.C[i * 3 + 1]!)} ${lin2s(b.C[i * 3 + 2]!)}`);
    for (let i = 0; i < f; i++) lines.push(`3 ${i * 3} ${i * 3 + 1} ${i * 3 + 2}`);
    const file = `${key}-${n++}.ply`;
    writeFileSync(`${OUT}/${file}`, s + lines.join('\n') + '\n');
    parts[key].push({ file, roughness: b.r, metalness: b.m, height: built.height });
  }
  console.log(key, built.triangles, built.height.toFixed(3));
}
const char = (id: string) => JSON.parse(readFileSync(`../../assets/data/characters/${id}.json`, 'utf8'));
const RED = { kind: 'bucket-stack', color: '#e63946', color2: '#2fc6b8' };
for (const [id, name] of [['00-busker', 'gallon'], ['01-rap', 'bap'], ['02-metal', 'deuce'], ['03-country', 'casey'], ['04-jazz', 'dot'], ['05-marching', 'rudy'], ['06-kpop', 'click']] as const) {
  const d = char(id);
  exportChar(`${name}-apose`, { ...d, instrument: { ...d.instrument, kind: 'none' } }, 'apose');
  exportChar(`${name}-idle`, { ...d, instrument: { ...d.instrument, kind: 'none' } }, 'idle');
  exportChar(`${name}-bucket`, { ...d, instrument: { ...RED, pair: d.instrument.pair } }, 'drum');
  exportChar(`${name}-play`, { ...d, instrument: { ...RED, pair: d.instrument.pair } }, 'drum', true);
}
writeFileSync(`${OUT}/parts.json`, JSON.stringify(parts, null, 1));
