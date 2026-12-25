export interface StepRow {
  id: string;
  label: string;
  /** What is on each step, as a word for it; empty is nothing. `strong` fills it in. */
  cells: { text: string; strong?: boolean }[];
}

/** A bar as rows of steps, eighth notes with a line on every beat. Click one to change it. */
export function StepGrid({ label, rows, onStep }: { label: string; rows: StepRow[]; onStep: (row: number, step: number) => void }) {
  return (
    <div className="steps" role="group" aria-label={label}>
      {rows.map((row, r) => (
        <div className="steps-row" key={row.id}>
          <span>{row.label}</span>
          <div>
            {row.cells.map(({ text, strong }, n) => (
              <button key={n} type="button" className={`${n % 2 ? '' : 'beat'} ${strong ? 'strong' : text ? 'on' : ''}`} aria-label={`${row.label}, step ${n + 1}: ${text || 'nothing'}`} onClick={() => onStep(r, n)} />
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
