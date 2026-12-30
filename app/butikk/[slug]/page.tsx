import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { supabase } from "@/lib/supabase";
import { fallbackStoreName, publicStoreName } from "@/lib/store-names";
import { domainFromSlug, storePath } from "@/lib/store-slug";
import { isBlockedStore } from "@/lib/store-visibility";
import StorePage, { StoreAdvert } from "./StorePage";

type Props = { params: Promise<{ slug: string }> };

// Bare godkjente butikker får en hjemmeside. select("*") så det virker selv om en kolonne mangler.
async function loadStore(slug: string) {
  const domain = domainFromSlug(slug);
  const { data } = await supabase.from("stores").select("*").eq("store_domain", domain).maybeSingle();
  if (!data || data.approved === false || data.hidden === true || isBlockedStore(domain)) return null;
  const name = publicStoreName(data.display_name) || fallbackStoreName(domain);
  return { domain, name, logo: (data.logo_url as string | null) || null };
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const store = await loadStore((await params).slug);
  if (!store) return { title: "Scavenger" };
  const description = `Se alle produktene og annonsene fra ${store.name} på Scavenger.`;
  return {
    title: `${store.name} – Scavenger`,
    description,
    alternates: { canonical: storePath(store.domain) },
    openGraph: { title: store.name, description, images: store.logo ? [store.logo] : ["/logo.png"] },
  };
}

export default async function ButikkPage({ params }: Props) {
  const store = await loadStore((await params).slug);
  if (!store) notFound();
  const { data: adverts } = await supabase
    .from("adverts")
    .select("id, caption, media_url, media_type")
    .eq("store_domain", store.domain)
    .order("created_at", { ascending: false })
    .limit(30);
  return <StorePage store={store} adverts={(adverts || []) as StoreAdvert[]} />;
}
