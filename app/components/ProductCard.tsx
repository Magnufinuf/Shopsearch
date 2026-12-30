"use client";

import { CurrencyInfo, convertPrice, priceLabel } from "@/lib/currency";
import { ClickSource, trackClick } from "@/lib/track";
import { useSavedProducts } from "@/lib/saved-products";
import { HeartIcon } from "./Icons";
import { useT } from "@/lib/i18n";
import { recordInterest } from "@/lib/for-you";
import Link from "next/link";
import { storePath } from "@/lib/store-slug";
import { dropLabel } from "@/lib/drop-tags";

export type CardProduct = {
  id: string;
  title: string;
  price: number;
  localPrices?: Record<string, number>;
  compareAtPrice?: number;
  localCompareAt?: Record<string, number>;
  currency: string;
  vendor: string;
  image: string;
  url: string;
  storeDomain?: string;
  shopifyProductId?: string;
  createdAt?: string;
  boosted?: boolean;
  recommended?: boolean;
  tags?: string[];
  drop?: { label: string; releaseAt?: string; comingSoon: boolean };
};

const NEW_DAYS = 14;

const BADGE: React.CSSProperties = {
  padding: "3px 8px",
  borderRadius: "var(--pill)",
  backgroundColor: "var(--background)",
  color: "var(--foreground)",
  fontSize: 11,
  fontWeight: 700,
  letterSpacing: 0.3,
  whiteSpace: "nowrap",
};

function isNew(createdAt?: string): boolean {
  if (!createdAt) return false;
  const age = Date.now() - new Date(createdAt).getTime();
  return age >= 0 && age < NEW_DAYS * 24 * 60 * 60 * 1000;
}

// Rabatt i hele prosent, regnet i samme valuta som prisen som vises.
// Viser butikken en egen lokal pris uten lokal førpris, vises ingen rabatt (prisene kan ikke sammenlignes).
export function discountOf(p: CardProduct, info: CurrencyInfo | null): { percent: number; before: string } | null {
  if (!p.compareAtPrice) return null;
  const localNow = info ? p.localPrices?.[info.currency] : undefined;
  const localBefore = info ? p.localCompareAt?.[info.currency] : undefined;
  if (localNow !== undefined && localBefore === undefined) return null;
  const now = convertPrice(p.price, p.currency, info, p.localPrices);
  const before = convertPrice(p.compareAtPrice, p.currency, info, p.localCompareAt);
  const percent = Math.round((1 - now / before) * 100);
  if (!(percent >= 1 && percent < 100)) return null;
  return { percent, before: priceLabel(p.compareAtPrice, p.currency, info, p.localCompareAt) };
}

// Lenke til produktet hos butikken, merket så salget kan spores tilbake til Scavenger.
export function withTracking(url: string) {
  const separator = url.includes("?") ? "&" : "?";
  return `${url}${separator}ref=shopsearch&utm_source=shopsearch&utm_medium=referral`;
}

