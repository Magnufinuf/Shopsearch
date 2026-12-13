import { allApps } from "@/lib/shopify-apps";
import { NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";
import { getSessionShop } from "@/lib/session";
import { getFreePeriod, isFoundingStore } from "@/lib/pricing";

// Hvem er logget inn, og hvilken plan har de?
export async function GET() {
  const shop = await getSessionShop();
  const freePeriod = getFreePeriod();
  const shopifyEnabled = allApps().length > 0;

  if (!shop) {
    return NextResponse.json({ loggedIn: false, shop: null, displayName: null, subscribed: false, shopifyEnabled, ...freePeriod });
  }

  const { data } = await supabase
    .from("stores")
    .select("*")
    .eq("store_domain", shop)
    .maybeSingle();

  // Butikken kan ha blitt koblet fra etter at cookien ble laget.
  if (!data) {
    return NextResponse.json({ loggedIn: false, shop: null, displayName: null, subscribed: false, shopifyEnabled, ...freePeriod });
  }

  return NextResponse.json({
    loggedIn: true,
    shop,
    platform: shop.endsWith(".myshopify.com") ? "shopify" : String(data.client_id || "").startsWith("wix:") ? "wix" : /^(feed|site):/.test(String(data.client_id || "")) ? "feed" : "woocommerce",
    displayName: data.display_name || null,
    subscribed: !!data.subscribed,
    // false = venter på godkjenning (supabase/godkjenning.sql). Mangler kolonnen, regnes butikken som godkjent.
    approved: data.approved !== false,
    logoUrl: data.logo_url || null,
    // false før logo-kolonnen finnes; da kreves ikke logo.
    logoSupported: "logo_url" in data,
    // Kontakt-e-post kreves (varsler om pris og faktura). false før kolonnen finnes.
    contactEmail: data.contact_email || null,
    contactEmailSupported: "contact_email" in data,
    shopifyEnabled,
    ...freePeriod,
    // De 5 første butikkene fra 28.11.2026 er gratis for alltid.
    ...((await isFoundingStore(shop)) ? { free: true, freeUntil: null, freeForever: true } : {}),
  });
}
