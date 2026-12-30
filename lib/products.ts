// Henter produktene fra alle tilkoblede butikker, Shopify og WooCommerce (kun server).
import { unstable_cache } from "next/cache";
import { supabase } from "@/lib/supabase";
import { detectStyles } from "@/lib/styles";
import { compareAt } from "@/lib/categories";
import { detectDrop } from "@/lib/drop-detect";
import { sendDueDropAlerts, syncAutoDrops } from "@/lib/drops";
import { ShopifyError, shopifyGraphQL } from "@/lib/shopify";
import { fetchWooProducts, isShopifyDomain } from "@/lib/woocommerce";
import { fetchWixProducts, isWixStore } from "@/lib/wix";
import { fetchFeedProducts, isFeedStore } from "@/lib/feed";
import { isBoostActive } from "@/lib/boost";
import { fetchSiteProducts, isSiteStore } from "@/lib/site-products";
import { ensureWebhooks } from "@/lib/shopify-webhooks";
import { getStoreToken } from "@/lib/shopify-token";
import { isBlockedStore } from "@/lib/store-visibility";
import { publicStoreName } from "@/lib/store-names";

type Store = {
  store_domain: string;
  client_id: string;
  client_secret: string;
  display_name: string | null;
  refresh_token?: string | null;
  token_expires_at?: string | null;
  boosted_until?: string | null;
  approved?: boolean | null;
};

type ProductNode = {
  legacyResourceId: string;
  title: string;
  productType: string;
  vendor: string;
  tags: string[];
  handle: string;
  description: string;
  createdAt: string;
  featuredMedia: { preview?: { image?: { url: string } | null } | null } | null;
  options: { name: string; values: string[] }[];
  variants: { nodes: ({ price: string; compareAtPrice?: string | null } & { [country: `local_${string}`]: LocalPricing | null | undefined })[] };
  stock?: { nodes: { availableForSale: boolean }[] };
};

type Money = { amount: string; currencyCode: string };
type LocalPricing = { price: Money; compareAtPrice?: Money | null };

type ProductsPage = {
  shop: { currencyCode: string };
  products: { pageInfo: { hasNextPage: boolean; endCursor: string | null }; nodes: ProductNode[] };
};

const PAGE_SIZE = 50;
const MAX_PAGES = 40; // inntil 2000 produkter per butikk
const CACHE_SECONDS = 600; // produktene hentes på nytt fra Shopify hvert 10. minutt

// Prisene butikken selv viser kunder i disse landene (Shopify Markets), så Scavenger
// viser samme pris som butikken i stedet for å regne om med dagens kurs.
const PRICE_COUNTRIES = ["NO", "SE", "DK", "DE", "US", "GB"];

// Bare aktive, publiserte produkter (ikke utkast eller arkiverte).
// withStock: henter også om produktet kan kjøpes, så utsolgte produkter skjules.
// Hvis butikken ikke gir oss det feltet, prøver vi uten (se fetchProductsForStore).
const productsQuery = (withStock: boolean) => `
  query Products($first: Int!, $after: String) {
    shop { currencyCode }
    products(first: $first, after: $after, query: "status:active AND published_status:published") {
      pageInfo { hasNextPage endCursor }
      nodes {
        legacyResourceId
        title
        productType
        vendor
        tags
        handle
        description(truncateAt: 500)
        createdAt
        featuredMedia { preview { image { url } } }
        options { name values }
        variants(first: 1) {
          nodes {
            price
            compareAtPrice
            ${PRICE_COUNTRIES.map((c) => `local_${c}: contextualPricing(context: { country: ${c} }) { price { amount currencyCode } compareAtPrice { amount currencyCode } }`).join("\n            ")}
          }
        }
        ${withStock ? "stock: variants(first: 50) { nodes { availableForSale } }" : ""}
      }
    }
  }
`;


// Reserve: det gamle REST-API-et, brukt bare hvis GraphQL-spørringen feiler
// (f.eks. hvis Shopify endrer et felt). Kan fjernes når GraphQL har virket en stund.
type RestProduct = {
  id: number;
  title: string;
  product_type: string;
  vendor: string;
  tags: string;
  handle: string;
  body_html: string | null;
  created_at: string;
  images: { src: string }[];
  variants: { title: string; price: string; compare_at_price?: string | null }[];
};