export default function ProductCard({
  p,
  currencyInfo,
  width,
  source = "sok",
  hideStoreLink = false,
}: {
  p: CardProduct;
  currencyInfo: CurrencyInfo | null;
  width?: number;
  source?: ClickSource;
  hideStoreLink?: boolean; // på butikkens egen side
}) {
  const t = useT();
  const { isSaved, toggle } = useSavedProducts();
  const saved = isSaved(p.id);
  const discount = discountOf(p, currencyInfo);
  const drop = p.drop?.comingSoon ? t("KOMMER SNART") : p.drop?.label || dropLabel(p.tags);
  return (
    // Hjertet ligger ved siden av lenken (ikke inni), så et trykk på det ikke åpner butikken.
    <div className="sc-card" style={{ position: "relative", width, flexShrink: 0 }}>
    <a
      href={withTracking(p.url)}
      // Teller besøket for butikkens statistikk (Administrasjon).
      onClick={() => {
        if (p.storeDomain) trackClick(p.storeDomain, source, p.shopifyProductId);
        recordInterest(p, "click");
      }}
      target="_blank"
      rel="noopener noreferrer"
      className="sc-product-card"
      style={{
        display: "flex",
        flexDirection: "column",
        gap: 4,
        width: "100%",
        textAlign: "left",
        color: "var(--foreground)",
        boxSizing: "border-box",
      }}
    >
      <div style={{ position: "relative", aspectRatio: "4 / 5", borderRadius: 14, overflow: "hidden", backgroundColor: "var(--border)", marginBottom: 6 }}>
        {p.image && <img className="sc-product-img" src={p.image} alt={p.title} loading="lazy" style={{ width: "100%", height: "100%", objectFit: "cover" }} />}
        <div style={{ position: "absolute", top: 8, left: 8, right: 48, display: "flex", flexWrap: "wrap", gap: 4 }}>
          {p.recommended && (
            <span title={t("Valgt av Scavenger. Butikken har ikke betalt for merket.")} style={{ ...BADGE, backgroundColor: "var(--primary)", color: "white" }}>★ {t("Anbefalt")}</span>
          )}
          {discount && <span style={{ ...BADGE, backgroundColor: "#d92d20", color: "white" }}>-{discount.percent} %</span>}
          {drop && <span style={{ ...BADGE, backgroundColor: "#111", color: "white" }}>{drop.toUpperCase()}</span>}
          {isNew(p.createdAt) && <span style={BADGE}>{t("NY")}</span>}
        </div>
      </div>
      <p style={{ margin: 0, fontSize: 11, fontWeight: 600, textTransform: "uppercase", letterSpacing: 0.6, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
        {/* Betalt plassering (Scavenger Boost) må merkes, jf. markedsføringsloven. */}
        {p.boosted && <span title={t("Vises høyere opp. Se «Slik sorterer vi» i vilkårene.")} style={{ color: "var(--primary)" }}>{t("Fremhevet")} · </span>}
        <span style={{ opacity: 0.55 }}>{p.vendor}</span>
      </p>
      <p style={{ margin: 0, fontSize: 14, fontWeight: 500, lineHeight: 1.3, display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden" }}>
        {p.title}
      </p>
      <p style={{ margin: "2px 0 0", fontSize: 15, fontWeight: 700, display: "flex", flexWrap: "wrap", alignItems: "baseline", columnGap: 6 }}>
        <span style={discount ? { color: "#d92d20" } : undefined}>{priceLabel(p.price, p.currency, currencyInfo, p.localPrices)}</span>
        {discount && (
          <s style={{ fontSize: 13, fontWeight: 500, opacity: 0.55 }} aria-label={`${t("Før")} ${discount.before}`}>{discount.before}</s>
        )}
      </p>
    </a>
    <button
      type="button"
      onClick={() => {
        if (!saved) recordInterest(p, "save");
        toggle({
          id: p.id,
          title: p.title,
          price: p.price,
          currency: p.currency,
          vendor: p.vendor,
          image: p.image,
          url: p.url,
          storeDomain: p.storeDomain,
          shopifyProductId: p.shopifyProductId,
        });
      }}
      aria-label={saved ? t("Fjern fra lagrede") : t("Lagre produktet")}
      aria-pressed={saved}
      style={{
        position: "absolute",
        top: 8,
        right: 8,
        width: 34,
        height: 34,
        borderRadius: "50%",
        border: "none",
        backgroundColor: "rgba(255,255,255,0.92)",
        color: saved ? "#ff3b5c" : "#222",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        cursor: "pointer",
        boxShadow: "0 1px 4px rgba(0,0,0,0.15)",
      }}
    >
      <HeartIcon size={18} filled={saved} strokeWidth={2} />
    </button>
    {/* Til butikkens hjemmeside på Scavenger. Ligger utenfor lenken til produktet (ingen lenke i lenke),
        oppå bildet: samme størrelse som bildet, så knappen havner nederst i bildet. */}
    {p.storeDomain && !hideStoreLink && (
      <div style={{ position: "absolute", top: 0, left: 0, width: "100%", aspectRatio: "4 / 5", pointerEvents: "none" }}>
        <Link href={storePath(p.storeDomain)} className="sc-store-link" style={{ pointerEvents: "auto" }}>
          {t("Gå til hjemmesiden")} →
        </Link>
      </div>
    )}
    </div>
  );
}
