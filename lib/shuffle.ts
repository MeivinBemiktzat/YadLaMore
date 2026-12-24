/** Same input, same order: the page, the PDF and the Word file must agree. */
export function shuffled<T>(items: T[], seed: string): { item: T; from: number }[] {
  let h = 2166136261;
  for (const c of seed) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  const next = () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507) ^ Math.imul(h ^ (h >>> 13), 3266489909);
    return (h >>> 0) / 4294967296;
  };
  const out = items.map((item, from) => ({ item, from }));
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(next() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  if (out.length > 1 && out.every((x, i) => x.from === i)) out.push(out.shift()!);
  return out;
}

export const LETTERS = ['א', 'ב', 'ג', 'ד', 'ה', 'ו', 'ז', 'ח', 'ט', 'י'];
export const matchSeed = (pairs: { right: string; left: string }[]) => pairs.map((p) => p.right + p.left).join('|');
