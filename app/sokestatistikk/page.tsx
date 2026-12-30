"use client";

import { useState } from "react";

// Søkestatistikk for Magnus: hva folk søker etter, og hva de ikke finner.
// Samme passord som innboksen (ADMIN_PASSWORD i Vercel).

type QueryRow = { query: string; count: number; zero: number; results: number; last: string };
type Stats = {
  ready: boolean;
  days: number;
  total: number;
  unique: number;
  zeroShare: number;
  aiShare: number;
  daily: { date: string; searches: number }[];
  top: QueryRow[];
  noResults: QueryRow[];
  recent: { query: string; results: number; via: string; at: string }[];
};

const card: React.CSSProperties = { border: "1px solid var(--border)", borderRadius: 14, padding: 16 };
const heading: React.CSSProperties = { fontFamily: "var(--font-heading), sans-serif", fontWeight: 600 };
const VIA_LABEL: Record<string, string> = { smart: "smart", ai: "AI", naermeste: "nærmeste", bilde: "bilde", kategori: "kategori" };

function when(iso: string) {
  return new Date(iso).toLocaleString("nb-NO", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Oslo" });
}

function QueryLink({ q }: { q: string }) {
  if (q === "(bildesøk)") return <span>{q}</span>;
  return (
    <a href={`/?q=${encodeURIComponent(q)}`} target="_blank" rel="noopener" style={{ color: "var(--foreground)", textDecoration: "none", fontWeight: 500 }}>
      {q}
    </a>
  );
}

function Tile({ label, value }: { label: string; value: string }) {
  return (
    <div style={card}>
      <div style={{ fontSize: 13, opacity: 0.7 }}>{label}</div>
      <div style={{ fontSize: 28, fontWeight: 700, marginTop: 4 }}>{value}</div>
    </div>
  );
}

function Table({ rows, empty, extra }: { rows: QueryRow[]; empty: string; extra: (r: QueryRow) => string }) {
  if (!rows.length) return <p style={{ fontSize: 14, opacity: 0.7 }}>{empty}</p>;
  return (
    <ol style={{ margin: 0, paddingLeft: 22, fontSize: 14, lineHeight: 1.9 }}>
      {rows.map((r) => (
        <li key={r.query}>
          <QueryLink q={r.query} /> <span style={{ opacity: 0.6 }}>· {r.count} søk · {extra(r)}</span>
        </li>
      ))}
    </ol>
  );
}

export default function SokestatistikkPage() {
  const [password, setPassword] = useState("");
  const [stats, setStats] = useState<Stats | null>(null);
  const [days, setDays] = useState(30);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function load(d = days, pw = password) {
    setLoading(true);
    setError("");
    const res = await fetch("/api/admin/search-stats", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ password: pw, days: d }),
    });
    const data = await res.json().catch(() => ({}));
    setLoading(false);
    if (res.status === 401) return setError("Feil passord");
    if (!res.ok) return setError(data.error || "Noe gikk galt");
    setStats(data);
    setDays(d);
  }

  if (!stats) {
    return (
      <main style={{ padding: "48px 24px", maxWidth: 420, margin: "0 auto" }}>
        <h1 style={{ ...heading, fontSize: 26, marginBottom: 20 }}>Søkestatistikk</h1>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            load();
          }}
        >
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Passord (samme som innboksen)"
            style={{
              width: "100%",
              padding: "10px 14px",
              borderRadius: 10,
              border: "1px solid var(--border)",
              backgroundColor: "transparent",
              color: "var(--foreground)",
              fontSize: 14,
              marginBottom: 12,
              boxSizing: "border-box",
            }}
          />
          <button
            type="submit"
            disabled={loading}
            style={{ width: "100%", padding: "10px 0", borderRadius: 10, backgroundColor: "var(--primary)", color: "white", border: "none", fontWeight: 600, fontSize: 14, cursor: "pointer" }}
          >
            {loading ? "Sjekker..." : "Logg inn"}
          </button>
          {error && <p style={{ color: "#e05252", fontSize: 13, marginTop: 10 }}>{error}</p>}
        </form>
      </main>
    );
  }

  if (!stats.ready) {
    return (
      <main style={{ padding: "48px 24px", maxWidth: 560, margin: "0 auto" }}>
        <h1 style={{ ...heading, fontSize: 26, marginBottom: 12 }}>Søkestatistikk</h1>
        <p>Tabellen finnes ikke ennå. Kjør <code>supabase/sokestatistikk.sql</code> i Supabase (SQL Editor → New query → lim inn → Run).</p>
      </main>
    );
  }

  const max = Math.max(1, ...stats.daily.map((d) => d.searches));
  return (
    <main style={{ padding: "40px 16px 64px", maxWidth: 820, margin: "0 auto" }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 12, marginBottom: 20 }}>
        <h1 style={{ ...heading, fontSize: 26, margin: 0 }}>Søkestatistikk</h1>
        <div style={{ display: "flex", gap: 6 }}>
          {[7, 30, 90].map((d) => (
            <button
              key={d}
              onClick={() => load(d)}
              disabled={loading}
              style={{
                padding: "6px 12px",
                borderRadius: "var(--pill)",
                border: "1px solid var(--border)",
                backgroundColor: d === days ? "var(--primary)" : "transparent",
                color: d === days ? "white" : "var(--foreground)",
                fontSize: 13,
                cursor: "pointer",
              }}
            >
              {d} dager
            </button>
          ))}
        </div>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))", gap: 12, marginBottom: 20 }}>
        <Tile label="Søk" value={stats.total.toLocaleString("nb-NO")} />
        <Tile label="Ulike søk" value={stats.unique.toLocaleString("nb-NO")} />
        <Tile label="Uten treff" value={`${stats.zeroShare} %`} />
        <Tile label="Brukte AI" value={`${stats.aiShare} %`} />
      </div>

      <div style={{ ...card, marginBottom: 20 }}>
        <div style={{ fontSize: 14, fontWeight: 600, marginBottom: 10 }}>Søk per dag</div>
        <div style={{ display: "flex", alignItems: "flex-end", gap: 3, height: 120 }}>
          {stats.daily.map((d) => (
            <div key={d.date} title={`${d.date}: ${d.searches} søk`} style={{ flex: 1, display: "flex", flexDirection: "column", justifyContent: "flex-end", height: "100%" }}>
              <div style={{ height: `${(d.searches / max) * 100}%`, minHeight: d.searches ? 3 : 1, backgroundColor: d.searches ? "var(--primary)" : "var(--border)", borderRadius: 3 }} />
            </div>
          ))}
        </div>
        <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12, opacity: 0.6, marginTop: 6 }}>
          <span>{stats.daily[0]?.date}</span>
          <span>{stats.daily[stats.daily.length - 1]?.date}</span>
        </div>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))", gap: 16, marginBottom: 20 }}>
        <div style={card}>
          <h2 style={{ ...heading, fontSize: 18, marginTop: 0 }}>Mest populære søk</h2>
          <Table rows={stats.top} empty="Ingen søk ennå." extra={(r) => (r.results ? `${r.results} treff` : "ingen treff")} />
        </div>
        <div style={card}>
          <h2 style={{ ...heading, fontSize: 18, marginTop: 0 }}>Søk uten treff</h2>
          <p style={{ fontSize: 13, opacity: 0.7, marginTop: -6 }}>Dette leter folk etter, men finner ikke. Tips til hvilke butikker dere bør skaffe, eller søk jeg bør fikse.</p>
          <Table rows={stats.noResults} empty="Ingen søk uten treff 🎉" extra={(r) => `sist ${when(r.last)}`} />
        </div>
      </div>

      <div style={card}>
        <h2 style={{ ...heading, fontSize: 18, marginTop: 0 }}>Siste søk</h2>
        {stats.recent.length === 0 ? (
          <p style={{ fontSize: 14, opacity: 0.7 }}>Ingen søk ennå.</p>
        ) : (
          <ul style={{ listStyle: "none", margin: 0, padding: 0, fontSize: 14, lineHeight: 2 }}>
            {stats.recent.map((r, i) => (
              <li key={i} style={{ display: "flex", justifyContent: "space-between", gap: 12, borderBottom: "1px solid var(--border)" }}>
                <span style={{ minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                  <QueryLink q={r.query} />
                </span>
                <span style={{ opacity: 0.6, whiteSpace: "nowrap" }}>
                  {r.results} treff · {VIA_LABEL[r.via] || r.via} · {when(r.at)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
      <p style={{ fontSize: 12, opacity: 0.6, marginTop: 16 }}>Søkene lagres anonymt (ingen bruker, konto eller IP). Søk med e-post eller lange tall lagres ikke.</p>
    </main>
  );
}
