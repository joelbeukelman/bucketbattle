/** JSON with short objects and arrays kept on one line, so map files stay readable and diffs stay small. */
export function formatData(value: unknown, width = 110): string {
  const flat = (v: unknown): string => {
    if (Array.isArray(v)) return `[${v.map(flat).join(', ')}]`;
    if (v && typeof v === 'object') return `{ ${entries(v).map(([k, x]) => `${JSON.stringify(k)}: ${flat(x)}`).join(', ')} }`;
    return JSON.stringify(v);
  };
  const entries = (v: object) => Object.entries(v).filter(([, x]) => x !== undefined);
  const write = (v: unknown, indent: string, lead: number): string => {
    const line = flat(v);
    if (!v || typeof v !== 'object' || (indent && line.length + lead + indent.length <= width)) return line;
    const inner = `${indent}  `;
    if (Array.isArray(v)) return `[\n${v.map((x) => inner + write(x, inner, 0)).join(',\n')}\n${indent}]`;
    return `{\n${entries(v)
      .map(([k, x]) => `${inner}${JSON.stringify(k)}: ${write(x, inner, k.length + 4)}`)
      .join(',\n')}\n${indent}}`;
  };
  return `${write(value, '', 0)}\n`;
}
