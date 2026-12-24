import { useState } from 'react';
import { ALL_DOCS } from './docs';
import { editsPrompt, requestLink } from './request';

/** Every unsaved edit in the studio, handed to Claude Code to open as one pull request. */
export function SendEdits() {
  const edits = ALL_DOCS.flatMap((docs) => {
    // ALL_DOCS never changes, so the hooks run in the same order each time.
    const drafts = docs.useDrafts();
    return Object.entries(drafts).map(([id, d]) => ({ kind: docs.kind, id, from: JSON.parse(d.base) as object, to: d.def as object }));
  });
  if (!edits.length) return null;
  return <SendLink prompt={editsPrompt(edits)} className="btn" label={`Send ${edits.length === 1 ? 'edit' : `${edits.length} edits`} as pull request`} short="Send" />;
}

export function SendLink({ prompt, className, label, short }: { prompt: string; className: string; label: string; short?: string }) {
  const [copied, setCopied] = useState('');
  const { href, fits } = requestLink(prompt);
  // Too long for a link: it goes on the clipboard, to paste on the page that opens.
  const copy = () => void navigator.clipboard.writeText(prompt).then(() => setCopied(prompt), () => {});
  return (
    <a className={className} href={href} target="_blank" rel="noopener" aria-label={label} title={fits ? 'Opens Claude Code with your edits filled in' : 'Copies your edits: paste them on the page that opens'} onClick={fits ? undefined : copy}>
      {copied === prompt ? 'Copied: paste it there' : short ? <><span className="wide">{label}</span><span className="narrow">{short}</span></> : label}
    </a>
  );
}
