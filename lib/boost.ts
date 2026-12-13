// Scavenger Boost (kun server): 149 kr/mnd gjennom Stripe. Butikker med aktiv Boost
// vises øverst i søk, kategorier og på forsiden, merket «Fremhevet» (markedsføringsloven).
import { supabase } from "./supabase";

export const BOOST_PRICE_ORE = 14900;

type StripeSubscription = {
  id: string;
  status: string;
  cancel_at_period_end?: boolean;
  current_period_end?: number;
  items?: { data?: { current_period_end?: number }[] };
};

export async function stripe<T>(path: string, init: { method?: string; body?: URLSearchParams } = {}): Promise<T> {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) throw new Error("Mangler STRIPE_SECRET_KEY");
  const res = await fetch(`https://api.stripe.com/v1/${path}`, {
    method: init.method || "GET",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/x-www-form-urlencoded" },
    body: init.body?.toString(),
    cache: "no-store",
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error?.message || `Stripe svarte ${res.status}`);
  return data as T;
}

export function isBoostActive(boostedUntil: string | null | undefined, now = Date.now()): boolean {
  return !!boostedUntil && new Date(boostedUntil).getTime() > now;
}

// Slutten på perioden som er betalt (feltet ligger på abonnementet i eldre Stripe-versjoner, på linjen i nyere).
function periodEnd(sub: StripeSubscription): number | null {
  return sub.current_period_end ?? sub.items?.data?.[0]?.current_period_end ?? null;
}

// Henter abonnementet fra Stripe og lagrer hvor lenge Boost gjelder. Kalles ved kjøp og daglig (cron).
export async function syncBoost(domain: string, subscriptionId: string): Promise<{ active: boolean; until: string | null; canceling: boolean }> {
  const sub = await stripe<StripeSubscription>(`subscriptions/${subscriptionId}`);
  const paid = ["active", "trialing"].includes(sub.status);
  const end = periodEnd(sub);
  // Én dag ekstra, så Boost ikke slås av noen timer før Stripe har trukket neste måned.
  const until = paid && end ? new Date((end + 86400) * 1000).toISOString() : null;
  const update: Record<string, string | null> = { boost_subscription_id: ["canceled", "incomplete_expired"].includes(sub.status) ? null : sub.id };
  if (until) update.boosted_until = until;
  const { error } = await supabase.from("stores").update(update).eq("store_domain", domain);
  if (error) throw new Error(error.message);
  return { active: !!until, until, canceling: !!sub.cancel_at_period_end };
}

// Daglig (fra /api/cron/billing): oppdaterer alle Boost-abonnementer, så forlengelser og avbestillinger slår inn.
export async function syncAllBoosts(): Promise<number> {
  if (!process.env.STRIPE_SECRET_KEY) return 0;
  const { data, error } = await supabase.from("stores").select("store_domain, boost_subscription_id").not("boost_subscription_id", "is", null);
  if (error || !data) return 0;
  let synced = 0;
  for (const s of data as { store_domain: string; boost_subscription_id: string }[]) {
    try {
      await syncBoost(s.store_domain, s.boost_subscription_id);
      synced++;
    } catch (err) {
      console.error(`Boost-sjekk feilet for ${s.store_domain}:`, err instanceof Error ? err.message : err);
    }
  }
  return synced;
}
