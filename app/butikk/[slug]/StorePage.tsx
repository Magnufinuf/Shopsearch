"use client";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { CurrencyInfo, convertPrice, fetchCurrencyInfo } from "@/lib/currency";
import { useT } from "@/lib/i18n";
import { Product } from "@/lib/categories";
import { buildVocabulary, parseSmartQuery, smartSearch } from "@/lib/smart-search";
import ProductCard, { discountOf, withTracking } from "../../components/ProductCard";
import { DropsRow } from "../../components/DropCard";
import { dropLabel } from "@/lib/drop-tags";

export type StoreAdvert = { id: number; caption: string | null; media_url: string; media_type: string | null };
type StoreProduct = Product & { createdAt?: string };
type Store = { domain: string; name: string; logo: string | null };
type Sort = "anbefalt" | "nyeste" | "billigst" | "dyrest" | "salg";

const SORTS: { key: Sort; label: string }[] = [
  { key: "anbefalt", label: "Anbefalt" },
  { key: "nyeste", label: "Nyeste" },
  { key: "billigst", label: "Lavest pris" },
  { key: "dyrest", label: "Høyest pris" },
  { key: "salg", label: "På salg" },
];

const chip = (active: boolean): React.CSSProperties => ({
  padding: "6px 14px",
  borderRadius: "var(--pill)",
  border: "1px solid var(--border)",
  fontSize: 13,
  cursor: "pointer",
  whiteSpace: "nowrap",
  color: active ? "white" : "var(--foreground)",
  backgroundColor: active ? "var(--primary)" : "transparent",
});

