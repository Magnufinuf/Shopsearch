"use client";
import { useState } from "react";
import { useT } from "@/lib/i18n";

const REASONS = ["Ulovlig innhold", "Svindel eller falske produkter", "Krenker opphavsrett eller varemerke", "Hets, trusler eller trakassering", "Seksuelt innhold", "Spam", "Annet"];

// «Rapporter»: alle kan melde fra om innhold som er ulovlig eller bryter vilkårene (DSA art. 16).
export default function ReportButton({
  kind,
  target,
  link,
  style,
  label,
}: {
  kind: "annonse" | "kommentar" | "produkt" | "butikk";
  target: string;
  link?: string;
  style?: React.CSSProperties;
  label?: string;
}) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [details, setDetails] = useState("");
  const [email, setEmail] = useState("");
  const [state, setState] = useState<"idle" | "sending" | "sent">("idle");
  const [error, setError] = useState("");

  async function send(e: React.FormEvent) {
    e.preventDefault();
    setState("sending");
    setError("");
    const res = await fetch("/api/report", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ kind, target, reason, details, email, link: link || window.location.pathname + window.location.search }),
    }).catch(() => null);
    if (res?.ok) setState("sent");
    else {
      setState("idle");
      setError(t((await res?.json().catch(() => null))?.error || "Noe gikk galt."));
    }
  }

  const field: React.CSSProperties = { width: "100%", padding: "10px 12px", borderRadius: 10, border: "1px solid var(--border)", backgroundColor: "var(--background)", color: "var(--foreground)", fontSize: 14, boxSizing: "border-box" };

  return (
    <>
      <button type="button" aria-label={t("Rapporter")} onClick={(e) => { e.stopPropagation(); setOpen(true); }} style={{ background: "none", border: "none", padding: 0, cursor: "pointer", color: "inherit", fontSize: 12, opacity: 0.7, ...style }}>
        {label ?? t("Rapporter")}
      </button>
      {open && (
        <div role="dialog" aria-modal="true" aria-label={t("Rapporter innhold")} onClick={(e) => { e.stopPropagation(); if (e.target === e.currentTarget) setOpen(false); }} style={{ position: "fixed", inset: 0, zIndex: 1000, backgroundColor: "rgba(0,0,0,0.5)", display: "flex", alignItems: "center", justifyContent: "center", padding: 16 }}>
          <div style={{ width: "100%", maxWidth: 420, maxHeight: "90vh", overflowY: "auto", borderRadius: 16, padding: 20, backgroundColor: "var(--background)", color: "var(--foreground)", textAlign: "left" }}>
            {state === "sent" ? (
              <>
                <h2 style={{ margin: "0 0 8px", fontSize: 18 }}>{t("Takk!")}</h2>
                <p style={{ margin: "0 0 16px", fontSize: 14, opacity: 0.8 }}>{t("Vi ser på det så fort vi kan, og fjerner innholdet hvis det bryter loven eller vilkårene våre.")}</p>
                <button type="button" onClick={() => setOpen(false)} style={{ padding: "10px 20px", borderRadius: 10, border: "none", backgroundColor: "var(--primary)", color: "white", fontWeight: 600, cursor: "pointer" }}>{t("Lukk")}</button>
              </>
            ) : (
              <form onSubmit={send} style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                <h2 style={{ margin: 0, fontSize: 18 }}>{t("Rapporter innhold")}</h2>
                <select required value={reason} onChange={(e) => setReason(e.target.value)} style={field} aria-label={t("Hva er galt?")}>
                  <option value="" disabled>{t("Hva er galt?")}</option>
                  {REASONS.map((r) => <option key={r} value={r}>{t(r)}</option>)}
                </select>
                <textarea value={details} onChange={(e) => setDetails(e.target.value)} maxLength={2000} rows={3} placeholder={t("Forklar gjerne hvorfor (valgfritt)")} style={{ ...field, resize: "vertical" }} />
                <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder={t("E-post hvis du vil ha svar (valgfritt)")} style={field} />
                {error && <p style={{ margin: 0, fontSize: 13, color: "#d92d20" }}>{error}</p>}
                <div style={{ display: "flex", gap: 10 }}>
                  <button type="submit" disabled={state === "sending"} style={{ padding: "10px 20px", borderRadius: 10, border: "none", backgroundColor: "var(--primary)", color: "white", fontWeight: 600, cursor: "pointer" }}>{state === "sending" ? t("Sender...") : t("Send")}</button>
                  <button type="button" onClick={() => setOpen(false)} style={{ padding: "10px 20px", borderRadius: 10, border: "1px solid var(--border)", background: "none", color: "var(--foreground)", cursor: "pointer" }}>{t("Avbryt")}</button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </>
  );
}
