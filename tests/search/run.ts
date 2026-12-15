// Kjører alle testsøkene mot det smarte søket (og AI-søket med --ai, som spør den ekte siden).
// Bruk: npm run test:search   |   npm run test:search -- --ai   |   npm run test:search -- --q="hoodie"
import { readFileSync, writeFileSync } from "fs";
import { join } from "path";
import { CASES, Case } from "./cases";
import { parseSmartQuery, buildVocabulary, smartSearch } from "../../lib/smart-search";
import { aiSearch, AiFilters } from "../../lib/ai-search";
import { buildSuggestIndex, suggest } from "../../lib/suggestions";
import type { Product } from "../../lib/categories";

const dir = __dirname;
const SITE = process.env.SEARCH_SITE || "https://scavengers.shop";
type P = Product & { localPrices?: Record<string, number> };

async function main() {
  if (process.argv.includes("--update")) {
    const data = await (await fetch(`${SITE}/api/products`)).json();
    writeFileSync(join(dir, "products.json"), JSON.stringify(data));
    console.log(`Oppdatert: ${data.products.length} produkter. Sjekk at testene fortsatt stemmer.`);
    return;
  }
  const all: P[] = JSON.parse(readFileSync(join(dir, "products.json"), "utf8")).products;
  const nok = (p: P) => p.localPrices?.NOK ?? p.price;
  const vocab = buildVocabulary(all);
  const useAi = process.argv.includes("--ai");
  const only = process.argv.find((a) => a.startsWith("--q="))?.slice(4);

  async function aiFilters(q: string): Promise<AiFilters | null> {
    for (let i = 0; i < 3; i++) {
      const r = await fetch(`${SITE}/api/ai-search`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ query: q, lang: "no" }) });
      if (r.status === 429) { await new Promise((res) => setTimeout(res, 15000)); continue; }
      await new Promise((res) => setTimeout(res, 3200)); // maks 20 AI-søk i minuttet
      return ((await r.json()) as { filters?: AiFilters }).filters ?? null;
    }
    return null;
  }

  // Samme rekkefølge som på siden: smart søk hvis det forstår alle ordene, ellers AI (og smart hvis AI gir null).
  async function search(q: string): Promise<{ hits: P[]; via: string }> {
    const smart = parseSmartQuery(q, vocab);
    if (smart.understood || !useAi) return { hits: smartSearch(all, smart, nok).hits, via: "smart" };
    const f = await aiFilters(q);
    const hits = f ? aiSearch(all, f, nok, vocab) : [];
    return hits.length ? { hits, via: "ai" } : { hits: smartSearch(all, smart, nok).hits, via: "ai->smart" };
  }

  function check(c: Case, hits: P[]): string[] {
    const t = hits.map((p) => p.title);
    const errs: string[] = [];
    for (const m of c.must || []) if (!t.some((x) => m.test(x))) errs.push(`mangler ${m.source}`);
    if (c.all) for (const x of t) if (!c.all.test(x)) errs.push(`feil treff: ${x.slice(0, 60)}`);
    if (c.not) for (const x of t) if (c.not.test(x)) errs.push(`forbudt treff: ${x.slice(0, 60)}`);
    if (c.maxNok) for (const p of hits) if (nok(p) > c.maxNok) errs.push(`for dyr: ${p.title.slice(0, 40)} (${nok(p)})`);
    if (!t.length && !c.allowEmpty) errs.push("ingen treff");
    return [...new Set(errs)];
  }

  let fails = 0, total = 0;
  for (const c of CASES) {
    if (only && c.q !== only) continue;
    if (c.ai && !useAi) continue;
    total++;
    const { hits, via } = await search(c.q);
    const errs = check(c, hits);
    if (errs.length) {
      fails++;
      console.log(`✗ "${c.q}" [${via}, ${hits.length} treff]: ${errs.slice(0, 5).join("; ")}`);
    } else if (only) console.log(`✓ "${c.q}" [${via}]: ${hits.map((p) => p.title.slice(0, 40)).join(" | ")}`);
  }
  // Forslag mens man skriver: første forslag for noen vanlige begynnelser.
  const index = buildSuggestIndex(all);
  const SUGGEST: [string, string][] = [["het", "hettegenser"], ["hoo", "hoodie"], ["xb", "xbox"], ["ip", "iphone"], ["arm", "armbånd"], ["kaf", "kaffe"], ["full", "full zip"], ["sm", "smykke"]];
  for (const [typed, first] of SUGGEST) {
    if (only) continue;
    total++;
    const got = suggest(index, typed).terms[0]?.term;
    if (got !== first) {
      fails++;
      console.log(`✗ forslag for "${typed}": fikk "${got}", ventet "${first}"`);
    }
  }
  console.log(`\n${total - fails}/${total} testsøk ok${useAi ? " (med AI)" : ""}`);
  if (fails) process.exit(1);
}
main();
