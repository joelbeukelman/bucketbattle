import { useRef, type MutableRefObject, type ReactNode, type RefObject } from 'react';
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
  onPick: (i: number) => void;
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

/** What every shop has on screen: a button over each ware with its price, your tips, and a card about the one you picked. */
export function Shop({ label, wares, picked, onPick, room, title, line, children, action, onLeave }: ShopProps) {
  const tips = useGame(tipsOf);
  const view = useRef<HTMLDivElement>(null);
  const pegs = useRef<(HTMLElement | null)[]>([]);
  return (
    <div className="shop" role="region" aria-label={label}>
      {room({ view, pegs })}
      <div className="shop-wall">
        {wares.map(({ id, name, price, yours, tag }, i) => (
          <button key={id} ref={(el) => void (pegs.current[i] = el)} className="shop-peg" aria-pressed={i === picked} aria-label={`${name}, ${tag ?? (yours ? 'yours' : price ? tip(price) : 'not for sale')}`} onClick={() => onPick(i)}>
            <span className={yours ? 'yours' : price && price > tips ? 'dear' : ''}>{tag ?? (yours ? 'Yours' : (price ?? 'Ask'))}</span>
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
