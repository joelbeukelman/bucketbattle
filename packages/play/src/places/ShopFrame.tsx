import { useEffect, useRef, type MutableRefObject, type ReactNode, type RefObject } from 'react';
import { PauseButton } from '../hud/Pause';
import { TipsIcon } from '../hud/icons';
import { tipsOf } from '../purse';
import { useGame } from '../store';

export const tip = (n: number) => `${n} ${n === 1 ? 'tip' : 'tips'}`;

/** Something on the wall. */
export interface Ware {
  id: string;
  name: string;
  price?: number;
  yours: boolean;
  /** Written on it instead of a price. */
  tag?: string;
}
/** A finger on the room, in metres on its back wall, and when, in seconds. */
export interface Drag {
  /** `i` is the thing it landed on. */
  start: (p: [number, number], at: number, i: number | null) => void;
  move: (p: [number, number], at: number) => void;
  end: (at: number) => void;
}
/** From a point on the page to one on the wall. */
export type Ray = MutableRefObject<((x: number, y: number) => [number, number]) | null>;
export interface ShopProps {
  label: string;
  wares: Ware[];
  picked: number | null;
  /** `at` is when it was tapped, in seconds, however late the screen is. */
  onPick: (i: number, at: number) => void;
  /** The wares are played, not chosen: answer when the finger lands. */
  drums?: boolean;
  /** Fingers go across the room instead of tapping the wares. Keys still work, by `drums`. */
  drag?: Drag;
  /** Only this ware is on screen. */
  only?: number | null;
  /** The room behind it all. */
  room: (refs: { view: RefObject<HTMLElement>; pegs: MutableRefObject<(HTMLElement | null)[]>; ray: Ray }) => ReactNode;
  title: string;
  line: string;
  /** Choices for the ware you picked. */
  children?: ReactNode;
  /** The one thing to do with it. */
  action?: { label: string; onClick?: () => void };
  onLeave: () => void;
}

/** Two things to play go under two hands; three go left, down and right. Anything on a wall has its number too. */
const KEYS: Record<number, readonly (readonly string[])[]> = { 2: [['f', 'arrowleft'], ['j', 'arrowright']], 3: [['arrowleft', 'a'], ['arrowdown', 'arrowup', 's'], ['arrowright', 'd']] };
const keyOf = (key: string, count: number) => (/^[1-9]$/.test(key) ? Number(key) - 1 : (KEYS[count]?.findIndex((k) => k.includes(key)) ?? -1));

/** What every shop has on screen: a button over each ware with its price, your tips, and a card about the one you picked. */
export function Shop({ label, wares, picked, onPick, drums, drag, only = null, room, title, line, children, action, onLeave }: ShopProps) {
  const tips = useGame(tipsOf);
  const view = useRef<HTMLDivElement>(null);
  const pegs = useRef<(HTMLElement | null)[]>([]);
  const ray: Ray = useRef(null);
  const finger = useRef<number | null>(null);
  const pick = useRef(onPick);
  pick.current = onPick;
  useEffect(() => {
    if (!drums) return;
    const onKey = (e: KeyboardEvent) => {
      // Next to the room in the studio there are fields to type in.
      if (e.target instanceof HTMLElement && e.target.closest('input, textarea, select')) return;
      const i = keyOf(e.key.toLowerCase(), wares.length);
      if (i < 0 || i >= wares.length || e.repeat || e.ctrlKey || e.metaKey || e.altKey || useGame.getState().paused) return;
      e.preventDefault();
      pick.current(i, e.timeStamp / 1000);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [drums, wares.length]);
  return (
    <div className="shop" role="region" aria-label={label}>
      {room({ view, pegs, ray })}
      <div
        className={`shop-wall ${drag ? 'drag' : ''}`}
        onPointerDown={drag && ((e) => {
          if (finger.current !== null || !ray.current) return;
          finger.current = e.pointerId;
          e.currentTarget.setPointerCapture(e.pointerId);
          const i = pegs.current.findIndex((el) => el?.contains(e.target as Node));
          drag.start(ray.current(e.clientX, e.clientY), e.timeStamp / 1000, i < 0 ? null : i);
        })}
        onPointerMove={drag && ((e) => {
          if (finger.current !== e.pointerId || !ray.current) return;
          // Every point a fast finger went through, not only the last one before this frame.
          const all = e.nativeEvent.getCoalescedEvents?.() ?? [];
          for (const p of all.length ? all : [e.nativeEvent]) drag.move(ray.current(p.clientX, p.clientY), p.timeStamp / 1000);
        })}
        onPointerUp={drag && ((e) => finger.current === e.pointerId && ((finger.current = null), drag.end(e.timeStamp / 1000)))}
        onPointerCancel={drag && ((e) => finger.current === e.pointerId && ((finger.current = null), drag.end(e.timeStamp / 1000)))}
      >
        {wares.map(({ id, name, price, yours, tag }, i) => (
          <button key={id} ref={(el) => void (pegs.current[i] = el)} className="shop-peg" hidden={only !== null && only !== i} aria-pressed={i === picked} aria-label={`${name}, ${tag ?? (yours ? 'yours' : price ? tip(price) : 'not for sale')}`} onPointerDown={drums && !drag ? (e) => onPick(i, e.timeStamp / 1000) : undefined} onClick={(e) => ((!drums && !drag) || !e.detail) && onPick(i, e.timeStamp / 1000)}>
            <span className={yours ? 'yours' : price && price > tips ? 'dear' : ''}>{tag ?? (yours ? 'Yours' : (price ?? 'Ask'))}{drums && <kbd>{wares.length === 2 ? 'FJ'[i] : i + 1}</kbd>}</span>
          </button>
        ))}
      </div>
      <div className="shop-top">
        <PauseButton />
        <p className="shop-tips" aria-label={`You have ${tip(tips)}`}>
          <TipsIcon />
          {tips}
        </p>
      </div>
      <div className="shop-view" ref={view} />
      <section className="shop-card" aria-live="polite">
        <h2>{title}</h2>
        <p>{line}</p>
        {children}
        <div className="shop-actions">
          <button className="bb-quiet" onClick={onLeave}>
            Leave
          </button>
          {action && (
            <button className="bb-big primary" disabled={!action.onClick} onClick={action.onClick}>
              {action.label}
            </button>
          )}
        </div>
      </section>
    </div>
  );
}

/** Buy it, or how far off you are. */
export const buying = (price: number, tips: number, pay: () => void) => (price > tips ? { label: `${tip(price - tips)} short` } : { label: `Buy for ${tip(price)}`, onClick: pay });
