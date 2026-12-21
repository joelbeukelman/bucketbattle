/**
 * Export characters as skinned GLBs with idle and drum loops.
 * Usage: pnpm glb [id…]      every character, or only ids containing one of the words
 * Writes dist/glb/<id>-<hero|map>.glb (not committed: the JSON is the source of truth).
 */
import './file-reader';
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { CharacterDef } from '../packages/schema/src';
import { exportGlb } from '../packages/characters/src/export';

const out = 'dist/glb';
const dir = 'assets/data/characters';
const only = process.argv.slice(2);
mkdirSync(out, { recursive: true });
for (const file of readdirSync(dir).filter((f) => f.endsWith('.json') && (!only.length || only.some((o) => f.includes(o))))) {
  const def = CharacterDef.parse(JSON.parse(readFileSync(`${dir}/${file}`, 'utf8')));
  for (const rendition of ['hero', 'map'] as const) {
    const glb = Buffer.from(await exportGlb(def, rendition));
    writeFileSync(`${out}/${def.id}-${rendition}.glb`, glb);
    console.log(`${out}/${def.id}-${rendition}.glb  ${(glb.length / 1024).toFixed(0)} KB`);
  }
}
