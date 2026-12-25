import { afterEach, describe, expect, it, vi } from 'vitest';
import { KEPT_KEYS, mirrorKept, readKept, writeKept } from '../src/device-storage';
import { SAVE_KEY } from '../src/saves';

afterEach(() => {
  mirrorKept(null);
  vi.unstubAllGlobals();
});

describe('device storage', () => {
  it('reads and writes localStorage on the web', () => {
    const kept = new Map<string, string>();
    vi.stubGlobal('localStorage', { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v) });
    expect(writeKept('bb-wireless', 'x')).toBe(true);
    expect(readKept('bb-wireless')).toBe('x');
  });
  it('copies every write to the app store, and counts as kept even when localStorage is blocked', () => {
    vi.stubGlobal('localStorage', { getItem: () => { throw new Error('blocked'); }, setItem: () => { throw new Error('blocked'); } });
    expect(writeKept('bb-radio-v1', 'off')).toBe(false);
    const copies: [string, string][] = [];
    mirrorKept((k, v) => copies.push([k, v]));
    expect(writeKept('bb-radio-v1', 'off')).toBe(true);
    expect(copies).toEqual([['bb-radio-v1', 'off']]);
    expect(readKept('bb-radio-v1')).toBeNull();
  });
  it('lists the save key the game uses', () => {
    expect(KEPT_KEYS).toContain(SAVE_KEY);
  });
});
