"use client";
// Stilene på forsiden som store kort: egen farge og mønster per stil, og et ekte produkt oppå når vi har et som passer.
import { useT } from "@/lib/i18n";
import { STYLES } from "@/lib/styles";
import { styleImages } from "@/lib/front-page";
import Link from "next/link";

type StyleProduct = { id: string; title: string; image: string; styles?: string[]; storeDomain?: string };

// Lyse farger, så hvit bakgrunn i produktbildene smelter inn i kortet (mix-blend-mode).
const LOOK: Record<string, { color: string; pattern: string; size?: string }> = {
  "old-money": { color: "#d9e0cf", pattern: "repeating-linear-gradient(90deg, rgba(42,68,48,.13) 0 2px, transparent 2px 14px)" },
  soss: { color: "#cfdcea", pattern: "repeating-linear-gradient(45deg, rgba(30,60,110,.13) 0 2px, transparent 2px 16px), repeating-linear-gradient(-45deg, rgba(30,60,110,.13) 0 2px, transparent 2px 16px)" },
  streetwear: { color: "#f3c7a6", pattern: "radial-gradient(rgba(120,40,10,.2) 1.6px, transparent 2px)", size: "11px 11px" },
  sporty: { color: "#f2d879", pattern: "repeating-linear-gradient(115deg, rgba(110,80,0,.13) 0 10px, transparent 10px 30px)" },
  friluft: { color: "#bcd6c4", pattern: "repeating-radial-gradient(circle at 15% 110%, rgba(20,70,45,.15) 0 2px, transparent 2px 15px)" },
  minimalistisk: { color: "#e6e1d9", pattern: "radial-gradient(circle at 74% 40%, rgba(60,50,40,.13) 0 34px, transparent 35px)" },
  vintage: { color: "#e2bfae", pattern: "repeating-conic-gradient(from 0deg at 80% 25%, rgba(120,50,25,.13) 0 10deg, transparent 10deg 20deg)" },
};
const INK = "#2b1f17"; // kortene er lyse også i mørk modus

const CARD: React.CSSProperties = {
  position: "relative",
  overflow: "hidden",
  height: 128,
  borderRadius: 18,
  border: "none",
  padding: 0,
  textAlign: "left",
  cursor: "pointer",
  color: INK,
  display: "block",
};

const LABEL: React.CSSProperties = {
  position: "absolute",
  left: 12,
  right: 8,
  bottom: 10,
  fontFamily: "var(--font-heading), Georgia, serif",
  fontSize: 17,
  fontWeight: 600,
  lineHeight: 1.1,
  overflowWrap: "anywhere",
};

export default function StyleCards({ catalog, day, onPick }: { catalog: StyleProduct[]; day: number; onPick: (label: string) => void }) {
  const t = useT();
  const images = styleImages(catalog, STYLES.map((s) => s.slug), day);
  // Stiler vi har produkter til, står først.
  const has = (slug: string) => Number(catalog.some((p) => p.styles?.includes(slug)));
  const styles = [...STYLES].sort((a, b) => has(b.slug) - has(a.slug));

  return (
    <section aria-label={t("Stiler")} style={{ width: "100%" }}>
      <div className="sc-style-cards sc-no-scrollbar">
        {styles.map((s) => {
          const look = LOOK[s.slug] ?? { color: "#e6e1d9", pattern: "none" };
          const image = images.get(s.slug);
          // Ren farge bak produktet, så mønsteret ikke skinner gjennom det.
          const calm = image ? `radial-gradient(ellipse 58px 66px at calc(100% - 40px) 48px, ${look.color} 78%, transparent), ` : "";
          return (
            <button key={s.slug} type="button" className="sc-style-card" onClick={() => onPick(s.label)} style={{ ...CARD, backgroundColor: look.color, backgroundImage: calm + look.pattern, backgroundSize: look.size && (image ? `auto, ${look.size}` : look.size) }}>
              {image && <img src={image} alt="" loading="lazy" className="sc-style-img" />}
              <span style={LABEL}>{t(s.label)}</span>
            </button>
          );
        })}
        <Link href="/outfit" className="sc-style-card" style={{ ...CARD, backgroundColor: "var(--primary)", color: "#fff" }}>
          <span aria-hidden="true" style={{ position: "absolute", top: 12, right: 14, fontSize: 34 }}>✨</span>
          <span style={LABEL}>{t("AI-outfit")} →</span>
        </Link>
      </div>
    </section>
  );
}
