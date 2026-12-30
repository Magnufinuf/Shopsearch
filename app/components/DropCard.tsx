"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useT } from "@/lib/i18n";
import { storePath } from "@/lib/store-slug";
import { withTracking } from "./ProductCard";

export type DropInfo = {
  id: number;
  storeDomain: string;
  storeName: string;
  storeLogo: string | null;
  title: string;
  description: string | null;
  image: string | null;
  url: string | null;
  releaseAt: string | null; // null = «Kommer snart», butikken har ikke satt dato
  auto?: boolean;
  subscribed?: boolean;
};

// Tikker hvert sekund (bare i nettleseren, så server og klient ikke viser ulik tid).
function useNow(): number | null {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    const tick = () => setNow(Date.now());
    const first = setTimeout(tick, 0);
    const id = setInterval(tick, 1000);
    return () => {
      clearTimeout(first);
      clearInterval(id);
    };
  }, []);
  return now;
}

function parts(ms: number) {
  const s = Math.max(0, Math.floor(ms / 1000));
  return { d: Math.floor(s / 86400), h: Math.floor((s % 86400) / 3600), m: Math.floor((s % 3600) / 60), s: s % 60 };
}

const pad = (n: number) => String(n).padStart(2, "0");

export default function DropCard({ drop, width, showStore = true }: { drop: DropInfo; width?: number; showStore?: boolean }) {
  const t = useT();
  const now = useNow();
  const [subscribed, setSubscribed] = useState(!!drop.subscribed);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const release = drop.releaseAt ? new Date(drop.releaseAt).getTime() : null;
  const released = now !== null && release !== null && now >= release;
  const left = parts(now === null || release === null ? 0 : release - now);
  const link = drop.url ? withTracking(drop.url) : storePath(drop.storeDomain);
  const when = drop.releaseAt
    ? new Date(drop.releaseAt).toLocaleString(undefined, { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })
    : t("Dato kommer");

  async function toggleAlert() {
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/drops/alert", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ dropId: drop.id, on: !subscribed }),
      });
      if (res.status === 401) {
        window.location.href = `/logg-inn?neste=${encodeURIComponent(window.location.pathname + window.location.search)}`;
        return;
      }
      const data = await res.json();
      if (!res.ok) setError(t(data.error || "Noe gikk galt."));
      else setSubscribed(!!data.subscribed);
    } catch {
      setError(t("Noe gikk galt."));
    } finally {
      setBusy(false);
    }
  }

  return (
    <article style={{ width, flexShrink: 0, display: "flex", flexDirection: "column", gap: 8, textAlign: "left" }}>
      <a
        href={link}
        {...(drop.url ? { target: "_blank", rel: "noopener noreferrer" } : {})}
        style={{ position: "relative", display: "block", aspectRatio: "4 / 5", borderRadius: 14, overflow: "hidden", backgroundColor: "#1d1712", color: "white" }}
      >
        {drop.image && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={drop.image} alt="" loading="lazy" style={{ width: "100%", height: "100%", objectFit: "cover", filter: released ? undefined : "brightness(0.7)" }} />
        )}
        <span style={{ position: "absolute", top: 8, left: 8, padding: "3px 8px", borderRadius: "var(--pill)", fontSize: 11, fontWeight: 700, letterSpacing: 0.3, backgroundColor: released ? "#1f9d55" : "#111", color: "white" }}>
          {released ? t("UTE NÅ") : release === null ? t("KOMMER SNART") : "DROP"}
        </span>
        <div style={{ position: "absolute", left: 0, right: 0, bottom: 0, padding: "28px 10px 10px", background: "linear-gradient(to top, rgba(0,0,0,0.75), rgba(0,0,0,0))" }}>
          {now === null || release === null ? (
            <span style={{ fontSize: 13, fontWeight: 600, opacity: 0.9 }}>{when}</span>
          ) : released ? (
            <span style={{ fontSize: 14, fontWeight: 700 }}>{t("Se dropen")} →</span>
          ) : (
            <div aria-label={`${t("Slippes")} ${when}`} style={{ display: "flex", gap: 6, fontVariantNumeric: "tabular-nums" }}>
              {(left.d > 0 ? [[left.d, "d"], [left.h, "t"], [left.m, "m"]] : [[left.h, "t"], [left.m, "m"], [left.s, "s"]]).map(([v, u]) => (
                <span key={u as string} style={{ minWidth: 34, padding: "4px 0", borderRadius: 8, backgroundColor: "rgba(255,255,255,0.16)", backdropFilter: "blur(6px)", textAlign: "center", fontSize: 15, fontWeight: 700 }}>
                  {u === "d" ? v : pad(v as number)}
                  <span style={{ fontSize: 10, fontWeight: 600, opacity: 0.8, marginLeft: 1 }}>{t(u as string)}</span>
                </span>
              ))}
            </div>
          )}
        </div>
      </a>
      <div style={{ minWidth: 0 }}>
        {showStore && (
          <Link href={storePath(drop.storeDomain)} style={{ display: "block", fontSize: 11, fontWeight: 600, textTransform: "uppercase", letterSpacing: 0.6, opacity: 0.55, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", color: "var(--foreground)" }}>
            {drop.storeName}
          </Link>
        )}
        <p style={{ margin: 0, fontSize: 14, fontWeight: 600, lineHeight: 1.3, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{drop.title}</p>
        <p style={{ margin: "2px 0 0", fontSize: 12, opacity: 0.6 }}>{when}</p>
      </div>
      {!released && now !== null && (
        <button
          type="button"
          onClick={toggleAlert}
          disabled={busy}
          aria-pressed={subscribed}
          style={{
            padding: "8px 12px",
            borderRadius: "var(--pill)",
            border: subscribed ? "1px solid var(--border)" : "none",
            backgroundColor: subscribed ? "transparent" : "var(--primary)",
            color: subscribed ? "var(--foreground)" : "white",
            fontSize: 13,
            fontWeight: 600,
            cursor: busy ? "wait" : "pointer",
          }}
        >
          {subscribed ? `✓ ${t("Du får varsel")}` : `🔔 ${t("Varsle meg")}`}
        </button>
      )}
      {error && <p style={{ margin: 0, fontSize: 12, color: "#d92d20" }}>{error}</p>}
    </article>
  );
}

// Horisontal rad med drops. Henter selv fra /api/drops (valgfritt bare én butikk).
export function DropsRow({ store, title }: { store?: string; title?: string }) {
  const t = useT();
  const [drops, setDrops] = useState<DropInfo[]>([]);
  useEffect(() => {
    fetch(`/api/drops${store ? `?store=${encodeURIComponent(store)}` : ""}`)
      .then((res) => (res.ok ? res.json() : { drops: [] }))
      .then((data) => setDrops(data.drops || []))
      .catch(() => setDrops([]));
  }, [store]);
  if (drops.length === 0) return null;
  return (
    <section style={{ width: "100%", textAlign: "left" }}>
      <h2 style={{ fontSize: 20, fontWeight: 600, margin: "0 0 10px" }}>{title || t("Drops")}</h2>
      <div style={{ display: "flex", gap: 12, overflowX: "auto", paddingBottom: 6, scrollSnapType: "x mandatory" }}>
        {drops.map((d) => (
          <div key={d.id} style={{ scrollSnapAlign: "start", display: "flex" }}>
            <DropCard drop={d} width={160} showStore={!store} />
          </div>
        ))}
      </div>
    </section>
  );
}
