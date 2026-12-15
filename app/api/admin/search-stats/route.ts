import { NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";
import { isAdminPassword } from "@/lib/session";

// Søkestatistikk for Magnus (samme passord som innboksen).
export async function POST(request: Request) {
  const { password, days: rawDays } = await request.json().catch(() => ({}));
  if (!isAdminPassword(password)) return NextResponse.json({ error: "Feil passord" }, { status: 401 });

  const days = [7, 30, 90].includes(Number(rawDays)) ? Number(rawDays) : 30;
  const since = new Date(Date.now() - days * 86400_000).toISOString();
  const rows: { query: string; results: number; via: string; created_at: string }[] = [];
  for (let from = 0; from < 50000; from += 1000) {
    const { data, error } = await supabase
      .from("search_log")
      .select("query, results, via, created_at")
      .gte("created_at", since)
      .order("created_at", { ascending: false })
      .range(from, from + 999);
    if (error) {
      if (/does not exist|schema cache/i.test(error.message)) return NextResponse.json({ ready: false });
      return NextResponse.json({ error: error.message }, { status: 500 });
    }
    rows.push(...(data || []));
    if (!data || data.length < 1000) break;
  }

  // Søk per dag (norsk tid), eldste først.
  const dayKey = (d: Date) => d.toLocaleDateString("sv-SE", { timeZone: "Europe/Oslo" });
  const daily = Array.from({ length: Math.min(days, 30) }, (_, i) => ({
    date: dayKey(new Date(Date.now() - (Math.min(days, 30) - 1 - i) * 86400_000)),
    searches: 0,
  }));
  const dayIndex = new Map(daily.map((d, i) => [d.date, i]));

  const byQuery = new Map<string, { query: string; count: number; zero: number; results: number; last: string }>();
  for (const r of rows) {
    const i = dayIndex.get(dayKey(new Date(r.created_at)));
    if (i !== undefined) daily[i].searches++;
    const q = byQuery.get(r.query) || { query: r.query, count: 0, zero: 0, results: 0, last: r.created_at };
    q.count++;
    if (r.results === 0) q.zero++;
    q.results = Math.max(q.results, r.results);
    if (r.created_at > q.last) q.last = r.created_at;
    byQuery.set(r.query, q);
  }
  const all = Array.from(byQuery.values());
  const top = [...all].sort((a, b) => b.count - a.count).slice(0, 30);
  const noResults = all.filter((q) => q.zero > 0 && q.results === 0).sort((a, b) => b.count - a.count).slice(0, 30);
  const recent = rows.slice(0, 40).map((r) => ({ query: r.query, results: r.results, via: r.via, at: r.created_at }));

  return NextResponse.json({
    ready: true,
    days,
    total: rows.length,
    unique: all.length,
    zeroShare: rows.length ? Math.round((rows.filter((r) => r.results === 0).length / rows.length) * 100) : 0,
    aiShare: rows.length ? Math.round((rows.filter((r) => r.via === "ai").length / rows.length) * 100) : 0,
    daily,
    top,
    noResults,
    recent,
  });
}
