/** Data ids as people say them: `snapback-back` → `Snapback back`. */
export const words = (id: string) => {
  const s = id.replace(/-/g, ' ');
  return s[0]!.toUpperCase() + s.slice(1);
};
