"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { CATEGORIES } from "@/lib/categories";
import { STYLES } from "@/lib/styles";
import { buildVocabulary, parseSmartQuery, smartSearch } from "@/lib/smart-search";
import { AiFilters, aiSearch, fetchAiFilters, fetchImageFilters, matchesAiFilters, shrinkImage } from "@/lib/ai-search";
import { CurrencyInfo, convertPrice, fetchCurrencyInfo } from "@/lib/currency";
import { logSearch } from "@/lib/search-log";
import { buildSuggestIndex, suggest } from "@/lib/suggestions";
import { useLang, useT } from "@/lib/i18n";
import { useTypedPlaceholder } from "@/lib/typed-placeholder";
import { useRouter } from "next/navigation";
import { recommend } from "@/lib/for-you";
import { dailyDeck, dailyPicks, dayNumber, isRecent, rowSize } from "@/lib/front-page";
import { DropsRow } from "./components/DropCard";
import ForYouConsent, { useForYouChoice } from "./components/ForYouConsent";
import FrontSwipe from "./components/FrontSwipe";
import ProductCard from "./components/ProductCard";
import StyleCards from "./components/StyleCards";
import InstallPrompt from "./components/InstallPrompt";
import SearchSuggestions from "./components/SearchSuggestions";
import { CameraIcon, CloseIcon } from "./components/Icons";

type Product = {
  id: string;
  title: string;
  price: number;
  currency: string;
  localPrices?: Record<string, number>;
  category: string;
  vendor: string;
  tags: string[];
  image: string;
  url: string;
  sizes?: string[];
  styles?: string[];
  createdAt?: string;
  storeDomain?: string;
  shopifyProductId?: string;
  boosted?: boolean;
};

type SortKey = "relevans" | "pris-lav" | "pris-hoy" | "nyeste";

function sortProducts(products: Product[], sort: SortKey, info: CurrencyInfo | null): Product[] {
  // Scavenger Boost: fremhevede butikker først (rekkefølgen ellers beholdes).
  if (sort === "relevans") return [...products].sort((a, b) => Number(!!b.boosted) - Number(!!a.boosted));
  const priceOf = (p: Product) => convertPrice(p.price, p.currency, info, p.localPrices);
  const sorted = [...products];
  if (sort === "pris-lav") sorted.sort((a, b) => priceOf(a) - priceOf(b));
  if (sort === "pris-hoy") sorted.sort((a, b) => priceOf(b) - priceOf(a));
  if (sort === "nyeste") sorted.sort((a, b) => (b.createdAt || "").localeCompare(a.createdAt || ""));
  return sorted;
}

// Horisontal rad med produkter (sveipes på mobil).
function ProductRow({ title, products, currencyInfo, onMore }: { title: string; products: Product[]; currencyInfo: CurrencyInfo | null; onMore?: () => void }) {
  const t = useT();
  if (products.length === 0) return null;
  return (
    <section style={{ width: "100%", textAlign: "left" }}>
      <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", marginBottom: 10 }}>
        <h2 style={{ fontSize: 20, fontWeight: 600, margin: 0 }}>{title}</h2>
        {onMore && (
          <button onClick={onMore} style={{ background: "none", border: "none", color: "var(--primary)", fontSize: 14, cursor: "pointer", padding: 0 }}>
            {t("Se alle →")}
          </button>
        )}
      </div>
      <div style={{ display: "flex", gap: 12, overflowX: "auto", paddingBottom: 6, scrollSnapType: "x mandatory" }}>
        {products.map((p) => (
          <div key={p.id} style={{ scrollSnapAlign: "start", display: "flex" }}>
            <ProductCard p={p} currencyInfo={currencyInfo} width={160} source="forside" />
          </div>
        ))}
      </div>
    </section>
  );
}