async function fetchViaRest(store: Store): Promise<{ nodes: ProductNode[]; currency: string }> {
  const token = await getStoreToken(store);
  const headers = { "X-Shopify-Access-Token": token };
  const shopRes = await fetch(`https://${store.store_domain}/admin/api/2025-01/shop.json`, { headers, cache: "no-store" });
  const currency = shopRes.ok ? (await shopRes.json()).shop?.currency || "USD" : "USD";
  const nodes: ProductNode[] = [];
  let url: string | null =
    `https://${store.store_domain}/admin/api/2025-01/products.json?limit=250&status=active&published_status=published` +
    `&fields=id,title,product_type,vendor,tags,handle,body_html,images,variants,created_at`;
  for (let page = 0; url && page < 8; page++) {
    const res: Response = await fetch(url, { headers, cache: "no-store" });
    if (!res.ok) throw new ShopifyError(res.status, `Shopify ${store.store_domain} svarte ${res.status}`);
    const data = await res.json();
    for (const p of (data.products as RestProduct[]) || []) {
      nodes.push({
        legacyResourceId: String(p.id),
        title: p.title,
        productType: p.product_type,
        vendor: p.vendor,
        tags: p.tags ? p.tags.split(",").map((t) => t.trim()) : [],
        handle: p.handle,
        description: (p.body_html || "").replace(/<[^>]*>/g, " ").replace(/&[a-z#0-9]+;/gi, " ").replace(/\s+/g, " ").trim().slice(0, 500),
        createdAt: p.created_at,
        featuredMedia: p.images[0] ? { preview: { image: { url: p.images[0].src } } } : null,
        options: [{ name: "Variant", values: p.variants.map((v) => v.title) }],
        variants: { nodes: p.variants.slice(0, 1).map((v) => ({ price: v.price, compareAtPrice: v.compare_at_price })) },
      });
    }
    url = res.headers.get("link")?.match(/<([^>]+)>;\s*rel="next"/)?.[1] ?? null;
  }
  return { nodes, currency };
}

// { NOK: 381, SEK: 399, ... } fra butikkens egne priser per land.
// compareAt = true gir førprisene (før rabatt) i stedet, bare der de er høyere enn prisen.
function localPrices(variant: ProductNode["variants"]["nodes"][number] | undefined, compareAt = false): Record<string, number> | undefined {
  if (!variant) return undefined;
  const prices: Record<string, number> = {};
  for (const country of PRICE_COUNTRIES) {
    const local = variant[`local_${country}`];
    if (!local) continue;
    const price = parseFloat(local.price.amount);
    const money = compareAt ? local.compareAtPrice : local.price;
    const amount = parseFloat(money?.amount ?? "");
    if (!money || !isFinite(amount)) continue;
    if (compareAt && !(amount > price)) continue;
    prices[money.currencyCode] = amount;
  }
  return Object.keys(prices).length ? prices : undefined;
}


// failed = true hvis Shopify ikke svarte ordentlig, så et tomt/halvt svar ikke mellomlagres.
async function fetchProductsForStore(store: Store) {
  if (isWixStore(store.client_id)) return fetchWixProducts(store);
  if (isFeedStore(store.client_id)) return fetchFeedProducts(store);
  if (isSiteStore(store.client_id)) return fetchSiteProducts(store);
  if (!isShopifyDomain(store.store_domain)) return fetchWooProducts(store);
  if (!store.client_secret) return { products: [], failed: false };
  const token = await getStoreToken(store);
  await ensureWebhooks(store.store_domain, token);

  const nodes: ProductNode[] = [];
  let currency = "USD";
  let failed = false;
  try {
    let after: string | null = null;
    let withStock = true;
    for (let page = 0; page < MAX_PAGES; page++) {
      let data: ProductsPage;
      try {
        data = await shopifyGraphQL<ProductsPage>(store.store_domain, token, productsQuery(withStock), { first: PAGE_SIZE, after });
      } catch (err) {
        if (!withStock) throw err;
        // Lager-feltet kan mangle tilgang hos enkelte butikker: prøv samme side uten.
        console.error(`Lagerstatus feilet for ${store.store_domain}, henter uten:`, err);
        withStock = false;
        data = await shopifyGraphQL<ProductsPage>(store.store_domain, token, productsQuery(false), { first: PAGE_SIZE, after });
      }
      currency = data.shop.currencyCode || currency;
      nodes.push(...data.products.nodes);
      if (!data.products.pageInfo.hasNextPage) break;
      after = data.products.pageInfo.endCursor;
    }
  } catch (graphqlErr) {
    console.error(`GraphQL feilet for ${store.store_domain}, prøver REST:`, graphqlErr);
    try {
      const rest = await fetchViaRest(store);
      nodes.length = 0;
      nodes.push(...rest.nodes);
      currency = rest.currency;
    } catch (err) {
      console.error(`Kunne ikke hente produkter fra ${store.store_domain}:`, err);
      // Midlertidige feil (for mange kall, Shopify nede, nettverk) skal ikke mellomlagres.
      // En butikk som har koblet fra appen (401/403) skal ikke stoppe mellomlagringen for alle.
      const status = err instanceof ShopifyError ? err.status : 0;
      failed = status !== 401 && status !== 403 && status !== 404;
    }
  }

  // available = noen varianter kan kjøpes. Uten lagerdata (stock mangler) er den ukjent.
  // Utsolgte produkter fjernes i loadAllProducts, med mindre de er en kommende drop.
  const products = nodes.map((p) => {
    const description = p.description || "";
    const price = parseFloat(p.variants.nodes[0]?.price ?? "0");
    return {
      id: `${store.store_domain}-${p.legacyResourceId}`,
      title: p.title,
      price,
      compareAtPrice: compareAt(price, p.variants.nodes[0]?.compareAtPrice),
      localPrices: localPrices(p.variants.nodes[0]),
      localCompareAt: localPrices(p.variants.nodes[0], true),
      available: p.stock ? p.stock.nodes.some((v) => v.availableForSale) : undefined,
      description,
      currency,
      category: p.productType,
      vendor: publicStoreName(store.display_name) || p.vendor,
      tags: p.tags,
      image: p.featuredMedia?.preview?.image?.url ?? "",
      sizes: p.options.flatMap((o) => o.values),
      url: `https://${store.store_domain}/products/${p.handle}`,
      storeDomain: store.store_domain,
      shopifyProductId: p.legacyResourceId,
      createdAt: p.createdAt,
      styles: detectStyles([p.title, p.productType, p.vendor, p.tags.join(" "), description].join(" "), `${p.title} ${p.productType}`),
    };
  });
  return { products, failed };
}

type ManualProduct = { id: number; store_domain: string; title: string; price: number; currency: string; image_url: string | null; url: string; category: string | null; created_at: string };

// Produkter butikkene har lagt inn selv (supabase/egne-produkter.sql). Tom liste før tabellen finnes.
async function loadManualProducts(storeNames: Map<string, string | null>) {
  const { data, error } = await supabase.from("manual_products").select("*").limit(10000);
  if (error) return [];
  return ((data || []) as ManualProduct[])
    .filter((p) => storeNames.has(p.store_domain))
    .map((p) => ({
      id: `${p.store_domain}-m${p.id}`,
      title: p.title,
      price: Number(p.price) || 0,
      currency: p.currency || "NOK",
      category: p.category || "",
      vendor: publicStoreName(storeNames.get(p.store_domain)) || p.store_domain,
      tags: [] as string[],
      image: p.image_url || "",
      sizes: [] as string[],
      url: p.url,
      storeDomain: p.store_domain,
      shopifyProductId: `m${p.id}`,
      createdAt: p.created_at,
      styles: detectStyles([p.title, p.category || ""].join(" "), `${p.title} ${p.category || ""}`),
    }));
}

// Butikker Scavenger anbefaler (merket «Anbefalt» i hjørnet av produktbildet). Del av avtaler.
const RECOMMENDED_STORES = ["wf8ihq-tx.myshopify.com"]; // Skarvet

async function loadAllProducts() {
  const { data: stores, error } = await supabase.from("stores").select("*").or("hidden.is.null,hidden.eq.false");
  // Nye butikker vises først når de er godkjent (supabase/godkjenning.sql). Før kolonnen finnes vises alle.
  const list = ((stores || []) as Store[]).filter((s) => s.approved !== false && !isBlockedStore(s.store_domain));
  const [results, manual] = await Promise.all([
    Promise.all(list.map(fetchProductsForStore)),
    loadManualProducts(new Map(list.map((s) => [s.store_domain, s.display_name]))),
  ]);
  // Scavenger Boost: produktene merkes, så søk og forside kan vise dem først (med «Fremhevet»).
  const boosted = new Set(list.filter((s) => isBoostActive(s.boosted_until)).map((s) => s.store_domain));
  const products = [...results.flatMap((r) => r.products), ...manual]
    .map((raw) => {
      // Drops finnes automatisk i produktdataene. Utsolgte produkter skjules, men ikke kommende drops.
      const { available, description, ...p } = raw as typeof raw & { available?: boolean; description?: string };
      const drop = detectDrop({ title: p.title, tags: p.tags, category: p.category, description, available });
      if (available === false && !drop?.comingSoon) return null;
      return {
        ...p,
        ...(drop && { drop }),
        ...(p.storeDomain && boosted.has(p.storeDomain) && { boosted: true }),
        ...(p.storeDomain && RECOMMENDED_STORES.includes(p.storeDomain) && { recommended: true }),
      };
    })
    .filter((p): p is NonNullable<typeof p> => p !== null);
  const failed = !!error || results.some((r) => r.failed);
  // Hold de automatiske dropsene i databasen i takt med produktene (bare når alle butikkene svarte).
  if (!failed) {
    await syncAutoDrops(products).catch((err) => console.error("Synk av drops feilet:", err));
    await sendDueDropAlerts().catch((err) => console.error("Drop-varsler feilet:", err));
  }
  return { products, failed };
}

// Alle produkter fra alle butikker, mellomlagret så søket går raskt.
// Tømmes når en butikk kobles til eller fra (revalidateTag("products")).
// Feiler en butikk, kastes en feil så resultatet ikke huskes i 10 minutter.
const getCachedProducts = unstable_cache(
  async () => {
    const result = await loadAllProducts();
    if (result.failed) throw new Error("Klarte ikke å hente alle produktene fra Shopify");
    return result.products;
  },
  ["all-products-v16"],
  { revalidate: CACHE_SECONDS, tags: ["products"] }
);

export async function getAllProducts() {
  try {
    return await getCachedProducts();
  } catch {
    // Vis det vi får tak i nå, uten å mellomlagre det.
    return (await loadAllProducts()).products;
  }
}
