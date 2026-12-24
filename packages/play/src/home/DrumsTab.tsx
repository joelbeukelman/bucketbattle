import type { ReactNode } from 'react';
import type { InstrumentKind } from '@bb/schema';
import { GEAR, locked, type Gear, type PlayerDrums } from '../career';
import { hear, play } from '../sound';
import { Tile } from './Creator';

const Bucket = ({ x, color }: { x: number; color: string }) => (
  <g transform={`translate(${x} 0)`} stroke="#1d1d22" strokeWidth="2.5" strokeLinejoin="round">
    <path d="M4 26 L9 70 H33 L38 26 Z" fill={color} />
    <ellipse cx="21" cy="26" rx="19" ry="7" fill={color} />
  </g>
);
const Stick = ({ wood, tip, turn }: { wood: string; tip: string; turn: number }) => (
  <g transform={`rotate(${turn} 44 44)`} stroke="#1d1d22" strokeWidth="2">
    <path d="M40.5 80 L42 17 H46 L47.5 80 Z" fill={wood} strokeLinejoin="round" />
    <ellipse cx="44" cy="13" rx="4.6" ry="6.5" fill={tip} />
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

/** Sticks, paint and sound for your drums: won with fans, and only ever for show (ADR-0009). */
export function DrumsTab({ gear, onGear, drums, fans }: { gear: Gear; onGear: (gear: Gear) => void; /** This level's, with the gear on. */ drums: PlayerDrums; fans: number }) {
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
  return (
    <>
      {row('sticks', 'Sticks', ({ wood, tip }) => (
        <Picture>
          <Stick wood={wood} tip={tip} turn={-28} />
          <Stick wood={wood} tip={tip} turn={28} />
        </Picture>
      ), () => play('pick'))}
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