// Butikkens egen side på Scavenger: bare deres produkter og annonser.
export default function StorePage({ store, adverts }: { store: Store; adverts: StoreAdvert[] }) {
  const t = useT();
  const [products, setProducts] = useState<StoreProduct[]>([]);
  const [loading, setLoading] = useState(true);
  const [currencyInfo, setCurrencyInfo] = useState<CurrencyInfo | null>(null);
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<Sort>("anbefalt");
  const [tab, setTab] = useState<"produkter" | "annonser">("produkter");
  const [dropFilter, setDropFilter] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/products")
      .then((res) => res.json())
      .then((data) => {
        const mine = ((data.products || []) as StoreProduct[]).filter((p) => p.storeDomain === store.domain);
        setProducts(mine);
        setLoading(false);
        fetchCurrencyInfo(mine.map((p) => p.currency)).then(setCurrencyInfo);
      })
      .catch(() => setLoading(false));
  }, [store.domain]);

  const vocab = useMemo(() => buildVocabulary(products), [products]);
  const priceOf = (p: Product) => convertPrice(p.price, p.currency, currencyInfo, p.localPrices);

  const shown = useMemo(() => {
    let list = products;
    if (query.trim()) list = smartSearch(products, parseSmartQuery(query, vocab), priceOf).hits;
    if (dropFilter) list = list.filter((p) => (p.drop?.label || dropLabel(p.tags)) === dropFilter);
    if (sort === "salg") list = list.filter((p) => discountOf(p, currencyInfo));
    const sorted = [...list];
    if (sort === "nyeste") sorted.sort((a, b) => String(b.createdAt || "").localeCompare(String(a.createdAt || "")));
    if (sort === "billigst") sorted.sort((a, b) => priceOf(a) - priceOf(b));
    if (sort === "dyrest") sorted.sort((a, b) => priceOf(b) - priceOf(a));
    if (sort === "salg") sorted.sort((a, b) => (discountOf(b, currencyInfo)?.percent || 0) - (discountOf(a, currencyInfo)?.percent || 0));
    return sorted;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [products, query, sort, currencyInfo, vocab, dropFilter]);
  // Drops butikken har merket produktene med (taggen «drop-1» osv.), nyeste først.
  const dropNames = useMemo(
    () => Array.from(new Set(products.map((p) => p.drop?.label || dropLabel(p.tags)).filter((d): d is string => !!d))).sort((a, b) => b.localeCompare(a, undefined, { numeric: true })),
    [products]
  );

  const onSale = products.some((p) => discountOf(p, currencyInfo));
  const website = products[0]?.url ? new URL(products[0].url).origin : `https://${store.domain}`;

  return (
    <div className="flex min-h-screen flex-col items-center px-4 py-10 sm:px-6 sm:py-16" style={{ backgroundColor: "var(--background)", color: "var(--foreground)" }}>
      <main className="flex w-full max-w-3xl flex-col gap-6">
        <Link href="/" style={{ fontSize: 13, opacity: 0.6 }}>
          {t("← Tilbake til søk")}
        </Link>

        <header style={{ display: "flex", alignItems: "center", gap: 16 }}>
          <div style={{ width: 72, height: 72, borderRadius: "50%", overflow: "hidden", flexShrink: 0, backgroundColor: "var(--border)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 28, fontWeight: 700 }}>
            {store.logo ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={store.logo} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
            ) : (
              store.name.slice(0, 1).toUpperCase()
            )}
          </div>
          <div style={{ minWidth: 0 }}>
            <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl" style={{ margin: 0, overflowWrap: "anywhere" }}>{store.name}</h1>
            <p style={{ margin: "4px 0 0", fontSize: 14, opacity: 0.65 }}>
              {loading ? t("Laster produkter...") : `${products.length} ${products.length === 1 ? t("produkt") : t("produkter")}`}
              {adverts.length > 0 && ` · ${adverts.length} ${adverts.length === 1 ? t("annonse") : t("annonser")}`}
            </p>
            <a href={withTracking(website)} target="_blank" rel="noopener noreferrer" style={{ display: "inline-block", marginTop: 8, fontSize: 14, fontWeight: 600, color: "var(--primary)" }}>
              {t("Besøk nettbutikken")} ↗
            </a>
          </div>
        </header>

        <DropsRow store={store.domain} />

        {/* To faner som på en profil: produktene vises med en gang, annonsene ett trykk unna. */}
        <div role="tablist" style={{ display: "flex", borderBottom: "1px solid var(--border)" }}>
          {(["produkter", "annonser"] as const).map((key) => {
            const active = tab === key;
            const count = key === "produkter" ? products.length : adverts.length;
            return (
              <button
                key={key}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setTab(key)}
                style={{
                  flex: 1,
                  padding: "12px 8px",
                  background: "none",
                  border: "none",
                  borderBottom: `2px solid ${active ? "var(--foreground)" : "transparent"}`,
                  marginBottom: -1,
                  color: "var(--foreground)",
                  opacity: active ? 1 : 0.55,
                  fontSize: 15,
                  fontWeight: 600,
                  cursor: "pointer",
                }}
              >
                {key === "produkter" ? t("Produkter") : t("Annonser")}
                {!loading || key === "annonser" ? ` (${count})` : ""}
              </button>
            );
          })}
        </div>

        {tab === "annonser" && (
          <section role="tabpanel">
            {adverts.length === 0 ? (
              <p style={{ opacity: 0.6 }}>{t("Ingen annonser ennå.")}</p>
            ) : (
              <div className="grid grid-cols-3 gap-2 sm:gap-3">
                {adverts.map((a) => (
                  <Link key={a.id} href={`/adverts?annonse=${a.id}`} style={{ position: "relative", aspectRatio: "9 / 16", borderRadius: 12, overflow: "hidden", backgroundColor: "#111" }} aria-label={a.caption || t("Se annonsen")}>
                    {a.media_type === "video" ? (
                      <video src={`${a.media_url}#t=0.1`} muted playsInline preload="metadata" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                    ) : (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={a.media_url} alt="" loading="lazy" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                    )}
                    {a.media_type === "video" && <span style={{ position: "absolute", top: 6, right: 8, color: "white", fontSize: 14, textShadow: "0 1px 3px rgba(0,0,0,.6)" }}>▶</span>}
                  </Link>
                ))}
              </div>
            )}
          </section>
        )}

        {tab === "produkter" && (
        <section role="tabpanel" style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={`${t("Søk hos")} ${store.name}`}
            className="w-full rounded-lg border px-5 py-3 text-base outline-none"
            style={{ borderColor: "var(--border)", backgroundColor: "var(--background)", color: "var(--foreground)" }}
          />
          <div style={{ display: "flex", gap: 8, overflowX: "auto", paddingBottom: 2 }}>
            {SORTS.filter((s) => s.key !== "salg" || onSale).map((s) => (
              <button key={s.key} type="button" onClick={() => setSort(s.key)} style={chip(sort === s.key)}>
                {t(s.label)}
              </button>
            ))}
            {dropNames.map((d) => (
              <button key={d} type="button" onClick={() => setDropFilter(dropFilter === d ? null : d)} aria-pressed={dropFilter === d} style={chip(dropFilter === d)}>
                {t(d)}
              </button>
            ))}
          </div>
          {!loading && shown.length === 0 && (
            <p style={{ opacity: 0.6 }}>{query.trim() ? t("Fant ingen produkter som passer søket.") : t("Butikken har ingen produkter på Scavenger akkurat nå.")}</p>
          )}
          <div className="grid w-full grid-cols-2 gap-x-3 gap-y-6 sm:grid-cols-3">
            {shown.map((p) => (
              <ProductCard key={p.id} p={p} currencyInfo={currencyInfo} source="butikk" hideStoreLink />
            ))}
          </div>
        </section>
        )}
      </main>
    </div>
  );
}
