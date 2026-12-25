import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { StopDef, type StopOf, type StopPlay } from '@bb/schema';
import { everies, setEvery, turnBuild, turnCall, turnFoot, turnLayer, turnRhythm } from '../src/rooms/beat';

const stops = StopDef.array().parse(JSON.parse(readFileSync('assets/data/stops.json', 'utf8')));
const of = <P extends StopPlay>(play: P) => structuredClone(stops.find((s) => s.play === play)) as StopOf<P>;

describe('clicking a beat together', () => {
  it('goes from rest to knock to gap, and never to a bar without either', () => {
    const s = of('build');
    turnBuild(s, 1);
    expect([s.knock, s.gaps]).toEqual([[0, 1, 4], [2, 5, 6]]);
    turnBuild(s, 1);
    expect([s.knock, s.gaps]).toEqual([[0, 4], [1, 2, 5, 6]]);
    // A fifth gap is one too many, so this knock turns into a rest.
    turnBuild(s, 0);
    expect([s.knock, s.gaps]).toEqual([[4], [1, 2, 5, 6]]);
    turnBuild(s, 4);
    expect(s.knock).toEqual([4]);
  });
  it('keeps one thing on a step, and two in a phrase', () => {
    const s = of('answer');
    turnCall(s, 0, 'pot', 2);
    expect(s.calls[0]).toEqual([[0, 'cleaver'], [2, 'pot'], [4, 'cleaver']]);
    turnCall(s, 0, 'pot', 2);
    turnCall(s, 0, 'cleaver', 4);
    expect(s.calls[0]).toEqual([[0, 'cleaver'], [4, 'cleaver']]);
  });
  it('fits what repeats inside the bar', () => {
    const s = of('hold');
    expect(everies(6)).toEqual([1, 2, 3, 6]);
    s.rounds[0]!.from = 2;
    setEvery(s, 0, 2);
    expect(s.rounds[0]).toMatchObject({ every: 2, from: 1 });
  });
  it('can be clicked anywhere, any number of times, and still be played', () => {
    let seed = 7;
    const any = (n: number) => (seed = (seed * 16807) % 2147483647) % n;
    for (const file of stops) {
      const s = structuredClone(file);
      for (let i = 0; i < 300; i++) {
        const [step, thing] = [any(s.steps), s.things[any(s.things.length)]!.id];
        if (s.play === 'build') turnBuild(s, step);
        if (s.play === 'answer') turnCall(s, any(s.calls.length), thing, step);
        if (s.play === 'quiet' || s.play === 'march') turnLayer(s, thing, step);
        if (s.play === 'march') turnRhythm(s, any(s.rhythms.length), step);
        if (s.play === 'steps') turnFoot(s, any(s.rounds.length), step);
        if (s.play === 'hold') setEvery(s, any(s.rounds.length), everies(s.steps)[any(everies(s.steps).length)]!);
        expect(StopDef.safeParse(s).error?.issues[0]?.message).toBeUndefined();
      }
    }
  });
});
