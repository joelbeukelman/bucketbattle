import { useEffect, useRef, type CSSProperties, type ReactNode } from 'react';

/** The bklmn mark: a half-filled circle. */
export function Logo() {
  return (
    <svg viewBox="0 0 16 16" aria-hidden="true">
      <circle cx="8" cy="8" r="6.5" fill="none" stroke="currentColor" strokeWidth="1.4" />
      <path d="M1.5 8a6.5 6.5 0 0 0 13 0Z" fill="currentColor" />
    </svg>
  );
}

function Wordmark({ crumb, expanded, onClick }: { crumb: string; expanded: boolean; onClick: () => void }) {
  return (
    <button className="brand" type="button" aria-haspopup="dialog" aria-expanded={expanded} onClick={onClick}>
      <Logo />
      <span>bklmn</span>
      <i>/</i>
      <span className="crumb">{crumb}</span>
      <svg className="caret" viewBox="0 0 10 10" aria-hidden="true">
        <path d="M2 3.5 5 6.5 8 3.5" fill="none" stroke="currentColor" strokeWidth="1.4" />
      </svg>
    </button>
  );
}

export function TopBar({ crumb, onSwitch, children }: { crumb: string; onSwitch: () => void; children?: ReactNode }) {
  return (
    <header className="top">
      <Wordmark crumb={crumb} expanded={false} onClick={onSwitch} />
      {children}
    </header>
  );
}

export interface SwitchItem {
  href: string;
  name: string;
  note: string;
}

const typing = (t: EventTarget | null) => t instanceof HTMLElement && !!t.closest('input, select, textarea, [contenteditable]');

/** Full-screen section switcher: the wordmark or `.` opens it, `0`-`9` jump, Escape closes. */
export function Switcher({ items, open, setOpen }: { items: SwitchItem[]; open: boolean; setOpen: (open: boolean) => void }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || typing(e.target)) return;
      if (e.key === '.') setOpen(!open);
      else if (open && e.key === 'Escape') setOpen(false);
      else if (open && items[Number(e.key)] && /^\d$/.test(e.key)) {
        location.hash = items[Number(e.key)]!.href;
        setOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [items, open, setOpen]);

  // Move focus into the dialog and hand it back on close.
  useEffect(() => {
    if (!open) return;
    const before = document.activeElement as HTMLElement | null;
    ref.current?.querySelector<HTMLElement>('.switch a')?.focus();
    return () => before?.focus?.();
  }, [open]);

  return (
    <div className={`overlay ${open ? 'open' : ''}`} ref={ref} role="dialog" aria-modal="true" aria-label="Switch section">
      <header className="top">
        <Wordmark crumb="switch to" expanded onClick={() => setOpen(false)} />
        <div className="right">
          <button className="btn ghost" type="button" onClick={() => setOpen(false)}>
            Close <kbd>esc</kbd>
          </button>
        </div>
      </header>
      <ol className="switch">
        {items.map((it, i) => (
          <li key={it.href}>
            <a href={it.href} style={{ '--i': i } as CSSProperties} onClick={() => setOpen(false)}>
              <span className="n">{i}</span>
              <span className="big">{it.name}</span>
              <span className="side">{it.note}</span>
            </a>
          </li>
        ))}
      </ol>
      <div className="overlay-foot">
        <span>
          <kbd>0</kbd>–<kbd>{items.length - 1}</kbd> jump
        </span>
        <span>
          <kbd>.</kbd> open this menu
        </span>
      </div>
    </div>
  );
}
