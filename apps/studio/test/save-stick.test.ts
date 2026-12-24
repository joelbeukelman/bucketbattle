import { cpSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { StickDef } from '@bb/schema';
import { saveStick } from '../save-stick';
import { newPair } from '../src/sticks/new-pair';

const repo = 'assets/data/sticks.json';
let dir = '';
let file = '';
beforeEach(() => cpSync(repo, (file = join((dir = mkdtempSync(join(tmpdir(), 'sticks-'))), 'sticks.json'))));
afterEach(() => rmSync(dir, { recursive: true }));
const load = () => StickDef.array().parse(JSON.parse(readFileSync(file, 'utf8')));

it('saving every pair as it is changes nothing', () => {
  for (const p of load()) saveStick(file, p);
  expect(readFileSync(file, 'utf8')).toBe(readFileSync(repo, 'utf8'));
});

it('changes one pair and leaves the rest', () => {
  const before = load();
  saveStick(file, { ...before[4]!, width: 0.9 });
  expect(load()).toEqual(before.map((p, i) => (i === 4 ? { ...p, width: 0.9 } : p)));
});

it('starts a new pair as a draft, at the end', () => {
  const before = load();
  const made = newPair(before[4]!, 'Léa’s Best!', before);
  expect(StickDef.parse(made)).toMatchObject({ id: 'lea-s-best', name: 'Léa’s Best!', from: 'draft', shape: before[4]!.shape });
  saveStick(file, made);
  expect(load()).toEqual([...before, made]);
  expect(newPair(before[4]!, 'Takeout', before).id).toBe('takeout-2');
  expect(() => saveStick(file, { ...before[4]!, id: 'sneaky' })).toThrow('draft');
});
