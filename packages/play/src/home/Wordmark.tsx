/** Letters cut from card with a craft knife (C7): straight edges, no two angles the same. The U is a bucket. Each is drawn on a 60 x 80 card. */
const CUT: Record<string, string> = {
  B: 'M4 3L36 1L52 11L53 27L44 37L57 48L56 67L42 79L3 78ZM20 16L20 31L33 30L37 23L33 15ZM20 45L21 64L36 63L41 55L35 45Z',
  C: 'M40 1L57 12L52 26L38 17L25 21L20 39L26 59L40 62L51 53L58 67L44 79L20 77L5 60L3 26L18 5Z',
  K: 'M3 2L20 1L20 29L38 2L57 3L36 37L58 77L38 79L21 48L21 79L4 78Z',
  E: 'M4 2L53 1L51 17L21 18L21 31L46 30L45 46L21 46L22 62L54 61L55 78L3 79Z',
  T: 'M1 3L58 1L57 18L38 18L40 79L21 78L21 19L2 20Z',
  A: 'M21 2L40 1L59 78L41 79L37 63L22 64L18 79L1 77ZM30 23L25 49L35 48Z',
  L: 'M4 1L21 3L22 61L52 59L54 78L3 79Z',
};
const FILL = ['#ffd23f', '#ff9f1c', '#2fc6b8', '#ff7a59', '#ffd23f', '#2fc6b8'];
const TILT = [-4, 2, -2, 3, -3, 4, 2, -3, 4, -2, 3, -4];

function Bucket() {
  return (
    <>
      <path d="M6 22C4 -4 56 -4 54 22" fill="none" stroke="#1d1d22" strokeWidth="5" />
      <path d="M2 17L58 15L50 79L11 80Z" fill="#e63946" />
      <path d="M2 17L58 15L57 28L4 30Z" fill="#ff8088" />
      <path d="M11 20L49 19L48 25L12 26Z" fill="#7d1320" />
      <path d="M34 29L57 28L50 79L36 80Z" fill="#b8202f" />
    </>
  );
}

export function Wordmark() {
  const letters = [...'BUCKET', ...'BATTLE'];
  return (
    <h1 className="wordmark" aria-label="Bucket Battle">
      <svg viewBox="-14 -20 404 210" preserveAspectRatio="xMinYMin meet" aria-hidden="true">
        {letters.map((l, i) => {
          const row = Math.floor(i / 6);
          return (
            <g key={i} transform={`translate(${(i % 6) * 63 + row * 4} ${row * 90}) rotate(${TILT[i]} 30 40)`}>
              <g className="wordmark-letter" style={{ animationDelay: `${0.12 + i * 0.055}s` }}>
                {/* A paper edge, so the letters hold their own in front of the shop signs. */}
                <path d={l === 'U' ? 'M4 22C2 -6 58 -6 56 22L50 79L11 80Z' : CUT[l]} fill="#f6f3ec" stroke="#f6f3ec" strokeWidth="19" strokeLinejoin="round" transform="translate(1.5 4)" />
                {l === 'U' ? (
                  <>
                    <path d="M2 17L58 15L50 79L11 80Z" fill="#1d1d22" stroke="#1d1d22" strokeWidth="9" strokeLinejoin="round" transform="translate(2 5)" />
                    <Bucket />
                  </>
                ) : (
                  <>
                    <path d={CUT[l]} fill="#1d1d22" fillRule="evenodd" stroke="#1d1d22" strokeWidth="9" strokeLinejoin="round" transform="translate(2 5)" />
                    <path d={CUT[l]} fill={FILL[i % 6]} fillRule="evenodd" />
                  </>
                )}
              </g>
            </g>
          );
        })}
      </svg>
    </h1>
  );
}
