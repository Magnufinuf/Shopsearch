"use client";

import { useEffect, useState } from "react";

type AdminDrop = { id: number; title: string; description: string | null; image: string | null; url: string | null; releaseAt: string | null; auto?: boolean; hidden?: boolean; alerts: number };

const input: React.CSSProperties = {
  width: "100%",
  padding: "10px 12px",
  borderRadius: 10,
  border: "1px solid var(--border)",
  backgroundColor: "var(--background)",
  color: "var(--foreground)",
  fontSize: 14,
  boxSizing: "border-box",
};

const label: React.CSSProperties = { display: "flex", flexDirection: "column", gap: 4, fontSize: 13, fontWeight: 600 };

// «Drops»: butikken legger inn et kommende slipp. Det vises med nedtelling på Scavenger,
// og alle som trykker «Varsle meg» får e-post når det slippes.
export default function DropsPanel() {
  const [drops, setDrops] = useState<AdminDrop[]>([]);
  const [ready, setReady] = useState(true);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [now, setNow] = useState(0);

  function load() {
    fetch("/api/admin/drops")
      .then((res) => (res.ok ? res.json() : { drops: [], ready: true }))
      .then((data) => {
        setNow(Date.now());
        setDrops(data.drops || []);
        setReady(data.ready !== false);
      })
      .catch(() => setDrops([]));
  }
  useEffect(load, []);

  async function create(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const when = String(form.get("when") || "");
    // datetime-local er lokal tid i nettleseren; send som ISO (UTC).
    form.set("releaseAt", when ? new Date(when).toISOString() : "");
    form.delete("when");
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/admin/drops", { method: "POST", body: form });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || "Noe gikk galt.");
        return;
      }
      setOpen(false);
      load();
    } finally {
      setBusy(false);
    }
  }

  async function remove(id: number) {
    if (!confirm("Fjerne denne dropen fra Scavenger?")) return;
    await fetch(`/api/admin/drops?id=${id}`, { method: "DELETE" });
    load();
  }

  const fmt = (iso: string) => new Date(iso).toLocaleString("nb-NO", { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

  return (
    <section style={{ border: "1px solid var(--border)", borderRadius: 16, padding: "20px 24px" }}>
      <h2 style={{ fontFamily: "var(--font-heading), Georgia, serif", fontSize: 18, fontWeight: 600, marginTop: 0, marginBottom: 6 }}>Drops</h2>
      <p style={{ opacity: 0.75, margin: "0 0 14px", fontSize: 14 }}>
        Har du et slipp på vei? Legg det inn her. Det vises med nedtelling på Scavenger, og alle som trykker «Varsle meg» får e-post når det slippes.
        Vi finner også drops automatisk: legg ut produktet med «kommer snart», «drop» eller en tagg som drop-2 (gjerne med dato i teksten), så dukker det opp her av seg selv.
      </p>
      {!ready && <p style={{ fontSize: 14, opacity: 0.7 }}>Drops er ikke slått på ennå.</p>}

      {drops.length > 0 && (
        <div style={{ marginBottom: 14 }}>
          {drops.filter((d) => !d.hidden).map((d) => {
            const upcoming = !d.releaseAt || new Date(d.releaseAt).getTime() > now;
            return (
              <div key={d.id} style={{ display: "flex", alignItems: "center", gap: 12, padding: "10px 0", borderTop: "1px solid var(--border)" }}>
                {d.image && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={d.image} alt="" style={{ width: 44, height: 44, objectFit: "cover", borderRadius: 10, flexShrink: 0 }} />
                )}
                <div style={{ flex: 1, minWidth: 0 }}>
                  <p style={{ margin: 0, fontSize: 14, fontWeight: 600, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{d.title}</p>
                  <p style={{ margin: 0, fontSize: 12, opacity: 0.65 }}>
                    {!d.releaseAt ? "Kommer snart (ingen dato)" : upcoming ? fmt(d.releaseAt) : `Sluppet ${fmt(d.releaseAt)}`} · {d.alerts} vil ha varsel
                    {d.auto && " · funnet automatisk"}
                  </p>
                </div>
                <button onClick={() => remove(d.id)} title={d.auto ? "Skjul fra Scavenger" : undefined} style={{ padding: "6px 12px", borderRadius: 8, border: "1px solid var(--border)", backgroundColor: "transparent", color: "var(--foreground)", fontSize: 13, cursor: "pointer" }}>
                  {d.auto ? "Skjul" : "Slett"}
                </button>
              </div>
            );
          })}
        </div>
      )}

      {ready && !open && (
        <button onClick={() => setOpen(true)} style={{ padding: "10px 20px", borderRadius: 10, border: "none", backgroundColor: "var(--primary)", color: "white", fontWeight: 600, fontSize: 14, cursor: "pointer" }}>
          Legg inn drop
        </button>
      )}

      {open && (
        <form onSubmit={create} style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          <label style={label}>
            Navn på dropen
            <input name="title" required maxLength={80} placeholder="F.eks. Vinterdrop" style={input} />
          </label>
          <label style={label}>
            Når slippes den?
            <input name="when" type="datetime-local" required style={input} />
          </label>
          <label style={label}>
            Lenke (valgfritt)
            <input name="url" type="url" placeholder="https://din-butikk.no/collections/drop-2" style={input} />
            <span style={{ fontWeight: 400, opacity: 0.6, fontSize: 12 }}>Uten lenke går folk til butikksiden din på Scavenger.</span>
          </label>
          <label style={label}>
            Kort beskrivelse (valgfritt)
            <textarea name="description" maxLength={300} rows={2} style={{ ...input, resize: "vertical" }} />
          </label>
          <label style={label}>
            Bilde (valgfritt)
            <input name="image" type="file" accept="image/png,image/jpeg,image/webp" style={{ fontSize: 13 }} />
          </label>
          {error && <p style={{ margin: 0, color: "#e05252", fontSize: 13 }}>{error}</p>}
          <div style={{ display: "flex", gap: 10 }}>
            <button type="submit" disabled={busy} style={{ padding: "10px 20px", borderRadius: 10, border: "none", backgroundColor: "var(--primary)", color: "white", fontWeight: 600, fontSize: 14, cursor: busy ? "wait" : "pointer" }}>
              {busy ? "Lagrer..." : "Lagre drop"}
            </button>
            <button type="button" onClick={() => setOpen(false)} style={{ padding: "10px 20px", borderRadius: 10, border: "1px solid var(--border)", backgroundColor: "transparent", color: "var(--foreground)", fontSize: 14, cursor: "pointer" }}>
              Avbryt
            </button>
          </div>
        </form>
      )}
    </section>
  );
}
