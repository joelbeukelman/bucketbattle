import { useMemo, useState, type CSSProperties } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { carrying, sticksOf } from '../career';
import { usePlay } from '../play-world';
import { tipsOf } from '../purse';
import { play } from '../sound';
import { colorsOf, owns, recolor } from '../sticks';
import { useGame } from '../store';
import { DrumRoom } from './DrumRoom';
import { RoomStage, type Remark } from './RoomStage';
import { Shop, buying } from './ShopFrame';
import { buy, planRoom, WALL } from './shop';
import type { RoomProps } from './Visit';

/** Pairs of sticks to look at, buy with tips and take in your hands (ADR-0012). They change how you look, never how you play. */
export function DrumShop({ place, onPurse, onGear, onLeave, onReady }: RoomProps) {
  const { player } = usePlay();
  const { gear, purse, tips } = useGame(useShallow((s) => ({ gear: s.gear, purse: s.purse, tips: tipsOf(s) })));
  const [picked, setPicked] = useState<number | null>(null);
  /** Colours tried on pairs that aren't yours. */
  const [tried, setTried] = useState<Readonly<Record<string, string>>>({});
  const [remark, setRemark] = useState<Remark | null>({ gesture: 'wave', mood: 'happy' });

  const colorOf = (i: number) => {
    const p = WALL[i]!;
    return (!owns(p.id, purse) && p.colors.find((c) => c.id === tried[p.id])) || colorsOf(p, purse);
  };
  const looks = WALL.map((p, i) => ({ shape: p.shape, colors: colorOf(i).of, width: p.width }));
  const inHand = JSON.stringify(sticksOf(gear, purse));
  const you = useMemo(() => carrying(player, sticksOf(gear, purse)), [player, inHand]);

  const pair = picked === null ? null : WALL[picked]!;
  const mine = !!pair && owns(pair.id, purse);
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
    <Shop
      label={place.label}
      wares={WALL.map((p) => ({ ...p, yours: owns(p.id, purse) }))}
      picked={picked}
      onPick={(i) => {
        setPicked(i);
        play('pick');
        setRemark({ mood: WALL[i]!.price ? 'happy' : 'curious' });
      }}
      room={(refs) => (
        <RoomStage {...refs} keeper={place.keeper} you={you} picked={picked} remark={remark} planFor={planRoom} onReady={onReady}>
          {(plan) => <DrumRoom plan={plan} looks={looks} picked={picked} />}
        </RoomStage>
      )}
      title={pair ? pair.name : place.label}
      line={pair ? pair.line : 'Go on, tap a pair. Looking is free.'}
      action={
        !pair ? undefined
        : mine && gear.sticks === pair.id ? { label: 'In your hands' }
        : mine ? { label: 'Use these', onClick: () => { take(pair.id); play('pick'); } }
        : pair.price ? buying(pair.price, tips, pay)
        : undefined
      }
      onLeave={onLeave}
    >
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
    </Shop>
  );
}
