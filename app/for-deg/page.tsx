"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import Link from "next/link";
import type { Product } from "@/lib/categories";
import { CurrencyInfo, fetchCurrencyInfo } from "@/lib/currency";
import { recommend } from "@/lib/for-you";
import { dailyPicks, dayNumber } from "@/lib/front-page";
import { useT } from "@/lib/i18n";
import Chest, { loadChest } from "../components/Chest";
import ForYouConsent, { useForYouChoice } from "../components/ForYouConsent";
import ProductCard from "../components/ProductCard";

const IN_CHEST = 6;
const SHAKE_MS = 550;
const LID_MS = 650;

type Content = { chest: Product[]; more: Product[]; personal: boolean };

// Det som passer deg best, blandet på nytt hver dag. Vet vi for lite, fylles kista med dagens utvalg.
function fillChest(all: Product[]): Content {
  const day = dayNumber();
  const recs = recommend(all, 60);
  const best = dailyPicks(recs.slice(0, 18), day, IN_CHEST);
  const taken = new Set(best.map((p) => p.id));
  const others = dailyPicks(all.filter((p) => !taken.has(p.id)), day, IN_CHEST);
  const chest = [...best, ...others].slice(0, IN_CHEST);
  const inChest = new Set(chest.map((p) => p.id));
  return { chest, more: recs.filter((p) => !inChest.has(p.id)), personal: best.length > 0 };
}

// Er kista åpnet, er den fortsatt åpen når man kommer tilbake fra en annen side.
let openedBefore = false;

