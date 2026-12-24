import { create } from 'zustand';
import { loadStation, saveStation } from './radio/stations';

/** Steps of the gameplay flow, ticked off the first time they happen in a run (studio playtest). */
export type Milestone = 'walked' | 'opened-map' | 'found-musician' | 'challenged' | 'won';

interface GameState {
  milestones: Set<Milestone>;
  reach: (m: Milestone) => void;
  /** Tap-to-move destination (world x, z) or null. */
  target: [number, number] | null;
  nearbyEncounter: string | null;
  /** Encounters walked up to in this run; the edge arrow moves on to the next one. */
  met: Set<string>;
  /** Battles won, by encounter id. Ids are unique across levels, so progress carries over. */
  won: Set<string>;
  /** The musician you are face to face with, or battling. Nobody walks meanwhile. */
  battle: string | null;
  mapOpen: boolean;
  discovered: Set<string>;
  toast: string | null;
  muted: boolean;
  /** Id of the radio station you're tuned to; null is off. Remembered on this device. */
  station: string | null;
  setStation: (id: string | null) => void;
  setTarget: (t: [number, number] | null) => void;
  setNearby: (id: string | null) => void;
  win: (id: string) => void;
  setBattle: (id: string | null) => void;
  toggleMap: (open?: boolean) => void;
  discover: (keys: string[]) => void;
  showToast: (msg: string) => void;
}

export const useGame = create<GameState>((set, get) => ({
  milestones: new Set(),
  reach: (m) => {
    if (!get().milestones.has(m)) set({ milestones: new Set([...get().milestones, m]) });
  },
  target: null,
  nearbyEncounter: null,
  met: new Set(),
  won: new Set(),
  battle: null,
  mapOpen: false,
  discovered: new Set(),
  toast: null,
  muted: false,
  station: loadStation(),
  setStation: (station) => {
    set({ station });
    saveStation(station);
  },
  setTarget: (target) => set({ target }),
  setNearby: (nearbyEncounter) => {
    set({ nearbyEncounter });
    if (!nearbyEncounter) return;
    get().reach('found-musician');
    if (!get().met.has(nearbyEncounter)) set({ met: new Set([...get().met, nearbyEncounter]) });
  },
  win: (id) => {
    get().reach('won');
    set({ won: new Set([...get().won, id]) });
  },
  setBattle: (battle) => {
    set({ battle, target: null, ...(battle && { mapOpen: false }) });
  },
  toggleMap: (open) => {
    const mapOpen = open ?? !get().mapOpen;
    set({ mapOpen });
    if (mapOpen) get().reach('opened-map');
  },
  discover: (keys) => {
    const cur = get().discovered;
    if (keys.every((k) => cur.has(k))) return;
    set({ discovered: new Set([...cur, ...keys]) });
  },
  showToast: (toast) => {
    set({ toast });
    setTimeout(() => get().toast === toast && set({ toast: null }), 2500);
  },
}));

/**
 * Per-frame values live outside React state so the render loop never triggers re-renders.
 * The scene writes, HUD canvases read in their own rAF loops.
 */
export const live = {
  player: { x: 0, z: 0, heading: 0 },
  cameraYaw: Math.PI / 4,
  /** Smoothed camera distance and look-at point; the shadow box fits to them. */
  cameraDist: 46,
  focus: { x: 0, z: 0 },
  arrow: null as HTMLDivElement | null,
};

/** Back to the start of a run: nothing discovered, nobody nearby, only the given battles won. */
export function resetGame(won: Iterable<string> = []) {
  useGame.setState({ target: null, nearbyEncounter: null, met: new Set(), won: new Set(won), battle: null, mapOpen: false, discovered: new Set(), toast: null, milestones: new Set() });
}

/** Put the player at a world position (metres). The camera catches up on its own. */
export function teleport(x: number, z: number) {
  Object.assign(live.player, { x, z });
  useGame.getState().setTarget(null);
}
