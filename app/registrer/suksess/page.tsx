"use client";

import { useT } from "@/lib/i18n";

export default function Suksess() {
  const t = useT();

  return (
    <div className="flex items-center justify-center px-6" style={{ minHeight: "var(--page-h)" }}>
      <div className="max-w-md text-center">
        <h1 className="text-2xl font-semibold">{t("Butikken din er koblet til! 🎉")}</h1>
        <p className="mt-3 text-zinc-600 dark:text-zinc-400">{t("Produktene dine vil nå dukke opp i søket automatisk.")}</p>
        <a href="/admin" className="mt-6 inline-block rounded-full px-6 py-3 font-semibold text-white" style={{ backgroundColor: "var(--primary)" }}>{t("Gå til administrasjon")}</a>
      </div>
    </div>
  );
}
