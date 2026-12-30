// AI-en blander av og til inn ord fra feil språk (et koreansk ord midt i arabisk). De byttes ut med engelsk.

const SCRIPTS = ["Latin", "Cyrillic", "Greek", "Arabic", "Hebrew", "Devanagari", "Bengali", "Thai", "Hangul", "Ethiopic", "Georgian", "Armenian", "Tamil", "Telugu", "Kannada", "Malayalam", "Gujarati", "Gurmukhi", "Oriya", "Sinhala", "Khmer", "Lao", "Myanmar", "Tibetan", "Thaana", "Canadian_Aboriginal"];
const PATTERNS: [string, RegExp][] = [
  ...SCRIPTS.map((name): [string, RegExp] => [name, new RegExp(`\\p{Script=${name}}`, "u")]),
  // Japansk og kinesisk deler tegn.
  ["Han", /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/u],
];

const scriptsIn = (text: string) => PATTERNS.filter(([, re]) => re.test(text)).map(([name]) => name);

// Skriften de fleste tekstene bruker, når latinske navn og adresser ikke telles med.
function mainScript(texts: string[]): string {
  const count = new Map<string, number>();
  for (const text of texts) for (const s of scriptsIn(text)) if (s !== "Latin") count.set(s, (count.get(s) || 0) + 1);
  const [top, n] = [...count].sort((a, b) => b[1] - a[1])[0] || ["Latin", 0];
  return n > texts.length / 2 ? top : "Latin";
}

const placeholders = (text: string) => (text.match(/\{[^}]+\}/g) || []).sort().join();

// en og out har samme rekkefølge. Gir tilbake out, med engelsk der oversettelsen ikke kan brukes.
export function checkTranslations(en: string[], out: string[]): string[] {
  const main = mainScript(out);
  return out.map((text, i) => {
    if (typeof text !== "string" || !text || placeholders(text) !== placeholders(en[i])) return en[i];
    const used = scriptsIn(text.replace(/\{[^}]+\}/g, ""));
    const foreign = used.some((s) => s !== "Latin" && s !== main);
    const untranslated = main !== "Latin" && used.length > 0 && !used.includes(main);
    return foreign || untranslated ? en[i] : text;
  });
}