// Dagens utvalg: en bunke å sveipe på og fire små produkter. Byttes automatisk hver dag.
function DailyPicks({ deck, products, currencyInfo }: { deck: Product[]; products: Product[]; currencyInfo: CurrencyInfo | null }) {
  const t = useT();
  const lang = useLang();
  if (deck.length === 0) return null;
  const date = new Date().toLocaleDateString(lang === "no" ? "nb-NO" : lang, { day: "numeric", month: "long", timeZone: "Europe/Oslo" });
  return (
    <section style={{ width: "100%", textAlign: "left" }}>
      <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", marginBottom: 12 }}>
        <h2 style={{ fontSize: 22, fontWeight: 600, margin: 0 }}>{t("Dagens utvalg")}</h2>
        <span style={{ fontSize: 13, opacity: 0.55 }}>{date}</span>
      </div>
      <div className="grid w-full grid-cols-2 gap-x-3 gap-y-6 sm:grid-cols-4">
        <div className="col-span-2 sm:row-span-2">
          <FrontSwipe products={deck} currencyInfo={currencyInfo} />
        </div>
        {products.map((p) => (
          <ProductCard key={p.id} p={p} currencyInfo={currencyInfo} source="forside" hideStoreLink />
        ))}
      </div>
    </section>
  );
}

