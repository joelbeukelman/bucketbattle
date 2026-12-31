import { Capacitor } from '@capacitor/core';
import { Preferences } from '@capacitor/preferences';
// Straight from the file, not '@bb/play': loading the whole game here would read the saves before they are put back.
import { KEPT_KEYS, mirrorKept } from '@bb/play/src/device-storage';

/**
 * Runs before the game loads. On the web it does nothing. In the iPhone app it makes the device's own settings
 * store the lasting copy of saves (localStorage there can be cleared when the phone runs low on space): what the
 * store has goes back into localStorage, what only localStorage has (an older install) goes into the store, and
 * every later write is copied to it.
 */
export async function prepareDevice() {
  if (!Capacitor.isNativePlatform()) return;
  document.documentElement.classList.add('native-app');
  await Promise.all(
    KEPT_KEYS.map(async (key) => {
      const { value } = await Preferences.get({ key });
      let local: string | null = null;
      try {
        local = localStorage.getItem(key);
      } catch {
        // Blocked storage: the store's copy is all there is.
      }
      if (value !== null && value !== local) {
        try {
          localStorage.setItem(key, value);
        } catch {
          // The game reads localStorage; without it this session starts fresh, and the store keeps the save.
        }
      } else if (value === null && local !== null) {
        await Preferences.set({ key, value: local });
      }
    }),
  ).catch(() => {});
  mirrorKept((key, value) => void Preferences.set({ key, value }).catch(() => {}));
}
