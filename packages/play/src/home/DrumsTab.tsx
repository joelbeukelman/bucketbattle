import { Fragment, type CSSProperties, type ReactNode } from 'react';
import type { InstrumentKind } from '@bb/schema';
import { GEAR, locked, type Gear, type PlayerDrums } from '../career';
import { hear, play } from '../sound';
import type { Purse } from '../purse';
import { colorsOf, lookOfPair, owns, PAIRS, PLAIN_PAIR, recolor } from '../sticks';
import { bands, Tile } from './Creator';
import { StickThumb } from './thumbs';

const Bucket = ({ x, color }: { x: number; color: string }) => (
  <g transform={`translate(${x} 0)`} stroke="#1d1d22" strokeWidth="2.5" strokeLinejoin="round">
    <path d="M4 26 L9 70 H33 L38 26 Z" fill={color} />
    <ellipse cx="21" cy="26" rx="19" ry="7" fill={color} />
  </g>
);
const Picture = ({ children }: { children: ReactNode }) => (
  <svg viewBox="0 0 88 88" className="gear" aria-hidden="true">
    {children}
  </svg>
);
const Waves = ({ kind }: { kind: InstrumentKind }) => {
  // Bigger drums, wider waves.
  const n = { 'bucket-stack': 3, 'double-bucket': 4, snare: 3, 'marching-snare': 2, 'practice-pad': 1, none: 0 }[kind];
  return (
    <Picture>
      <path d="M14 35v18h11l15 13V22L25 35z" fill="#1d1d22" />
      {Array.from({ length: n }, (_, i) => (
        <path key={i} d={`M${48 + i * 8} ${34 - i * 6} q${6 + i * 3} ${10 + i * 6} 0 ${20 + i * 12}`} fill="none" stroke="#ff9f1c" strokeWidth="4.5" strokeLinecap="round" />
      ))}
    </Picture>
  );
};

/** Sticks, paint and sound for your drums: won with fans or bought with tips, and only ever for show (ADR-0009, ADR-0012). */
export function DrumsTab({ gear, onGear, purse, onPurse, drums, fans }: { gear: Gear; onGear: (gear: Gear) => void; /** The pairs bought, and every pair's colour. */ purse: Purse; onPurse: (purse: Purse) => void; /** This level's, with the gear on. */ drums: PlayerDrums; fans: number }) {
  const row = <K extends keyof Gear>(slot: K, title: string, picture: (item: (typeof GEAR)[K][number]) => ReactNode, picked: (item: (typeof GEAR)[K][number]) => void) => (
    <>
      <h3>{title}</h3>
      <div className="tiles">
        {(GEAR[slot] as (typeof GEAR)[K][number][]).map((g) => {
          const need = locked(slot, g.id, fans);
          return (
            <Tile
              key={g.id}
              label={g.label}
              needs={need}
              on={gear[slot] === g.id}
              onPick={() => {
                onGear({ ...gear, [slot]: g.id });
                picked(g);
              }}
            >
              {picture(g)}
            </Tile>
          );
        })}
      </div>
    </>
  );
  const pairs = PAIRS.filter((p) => p.from === 'start' || p.from === 'fans' || owns(p.id, purse));
  const mine = pairs.find((p) => p.id === gear.sticks) ?? PLAIN_PAIR;
  const color = colorsOf(mine, purse);
  return (
    <>
      <h3>Sticks</h3>
      <div className="tiles pairs">
        {pairs.map((p) => (
          <Fragment key={p.id}>
            <Tile
              label={p.name}
              needs={locked('sticks', p.id, fans)}
              on={p === mine}
              onPick={() => {
                onGear({ ...gear, sticks: p.id });
                play('pick');
              }}
            >
              <StickThumb look={lookOfPair(p, purse)} />
            </Tile>
            {p === mine && p.colors.length > 1 && (
              <div className="parts palettes" role="group" aria-label={`Colours of ${p.name}`}>
                {p.colors.map((c) => (
                  <button
                    key={c.id}
                    aria-pressed={c === color}
                    style={{ '--c': bands(c.of) } as CSSProperties}
                    onClick={() => {
                      onPurse(recolor(purse, p.id, c.id));
                      play('color');
                    }}
                  >
                    {c.name}
                  </button>
                ))}
              </div>
            )}
          </Fragment>
        ))}
      </div>
      {row('paint', 'Paint', ({ colors = { low: '#2fc6b8', high: '#f6b91f' } }) => (
        <Picture>
          <Bucket x={2} color={colors.low} />
          <Bucket x={44} color={colors.high} />
        </Picture>
      ), () => play('pick'))}
      {row('sound', 'Sound', ({ kit }) => <Waves kind={kit ?? drums.kind} />, ({ kit }) => hear(kit ?? drums.kind))}
    </>
  );
}
