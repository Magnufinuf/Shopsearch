import { NextRequest, NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";

// Tar imot ett søk (anonymt: ingen IP, bruker eller konto lagres) til søkestatistikken.
const VIA = ["smart", "ai", "naermeste", "bilde", "kategori"];
const BOT = /bot|crawler|spider|slurp|preview|headless|lighthouse/i;

// Enkel sperre mot spam: maks 30 søk i minuttet per IP (IP-en lagres ikke, bare holdes i minnet et minutt).
const recent = new Map<string, number[]>();
function rateLimited(ip: string): boolean {
  const now = Date.now();
  const hits = (recent.get(ip) || []).filter((t) => now - t < 60_000);
  hits.push(now);
  recent.set(ip, hits);
  if (recent.size > 5000) recent.clear();
  return hits.length > 30;
}

// Søk som kan inneholde personopplysninger (e-post, telefonnummer o.l.) lagres ikke.
function clean(raw: unknown): string | null {
  const q = String(raw || "").toLowerCase().replace(/\s+/g, " ").trim().slice(0, 100);
  if (q.length < 2) return null;
  if (/@|\d{6,}|https?:|www\./.test(q)) return null;
  return q;
}

export async function POST(request: NextRequest) {
  if (BOT.test(request.headers.get("user-agent") || "")) return new NextResponse(null, { status: 204 });
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0].trim() || "ukjent";
  if (rateLimited(ip)) return new NextResponse(null, { status: 204 });

  let body: { query?: unknown; results?: unknown; via?: unknown; lang?: unknown };
  try {
    body = await request.json();
  } catch {
    return new NextResponse(null, { status: 400 });
  }
  const via = VIA.includes(String(body.via)) ? String(body.via) : "smart";
  const query = via === "bilde" ? "(bildesøk)" : clean(body.query);
  if (!query) return new NextResponse(null, { status: 204 });
  const results = Math.max(0, Math.min(100000, Math.floor(Number(body.results) || 0)));
  const lang = String(body.lang || "no").slice(0, 5);

  // Finnes ikke tabellen ennå (SQL ikke kjørt), ignoreres feilen.
  const { error } = await supabase.from("search_log").insert({ query, results, via, lang });
  if (error && !/does not exist|schema cache/i.test(error.message)) console.error("Søkelogg feilet:", error.message);
  return new NextResponse(null, { status: 204 });
}
