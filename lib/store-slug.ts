// Adressen til en butikks hjemmeside på Scavenger: /butikk/<slug>.
// Shopify-butikker får slug uten ".myshopify.com", andre beholder domenet.
export function storeSlug(domain: string): string {
  return domain.replace(/\.myshopify\.com$/, "");
}

export function domainFromSlug(slug: string): string {
  const s = decodeURIComponent(slug).toLowerCase();
  return s.includes(".") ? s : `${s}.myshopify.com`;
}

export function storePath(domain: string): string {
  return `/butikk/${encodeURIComponent(storeSlug(domain))}`;
}
