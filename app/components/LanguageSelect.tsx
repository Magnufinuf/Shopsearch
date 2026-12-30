"use client";

import { useMemo, useSyncExternalStore } from "react";
import { LANGUAGE_CODES, languageName, locale, setLang, useLang, useT } from "@/lib/i18n";

// Liten språkvelger med de samme språkene som under Innstillinger. Hvert språk står skrevet på seg selv.
export default function LanguageSelect() {
  const t = useT();
  const lang = useLang();
  // Språknavnene lages av nettleseren, så listen tegnes først der (ikke på serveren).
  const mounted = useSyncExternalStore(() => () => {}, () => true, () => false);
  const languages = useMemo(() => {
    if (!mounted) return [];
    const collator = new Intl.Collator(locale(lang));
    return LANGUAGE_CODES.map((code) => ({ code, name: languageName(code, code) })).sort((a, b) => collator.compare(a.name, b.name));
  }, [mounted, lang]);

  return (
    <div style={{ display: "flex", justifyContent: "center", minHeight: 38, marginBottom: 20 }}>
      {mounted && (
        <select
          value={lang}
          onChange={(e) => setLang(e.target.value)}
          aria-label={t("Velg språk")}
          style={{ maxWidth: 240, padding: "8px 14px", borderRadius: "var(--pill)", border: "1px solid var(--border)", backgroundColor: "var(--background)", color: "var(--foreground)", fontSize: 14, cursor: "pointer" }}
        >
          {languages.map((l) => (
            <option key={l.code} value={l.code}>
              {l.code === lang ? `🌐 ${l.name}` : l.name}
            </option>
          ))}
        </select>
      )}
    </div>
  );
}
