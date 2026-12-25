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
export interface ShopProps {
  label: string;
  wares: Ware[];
  picked: number | null;
  /** `at` is when it was tapped, in seconds, however late the screen is. */
  onPick: (i: number, at: number) => void;
  /** The wares are played, not chosen: answer when the finger lands. */
  drums?: boolean;
  /** The room behind it all. */
  room: (refs: { view: RefObject<HTMLElement>; pegs: MutableRefObject<(HTMLElement | null)[]> }) => ReactNode;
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
export function Shop({ label, wares, picked, onPick, drums, room, title, line, children, action, onLeave }: ShopProps) {
  const tips = useGame(tipsOf);
  const view = useRef<HTMLDivElement>(null);
  const pegs = useRef<(HTMLElement | null)[]>([]);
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
      {room({ view, pegs })}
      <div className="shop-wall">
        {wares.map(({ id, name, price, yours, tag }, i) => (
          <button key={id} ref={(el) => void (pegs.current[i] = el)} className="shop-peg" aria-pressed={i === picked} aria-label={`${name}, ${tag ?? (yours ? 'yours' : price ? tip(price) : 'not for sale')}`} onPointerDown={drums ? (e) => onPick(i, e.timeStamp / 1000) : undefined} onClick={(e) => (!drums || !e.detail) && onPick(i, e.timeStamp / 1000)}>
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
