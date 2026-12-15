// Drops som butikken selv har merket produktene med (f.eks. Shopify-taggen «drop-1» eller «Drop 2»).
// Gir et pent navn («Drop 1»), eller null hvis produktet ikke er del av en drop.
const DROP_TAG = /^(drop|release|launch)(?:[\s_-]*(\d{1,3}|[a-zæøå]{1,20}))?$/i;

export function dropLabel(tags: string[] | undefined): string | null {
  for (const tag of tags || []) {
    const m = tag.trim().match(DROP_TAG);
    if (!m) continue;
    const word = m[1].toLowerCase() === "drop" ? "Drop" : m[1][0].toUpperCase() + m[1].slice(1).toLowerCase();
    return m[2] ? `${word} ${m[2].length > 3 ? m[2][0].toUpperCase() + m[2].slice(1) : m[2].toUpperCase()}` : word;
  }
  return null;
}
