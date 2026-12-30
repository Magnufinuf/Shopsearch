"use client";
// Stilene på forsiden: tett beskårne produktbilder for stilene vi har produkter til, vanlige tekstlenker for resten.
import { useT } from "@/lib/i18n";
import { FRONT_STYLES } from "@/lib/styles";
import { styleImages } from "@/lib/front-page";
import Link from "next/link";

type StyleProduct = { id: string; title: string; image: string; styles?: string[]; storeDomain?: string };

export default function StyleCards({ catalog, day, onPick }: { catalog: StyleProduct[]; day: number; onPick: (label: string) => void }) {
  const t = useT();
  const images = styleImages(catalog, FRONT_STYLES.map((s) => s.slug), day);
  const withImage = FRONT_STYLES.filter((s) => images.has(s.slug));
  const rest = FRONT_STYLES.filter((s) => !images.has(s.slug));

  return (
    <section aria-label={t("Stiler")} style={{ width: "100%", textAlign: "left" }}>
      {withImage.length > 0 && (
        <div className="sc-style-tiles sc-no-scrollbar">
          {withImage.map((s) => (
            <button key={s.slug} type="button" className="sc-style-tile" onClick={() => onPick(s.label)}>
              <span className="sc-style-photo">
                <img src={images.get(s.slug)} alt="" loading="lazy" />
              </span>
              <span className="sc-style-name">{t(s.label)}</span>
            </button>
          ))}
        </div>
      )}
      <p className="sc-style-links">
        {rest.map((s) => (
          <button key={s.slug} type="button" onClick={() => onPick(s.label)}>
            {t(s.label)}
          </button>
        ))}
        <Link href="/outfit">{t("AI-outfit")}</Link>
      </p>
    </section>
  );
}
