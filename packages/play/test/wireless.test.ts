import { afterEach, describe, expect, it, vi } from 'vitest';
import { loadWireless, saveWireless, waitFor } from '../src/wireless';

const keep = (first?: string) => {
  let kept = first ?? null;
  vi.stubGlobal('localStorage', { getItem: () => kept, setItem: (_: string, v: string) => void (kept = v) });
};
afterEach(() => vi.unstubAllGlobals());

describe('wireless headphones', () => {
  it('are remembered on this device, also when switched off', () => {
    keep();
    expect(loadWireless()).toBeNull();
    saveWireless({ on: false, delay: 0.24 });
    expect(loadWireless()).toEqual({ on: false, delay: 0.24 });
  });
  it('ignore what makes no sense', () => {
    for (const bad of ['{', '3', '{"on":true}', '{"on":true,"delay":-1}', '{"on":true,"delay":50}', '{"on":true,"delay":"a"}']) {
      keep(bad);
      expect(loadWireless()).toBeNull();
    }
  });
  it('do without storage', () => {
    vi.stubGlobal('localStorage', { getItem: () => { throw new Error('blocked'); }, setItem: () => { throw new Error('blocked'); } });
    expect(loadWireless()).toBeNull();
    expect(() => saveWireless({ on: true, delay: 0.2 })).not.toThrow();
  });
  it('are only waited for when the mode is on', () => {
    expect(waitFor({ wireless: null })).toBeNull();
    expect(waitFor({ wireless: { on: false, delay: 0.2 } })).toBeNull();
    expect(waitFor({ wireless: { on: true, delay: 0.2 } })).toBe(0.2);
  });
});