export default function Home() {
  const lang = useLang();
  const t = useT();
  const [query, setQuery] = useState("");
  const searchInput = useRef<HTMLInputElement>(null);
  useTypedPlaceholder(searchInput, t("F.eks. noe varmt til vinteren under 1000 kr"), [
    t("t-skjorte med bil"),
    t("grå hettegenser med glidelås"),
    t("old money-genser"),
    t("klokke til gave"),
  ]);
  const [results, setResults] = useState<Product[]>([]);
  const [loading, setLoading] = useState(false);
  const [searched, setSearched] = useState(false);
  const [currencyInfo, setCurrencyInfo] = useState<CurrencyInfo | null>(null);
  const [aiSummary, setAiSummary] = useState<string | null>(null);
  // Alle produkter, hentet med en gang så forsiden kan vise «Nytt nå» osv. før man søker.
  const [catalog, setCatalog] = useState<Product[] | null>(null);
  const [sort, setSort] = useState<SortKey>("relevans");
  // Bildesøk: bildet man søkte med (vises over resultatene) og feilmelding.
  const [searchImage, setSearchImage] = useState<string | null>(null);
  const [imageError, setImageError] = useState("");
  // Forslag mens man skriver: vises når feltet har fokus og man har skrevet noe siden sist søk.
  const [suggestOpen, setSuggestOpen] = useState(false);
  const [suggestActive, setSuggestActive] = useState(-1);
  const [lastSearched, setLastSearched] = useState("");
  const suggestIndex = useMemo(() => (catalog?.length ? buildSuggestIndex(catalog) : null), [catalog]);
  const suggestions = useMemo(
    () => (suggestIndex && suggestOpen ? suggest(suggestIndex, query) : { terms: [], products: [] }),
    [suggestIndex, suggestOpen, query]
  );
  const suggestCount = suggestions.terms.length + suggestions.products.length;

  function pickTerm(term: string) {
    setQuery(term);
    setSuggestOpen(false);
    runSearch(term);
  }

  // Piltaster, Enter og Escape i søkefeltet.
  function onSearchKey(e: React.KeyboardEvent<HTMLInputElement>) {
    if (!suggestOpen || suggestCount === 0) return;
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      const step = e.key === "ArrowDown" ? 1 : -1;
      // -1 = ingen valgt (bare søkefeltet). Går rundt fra siste til første.
      setSuggestActive((i) => ((i + 1 + step + suggestCount + 1) % (suggestCount + 1)) - 1);
    } else if (e.key === "Escape") {
      setSuggestOpen(false);
    } else if (e.key === "Enter" && suggestActive >= 0 && suggestActive < suggestCount) {
      e.preventDefault();
      if (suggestActive < suggestions.terms.length) pickTerm(suggestions.terms[suggestActive].term);
      else document.querySelector<HTMLAnchorElement>(`[data-suggest-index="${suggestActive}"]`)?.click();
    }
  }

  useEffect(() => {
    fetch("/api/products")
      .then((res) => res.json())
      .then(async (data) => {
        const all: Product[] = data.products || [];
        setCurrencyInfo(await fetchCurrencyInfo(all.map((p) => p.currency)));
        setCatalog(all);
      })
      .catch(() => setCatalog([]));
  }, []);

  function backToFront() {
    setSearched(false);
    setQuery("");
    setResults([]);
    setAiSummary(null);
    setSearchImage(null);
    setImageError("");
  }

  // Bildesøk: Claude ser på bildet og gjør det om til de samme filtrene som tekstsøket.
  async function runImageSearch(file: File) {
    setLoading(true);
    setSearched(true);
    setAiSummary(null);
    setImageError("");
    setResults([]);
    setQuery("");
    setSort("relevans");
    let image: string;
    try {
      image = await shrinkImage(file);
    } catch {
      setImageError(t("Kunne ikke lese bildet. Prøv et annet bilde."));
      setLoading(false);
      return;
    }
    setSearchImage(image);
    const [all, ai]: [Product[], AiFilters | null] = await Promise.all([
      catalog ?? fetch("/api/products").then((res) => res.json()).then((d) => (d.products || []) as Product[]),
      fetchImageFilters(image, lang),
    ]);
    const info = currencyInfo ?? (await fetchCurrencyInfo(all.map((p) => p.currency)));
    setCurrencyInfo(info);
    if (!ai) {
      setImageError(t("Kunne ikke lese bildet. Prøv et annet bilde."));
      setLoading(false);
      return;
    }
    // Strengt først, så uten farge/størrelse, og til slutt bare hva slags plagg det er.
    const priceOf = (p: Product) => convertPrice(p.price, p.currency, info, p.localPrices);
    const vocab = buildVocabulary(all);
    let hits = aiSearch(all, ai, priceOf, vocab);
    if (hits.length === 0) {
      const loose = { ...ai, styles: [], gender: null, category: null };
      hits = all.filter((p) => matchesAiFilters(p, loose, priceOf(p), false, vocab));
    }
    setAiSummary(ai.summary || null);
    setResults(hits);
    logSearch("", hits.length, "bilde", lang);
    setLoading(false);
  }

  async function handleSearch(e: React.FormEvent) {
    e.preventDefault();
    setSuggestOpen(false);
    await runSearch(query);
  }

  // Stil-knappene: fyll inn stilen i søkefeltet og søk.
  function searchStyle(label: string) {
    setQuery(label);
    runSearch(label);
  }

  async function runSearch(query: string) {
    setLastSearched(query);
    setSuggestOpen(false);
    setLoading(true);
    setSearched(true);
    setAiSummary(null);
    setSearchImage(null);
    setImageError("");
    setSort("relevans");
    const all: Product[] = catalog ?? (await fetch("/api/products").then((res) => res.json()).then((d) => (d.products || []) as Product[]));
    const vocab = buildVocabulary(all);
    // Forstår det smarte søket alle ordene («hoodie», «ps5 kontroller», «smykker under 300»), brukes det:
    // raskt, gratis og presist. Lange setninger og ord vi ikke kjenner går til AI-søket.
    const smart = parseSmartQuery(query, vocab);
    const info = currencyInfo ?? (await fetchCurrencyInfo(all.map((p) => p.currency)));
    setCurrencyInfo(info);
    const priceOf = (p: Product) => convertPrice(p.price, p.currency, info, p.localPrices);
    const smartResult = smartSearch(all, smart, priceOf);
    // Ga det smarte søket ikke et helt treff, spør vi AI-en også.
    const ai: AiFilters | null = smart.understood && smartResult.exact ? null : await fetchAiFilters(query, lang);

    // AI-søk først (når det brukes). Gir det ingen treff, brukes det smarte søket.
    if (ai) {
      const hits = aiSearch(all, ai, priceOf, vocab);
      if (hits.length > 0) {
        setAiSummary(ai.summary);
        setResults(hits);
        logSearch(query, hits.length, "ai", lang);
        setLoading(false);
        return;
      }
    }

    // Smart søk (gratis, uten AI): forstår «noe varmt», synonymer, skrivefeil, farger, pris og stil.
    // Gir det null treff, prøves det uten farge, størrelse og vage ønsker, og så uten ukjente ord.
    const { hits, exact } = smartResult;
    // Forklaringen fra det vanlige søket finnes bare på norsk.
    const summary = exact ? (lang === "no" ? smart.summary : "") : t("Ingen helt like treff – her er det nærmeste vi fant");

    setAiSummary(hits.length > 0 && summary ? summary : null);
    setResults(hits);
    logSearch(query, hits.length, exact ? "smart" : "naermeste", lang);
    setLoading(false);
  }

  // Lenker som scavengers.shop/?q=hoodie (f.eks. fra Google) søker med en gang.
  useEffect(() => {
    const q = new URLSearchParams(window.location.search).get("q")?.trim().slice(0, 200);
    if (!q) return;
    Promise.resolve().then(() => {
      setQuery(q);
      runSearch(q);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div
      className="flex min-h-screen flex-col items-center px-6 py-10 sm:py-16"
      // clip: kort som sveipes ut skal ikke gjøre siden bredere.
      style={{ backgroundColor: "var(--background)", color: "var(--foreground)", overflowX: "clip" }}
    >
      <main className="flex w-full max-w-2xl flex-col items-center gap-6 text-center sm:gap-8">
        <img
          src="/logo.png"
          alt="Scavenger"
          style={{ width: 72, height: 72, objectFit: "contain" }}
        />
        <h1 className="sc-hero" style={{ color: "var(--foreground)" }}>
          Find the good stuff.
        </h1>
        <p className="max-w-md text-lg" style={{ color: "var(--foreground)", opacity: 0.7 }}>
          {t("Fortell oss hva du leter etter, så finner vi de beste alternativene.")}
        </p>
        <form onSubmit={handleSearch} className="flex w-full max-w-lg gap-2" style={{ position: "relative" }}>
          <input
            ref={searchInput}
            type="text"
            aria-label={t("Søk")}
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setSuggestOpen(true);
              setSuggestActive(-1);
            }}
            onKeyDown={onSearchKey}
            onFocus={() => query.trim() !== lastSearched.trim() && setSuggestOpen(true)}
            onBlur={() => setSuggestOpen(false)}
            autoComplete="off"
            enterKeyHint="search"
            role="combobox"
            aria-expanded={suggestOpen && suggestCount > 0}
            aria-autocomplete="list"
            aria-controls="search-suggestions"
            placeholder={t("F.eks. noe varmt til vinteren under 1000 kr")}
            className="min-w-0 flex-1 rounded-lg border px-5 py-3 text-base outline-none"
            style={{
              borderColor: "var(--border)",
              backgroundColor: "var(--background)",
              color: "var(--foreground)",
            }}
          />
          <label
            title={t("Søk med bilde")}
            aria-label={t("Søk med bilde")}
            className="flex items-center justify-center rounded-lg border"
            style={{ width: 48, flexShrink: 0, borderColor: "var(--border)", backgroundColor: "var(--surface)", color: "var(--foreground)", cursor: "pointer" }}
          >
            <CameraIcon size={22} />
            <input
              type="file"
              accept="image/*"
              onChange={(e) => {
                const file = e.target.files?.[0];
                e.target.value = "";
                if (file) runImageSearch(file);
              }}
              style={{ display: "none" }}
            />
          </label>
          <button
            type="submit"
            className="shrink-0 rounded-lg px-5 py-3 font-medium text-white transition-colors"
            style={{ backgroundColor: "var(--primary)" }}
          >
            {t("Søk")}
          </button>
          {suggestOpen && (
            <SearchSuggestions
              terms={suggestions.terms}
              products={suggestions.products}
              active={suggestActive}
              currencyInfo={currencyInfo}
              onPickTerm={pickTerm}
              onHover={setSuggestActive}
            />
          )}
        </form>

        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", justifyContent: "center" }}>
          {CATEGORIES.map((c) => (
            <Link
              key={c.slug}
              href={`/kategori/${c.slug}`}
              style={{
                padding: "6px 14px",
                borderRadius: "var(--pill)",
                backgroundColor: "var(--surface)",
                fontSize: 14,
                fontWeight: 500,
                textDecoration: "none",
                color: "var(--foreground)",
              }}
            >
              {t(c.label)}
            </Link>
          ))}
        </div>

        {/* Stilene med bilder på forsiden, små knapper over søkeresultatene. */}
        {searched ? (
          <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 8, marginTop: -16 }}>
            <span style={{ fontSize: 12, opacity: 0.55, textTransform: "uppercase", letterSpacing: 1 }}>{t("Stiler")}</span>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap", justifyContent: "center" }}>
              {STYLES.map((s) => (
                <button
                  key={s.slug}
                  type="button"
                  onClick={() => searchStyle(s.label)}
                  style={{
                    padding: "6px 14px",
                    borderRadius: "var(--pill)",
                    border: "1px solid var(--primary)",
                    backgroundColor: "transparent",
                    color: "var(--primary)",
                    fontSize: 13,
                    cursor: "pointer",
                  }}
                >
                  {t(s.label)}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <StyleCards catalog={catalog || []} day={dayNumber()} onPick={searchStyle} />
        )}

        {searchImage && (
          <div style={{ display: "flex", alignItems: "center", gap: 12, alignSelf: "flex-start", textAlign: "left" }}>
            <img src={searchImage} alt={t("Bildet du søkte med")} style={{ width: 64, height: 64, objectFit: "cover", borderRadius: 12, border: "1px solid var(--border)" }} />
            <div style={{ fontSize: 14 }}>
              <div style={{ fontWeight: 600 }}>{loading ? t("Leser bildet...") : t("Søk med bilde")}</div>
              <button onClick={backToFront} style={{ display: "inline-flex", alignItems: "center", gap: 4, background: "none", border: "none", padding: 0, color: "var(--primary)", fontSize: 13, cursor: "pointer" }}>
                <CloseIcon size={14} /> {t("Fjern bildet")}
              </button>
            </div>
          </div>
        )}

        {imageError && <p style={{ color: "#e05252", fontSize: 14 }}>{imageError}</p>}

        {loading && !searchImage && <p style={{ opacity: 0.6 }}>{t("Søker...")}</p>}


        {!loading && searched && !imageError && results.length === 0 && (
          <p style={{ opacity: 0.6 }}>{searchImage ? t("Fant ingen lignende produkter.") : t("Fant ingen produkter.")}</p>
        )}

        {searched && !loading && (
          <button onClick={backToFront} style={{ alignSelf: "flex-start", background: "none", border: "none", color: "var(--primary)", fontSize: 14, cursor: "pointer", padding: 0 }}>
            {t("← Tilbake til forsiden")}
          </button>
        )}

        {searched ? (
          !loading && results.length > 0 && (
            <div style={{ width: "100%", textAlign: "left" }}>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, marginBottom: 16 }}>
                <div style={{ minWidth: 0 }}>
                  <p style={{ margin: 0, fontSize: 15, fontWeight: 600 }}>
                    {results.length === 1 ? t("{n} produkt", { n: results.length }) : t("{n} produkter", { n: results.length })}
                  </p>
                  {aiSummary && <p style={{ margin: "2px 0 0", fontSize: 13, opacity: 0.6 }}>{aiSummary}</p>}
                </div>
                <select
                  value={sort}
                  onChange={(e) => setSort(e.target.value as SortKey)}
                  aria-label={t("Sorter")}
                  style={{ flexShrink: 0, padding: "8px 10px", borderRadius: 10, border: "1px solid var(--border)", backgroundColor: "var(--background)", color: "var(--foreground)", fontSize: 13 }}
                >
                  <option value="relevans">{t("Mest relevant")}</option>
                  <option value="pris-lav">{t("Pris: lav til høy")}</option>
                  <option value="pris-hoy">{t("Pris: høy til lav")}</option>
                  <option value="nyeste">{t("Nyeste")}</option>
                </select>
              </div>
              <div className="grid w-full grid-cols-2 gap-x-3 gap-y-6 sm:grid-cols-3">
                {sortProducts(results, sort, currencyInfo).map((p) => (
                  <ProductCard key={p.id} p={p} currencyInfo={currencyInfo} />
                ))}
              </div>
            </div>
          )
        ) : (
          <FrontSections catalog={catalog} currencyInfo={currencyInfo} onSearch={searchStyle} />
        )}
      </main>
      <InstallPrompt />
    </div>
  );
}

