import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { radioLevel } from '@bb/audio';
import { StationDef } from '@bb/schema';

const stations = StationDef.array().parse(JSON.parse(readFileSync('assets/data/radio.json', 'utf8')));
const tracks = stations.flatMap((s) => s.tracks);

describe('radio', () => {
  it('gives every station and song a place of its own', () => {
    for (const list of [stations.map((s) => s.id), stations.map((s) => s.frequency), tracks.map((t) => t.file), tracks.map((t) => t.suno)]) expect(new Set(list).size).toBe(list.length);
  });

  it('has no song file that no station plays', () => {
    const files = existsSync('assets/radio') ? readdirSync('assets/radio').filter((f) => f.endsWith('.mp3')) : [];
    for (const f of files) expect(tracks.map((t) => `${t.file}.mp3`)).toContain(f);
  });

  it('steps back for a musician without going silent', () => {
    expect(radioLevel(1)).toBeLessThan(radioLevel(0) / 4);
    expect(radioLevel(1)).toBeGreaterThan(0);
    expect(radioLevel(2)).toBe(radioLevel(1));
  });
});
