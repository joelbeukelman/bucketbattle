import { describe, expect, it } from 'vitest';
import { CLICK_EVERY, delayOf, TAPS_NEEDED } from '../src';

/** Someone tapping along: every click is heard `late`, and each tap is off by the next of `off`. */
const tapping = (late: number, off: number[] = [0], n = TAPS_NEEDED) => Array.from({ length: n }, (_, i) => (i + 2) * CLICK_EVERY + late + off[i % off.length]!);
const HAND = [0.012, -0.02, 0.004, 0.025, -0.015, 0, -0.03, 0.018];

describe('delayOf', () => {
  it('measures any delay up to well past what headphones have', () => {
    for (let late = 0; late <= 0.6; late += 0.05) expect(delayOf(tapping(late, HAND))).toBeCloseTo(late, 1.9);
  });
  it('is never below zero, also for someone who taps early on a wire', () => expect(delayOf(tapping(-0.03))).toBe(0));
  it('waits for enough taps', () => expect(delayOf(tapping(0.3, HAND, TAPS_NEEDED - 1))).toBeNull());
  it('forgives a slip or two, and a missed click', () => {
    expect(delayOf(tapping(0.3, [0, 0.01, 0.3, 0, -0.01, 0, -0.25, 0]))).toBeCloseTo(0.3, 1.9);
    expect(delayOf([...tapping(0.3, HAND, 4), ...tapping(0.3, HAND, 4).map((t) => t + 5 * CLICK_EVERY)])).toBeCloseTo(0.3, 1.5);
  });
  it('forgets a messy start once you settle', () => expect(delayOf([1.1, 1.3, 2, 2.9, ...tapping(0.25, HAND).map((t) => t + 4)])).toBeCloseTo(0.25, 1.9));
  it('says nothing about tapping that follows no beat', () => {
    expect(delayOf(tapping(0.2, [0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7]))).toBeNull();
    // Twice as fast as the click: half of the taps are in between.
    expect(delayOf(Array.from({ length: 8 }, (_, i) => 1.6 + (i * CLICK_EVERY) / 2))).toBeNull();
  });
});
