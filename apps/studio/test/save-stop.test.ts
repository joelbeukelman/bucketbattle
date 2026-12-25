import { cpSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { StopDef } from '@bb/schema';
import { saveStop } from '../save-stop';

const repo = 'assets/data/stops.json';
let dir = '';
let file = '';
beforeEach(() => cpSync(repo, (file = join((dir = mkdtempSync(join(tmpdir(), 'stops-'))), 'stops.json'))));
afterEach(() => rmSync(dir, { recursive: true }));
const load = () => StopDef.array().parse(JSON.parse(readFileSync(file, 'utf8')));

it('saving every stop as it is changes nothing', () => {
  for (const s of load()) saveStop(file, s);
  expect(readFileSync(file, 'utf8')).toBe(readFileSync(repo, 'utf8'));
});

it('changes one stop and leaves the rest', () => {
  const before = load();
  saveStop(file, { ...before[0]!, tips: 15, says: { ...before[0]!.says, hello: '“Say \\"hi\\"”' } });
  expect(load()).toEqual(before.map((s, i) => (i ? s : { ...s, tips: 15, says: { ...s.says, hello: '“Say \\"hi\\"”' } })));
  expect(() => saveStop(file, { ...before[0]!, id: 'drum-shop' })).toThrow('no room');
});
