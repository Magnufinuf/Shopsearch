import { NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";
import { getAllProducts } from "@/lib/products";
import { detectGender } from "@/lib/categories";
import { fallbackStoreName, getStoreProfiles } from "@/lib/store-names";
import { isBlockedStore } from "@/lib/store-visibility";

export async function GET() {
  const { data, error } = await supabase
    .from("adverts")
    .select("*")
    .order("created_at", { ascending: false });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  // Annonser fra butikker som er avinstallert, skjult eller ikke godkjent vises ikke.
  const domains = Array.from(new Set((data || []).map((a) => a.store_domain).filter(Boolean)));
  const { data: storeRows } = domains.length
    ? await supabase.from("stores").select("store_domain, hidden, approved").in("store_domain", domains)
    : { data: [] as { store_domain: string; hidden: boolean | null; approved: boolean | null }[] };
  const visibleDomains = new Set(
    (storeRows || [])
      .filter((s) => s.hidden !== true && s.approved !== false && !isBlockedStore(s.store_domain))
      .map((s) => s.store_domain)
  );
  const visibleAdverts = (data || []).filter((a) => visibleDomains.has(a.store_domain));

  // Antall kommentarer per annonse. Feiler stille (f.eks. før tabellen finnes), så feeden alltid virker.
  const counts = new Map<string, number>();
  const { data: comments } = await supabase.from("advert_comments").select("advert_id");
  for (const c of comments || []) {
    const key = String(c.advert_id);
    counts.set(key, (counts.get(key) || 0) + 1);
  }

  // Produktannonser får pris, stil og kjønn fra produktet, så de kan filtreres.
  const hasProducts = visibleAdverts.some((a) => a.product_url);
  const products = hasProducts ? await getAllProducts().catch(() => []) : [];
  const byUrl = new Map(products.map((p) => [p.url, p]));
  const profiles = await getStoreProfiles(visibleAdverts.map((a) => a.store_domain));

  return NextResponse.json({
    adverts: visibleAdverts.map((a) => {
      const product = a.product_url ? byUrl.get(a.product_url) : undefined;
      return {
        ...a,
        comment_count: counts.get(String(a.id)) || 0,
        store_name: profiles.get(a.store_domain)?.name || fallbackStoreName(a.store_domain),
        store_logo: profiles.get(a.store_domain)?.logo || null,
        ...(product
          ? {
              product_price: product.price,
              product_currency: product.currency,
              styles: product.styles || [],
              gender: detectGender(product),
            }
          : {}),
      };
    }),
  });
}
