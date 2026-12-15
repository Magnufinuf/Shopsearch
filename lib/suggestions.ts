// Forslag mens man skriver i søkefeltet: søkeord som gir treff, og produkter som passer.
// Alt skjer i nettleseren (raskt og gratis).
import type { Product } from "@/lib/categories";
import { buildVocabulary, parseSmartQuery, smartSearch, suggestionCandidates } from "@/lib/smart-search";

export type SuggestTerm = { term: string; hits: number; key: string; order: number };
export type SuggestIndex = { terms: SuggestTerm[]; products: Product[] };

const norm = (s: string) => s.toLowerCase().normalize("NFC").replace(/\s+/g, " ").trim();

// Bygges én gang når produktene er lastet: bare søkeord som faktisk gir treff tas med.
export function buildSuggestIndex(products: Product[]): SuggestIndex {
  const vocab = buildVocabulary(products);
  const terms: SuggestTerm[] = [];
  const seen = new Set<string>();
  const vendors = Array.from(new Set(products.map((p) => p.vendor).filter(Boolean)));
  for (const [order, term] of [...suggestionCandidates(), ...vendors.map(norm)].entries()) {
    if (seen.has(term)) continue;
    seen.add(term);
    const q = parseSmartQuery(term, vocab);
    const { hits, exact } = smartSearch(products, q, (p) => p.price);
    if (!exact || hits.length === 0) continue;
    terms.push({ term, hits: hits.length, key: hits.map((p) => p.id).sort().join("|"), order });
  }
  return { terms, products };
}

// Starter et ord i teksten med det brukeren har skrevet?
function wordStart(text: string, q: string): number {
  if (text.startsWith(q)) return 0;
  const i = text.indexOf(` ${q}`);
  return i === -1 ? -1 : i + 1;
}

export function suggest(index: SuggestIndex, input: string, max = { terms: 4, products: 4 }): { terms: SuggestTerm[]; products: Product[] } {
  const q = norm(input);
  if (q.length < 2) return { terms: [], products: [] };

  // Søkeord: de som begynner med det man har skrevet først, så færrest bokstaver og flest treff.
  // Ord som gir nøyaktig de samme produktene vises bare én gang.
  const matches = index.terms
    .map((t) => ({ t, pos: wordStart(t.term, q) }))
    .filter((m) => m.pos !== -1 && m.t.term !== q)
    // Rekkefølge: ord som begynner med teksten, så flest treff, så det vanligste ordet (først i ordlistene).
    .sort((a, b) => (a.pos === 0 ? 0 : 1) - (b.pos === 0 ? 0 : 1) || b.t.hits - a.t.hits || a.t.order - b.t.order);
  const keys = new Set<string>();
  const terms: SuggestTerm[] = [];
  for (const { t } of matches) {
    if (keys.has(t.key)) continue;
    keys.add(t.key);
    terms.push(t);
    if (terms.length >= max.terms) break;
  }

  // Produkter: treffene for det beste søkeordet først («het» -> hoodies), så produkter der et ord i navnet
  // begynner med teksten. Anbefalte og fremhevede først.
  const rank = (p: Product & { boosted?: boolean; recommended?: boolean }) => (p.recommended ? 0 : p.boosted ? 1 : 2);
  const top = terms[0] ? new Set(terms[0].key.split("|")) : new Set<string>();
  const products = index.products
    .map((p) => ({ p, pos: wordStart(norm(p.title), q), top: top.has(p.id) }))
    .filter((m) => m.pos !== -1 || m.top)
    .sort((a, b) => Number(b.pos !== -1 && b.top) - Number(a.pos !== -1 && a.top) || Number(b.top) - Number(a.top) || rank(a.p) - rank(b.p) || a.pos - b.pos)
    .map((m) => m.p);
  return { terms, products: products.slice(0, max.products) };
}
