import { BLOCKED_STORES, isBlockedStore } from "./store-visibility";

// Gratisperiode: alle butikker er gratis frem til lansering + 3 måneder.
// Lanseringsdatoen settes som miljøvariabel LAUNCH_DATE i Vercel (f.eks. "2026-11-01").
// Er den ikke satt, regnes nettsiden som ikke lansert ennå, og alt er gratis.

const FREE_MONTHS = 3;
// Alle er uansett gratis til og med 14. april 2027 (betaling starter 15. april).
const FREE_AT_LEAST_UNTIL = new Date("2027-04-15T00:00:00+02:00");

export type FreePeriod = {
  free: boolean;
  freeUntil: string | null; // ISO-dato, null hvis lanseringsdato ikke er satt
};

export function getFreePeriod(now: Date = new Date()): FreePeriod {
  const raw = process.env.LAUNCH_DATE?.trim();
  if (!raw) return now < FREE_AT_LEAST_UNTIL ? { free: true, freeUntil: FREE_AT_LEAST_UNTIL.toISOString() } : { free: true, freeUntil: null };

  const launch = new Date(raw);
  if (isNaN(launch.getTime())) {
    console.error(`Ugyldig LAUNCH_DATE: "${raw}" (bruk formatet ÅÅÅÅ-MM-DD)`);
    return { free: true, freeUntil: null };
  }

  let freeUntil = new Date(launch);
  freeUntil.setMonth(freeUntil.getMonth() + FREE_MONTHS);
  if (freeUntil < FREE_AT_LEAST_UNTIL) freeUntil = FREE_AT_LEAST_UNTIL;
  return { free: now < freeUntil, freeUntil: freeUntil.toISOString() };
}

// «Gratis for alltid»: de 5 første godkjente butikkene som kobler seg til fra og med 28. november 2026
// betaler aldri provisjon eller abonnement (løftet vi ga de første merkene).
export const FOUNDING_SINCE = "2026-11-28T00:00:00+01:00";
export const FOUNDING_SLOTS = 5;

// Domenene til butikkene som er gratis for alltid. null hvis databasen ikke svarer (kun server).
async function loadFoundingStores(): Promise<Set<string> | null> {
  const { supabase } = await import("./supabase");
  const { data, error } = await supabase
    .from("stores")
    .select("store_domain, created_at")
    .gte("created_at", new Date(FOUNDING_SINCE).toISOString())
    // Bare godkjente butikker som vises, tar en plass (en skjult, blokkert eller avvist butikk tar ingen).
    .eq("approved", true)
    .or("hidden.is.null,hidden.eq.false")
    .order("created_at", { ascending: true })
    .limit(FOUNDING_SLOTS + BLOCKED_STORES.size);
  if (error) {
    console.error("Kunne ikke hente gratis-for-alltid-butikker:", error.message);
    return null;
  }
  const domains = (data || []).map((s) => s.store_domain as string).filter((d) => !isBlockedStore(d));
  return new Set(domains.slice(0, FOUNDING_SLOTS));
}

export async function foundingStores(): Promise<Set<string>> {
  return (await loadFoundingStores()) || new Set();
}

// Ledige «gratis for alltid»-plasser. null = vet ikke (da lover vi ingenting).
export async function foundingSlotsLeft(): Promise<number | null> {
  const taken = await loadFoundingStores();
  return taken ? Math.max(0, FOUNDING_SLOTS - taken.size) : null;
}

export async function isFoundingStore(domain: string): Promise<boolean> {
  return (await foundingStores()).has(domain);
}
