import { Product, categorizeProduct, detectGender } from "@/lib/categories";
import { SmartQuery, matchesSmartQuery, parseSmartQuery } from "@/lib/smart-search";

// Filtrene AI-søket gir tilbake. Delt mellom server og nettleser.
export type AiFilters = {
  keywords: string[]; // produkttyper (ett av dem må passe), norsk + engelsk
  required?: string[]; // merke/modell/materiale/detalj: produktet må ha minst ett av dem
  colors: string[];
  category: string | null; // slug fra lib/categories, f.eks. "sko"
  styles: string[]; // slugs fra lib/styles, f.eks. "old-money"
  minPrice: number | null;
  maxPrice: number | null;
  sizes: string[];
  gender: "herre" | "dame" | "unisex" | null;
  summary: string; // kort forklaring på språket brukeren har valgt, vises over resultatene
};


// Spør AI-søket. null = ikke tilgjengelig (ingen nøkkel, feil o.l.) – bruk vanlig søk da.
export async function fetchAiFilters(query: string, lang = "no"): Promise<AiFilters | null> {
  try {
    const res = await fetch("/api/ai-search", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ query, lang }),
      // Søket skal aldri henge på AI-en: etter 8 sekunder brukes vanlig søk.
      // (Enkle søk går ikke hit i det hele tatt, bare lange setninger og ord vi ikke kjenner.)
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) return null;
    return (await res.json()).filters ?? null;
  } catch {
    return null;
  }
}

// Bildesøk: send et bilde (som data-URL) og få filtre tilbake. Tar litt lenger tid enn tekst.
export async function fetchImageFilters(image: string, lang = "no"): Promise<AiFilters | null> {
  try {
    const res = await fetch("/api/ai-search", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ image, lang }),
      signal: AbortSignal.timeout(25000),
    });
    if (!res.ok) return null;
    return (await res.json()).filters ?? null;
  } catch {
    return null;
  }
}

// Krymper bildet i nettleseren (maks 1024 px, JPEG), så det går raskt å sende.
export async function shrinkImage(file: File, maxSize = 1024): Promise<string> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, maxSize / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return canvas.toDataURL("image/jpeg", 0.82);
}

// Bindestrek og mellomrom regnes som det samme («full-zip» = «full zip»).
const norm = (s: string) => s.toLowerCase().replace(/[-_]+/g, " ").replace(/\s+/g, " ");

const FASHION = ["ytterplagg", "topper", "underdeler", "undertoy", "sko", "tilbehor"];
function isFashionProduct(p: Product): boolean {
  return FASHION.includes(categorizeProduct(p));
}

function hasAny(text: string, words: string[]): boolean {
  const t = norm(text);
  return words.some((w) => w.trim() && t.includes(norm(w).trim()));
}

// Hvert søkeord fra AI-en tolkes av det smarte søket, så «ring» ikke treffer «earring»,
// «playstation» også finner DualSense og «klokke» ikke treffer «watching».
const compiled = new WeakMap<string[], SmartQuery[]>();
function wordQueries(words: string[], vocab: string[]): SmartQuery[] {
  let list = compiled.get(words);
  if (!list) {
    list = words
      .map((k) => parseSmartQuery(k, vocab))
      .map((q) => ({ ...q, colors: [], sizes: [], styles: [], minPrice: null, maxPrice: null, gender: null, groups: q.groups.filter((g) => !g.soft) }))
      .filter((q) => q.groups.length > 0);
    compiled.set(words, list);
  }
  return list;
}

// Finner produktene som passer AI-filtrene. price = prisen i besøkerens valuta.
// strict=false hopper over farge og størrelse (brukes hvis strengt søk gir null treff).
// vocab = ordene i produktene (buildVocabulary), brukes til å tolke søkeordene riktig.
export function matchesAiFilters(p: Product, f: AiFilters, price: number, strict = true, vocab: string[] = []): boolean {
  const text = `${p.title} ${p.category} ${p.vendor} ${p.tags.join(" ")}`.toLowerCase();
  const queries = wordQueries(f.keywords, vocab);
  if (f.keywords.length && queries.length && !queries.some((q) => matchesSmartQuery(p, q, price, 0))) return false;
  const required = f.required?.length ? wordQueries(f.required, vocab) : [];
  if (required.length && !required.some((q) => matchesSmartQuery(p, q, price, 0))) return false;
  // Produkter vi ikke klarer å kategorisere («annet») slipper gjennom hvis søkeordene passer.
  if (f.category) {
    const cat = categorizeProduct(p);
    if (cat !== f.category && !(cat === "annet" && f.keywords.length)) return false;
  }
  // Stiler gjelder bare klær og tilbehør (ikke bålpanner med «minimalistisk»-stil).
  if (f.styles.length && (!f.styles.some((s) => (p.styles || []).includes(s)) || !isFashionProduct(p))) return false;
  if (f.minPrice !== null && price < f.minPrice) return false;
  if (f.maxPrice !== null && price > f.maxPrice) return false;
  if (f.gender && f.gender !== "unisex" && ![f.gender, "unisex"].includes(detectGender(p))) return false;
  if (strict) {
    if (f.colors.length && !hasAny(text, f.colors)) return false;
    if (f.sizes.length && !(p.sizes || []).some((s) => hasAny(s.toLowerCase(), f.sizes))) return false;
  }
  return true;
}

// Hele AI-søket med reserveplan (uten farge/størrelse hvis strengt gir null treff).
export function aiSearch<T extends Product>(products: T[], f: AiFilters, priceOf: (p: T) => number, vocab: string[]): T[] {
  let hits = products.filter((p) => matchesAiFilters(p, f, priceOf(p), true, vocab));
  if (!hits.length) hits = products.filter((p) => matchesAiFilters(p, f, priceOf(p), false, vocab));
  return hits;
}
