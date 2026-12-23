import { useEffect, useState } from 'react';
import type { Docs } from './docs';

/** Save, copy, undo and discard for the open document. ⌘Z / Ctrl+Z undoes. */
export function DocActions<T extends { id: string }>({ docs, id, hint }: { docs: Docs<T>; id: string; hint: string }) {
  const { def, dirty, canUndo } = docs.useDoc(id);
  const [status, setStatus] = useState('');
  useEffect(() => setStatus(''), [id]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() !== 'z' || !(e.metaKey || e.ctrlKey) || e.shiftKey) return;
      if (e.target instanceof HTMLTextAreaElement || (e.target instanceof HTMLInputElement && e.target.type === 'text')) return;
      e.preventDefault();
      docs.undo(id);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [docs, id]);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(JSON.stringify(def, null, 2));
      setStatus('Copied. Paste it into the chat to have Claude save it.');
    } catch {
      setStatus('The browser blocked copying. Describe the change in the chat instead.');
    }
  };
  const save = async () => {
    try {
      const res = await fetch(`/__studio/save/${docs.kind}`, { method: 'POST', body: JSON.stringify(def) });
      const text = await res.text();
      setStatus(res.ok ? `Saved to ${text}` : `Not saved: ${text}`);
    } catch {
      setStatus('Not saved: the dev server is not answering.');
    }
  };

  return (
    <div className="docactions">
      <div className="rowwrap">
        {import.meta.env.DEV && (
          <button className="btn primary" onClick={save} disabled={!dirty}>
            Save to repo
          </button>
        )}
        <button className={`btn ${import.meta.env.DEV ? '' : 'primary'}`} onClick={copy}>
          Copy JSON
        </button>
        <button className="btn" onClick={() => docs.undo(id)} disabled={!canUndo}>
          Undo
        </button>
        <button className="btn" onClick={() => docs.reset(id)} disabled={!dirty}>
          Discard edits
        </button>
      </div>
      <p className="note" role="status">
        {status || (dirty ? 'Unsaved edits, kept in this browser.' : hint)}
      </p>
    </div>
  );
}
