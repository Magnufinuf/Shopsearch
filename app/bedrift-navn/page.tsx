"use client";

import { useEffect, useState } from "react";
import { fetchSession } from "@/lib/session-client";
import PricingNotice from "../components/PricingNotice";
import { useT } from "@/lib/i18n";
import LanguageSelect from "../components/LanguageSelect";

// Bare interne stier, så lenken ikke kan sende folk til en annen nettside.
function nextPath(): string {
  const next = new URLSearchParams(window.location.search).get("neste") || "/admin";
  return next.startsWith("/") && !next.startsWith("//") && next !== "/bedrift-navn" ? next : "/admin";
}

// Butikker må velge navn (vises for kundene) før de kan bruke Scavenger. Logo kan lastes opp her eller senere.
export default function BedriftNavn() {
  const t = useT();
  const [shop, setShop] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [logoUrl, setLogoUrl] = useState<string | null>(null);
  const [logoSupported, setLogoSupported] = useState(false);
  const [email, setEmail] = useState("");
  const [emailSupported, setEmailSupported] = useState(false);
  // Shopify-butikker: prisen må stå i App Store-oppføringen og tas via Shopify, så vi viser den ikke her ennå.
  const [isShopify, setIsShopify] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [tried, setTried] = useState(false);

  useEffect(() => {
    fetchSession().then((s) => {
      if (!s.shop) {
        window.location.assign("/logg-inn-bedrift");
        return;
      }
      if (s.displayName && (!s.contactEmailSupported || s.contactEmail)) {
        window.location.assign(nextPath());
        return;
      }
      setEmail(s.contactEmail || "");
      setEmailSupported(!!s.contactEmailSupported);
      setIsShopify(s.platform === "shopify");
      setShop(s.shop);
      setName(s.displayName || "");
      setLogoUrl(s.logoUrl || null);
      setLogoSupported(!!s.logoSupported);
      // Foreslå navnet butikken har i Shopify.
      if (!s.displayName) {
        fetch("/api/store-name-suggestion")
          .then((res) => (res.ok ? res.json() : { name: "" }))
          .then((d) => setName((current) => current || d.name || ""))
          .catch(() => {});
      }
    });
  }, []);

  function chooseFile(f: File | null) {
    setError("");
    if (f && f.size > 2 * 1024 * 1024) {
      setError(t("Bildet er for stort. Maks 2 MB."));
      return;
    }
    setFile(f);
    setPreview(f ? URL.createObjectURL(f) : null);
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    // Vis hva som mangler ved feltet i stedet for en grå knapp uten forklaring.
    setTried(true);
    if (!valid) return;
    setSaving(true);
    setError("");

    const fail = async (res: Response) => {
      const data = await res.json().catch(() => ({}));
      setSaving(false);
      setError(t(data.error || "Noe gikk galt, prøv igjen."));
    };

    if (file) {
      const form = new FormData();
      form.append("file", file);
      const res = await fetch("/api/store-logo", { method: "POST", body: form });
      if (!res.ok) return fail(res);
    }

    const res = await fetch("/api/update-store-info", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(emailSupported ? { displayName: name, contactEmail: email } : { displayName: name }),
    });
    if (!res.ok) return fail(res);

    // Sjekk at alt faktisk ble lagret før vi går videre, så ingen sendes tilbake hit uten å vite hvorfor.
    const s = await fetchSession();
    const missing = [!s.displayName && t("navn"), s.contactEmailSupported && !s.contactEmail && t("e-post")].filter(Boolean);
    if (missing.length) {
      setSaving(false);
      setError(t("Dette ble ikke lagret: {felt}. Prøv igjen, eller kontakt oss hvis det fortsetter.", { felt: missing.join(", ") }));
      return;
    }
    window.location.assign(nextPath());
  }

  if (!shop) return <p style={{ padding: 24, opacity: 0.6 }}>{t("Laster...")}</p>;

  const shownLogo = preview || logoUrl;
  // Logo er valgfritt (kan legges til senere under Butikkinnstillinger), navn er påkrevd.
  const validEmail = !emailSupported || /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(email.trim());
  const valid = name.trim().length >= 2 && validEmail;
  return (
    <main style={{ minHeight: "var(--page-h)", display: "flex", alignItems: "center", justifyContent: "center", padding: "48px 16px" }}>
      <form onSubmit={save} style={{ width: "100%", maxWidth: 380, display: "flex", flexDirection: "column", gap: 12 }}>
        <LanguageSelect />
        <div style={{ textAlign: "center", marginBottom: 8 }}>
          <h1 style={{ fontSize: 26, fontWeight: 600, margin: "0 0 6px" }}>{t("Sett opp butikken din")}</h1>
          <p style={{ margin: 0, opacity: 0.65, fontSize: 14 }}>{t("Navnet og logoen vises for kundene på produktene og annonsene dine.")}</p>
        </div>

        {logoSupported && (
          <label style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 8, cursor: "pointer", marginBottom: 4 }}>
            <span
              style={{
                width: 96,
                height: 96,
                borderRadius: "50%",
                border: shownLogo ? "1px solid var(--border)" : "2px dashed var(--border)",
                backgroundColor: "white",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                overflow: "hidden",
              }}
            >
              {shownLogo ? (
                <img src={shownLogo} alt="Logo" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
              ) : (
                <span style={{ fontSize: 13, opacity: 0.6, color: "#333" }}>Logo</span>
              )}
            </span>
            <span style={{ fontSize: 14, color: "var(--primary)", fontWeight: 600 }}>{shownLogo ? t("Bytt logo") : t("Last opp logo")}</span>
            <input type="file" accept="image/png,image/jpeg,image/webp" onChange={(e) => chooseFile(e.target.files?.[0] || null)} style={{ display: "none" }} />
          </label>
        )}

        <label style={{ fontSize: 13, fontWeight: 600 }}>{t("Navn på butikken")}</label>
        <input
          autoFocus
          value={name}
          onChange={(e) => setName(e.target.value)}
          maxLength={60}
          placeholder={t("F.eks. Auto Collections")}
          aria-invalid={tried && name.trim().length < 2}
          style={{ width: "100%", padding: "13px 14px", borderRadius: 12, border: "1px solid var(--border)", backgroundColor: "transparent", color: "var(--foreground)", fontSize: 16, boxSizing: "border-box" }}
        />
        {tried && name.trim().length < 2 && <p style={{ margin: "-6px 0 0", fontSize: 13, color: "#e05252" }}>{t("Skriv inn navnet på butikken.")}</p>}
        {emailSupported && (
          <>
            <label style={{ fontSize: 13, fontWeight: 600 }}>{t("E-post")}</label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder={t("post@dinbutikk.no")}
              aria-invalid={tried && !validEmail}
              autoComplete="email"
              style={{ width: "100%", padding: "13px 14px", borderRadius: 12, border: "1px solid var(--border)", backgroundColor: "transparent", color: "var(--foreground)", fontSize: 16, boxSizing: "border-box" }}
            />
            {tried && !validEmail ? (
              <p style={{ margin: "-4px 0 0", fontSize: 13, color: "#e05252" }}>{email.trim() ? t("E-postadressen ser feil ut.") : t("Skriv inn en e-postadresse.")}</p>
            ) : (
              <p style={{ margin: "-4px 0 0", fontSize: 12, opacity: 0.6 }}>{t("Hit sender vi viktige beskjeder om butikken.")}</p>
            )}
          </>
        )}
        {!isShopify && <PricingNotice compact />}
        <button
          type="submit"
          disabled={saving}
          style={{ width: "100%", padding: "13px 20px", borderRadius: 12, backgroundColor: "var(--primary)", color: "white", border: "none", fontWeight: 600, fontSize: 15, cursor: "pointer", opacity: saving ? 0.6 : 1 }}
        >
          {saving ? t("Lagrer...") : t("Fortsett")}
        </button>
        <p style={{ margin: 0, fontSize: 12, opacity: 0.55, textAlign: "center" }}>{t("Du kan endre dette senere under Administrasjon → Butikkinnstillinger.")}</p>
        {error && <p style={{ color: "#e05252", fontSize: 14, margin: 0, textAlign: "center" }}>{error}</p>}
      </form>
    </main>
  );
}
