import { readFileSync } from 'node:fs';
import { BackingDef, backingNotes, CurriculumDef, GrooveDef, lessonsOf, midiOf, RudimentDef } from '@bb/schema';
import { describe, expect, it } from 'vitest';
import { lessonTrack, loopTrack, nearest, planLesson, playersOf, type Cue } from '../src';

const read = (f: string) => JSON.parse(readFileSync(new URL(`../../../assets/data/rudiments/${f}.json`, import.meta.url), 'utf8'));
const backings = BackingDef.array().parse(read('backing'));
const curriculum = CurriculumDef.parse(read('curriculum'));
const lessons = lessonsOf(curriculum, [...RudimentDef.array().parse(read('pas-40')), ...GrooveDef.array().parse(read('grooves'))]);
const isNote = (c: Cue): c is Extract<Cue, { voice: string }> => 'voice' in c;

describe('backing', () => {
  it('covers every lesson Gallon and Deuce teach, and only real lessons', () => {
    const theirs = curriculum.courses.filter((c) => ['00-busker', '02-metal'].includes(c.characterId)).flatMap((c) => c.lessons.map((l) => l.pattern));
    expect(theirs.filter((id) => !backings.some((b) => b.id === id))).toEqual([]);
    for (const b of backings) expect(lessons.some((l) => l.id === b.id), b.id).toBe(true);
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

  it('comes in after the count, ends with the lesson, and stays out of the scoring', () => {
    for (const b of backings) {
      const lesson = lessons.find((l) => l.id === b.id)!;
      const plan = planLesson(lesson, curriculum.tiers[lesson.tier]!);
      const notes = lessonTrack(plan, true, b).cues.filter(isNote);
      expect(Math.min(...notes.map((n) => n.at))).toBeCloseTo(4 * plan.beat);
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
