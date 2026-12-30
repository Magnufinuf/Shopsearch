"use client";

import { useEffect, useState } from "react";
import { SUBSCRIPTION_KR } from "@/lib/plan";
import { useT } from "@/lib/i18n";
import Rich from "./Rich";

// Prisen, vist tydelig der butikker melder seg inn.
export default function PricingNotice({ compact = false }: { compact?: boolean }) {
  const t = useT();
  const [left, setLeft] = useState<number | null>(null);
  useEffect(() => {
    fetch("/api/founding")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => setLeft(d?.left ?? null))
      .catch(() => {});
  }, []);
  return (
    <div
      style={{
        border: "1px solid var(--border)",
        borderRadius: 14,
        padding: compact ? "10px 14px" : "14px 16px",
        fontSize: compact ? 13 : 14,
        lineHeight: 1.5,
        textAlign: "left",
        backgroundColor: "rgba(74,222,128,0.08)",
      }}
    >
      {left ? (
        <p style={{ margin: "0 0 8px" }}>
          <strong>🎁 {left === 1 ? t("Det neste merket vi godkjenner, får Scavenger gratis for alltid.") : t("De {antall} neste merkene vi godkjenner, får Scavenger gratis for alltid.", { antall: left })}</strong>
        </p>
      ) : null}
      <Rich
        text={t(
          "**💚 Gratis i starten.** Når gratisperioden er over, velger dere mellom **4 % av salgene** som kommer fra Scavenger eller **{pris} kr/mnd**. Vi sender e-post **30, 10, 5, 3, 2 og 1 dag før**, og dere kan når som helst koble fra.",
          { pris: SUBSCRIPTION_KR }
        )}
      />
    </div>
  );
}
