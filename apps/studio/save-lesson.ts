import { readFileSync, writeFileSync } from 'node:fs';
import type { LessonDef } from '@bb/schema';

/** `{"id": "x", "n": 1}`: how the rudiment files write one entry per line. */
const entry = (v: object) => `{${Object.entries(v).map(([k, x]) => `${JSON.stringify(k)}: ${JSON.stringify(x)}`).join(', ')}}`;

/** Rewrites the one line that holds a lesson's pattern, and the one that holds its tempo. Returns the files it changed. */
export function saveLesson(dir: string, { id, name, stepsPerBeat, pattern, feel, bpm }: LessonDef): string {
  const plan: [string, string][] = [];
  const line = (file: string, key: string, change: (old: Record<string, unknown>) => string) => {
    const path = `${dir}/${file}`;
    const lines = readFileSync(path, 'utf8').split('\n');
    const at = lines.findIndex((l) => l.includes(`"${key}": "${id}"`));
    if (at < 0) return false;
    const [, indent, json, comma] = /^(\s*)(\{.*\})(,?)$/.exec(lines[at]!)!;
    const next = `${indent}${change(JSON.parse(json!))}${comma}`;
    if (next !== lines[at]) {
      lines[at] = next;
      plan.push([path, lines.join('\n')]);
    }
    return true;
  };
  const inGrooves = line('grooves.json', 'id', (old) => entry({ ...old, name, stepsPerBeat, pattern, feel }));
  if (!inGrooves)
    line('pas-40.json', 'id', (old) => {
      if (old.pattern !== pattern || old.stepsPerBeat !== stepsPerBeat || old.name !== name) throw new Error(`${old.name} is one of the 40 standard rudiments, so its pattern stays as it is. Ask Claude to add yours as a new groove.`);
      return entry({ ...old, feel });
    });
  if (!line('curriculum.json', 'pattern', (old) => `{ ${entry({ ...old, bpm }).slice(1, -1)} }`)) throw new Error(`no course teaches "${id}"`);
  // Only write once everything checked out.
  for (const [path, text] of plan) writeFileSync(path, text);
  return plan.map(([path]) => path.replace(/^.*(assets\/data)/, '$1')).join(' and ') || 'the repo already: nothing changed';
}
