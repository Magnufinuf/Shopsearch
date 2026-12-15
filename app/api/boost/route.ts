import { NextResponse } from "next/server";
import { revalidateTag } from "next/cache";
import { supabase } from "@/lib/supabase";
import { getSessionShop, notLoggedIn } from "@/lib/session";
import { APP_URL } from "@/lib/app-url";
import { BOOST_PRICE_ORE, isBoostActive, stripe, syncBoost } from "@/lib/boost";

type StoreBoost = { boost_subscription_id: string | null; boosted_until: string | null };

async function loadBoost(shop: string): Promise<StoreBoost | null> {
  const { data, error } = await supabase.from("stores").select("boost_subscription_id, boosted_until").eq("store_domain", shop).maybeSingle();
  // Før supabase/boost.sql er kjørt finnes ikke kolonnene.
  if (error) return null;
  return (data as StoreBoost) || { boost_subscription_id: null, boosted_until: null };
}

// Status for admin-siden.
// Boost selges ikke ennå (betaling settes opp når Stripe er klart). Gratis Boost fra avtaler virker som før.
const FOR_SALE = false;

export async function GET() {
  const shop = await getSessionShop();
  if (!shop) return notLoggedIn();
  const boost = await loadBoost(shop);
  if (!boost) return NextResponse.json({ supported: false, active: false, until: null, canceling: false });
  let canceling = false;
  if (boost.boost_subscription_id) {
    try {
      canceling = !!(await stripe<{ cancel_at_period_end?: boolean }>(`subscriptions/${boost.boost_subscription_id}`)).cancel_at_period_end;
    } catch {
      // Statusen vises uansett; avbestilling kan prøves igjen.
    }
  }
  // Uten Stripe-abonnement er Boost gitt gratis (f.eks. som del av en avtale).
  return NextResponse.json({ supported: true, active: isBoostActive(boost.boosted_until), until: boost.boosted_until, canceling, free: !boost.boost_subscription_id, forSale: FOR_SALE });
}

export async function POST(request: Request) {
  const shop = await getSessionShop();
  if (!shop) return notLoggedIn();
  const { action, sessionId } = await request.json().catch(() => ({}));
  const boost = await loadBoost(shop);
  if (!boost) return NextResponse.json({ error: "Boost er ikke klart ennå." }, { status: 503 });

  try {
    if (action === "start") {
      if (!FOR_SALE) return NextResponse.json({ error: "Boost er ikke tilgjengelig ennå." }, { status: 403 });
      if (isBoostActive(boost.boosted_until) && boost.boost_subscription_id) {
        return NextResponse.json({ error: "Dere har allerede Boost." }, { status: 400 });
      }
      const params = new URLSearchParams({
        mode: "subscription",
        "line_items[0][quantity]": "1",
        "line_items[0][price_data][currency]": "nok",
        "line_items[0][price_data][unit_amount]": String(BOOST_PRICE_ORE),
        "line_items[0][price_data][recurring][interval]": "month",
        "line_items[0][price_data][product_data][name]": "Scavenger Boost",
        client_reference_id: shop,
        "metadata[kind]": "boost",
        "subscription_data[metadata][kind]": "boost",
        "subscription_data[metadata][store]": shop,
        success_url: `${APP_URL}/admin?boost_session={CHECKOUT_SESSION_ID}`,
        cancel_url: `${APP_URL}/admin`,
      });
      const session = await stripe<{ url: string }>("checkout/sessions", { method: "POST", body: params });
      return NextResponse.json({ url: session.url });
    }

    if (action === "confirm") {
      if (typeof sessionId !== "string" || !/^cs_[A-Za-z0-9_]+$/.test(sessionId)) {
        return NextResponse.json({ error: "Ugyldig betaling." }, { status: 400 });
      }
      const session = await stripe<{ client_reference_id: string | null; metadata?: Record<string, string>; subscription: string | null; status: string }>(
        `checkout/sessions/${sessionId}`
      );
      if (session.client_reference_id !== shop || session.metadata?.kind !== "boost" || !session.subscription || session.status !== "complete") {
        return NextResponse.json({ error: "Betalingen er ikke bekreftet." }, { status: 400 });
      }
      const result = await syncBoost(shop, session.subscription);
      revalidateTag("products", { expire: 0 });
      return NextResponse.json(result);
    }

    if (action === "cancel") {
      if (!boost.boost_subscription_id) return NextResponse.json({ error: "Dere har ikke Boost." }, { status: 400 });
      await stripe(`subscriptions/${boost.boost_subscription_id}`, { method: "POST", body: new URLSearchParams({ cancel_at_period_end: "true" }) });
      return NextResponse.json({ canceling: true, until: boost.boosted_until });
    }
  } catch (error) {
    console.error("Boost feilet:", error instanceof Error ? error.message : error);
    return NextResponse.json({ error: "Noe gikk galt med betalingen. Prøv igjen." }, { status: 502 });
  }
  return NextResponse.json({ error: "Ukjent handling." }, { status: 400 });
}
