import { useId, type ReactNode } from 'react';

export type Option<T extends string> = readonly [value: T, label: string];

export function Segmented<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: readonly Option<T>[]; onChange: (v: T) => void }) {
  return (
    <div className="seg" role="group" aria-label={label}>
      {options.map(([v, text]) => (
        <button key={v} type="button" aria-pressed={value === v} className={value === v ? 'on' : ''} onClick={() => onChange(v)}>
          {text}
        </button>
      ))}
    </div>
  );
}

export function Section({ title, children, closed }: { title: string; children: ReactNode; closed?: boolean }) {
  return (
    <details className="section" open={!closed}>
      <summary>{title}</summary>
      <div className="section-body">{children}</div>
    </details>
  );
}

export function Slider({ label, value, min, max, step = 1, format = String, onChange }: { label: string; value: number; min: number; max: number; step?: number; format?: (v: number) => string; onChange: (v: number) => void }) {
  const id = useId();
  return (
    <div className="field">
      <div className="lab">
        <label htmlFor={id}>{label}</label>
        <output htmlFor={id}>{format(value)}</output>
      </div>
      <input id={id} type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} />
    </div>
  );
}

export function Select<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: readonly Option<T>[]; onChange: (v: T) => void }) {
  const id = useId();
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <select id={id} value={value} onChange={(e) => onChange(e.target.value as T)}>
        {options.map(([v, text]) => (
          <option key={v} value={v}>
            {text}
          </option>
        ))}
      </select>
    </div>
  );
}

export function TextField({ label, value, maxLength, onChange }: { label: string; value: string; maxLength?: number; onChange: (v: string) => void }) {
  const id = useId();
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <input id={id} type="text" value={value} maxLength={maxLength} onChange={(e) => onChange(e.target.value)} />
    </div>
  );
}

/** A few lines of text. Enter is not a new line: nothing in the game has one. */
export function TextArea({ label, value, maxLength, rows = 3, onChange }: { label: string; value: string; maxLength?: number; rows?: number; onChange: (v: string) => void }) {
  const id = useId();
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <textarea id={id} rows={rows} value={value} maxLength={maxLength} onChange={(e) => onChange(e.target.value.replace(/\n/g, ' '))} />
    </div>
  );
}

/** Colour well. With `onClear`, the colour is optional and can be removed again. */
export function ColorField({ label, value, onChange, onClear }: { label: string; value?: string; onChange: (v: string) => void; onClear?: () => void }) {
  const id = useId();
  return (
    <div className="color-field">
      <input id={id} type="color" value={value ?? '#888888'} className={value ? '' : 'unset'} onChange={(e) => onChange(e.target.value)} />
      <label htmlFor={id}>{label}</label>
      {onClear && value && (
        <button type="button" className="clear" onClick={onClear} aria-label={`Clear ${label}`}>
          ×
        </button>
      )}
    </div>
  );
}

export function Check({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="check">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} /> {label}
    </label>
  );
}
