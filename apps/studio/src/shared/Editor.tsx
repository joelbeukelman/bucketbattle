import { useState, type ReactNode } from 'react';
import { Segmented } from '@bb/ui';

/** Every editor's layout: controls, live stage, notes. On phones the two side panels become tabs under the stage. */
export function Editor({ edit, toolbar, stage, notes, notesLabel }: { edit: ReactNode; toolbar: ReactNode; stage: ReactNode; notes: ReactNode; notesLabel: string }) {
  const [tab, setTab] = useState<'edit' | 'notes'>('edit');
  return (
    <main className="editor" data-tab={tab}>
      <aside className="panel panel-edit" aria-label="Edit">
        {edit}
      </aside>
      <section className="stage">
        <div className="toolbar">{toolbar}</div>
        <div className="canvas-wrap">{stage}</div>
      </section>
      <div className="tabs">
        <Segmented label="Panel" value={tab} options={[['edit', 'Edit'], ['notes', notesLabel]]} onChange={setTab} />
      </div>
      <aside className="panel panel-notes" aria-label={notesLabel}>
        {notes}
      </aside>
    </main>
  );
}
