// Butikker som aldri vises på Scavenger (produkter, annonser, drops og butikksider), uansett databasen.
// Legg til et myshopify-domene her for å skjule en butikk automatisk.
export const BLOCKED_STORES = new Set<string>(["gej0dy-mv.myshopify.com"]); // NYX Essentials

export function isBlockedStore(domain: string): boolean {
  return BLOCKED_STORES.has(domain);
}
