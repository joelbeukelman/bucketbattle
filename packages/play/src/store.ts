import { create } from 'zustand';

/** Steps of the gameplay flow, ticked off the first time they happen in a run (studio playtest). */
export type Milestone = 'walked' | 'opened-map' | 'found-musician' | 'challenged';

interface GameState {
  milestones: Set<Milestone>;
  reach: (m: Milestone) => void;
  /** Tap-to-move destination (world x, z) or null. */
  target: [number, number] | null;
  nearbyEncounter: string | null;
  /** Encounters walked up to in this run; the edge arrow moves on to the next one. */
  met: Set<string>;
  mapOpen: boolean;
  discovered: Set<string>;
  toast: string | null;
  setTarget: (t: [number, number] | null) => void;
  setNearby: (id: string | null) => void;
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
  mapOpen: false,
  discovered: new Set(),
  toast: null,
  setTarget: (target) => set({ target }),
  setNearby: (nearbyEncounter) => {
    set({ nearbyEncounter });
    if (!nearbyEncounter) return;
    get().reach('found-musician');
    if (!get().met.has(nearbyEncounter)) set({ met: new Set([...get().met, nearbyEncounter]) });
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
  arrow: null as HTMLDivElement | null,
};

/** Back to the start of a run: nothing discovered, nobody nearby. */
export function resetGame() {
  useGame.setState({ target: null, nearbyEncounter: null, met: new Set(), mapOpen: false, discovered: new Set(), toast: null, milestones: new Set() });
}

/** Put the player at a world position (metres). The camera catches up on its own. */
export function teleport(x: number, z: number) {
  Object.assign(live.player, { x, z });
  useGame.getState().setTarget(null);
}
