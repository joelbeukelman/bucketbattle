/** Wireless headphones on this device: whether the game waits for them, and by how many seconds (`delayOf` in @bb/battle). */
export interface Wireless {
  on: boolean;
  delay: number;
}

const SAVE = 'bb-wireless';
const MOST = 1;

/** From last time; null when nothing was ever measured. The headphones belong to the device, not to a saved game. */
export function loadWireless(): Wireless | null {
  try {
    const it: unknown = JSON.parse(localStorage.getItem(SAVE) ?? 'null');
    if (!it || typeof it !== 'object') return null;
    const { on, delay } = it as Partial<Wireless>;
    return typeof delay === 'number' && delay >= 0 && delay <= MOST ? { on: on === true, delay } : null;
  } catch {
    // Blocked or broken storage: as if it was never measured.
    return null;
  }
}

export function saveWireless(it: Wireless) {
  try {
    localStorage.setItem(SAVE, JSON.stringify(it));
  } catch {
    // It works until the page closes.
  }
}

/** The delay to wait for, or null while the mode is off. */
export const waitFor = ({ wireless }: { wireless: Wireless | null }) => (wireless?.on ? wireless.delay : null);
