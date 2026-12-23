import { cpSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { CurriculumDef, GrooveDef, lessonsOf, RudimentDef } from '@bb/schema';
import { saveLesson } from '../save-lesson';

const repo = 'assets/data/rudiments';
let dir = '';
beforeEach(() => cpSync(repo, (dir = mkdtempSync(join(tmpdir(), 'lessons-'))), { recursive: true }));
afterEach(() => rmSync(dir, { recursive: true }));

const read = (from: string, f: string) => readFileSync(`${from}/${f}.json`, 'utf8');
const load = () => lessonsOf(CurriculumDef.parse(JSON.parse(read(dir, 'curriculum'))), [...RudimentDef.array().parse(JSON.parse(read(dir, 'pas-40'))), ...GrooveDef.array().parse(JSON.parse(read(dir, 'grooves')))]);
const changedLines = (f: string) => {
  const old = read(repo, f).split('\n');
  return read(dir, f).split('\n').filter((l, i) => l !== old[i]).length;
};
const files = ['pas-40', 'grooves', 'curriculum'];

it('saving every lesson as it is changes no file', () => {
  for (const l of load()) saveLesson(dir, l);
  expect(files.map((f) => read(dir, f) === read(repo, f))).toEqual([true, true, true]);
});

it('a changed groove touches one line in each of two files', () => {
  const next = { ...load().find((l) => l.id === 'gallop')!, pattern: 'R - R L - L', stepsPerBeat: 3 as const, bpm: 91 };
  saveLesson(dir, next);
  expect(load().find((l) => l.id === 'gallop')).toEqual(next);
  expect(files.map(changedLines)).toEqual([0, 1, 1]);
});

it('a standard rudiment keeps its pattern, but can change speed', () => {
  const l = load().find((x) => x.id === 'flam-tap')!;
  expect(() => saveLesson(dir, { ...l, bpm: 60, pattern: 'R L R L' })).toThrow(/standard rudiments/);
  expect(files.map(changedLines)).toEqual([0, 0, 0]);
  saveLesson(dir, { ...l, bpm: 60 });
  expect(files.map(changedLines)).toEqual([0, 0, 1]);
});
