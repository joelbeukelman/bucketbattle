/**
 * What fingers mean on the street: one finger always walks, two always look. A tap goes there, however much the finger wobbles;
 * holding and sliding steers. A mouse walks with the left button and looks with the right.
 */
export interface GestureHandlers {
  /** Go to this spot on the screen. */
  tap: (x: number, y: number) => void;
  /** Two fingers slid, or the mouse dragged with the right button: pixels since last time. */
  look: (dx: number, dy: number) => void;
  /** Two fingers moved apart (above 1) or together. */
  pinch: (k: number) => void;
}
export interface Press {
  id: number;
  x: number;
  y: number;
  button?: number;
}

/** Held this long, or slid this far, a finger is steering. */
const HOLD = 180;
const SLIDE = 16;
/** Let go before this and it was a tap or a flick after all: go there. Later, you stop where you let go. */
const TAP = 380;

export function createGestures(on: GestureHandlers) {
  const down = new Map<number, { x: number; y: number }>();
  /** The one finger that walks. Gone as soon as there is a second. */
  let walk: { id: number; x: number; y: number; x0: number; y0: number; at: number; slid: boolean } | null = null;
  let mouse: number | null = null;
  const pair = () => {
    const [a, b] = [...down.values()] as [{ x: number; y: number }, { x: number; y: number }];
    return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, span: Math.hypot(a.x - b.x, a.y - b.y) };
  };
  return {
    down({ id, x, y, button = 0 }: Press, now: number) {
      if (button === 2) mouse = id;
      down.set(id, { x, y });
      walk = down.size === 1 && button === 0 ? { id, x, y, x0: x, y0: y, at: now, slid: false } : null;
    },
    move({ id, x, y }: Press) {
      const was = down.get(id);
      if (!was) return;
      if (mouse === id) {
        on.look(x - was.x, y - was.y);
        return void down.set(id, { x, y });
      }
      if (down.size === 2) {
        const before = pair();
        down.set(id, { x, y });
        const after = pair();
        on.look(after.x - before.x, after.y - before.y);
        if (before.span > 1 && after.span > 1) on.pinch(after.span / before.span);
        return;
      }
      down.set(id, { x, y });
      if (walk?.id !== id) return;
      Object.assign(walk, { x, y });
      if (Math.hypot(x - walk.x0, y - walk.y0) > SLIDE) walk.slid = true;
    },
    up({ id }: { id: number }, now: number) {
      if (!down.delete(id)) return;
      if (mouse === id) mouse = null;
      if (walk?.id === id && now - walk.at < TAP) on.tap(walk.x, walk.y);
      // The other finger of two is only on its way up: it walks nowhere.
      walk = null;
    },
    /** The system took the fingers away, or something else needs them. */
    cancel() {
      down.clear();
      walk = mouse = null;
    },
    /** Where a held finger is steering to on the screen, if one is. */
    steering: (now: number) => (walk && (walk.slid || now - walk.at > HOLD) ? { x: walk.x, y: walk.y } : null),
  };
}
