// Hva forsiden viser før man har søkt. Rene funksjoner uten nettverk.

type FrontProduct = { id: string; title: string; storeDomain?: string; createdAt?: string };

const DAY_MS = 24 * 60 * 60 * 1000;
const NEW_DAYS = 30;

export function isRecent(p: FrontProduct, now = Date.now()): boolean {
  const age = now - new Date(p.createdAt || "").getTime();
  return age >= 0 && age < NEW_DAYS * DAY_MS;
}

// Dagens nummer etter norsk tid, så utvalget bytter ved midnatt i Norge.
export function dayNumber(now = new Date()): number {
  return Math.floor(Date.parse(now.toLocaleDateString("sv-SE", { timeZone: "Europe/Oslo" })) / DAY_MS);
}

function hash(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  // Ekstra blanding, ellers gir nabodager nesten samme rekkefølge.
  h = Math.imul(h ^ (h >>> 15), 2246822507);
  return (h ^ (h >>> 13)) >>> 0;
}

// Siste ordet i tittelen sier som regel hva det er: «Full Zip Hoodie», «Auco red porsche tee».
const kindOf = (p: FrontProduct) => p.title.trim().toLowerCase().split(/\s+/).pop();

// Hvor mange produkter en rad får. Med få produkter blir radene korte, så alt fordeles nedover siden.
export function rowSize(total: number): number {
  return Math.min(12, Math.max(3, Math.ceil(total / 5)));
}

// Dagens utvalg: samme for alle hele dagen, nytt i morgen. Det første produktet ligger øverst i sveipebunken
// og er aldri det samme to dager på rad. Butikker og typer plagg blandes.
export function dailyPicks<T extends FrontProduct>(products: T[], day: number, count = 5): T[] {
  if (products.length < 3) return [];
  const byId = [...products].sort((a, b) => (a.id < b.id ? -1 : 1));
  const lead = byId[day % byId.length];
  const others = byId.filter((p) => p !== lead).sort((a, b) => hash(`${day}:${a.id}`) - hash(`${day}:${b.id}`));
  const picks = [lead];
  const size = products.length >= count ? count : 3;
  while (picks.length < size) {
    // Butikk teller mest, så type plagg (hoodie, tee, poster ...).
    const shown = (p: T) =>
      picks.reduce((n, x) => n + (x.storeDomain === p.storeDomain ? 100 : 0) + (kindOf(x) === kindOf(p) ? 1 : 0), 0);
    const next = others.reduce((best, p) => (shown(p) < shown(best) ? p : best));
    picks.push(next);
    others.splice(others.indexOf(next), 1);
  }
  return picks;
}

// Kortene i sveipebunken: dagens første, og så helst produkter som ikke vises rett ved siden av.
export function dailyDeck<T extends FrontProduct>(products: T[], lead: T, beside: T[], day: number, count = 5): T[] {
  const taken = new Set([lead, ...beside].map((p) => p.id));
  const byDay = (list: T[]) => [...list].sort((a, b) => hash(`bunke${day}:${a.id}`) - hash(`bunke${day}:${b.id}`));
  return [lead, ...byDay(products.filter((p) => !taken.has(p.id))), ...byDay(beside)].slice(0, count);
}

// Ett bilde per stil, byttes hver dag. Samme produkt brukes ikke på to stiler.
// Stilene med færrest produkter velger først, så de ikke mister det eneste de har.
export function styleImages(
  products: { id: string; image: string; styles?: string[] }[],
  slugs: string[],
  day: number
): Map<string, string> {
  const images = new Map<string, string>();
  const used = new Set<string>();
  const options = slugs
    .map((slug) => ({ slug, list: products.filter((p) => p.image && p.styles?.includes(slug)) }))
    .sort((a, b) => a.list.length - b.list.length);
  for (const { slug, list } of options) {
    const free = list.filter((p) => !used.has(p.id)).sort((a, b) => hash(`${slug}${day}:${a.id}`) - hash(`${slug}${day}:${b.id}`));
    if (free.length === 0) continue;
    used.add(free[0].id);
    images.set(slug, free[0].image);
  }
  return images;
}
