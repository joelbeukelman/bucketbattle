import { readFileSync } from 'node:fs';
import { BACKING_BEATS, BackingDef, backingNotes, CurriculumDef, GrooveDef, lessonsOf, midiOf, RudimentDef, rudimentBeats, rudimentStrokes } from '@bb/schema';
import { describe, expect, it } from 'vitest';
import { lessonTrack, loopTrack, nearest, planLesson, playersOf, type Cue } from '../src';

const read = (f: string) => JSON.parse(readFileSync(new URL(`../../../assets/data/rudiments/${f}.json`, import.meta.url), 'utf8'));
const backings = BackingDef.array().parse(read('backing'));
const curriculum = CurriculumDef.parse(read('curriculum'));
const lessons = lessonsOf(curriculum, [...RudimentDef.array().parse(read('pas-40')), ...GrooveDef.array().parse(read('grooves'))]);
const isNote = (c: Cue): c is Extract<Cue, { voice: string }> => 'voice' in c;

describe('backing', () => {
  it('gives every lesson in a battle a band of its own, so no season repeats another’s songs (user, 2026-12-27)', () => {
    for (const l of lessons.filter((x) => !x.encore)) expect(l.song, l.id).toBe(l.id);
  });

  it('gives every lesson a song, and every song a lesson that was written for it', () => {
    expect(backings.map((b) => b.id).sort()).toEqual(lessons.filter((l) => l.song === l.id).map((l) => l.id).sort());
    for (const l of lessons) expect(backings.some((b) => b.id === l.song), l.id).toBe(true);
  });

  it('reads notes, chords, holds and rests', () => {
    expect(midiOf('A4')).toBe(69);
    const rest = Array(28).fill('-').join(' ');
    const b = BackingDef.parse({ id: 'x', stepsPerBeat: 4, bass: `A1 = - - ${rest}`, keys: `- G3+C4 - - ${rest}` });
    expect(backingNotes(b)).toEqual([
      { voice: 'bass', midi: 33, beat: 0, length: 0.5 },
      { voice: 'keys', midi: 55, beat: 0.25, length: 0.25 },
      { voice: 'keys', midi: 60, beat: 0.25, length: 0.25 },
    ]);
    expect(playersOf(loopTrack({ ...lessons[0]!, bpm: 60 }, 8, true, b))).toEqual(['bass', 'keys']);
    expect(BackingDef.safeParse({ id: 'x', stepsPerBeat: 4 }).success).toBe(false);
    expect(BackingDef.safeParse({ ...b, base: b.bass }).success).toBe(false);
    expect(BackingDef.safeParse({ ...b, bass: 'A1' }).success).toBe(false);
    expect(BackingDef.safeParse({ ...b, bass: `H1 = - - ${rest}` }).success).toBe(false);
    expect(BackingDef.safeParse({ ...b, bass: `= - - - ${rest}` }).success).toBe(false);
  });

  it('only asks for notes close to a recorded one, so nothing sounds stretched', () => {
    for (const b of backings) for (const n of backingNotes(b)) expect(Math.abs(nearest(n.voice, n.midi) - n.midi), `${b.id} ${n.voice} ${n.midi}`).toBeLessThanOrEqual(4);
  });

  it('has one guitarist, who mutes the strings or lets them ring', () => {
    for (const b of backings) {
      const [chug, guitar] = (['chug', 'guitar'] as const).map((v) => backingNotes(b).filter((n) => n.voice === v));
      for (const c of chug!) expect(guitar!.some((g) => c.beat < g.beat + g.length - 1e-6 && g.beat < c.beat + c.length - 1e-6), `${b.id} beat ${c.beat}`).toBe(false);
    }
  });

  it('answers the drums instead of copying them', () => {
    const key = (beat: number) => beat.toFixed(3);
    // Every lesson over its own song, including the grooves that borrow one (ADR-0020).
    for (const lesson of lessons) {
      const b = backings.find((x) => x.id === lesson.song)!;
      const strokes = rudimentStrokes(lesson);
      // What stands out in the pattern: its accents or both hands together. Without either, every stroke does, unless they never stop.
      const both = (beat: number) => strokes.filter((s) => s.beat === beat).length > 1;
      let loud = strokes.filter((s) => s.accent || both(s.beat));
      if (!loud.length && lesson.pattern.includes('-')) loud = strokes;
      const every = rudimentBeats(lesson);
      const hits = new Set(loud.flatMap((s) => Array.from({ length: Math.ceil(BACKING_BEATS / every) }, (_, i) => key(i * every + s.beat))));
      const moments = [...new Set(backingNotes(b).map((n) => key(n.beat)))];
      expect(moments, `${b.id} starts on beat one`).toContain(key(0));
      expect(moments.filter((m) => hits.has(m)).length / moments.length, `${lesson.id} over ${b.id}`).toBeLessThanOrEqual(0.6);
    }
  });

  it('leads in under the count, starts its loop with the teacher, ends with the lesson, and stays out of the scoring', () => {
    for (const lesson of lessons) {
      const b = backings.find((x) => x.id === lesson.song)!;
      const plan = planLesson(lesson, curriculum.tiers[lesson.tier]!);
      const notes = lessonTrack(plan, true, b).cues.filter(isNote);
      expect(Math.min(...notes.map((n) => n.at))).toBeGreaterThanOrEqual(0);
      expect(notes.some((n) => Math.abs(n.at - plan.rounds[0]!.call) < 1e-6)).toBe(true);
      expect(Math.max(...notes.map((n) => n.at + n.length))).toBeLessThanOrEqual(plan.rounds.at(-1)!.end + 1e-6);
      const drums = (t: ReturnType<typeof lessonTrack>) => t.cues.filter((c) => !isNote(c));
      expect(drums(lessonTrack(plan, true, b))).toEqual(drums(lessonTrack(plan, true)));
    }
  });

  it('follows the tempo without changing how long the loop is in beats', () => {
    const lesson = lessons.find((l) => l.id === 'pulse')!;
    const slow = loopTrack({ ...lesson, bpm: 60 }, 8, false, backings[0]);
    const fast = loopTrack({ ...lesson, bpm: 120 }, 8, false, backings[0]);
    expect(slow.period).toBe(8);
    expect(slow.cues.map((c) => c.at / 2)).toEqual(fast.cues.map((c) => c.at));
  });
});
