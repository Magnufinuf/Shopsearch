"use client";

import type { Product } from "@/lib/categories";
import type { SuggestTerm } from "@/lib/suggestions";
import { CurrencyInfo, priceLabel } from "@/lib/currency";
import { trackClick } from "@/lib/track";
import { useT } from "@/lib/i18n";
import { withTracking } from "./ProductCard";

// Listen under søkefeltet mens man skriver: søkeord først, så produkter.
// active = valgt rad med piltastene (søkeord først, så produkter).

type SuggestProduct = Product & { localPrices?: Record<string, number> };

export default function SearchSuggestions({
  terms,
  products,
  active,
  currencyInfo,
  onPickTerm,
  onHover,
}: {
  terms: SuggestTerm[];
  products: SuggestProduct[];
  active: number;
  currencyInfo: CurrencyInfo | null;
  onPickTerm: (term: string) => void;
  onHover: (i: number) => void;
}) {
  const t = useT();
  if (!terms.length && !products.length) return null;
  const row = (i: number): React.CSSProperties => ({
    display: "flex",
    alignItems: "center",
    gap: 10,
    width: "100%",
    padding: "8px 14px",
    border: "none",
    textAlign: "left",
    textDecoration: "none",
    color: "var(--foreground)",
    backgroundColor: i === active ? "var(--border)" : "transparent",
    cursor: "pointer",
    fontSize: 14,
  });
  const label: React.CSSProperties = { fontSize: 11, opacity: 0.55, textTransform: "uppercase", letterSpacing: 0.8, padding: "8px 14px 4px" };

  return (
    <div
      role="listbox"
      id="search-suggestions"
      // Trykk i lista skal ikke ta fokus fra søkefeltet (da lukkes lista før trykket registreres).
      onMouseDown={(e) => e.preventDefault()}
      style={{
        position: "absolute",
        top: "calc(100% + 6px)",
        left: 0,
        right: 0,
        zIndex: 30,
        backgroundColor: "var(--background)",
        border: "1px solid var(--border)",
        borderRadius: 16,
        boxShadow: "0 10px 30px rgba(0,0,0,0.12)",
        overflow: "hidden",
        textAlign: "left",
        paddingBottom: 6,
      }}
    >
      {terms.length > 0 && <div style={label}>{t("Søkeforslag")}</div>}
      {terms.map((s, i) => (
        <button key={s.term} type="button" role="option" aria-selected={i === active} onClick={() => onPickTerm(s.term)} onMouseEnter={() => onHover(i)} style={row(i)}>
          <span aria-hidden style={{ opacity: 0.5 }}>⌕</span>
          <span style={{ flex: 1 }}>{s.term}</span>
          <span style={{ fontSize: 12, opacity: 0.5 }}>{s.hits}</span>
        </button>
      ))}
      {products.length > 0 && <div style={label}>{t("Produkter")}</div>}
      {products.map((p, j) => {
        const i = terms.length + j;
        return (
          <a
            key={p.id}
            href={withTracking(p.url)}
            target="_blank"
            rel="noopener noreferrer"
            role="option"
            aria-selected={i === active}
            data-suggest-index={i}
            onClick={() => p.storeDomain && trackClick(p.storeDomain, "sok", p.shopifyProductId)}
            onMouseEnter={() => onHover(i)}
            style={row(i)}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={p.image} alt="" width={36} height={36} style={{ width: 36, height: 36, objectFit: "cover", borderRadius: 8, flexShrink: 0, backgroundColor: "#fff" }} />
            <span style={{ flex: 1, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{p.title}</span>
            <span style={{ fontSize: 13, fontWeight: 600, whiteSpace: "nowrap" }}>{priceLabel(p.price, p.currency, currencyInfo, p.localPrices)}</span>
          </a>
        );
      })}
    </div>
  );
}
