import { NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";
import { getAllProducts } from "@/lib/products";

// Testbutikken «scavenger test» er midlertidig skjult (skrur seg på igjen av seg selv).
const TEMP_HIDDEN = { domains: ["zvaxfk-fu.myshopify.com"], until: "2026-12-14T21:18:00Z" };

export async function GET() {
  const [products, { data: hidden }] = await Promise.all([
    getAllProducts(),
    // Skjulte produkter sjekkes hver gang, så «Skjul» virker med en gang.
    supabase.from("hidden_products").select("store_domain, product_id"),
  ]);

  if (products.length === 0) {
    return NextResponse.json({ error: "Ingen butikker registrert ennå.", products: [] }, { status: 200 });
  }

  const hiddenSet = new Set((hidden || []).map((h) => `${h.store_domain}-${h.product_id}`));
  const tempHidden = Date.now() < Date.parse(TEMP_HIDDEN.until) ? TEMP_HIDDEN.domains : [];
  return NextResponse.json({
    products: products.filter((p) => !hiddenSet.has(`${p.storeDomain}-${p.shopifyProductId}`) && !tempHidden.includes(p.storeDomain || "")),
  });
}
