// Anonym søkelogg (kun i nettleseren): sender søketeksten og antall treff, uten bruker eller konto.
// Brukes til søkestatistikken (populære søk og søk uten treff).
export type SearchVia = "smart" | "ai" | "naermeste" | "bilde" | "kategori";

export function logSearch(query: string, results: number, via: SearchVia, lang = "no"): void {
  try {
    fetch("/api/search-log", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ query, results, via, lang }),
      keepalive: true,
    }).catch(() => {});
  } catch {
    // Loggen skal aldri ødelegge søket.
  }
}
