/**
 * Where the game keeps its few small things between visits: saves, the headphone delay, the radio station.
 *
 * On the web that is localStorage. In the iPhone app, iOS may clear a web view's localStorage when the phone runs
 * low on space, so the app also copies every write to the device's own settings store (`mirrorKept`, set up in
 * apps/game/src/device.ts) and puts it back into localStorage before the game starts. Reads stay synchronous.
 */
export const KEPT_KEYS = ['bb-save-v2', 'bb-progress-v1', 'bb-wireless', 'bb-radio-v1'] as const;

type Mirror = (key: string, value: string) => void;
let mirror: Mirror | null = null;

/** Called once by the app shell; the web game never sets it. */
export function mirrorKept(to: Mirror | null) {
  mirror = to;
}

export function readKept(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

/** False when nothing could keep it: playing works, but it is gone when the page closes. */
export function writeKept(key: string, value: string): boolean {
  let kept = true;
  try {
    localStorage.setItem(key, value);
  } catch {
    kept = false;
  }
  if (mirror) {
    mirror(key, value);
    kept = true;
  }
  return kept;
}
