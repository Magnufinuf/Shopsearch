"use client";
// Liten kortbunke på forsiden: sveip på noen få produkter, fortsett i Swipe.
// Bruker samme smak som Swipe (lib/taste.ts), lagret bare i nettleseren.
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { CurrencyInfo, convertPrice } from "@/lib/currency";
import { useT } from "@/lib/i18n";
import { useSavedProducts } from "@/lib/saved-products";
import { TasteProduct, applySwipe, loadTaste, productFeatures, saveTaste, toLiked } from "@/lib/taste";
import { trackClick } from "@/lib/track";
import SwipeCard, { SwipeDir } from "../swipe/SwipeCard";
import { CloseIcon, HeartIcon } from "./Icons";
import { withTracking } from "./ProductCard";

const EXIT_MS = 280;
// Kortene bak ligger litt på skrå.
const TILT = ["none", "rotate(4deg)", "rotate(-5deg)"];

export default function FrontSwipe({ products, currencyInfo }: { products: TasteProduct[]; currencyInfo: CurrencyInfo | null }) {
  const t = useT();
  const { isSaved, toggle } = useSavedProducts();
  const [index, setIndex] = useState(0);
  const [likes, setLikes] = useState(0);
  const [exit, setExit] = useState<SwipeDir | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);

  const current = products[index];

  function decide(dir: SwipeDir) {
    if (!current || exit) return;
    const liked = dir === "right";
    const taste = loadTaste();
    saveTaste({
      weights: applySwipe(taste.weights, productFeatures(current, convertPrice(current.price, current.currency, currencyInfo, current.localPrices)), liked),
      seen: [...taste.seen.filter((id) => id !== current.id), current.id],
      liked: liked ? [toLiked(current), ...taste.liked.filter((p) => p.id !== current.id)] : taste.liked,
    });
    setExit(dir);
    timer.current = setTimeout(() => {
      if (liked) setLikes((n) => n + 1);
      setIndex((i) => i + 1);
      setExit(null);
    }, EXIT_MS);
  }

  function open(p: TasteProduct) {
    if (p.storeDomain) trackClick(p.storeDomain, "forside", p.shopifyProductId);
    window.open(withTracking(p.url), "_blank", "noopener,noreferrer");
  }

  const button = (color: string): React.CSSProperties => ({
    width: 56,
    height: 56,
    borderRadius: "50%",
    border: "1px solid var(--border)",
    backgroundColor: "var(--background)",
    color,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    cursor: "pointer",
    boxShadow: "0 3px 10px rgba(0,0,0,0.10)",
  });

  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 18, padding: "10px 0 6px" }}>
      <div style={{ position: "relative", width: "min(270px, 76vw)", aspectRatio: "3 / 4.3" }}>
        {!current && (
          <div
            style={{ position: "absolute", inset: 0, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 14, padding: 24, textAlign: "center", borderRadius: 22, border: "1px dashed var(--border)" }}
          >
            <HeartIcon size={36} filled />
            <p style={{ margin: 0, fontSize: 18, fontWeight: 600 }}>{t("Du likte {n} av {antall}", { n: likes, antall: products.length })}</p>
            <Link href="/swipe" className="rounded-full px-5 py-3 font-medium text-white" style={{ backgroundColor: "var(--primary)", fontSize: 15 }}>
              {t("Se mer i Swipe →")}
            </Link>
          </div>
        )}
        {products.slice(index, index + 3).map((p, depth) => (
          <div
            key={p.id}
            className={index === 0 && depth === 0 && !exit ? "sc-swipe-hint" : undefined}
            style={{ position: "absolute", inset: 0, zIndex: 3 - depth, transform: TILT[depth], transition: "transform 0.3s ease" }}
          >
            <SwipeCard
              product={p}
              currencyInfo={currencyInfo}
              active={depth === 0}
              exit={depth === 0 ? exit : null}
              onSwipe={decide}
              onOpen={() => open(p)}
              saved={isSaved(p.id)}
              onToggleSave={() =>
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
                })
              }
            />
          </div>
        ))}
      </div>
      {current && (
        <div style={{ display: "flex", gap: 24 }}>
          <button type="button" onClick={() => decide("left")} aria-label={t("Nei takk")} title={t("Nei takk")} style={button("#e0475b")}>
            <CloseIcon size={24} strokeWidth={2.5} />
          </button>
          <button type="button" onClick={() => decide("right")} aria-label={t("Liker")} title={t("Liker")} style={button("#2fb36d")}>
            <HeartIcon size={24} filled strokeWidth={2} />
          </button>
        </div>
      )}
    </div>
  );
}
