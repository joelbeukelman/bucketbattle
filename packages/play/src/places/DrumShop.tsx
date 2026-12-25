import { useMemo, useRef, useState, type CSSProperties } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { carrying, sticksOf, type Gear } from '../career';
import { PauseButton } from '../hud/Pause';
import { TipsIcon } from '../hud/icons';
import { usePlay, type PlacedPlace } from '../play-world';
import { tipsOf, type Purse } from '../purse';
import { play } from '../sound';
import { colorsOf, owns, recolor } from '../sticks';
import { useGame } from '../store';
import { ShopRoom, type Remark } from './ShopRoom';
import { buy, WALL } from './shop';

const tip = (n: number) => `${n} ${n === 1 ? 'tip' : 'tips'}`;

/** Pairs of sticks to look at, buy with tips and take in your hands (ADR-0012). They change how you look, never how you play. */
export function DrumShop({ place, onPurse, onGear, onLeave, onReady }: { place: PlacedPlace; onPurse: (change: (purse: Purse) => Purse) => void; onGear: (gear: Gear) => void; onLeave: () => void; onReady: () => void }) {
  const { player } = usePlay();
  const { gear, purse, tips } = useGame(useShallow((s) => ({ gear: s.gear, purse: s.purse, tips: tipsOf(s) })));
  const [picked, setPicked] = useState<number | null>(null);
  /** Colours tried on pairs that aren't yours. */
  const [tried, setTried] = useState<Readonly<Record<string, string>>>({});
  const [remark, setRemark] = useState<Remark | null>({ gesture: 'wave', mood: 'happy' });
  const view = useRef<HTMLDivElement>(null);
  const pegs = useRef<(HTMLElement | null)[]>([]);

  const colorOf = (i: number) => {
    const p = WALL[i]!;
    return (!owns(p.id, purse) && p.colors.find((c) => c.id === tried[p.id])) || colorsOf(p, purse);
  };
  const looks = WALL.map((p, i) => ({ shape: p.shape, colors: colorOf(i).of, width: p.width }));
  const inHand = JSON.stringify(sticksOf(gear, purse));
  const you = useMemo(() => carrying(player, sticksOf(gear, purse)), [player, inHand]);

  const pair = picked === null ? null : WALL[picked]!;
  const mine = !!pair && owns(pair.id, purse);
  const short = pair?.price ? pair.price - tips : 0;
  const take = (id: string) => onGear({ ...useGame.getState().gear, sticks: id });
  const pay = () => {
    if (!pair) return;
    let sold = false;
    onPurse((p) => {
      const after = buy(p, pair.id, colorOf(picked!).id, tipsOf({ ...useGame.getState(), purse: p }));
      sold = after !== p;
      return after;
    });
    if (!sold) return;
    take(pair.id);
    play('prize');
    setRemark({ gesture: 'nod', mood: 'thrilled' });
  };

  return (
    <div className="shop" role="region" aria-label={place.label}>
      <ShopRoom keeper={place.keeper} you={you} looks={looks} picked={picked} remark={remark} view={view} pegs={pegs} onReady={onReady} />
      <div className="shop-wall">
        {WALL.map((p, i) => {
          const has = owns(p.id, purse);
          return (
            <button
              key={p.id}
              ref={(el) => void (pegs.current[i] = el)}
              className="shop-peg"
              aria-pressed={i === picked}
              aria-label={`${p.name}, ${has ? 'yours' : p.price ? tip(p.price) : 'not for sale'}`}
              onClick={() => {
                setPicked(i);
                play('pick');
                setRemark(p.price ? { mood: 'happy' } : { mood: 'curious' });
              }}
            >
              <span className={has ? 'yours' : p.price && p.price > tips ? 'dear' : ''}>{has ? 'Yours' : (p.price ?? 'Ask')}</span>
            </button>
          );
        })}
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
        <h2>{pair ? pair.name : place.label}</h2>
        <p>{pair ? pair.line : 'Go on, tap a pair. Looking is free.'}</p>
        {pair && pair.colors.length > 1 && (
          <div className="shop-colors" role="group" aria-label={`Colours of ${pair.name}`}>
            {pair.colors.map((c) => (
              <button
                key={c.id}
                aria-label={c.name}
                aria-pressed={c === colorOf(picked!)}
                style={{ '--a': c.of[0], '--b': c.of[1], '--c': c.of[2] } as CSSProperties}
                onClick={() => {
                  if (mine) onPurse((p) => recolor(p, pair.id, c.id));
                  else setTried({ ...tried, [pair.id]: c.id });
                  play('color');
                }}
              />
            ))}
            <b>{colorOf(picked!).name}</b>
          </div>
        )}
        <div className="shop-actions">
          <button className="bb-quiet" onClick={onLeave}>
            Leave
          </button>
          {pair && mine && (
            <button
              className="bb-big primary"
              disabled={gear.sticks === pair.id}
              onClick={() => {
                take(pair.id);
                play('pick');
              }}
            >
              {gear.sticks === pair.id ? 'In your hands' : 'Use these'}
            </button>
          )}
          {pair?.price && !mine && (
            <button className="bb-big primary" disabled={short > 0} onClick={pay}>
              {short > 0 ? `${tip(short)} short` : `Buy for ${tip(pair.price)}`}
            </button>
          )}
        </div>
      </section>
    </div>
  );
}
