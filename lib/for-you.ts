"use client";
// «For deg»: Scavenger lærer hva du liker av det du trykker på, lagrer og liker i Swipe,
// og anbefaler lignende produkter. Bruker samme smak som Swipe (lib/taste.ts). Alt lagres bare i nettleseren.
import { TasteProduct, loadTaste, productFeatures, saveTaste, scoreFeatures } from "./taste";

const VIEWED_KEY = "scavenger_viewed";
// Samtykke: «For deg» lagrer hva du trykker på i nettleseren, og det krever et ja først (ekomloven § 3-15).
const CHOICE_KEY = "scavenger_for_you";
const CHOICE_EVENT = "scavenger-for-you";

export type ForYouChoice = "on" | "off" | null;

export function forYouChoice(): ForYouChoice {
  try {
    const v = localStorage.getItem(CHOICE_KEY);
    return v === "on" || v === "off" ? v : null;
  } catch {
    return null;
  }
}

// Sier man nei (eller skrur av), slettes det som er lagret om hva man har trykket på.
export function setForYouChoice(on: boolean) {
  try {
    localStorage.setItem(CHOICE_KEY, on ? "on" : "off");
    if (!on) localStorage.removeItem(VIEWED_KEY);
    window.dispatchEvent(new Event(CHOICE_EVENT));
  } catch {
    // ignorer
  }
}

export function onForYouChoice(listener: () => void): () => void {
  window.addEventListener(CHOICE_EVENT, listener);
  return () => window.removeEventListener(CHOICE_EVENT, listener);
}
const MAX_VIEWED = 50;
const CLICK_DELTA = 0.5;
const SAVE_DELTA = 1;

// Det et produktkort vet om produktet (resten av feltene er valgfrie).
type AnyProduct = Partial<TasteProduct> & { id: string; title: string; price: number; currency: string };

function asTaste(p: AnyProduct): TasteProduct {
  return {
    ...p,
    category: p.category || "",
    vendor: p.vendor || "",
    tags: p.tags || [],
    image: p.image || "",
    url: p.url || "",
  } as TasteProduct;
}

// Omtrentlig pris i kroner (nok til prisnivå).
function amountOf(p: AnyProduct): number {
  return p.localPrices?.NOK ?? p.price;
}

function readViewed(): string[] {
  try {
    const data = JSON.parse(localStorage.getItem(VIEWED_KEY) || "[]");
    return Array.isArray(data) ? data.filter((id) => typeof id === "string") : [];
  } catch {
    return [];
  }
}

// Kalles når noen trykker på et produkt (click) eller lagrer det med hjertet (save).
export function recordInterest(p: AnyProduct, kind: "click" | "save") {
  if (forYouChoice() !== "on") return;
  try {
    const taste = loadTaste();
    const delta = kind === "save" ? SAVE_DELTA : CLICK_DELTA;
    const weights = { ...taste.weights };
    for (const f of productFeatures(asTaste(p), amountOf(p))) {
      weights[f] = Math.round(((weights[f] || 0) + delta) * 100) / 100;
    }
    saveTaste({ ...taste, weights });
    const viewed = [p.id, ...readViewed().filter((id) => id !== p.id)].slice(0, MAX_VIEWED);
    localStorage.setItem(VIEWED_KEY, JSON.stringify(viewed));
  } catch {
    // Anbefalinger skal aldri stoppe brukeren.
  }
}

// Produktene som passer best med smaken. Tom liste hvis vi ikke vet noe ennå.
// Produkter man nettopp har sett på kommer bak lignende produkter man ikke har sett.
export function recommend<T extends AnyProduct>(catalog: T[], limit: number): T[] {
  if (forYouChoice() !== "on") return [];
  const { weights } = loadTaste();
  if (Object.keys(weights).length === 0) return [];
  const viewed = new Set(readViewed());
  return catalog
    .map((p) => ({ p, score: scoreFeatures(productFeatures(asTaste(p), amountOf(p)), weights) - (viewed.has(p.id) ? 1 : 0) }))
    .filter((r) => r.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((r) => r.p);
}
