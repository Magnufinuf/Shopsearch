"use client";
import { useEffect, useState } from "react";
import { ForYouChoice, forYouChoice, onForYouChoice, setForYouChoice } from "@/lib/for-you";
import { useT } from "@/lib/i18n";

// Valget for «For deg» (null = ikke spurt ennå). Leses i nettleseren etter første visning.
export function useForYouChoice(): ForYouChoice | undefined {
  const [choice, setChoice] = useState<ForYouChoice | undefined>(undefined);
  useEffect(() => {
    const read = () => setChoice(forYouChoice());
    const first = setTimeout(read, 0);
    const off = onForYouChoice(read);
    return () => {
      clearTimeout(first);
      off();
    };
  }, []);
  return choice;
}

// Spør om lov før «For deg» begynner å huske hva man trykker på.
export default function ForYouConsent() {
  const t = useT();
  return (
    <section style={{ width: "100%", textAlign: "left", border: "1px solid var(--border)", borderRadius: 16, padding: "16px 18px", boxSizing: "border-box" }}>
      <h2 style={{ fontSize: 17, fontWeight: 600, margin: "0 0 4px" }}>{t("Vil du ha forslag som passer deg?")}</h2>
      <p style={{ margin: "0 0 12px", fontSize: 14, opacity: 0.75, lineHeight: 1.5 }}>
        {t("Da husker nettleseren din hvilke produkter du trykker på og lagrer, og viser lignende produkter i «For deg». Det lagres bare på enheten din, og du kan skru det av under Innstillinger.")}
      </p>
      <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
        <button type="button" onClick={() => setForYouChoice(true)} style={{ padding: "9px 18px", borderRadius: "var(--pill)", border: "none", backgroundColor: "var(--primary)", color: "white", fontWeight: 600, fontSize: 14, cursor: "pointer" }}>
          {t("Ja, slå på")}
        </button>
        <button type="button" onClick={() => setForYouChoice(false)} style={{ padding: "9px 18px", borderRadius: "var(--pill)", border: "1px solid var(--border)", background: "none", color: "var(--foreground)", fontWeight: 600, fontSize: 14, cursor: "pointer" }}>
          {t("Nei takk")}
        </button>
      </div>
    </section>
  );
}