// Forsiden før man har søkt: rader med produkter så det er noe å se på med en gang.
// Hvert produkt vises bare én gang på hele forsiden, og «Utforsk alt» viser resten i tilfeldig rekkefølge.
const EXPLORE_PAGE = 24;

function shuffled<T>(list: T[]): T[] {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

function FrontSections({ catalog, currencyInfo, onSearch }: { catalog: Product[] | null; currencyInfo: CurrencyInfo | null; onSearch: (q: string) => void }) {
  const t = useT();
  const router = useRouter();
  const [exploreCount, setExploreCount] = useState(EXPLORE_PAGE);
  const forYouChoice = useForYouChoice();
  // Ny tilfeldig rekkefølge hver gang produktene lastes, ikke ved hver oppdatering av siden.
  const mixed = useMemo(() => (catalog ? shuffled(catalog) : []), [catalog]);
  if (catalog === null) return <p style={{ opacity: 0.5 }}>{t("Laster produkter...")}</p>;
  if (catalog.length === 0) return null;

  const priceOf = (p: Product) => convertPrice(p.price, p.currency, currencyInfo, p.localPrices);
  const used = new Set<string>();
  // Tar opptil n produkter som ikke er vist lenger opp, og merker dem som vist.
  const take = (list: Product[], n = rowSize(catalog.length)) => {
    const picked = list.filter((p) => !used.has(p.id)).slice(0, n);
    picked.forEach((p) => used.add(p.id));
    return picked;
  };
  // En rad trenger minst to produkter. Er det færre, havner de i «Utforsk alt» i stedet.
  const takeRow = (list: Product[]) => (list.filter((p) => !used.has(p.id)).length >= 2 ? take(list) : []);

  // Scavenger Boost: butikker som betaler for det, vises først (merket «Fremhevet»).
  const featured = take(mixed.filter((p) => p.boosted));
  // Lignende produkter som det du har trykket på og lagret (lagret i nettleseren).
  const forYou = forYouChoice === "on" ? take(recommend(catalog, 24)) : [];
  // Bunken viser også produkter som ligger lenger ned, siden bare det øverste kortet synes.
  const today = dayNumber();
  const [lead, ...small] = dailyPicks(catalog.filter((p) => !used.has(p.id)), today);
  const deck = lead ? dailyDeck(catalog, lead, small, today) : [];
  take(small, small.length);
  // Bare ting som faktisk er nye.
  const newest = takeRow(catalog.filter((p) => isRecent(p)).sort((a, b) => (b.createdAt || "").localeCompare(a.createdAt || "")));
  const cheap = takeRow(mixed.filter((p) => priceOf(p) <= 500));
  // Stiler med minst to nye produkter, de største først.
  const styleRows = STYLES.map((s) => ({ style: s, all: mixed.filter((p) => (p.styles || []).includes(s.slug)) }))
    .sort((a, b) => b.all.length - a.all.length)
    .map((r) => ({ style: r.style, products: r.all.filter((p) => !used.has(p.id)).length >= 2 ? take(r.all) : [] }))
    .filter((r) => r.products.length >= 2)
    .slice(0, 3);
  const rest = mixed.filter((p) => !used.has(p.id));

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 32, width: "100%", marginTop: 8 }}>
      {featured.length >= 1 && <ProductRow title={t("Fremhevet")} products={featured} currencyInfo={currencyInfo} />}
      <DropsRow title={t("Kommende drops")} />
      {forYou.length >= 2 && <ProductRow title={t("For deg")} products={forYou} currencyInfo={currencyInfo} onMore={() => router.push("/for-deg")} />}
      <DailyPicks deck={deck} products={small} currencyInfo={currencyInfo} />
      {forYouChoice === null && <ForYouConsent />}
      {newest.length >= 2 && <ProductRow title={t("Nytt nå")} products={newest} currencyInfo={currencyInfo} />}
      {cheap.length >= 2 && <ProductRow title={t("Under 500 kr")} products={cheap} currencyInfo={currencyInfo} onMore={() => onSearch("under 500")} />}
      {styleRows.map((r) => (
        <ProductRow key={r.style.slug} title={t(r.style.label)} products={r.products} currencyInfo={currencyInfo} onMore={() => onSearch(r.style.label)} />
      ))}
      {rest.length > 0 && (
        <section style={{ width: "100%", textAlign: "left" }}>
          <h2 style={{ fontSize: 20, fontWeight: 600, margin: "0 0 10px" }}>{t("Utforsk alt")}</h2>
          <div className="grid w-full grid-cols-2 gap-x-3 gap-y-6 sm:grid-cols-3">
            {rest.slice(0, exploreCount).map((p) => (
              <ProductCard key={p.id} p={p} currencyInfo={currencyInfo} source="forside" />
            ))}
          </div>
          {rest.length > exploreCount && (
            <button
              type="button"
              onClick={() => setExploreCount((n) => n + EXPLORE_PAGE)}
              style={{ display: "block", margin: "20px auto 0", padding: "10px 22px", borderRadius: "var(--pill)", border: "1px solid var(--border)", background: "none", color: "var(--foreground)", fontSize: 14, cursor: "pointer" }}
            >
              {t("Vis flere")}
            </button>
          )}
        </section>
      )}
    </div>
  );
}
