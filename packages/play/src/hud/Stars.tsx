import type { CSSProperties } from 'react';

const POINTS = Array.from({ length: 10 }, (_, i) => {
  const [a, r] = [(i / 10) * Math.PI * 2 - Math.PI / 2, i % 2 ? 4.9 : 10.6];
  return `${(12 + Math.cos(a) * r).toFixed(2)},${(12.8 + Math.sin(a) * r).toFixed(2)}`;
}).join(' ');

/** Up to three stars. `pop` lands them one after another. */
export const Stars = ({ n, pop = false }: { n: number; pop?: boolean }) => (
  <span className={`stars ${pop ? 'pop' : ''}`} role="img" aria-label={n === 1 ? '1 star of 3' : `${n} stars of 3`}>
    {[0, 1, 2].map((i) => (
      <svg key={i} viewBox="0 0 24 24" className={i < n ? 'on' : ''} style={{ '--i': i } as CSSProperties} aria-hidden="true">
        <polygon points={POINTS} />
      </svg>
    ))}
  </span>
);