// «For deg»: en kiste med klær som ligner på det du har trykket på, lagret og likt i Swipe.
export default function ForDegPage() {
  const t = useT();
  const choice = useForYouChoice();
  const [products, setProducts] = useState<Product[] | null>(null);
  const [currencyInfo, setCurrencyInfo] = useState<CurrencyInfo | null>(null);
  const [phase, setPhase] = useState<"closed" | "opening" | "open">(openedBefore ? "open" : "closed");
  const [lid, setLid] = useState(openedBefore ? 1 : 0);
  const chestRef = useRef<HTMLButtonElement>(null);
  const cardsRef = useRef<HTMLDivElement>(null);
  const flyOut = useRef(false);

  useEffect(() => {
    loadChest();
    fetch("/api/products")
      .then((res) => res.json())
      .then(async (data) => {
        const all: Product[] = data.products || [];
        setCurrencyInfo(await fetchCurrencyInfo(all.map((p) => p.currency)));
        setProducts(all);
      })
      .catch(() => setProducts([]));
  }, []);

  // Rister, og så går lokket opp med litt fjær i.
  useEffect(() => {
    if (phase !== "opening") return;
    let frame = 0;
    const start = performance.now() + SHAKE_MS;
    const step = (now: number) => {
      const x = Math.min(1, Math.max(0, (now - start) / LID_MS));
      const back = x - 1;
      setLid(x === 0 ? 0 : 1 + 2.4 * back ** 3 + 1.4 * back ** 2);
      if (x < 1) frame = requestAnimationFrame(step);
      else {
        flyOut.current = true;
        openedBefore = true;
        setPhase("open");
      }
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [phase]);

  // Klærne spretter opp av kista og lander på plassen sin.
  useLayoutEffect(() => {
    if (phase !== "open" || !flyOut.current || !cardsRef.current || !chestRef.current) return;
    flyOut.current = false;
    const mouth = chestRef.current.getBoundingClientRect();
    const x = mouth.left + mouth.width / 2;
    const y = mouth.top + mouth.height * 0.45;
    [...cardsRef.current.children].forEach((card, i) => {
      const box = card.getBoundingClientRect();
      const dx = x - box.left - box.width / 2;
      const dy = y - box.top - box.height / 2;
      const tilt = i % 2 ? 14 : -14;
      card.animate(
        [
          { transform: `translate(${dx}px, ${dy}px) scale(0.12)`, opacity: 0 },
          { transform: `translate(${dx * 0.75}px, ${dy - 90}px) scale(0.42) rotate(${tilt}deg)`, opacity: 1, offset: 0.38 },
          { transform: "none", opacity: 1 },
        ],
        { duration: 850, delay: i * 90, easing: "cubic-bezier(0.3, 0.7, 0.3, 1)", fill: "backwards" }
      );
    });
  }, [phase]);

  // Hentes på forhånd, så bildene er klare når kista går opp.
  useEffect(() => {
    if (!products || phase !== "closed") return;
    for (const p of fillChest(products).chest) new Image().src = p.image;
  }, [products, phase]);

  const openChest = async () => {
    if (phase !== "closed" || !products?.length) return;
    await loadChest();
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      openedBefore = true;
      setLid(1);
      setPhase("open");
    } else setPhase("opening");
  };

  const content = phase === "open" && products?.length && choice !== undefined ? fillChest(products) : null;

  return (
    <main style={{ padding: "32px 16px 64px", maxWidth: 960, margin: "0 auto", textAlign: "center", overflowX: "clip" }}>
      <h1 style={{ fontFamily: "var(--font-heading), Georgia, serif", fontSize: 30, fontWeight: 600, margin: "0 0 6px" }}>{t("For deg")}</h1>
      <p style={{ margin: 0, fontSize: 15, opacity: 0.7, minHeight: 24 }}>
        {products?.length === 0
          ? t("Fant ingen produkter")
          : phase !== "open"
            ? t("Dagens kiste er klar.")
            : content && !content.personal
              ? t("Dagens utvalg")
              : t("Basert på det du har trykket på, lagret og likt i Swipe.")}
      </p>

      <button
        ref={chestRef}
        type="button"
        onClick={openChest}
        disabled={phase !== "closed" || !products?.length}
        aria-label={t("Åpne kista")}
        className={phase === "opening" ? "sc-chest sc-chest-shake" : "sc-chest"}
      >
        <Chest open={lid} />
      </button>
      {phase === "closed" && (
        <p style={{ margin: "4px 0 0" }}>
          <button
            type="button"
            onClick={openChest}
            disabled={!products?.length}
            tabIndex={-1}
            aria-hidden="true"
            style={{ padding: "13px 28px", borderRadius: 999, border: "none", backgroundColor: "var(--primary)", color: "white", fontWeight: 600, fontSize: 16, cursor: "pointer", opacity: products?.length ? 1 : 0.5 }}
          >
            {products === null ? t("Laster produkter...") : t("Åpne kista")}
          </button>
        </p>
      )}

      {content && (
        <div style={{ textAlign: "left" }}>
          <div ref={cardsRef} className="grid w-full grid-cols-2 gap-x-3 gap-y-6 sm:grid-cols-3">
            {content.chest.map((p) => (
              <ProductCard key={p.id} p={p} currencyInfo={currencyInfo} source="fordeg" />
            ))}
          </div>
          <p style={{ textAlign: "center", margin: "28px 0", fontSize: 15, opacity: 0.7 }}>{t("Du får en ny kiste i morgen.")}</p>

          {!content.personal &&
            (choice === null ? (
              <ForYouConsent />
            ) : (
              <p style={{ textAlign: "center", fontSize: 15 }}>
                {t("Scavenger lærer hva du liker når du trykker på produkter, lagrer dem eller bruker Swipe.")}{" "}
                <Link href={choice === "off" ? "/innstillinger" : "/swipe"} style={{ color: "var(--primary)", fontWeight: 600 }}>
                  {choice === "off" ? t("Innstillinger") : t("Prøv Swipe")}
                </Link>
              </p>
            ))}

          {content.more.length > 0 && (
            <>
              <h2 style={{ fontSize: 22, fontWeight: 600, margin: "0 0 16px" }}>{t("Mer for deg")}</h2>
              <div className="grid w-full grid-cols-2 gap-x-3 gap-y-6 sm:grid-cols-3 md:grid-cols-4">
                {content.more.map((p) => (
                  <ProductCard key={p.id} p={p} currencyInfo={currencyInfo} source="fordeg" />
                ))}
              </div>
            </>
          )}
        </div>
      )}
    </main>
  );
}
