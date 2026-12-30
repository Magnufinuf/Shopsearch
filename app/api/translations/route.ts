import Anthropic from "@anthropic-ai/sdk";
import { NextRequest, NextResponse } from "next/server";
import { unstable_cache } from "next/cache";
import { EN } from "@/lib/i18n/en";
import { checkTranslations } from "@/lib/i18n/check";
import { isSupportedLang, languageName } from "@/lib/i18n/languages";

// Oversetter nettsiden til et språk med Claude første gang noen velger det.
// Svaret lagres i 30 dager. Språkene i lib/i18n/base er ferdig oversatt, og der oversettes bare tekster som er nye.
// Krever ANTHROPIC_API_KEY i Vercel. Uten den vises engelsk.

export const maxDuration = 120;

const MODEL = process.env.AI_SEARCH_MODEL || "claude-opus-5-5";
const GROUPS = 16; // rundt 30 tekster i hver
const AT_ONCE = 6; // flere kall samtidig blir avvist når flere språk oversettes på likt

const SCHEMA = {
  type: "object",
  properties: { translations: { type: "array", items: { type: "string" } } },
  required: ["translations"],
  additionalProperties: false,
};

async function translateChunk(client: Anthropic, language: string, texts: string[]): Promise<string[]> {
  const response = await client.beta.messages.create({
    model: MODEL,
    max_tokens: 16000,
    output_config: { effort: "low", format: { type: "json_schema", schema: SCHEMA } },
    ...(MODEL.includes("haiku") ? {} : { betas: ["server-side-fallback-2026-07-01"], fallbacks: "default" as const }),
    system: `You translate the user interface of Scavenger, a shopping search engine for clothes and accessories from many online stores.
Translate each English text to ${language}. Keep it short and natural, like a modern shopping app.
Keep placeholders in curly braces (like {antall}) exactly as they are. Keep "Scavenger" untranslated.
Localize example values too, like example email addresses (hello@yourstore.com) and example searches, so they look natural in ${language}.
Return the translations in the same order, one per input text.`,
    messages: [{ role: "user", content: JSON.stringify(texts) }],
  });
  const text = response.content.find((b) => b.type === "text");
  if (!text || text.type !== "text") throw new Error("Tomt svar");
  const out = JSON.parse(text.text).translations as string[];
  if (!Array.isArray(out) || out.length !== texts.length) throw new Error("Feil antall oversettelser");
  return out;
}

type Entry = [key: string, en: string];

// Tekstene deles i faste grupper etter innhold. Endres én tekst, oversettes bare gruppen den ligger i,
// og feiler én gruppe, er de andre allerede lagret til neste forsøk.
function groups(entries: Entry[]): Entry[][] {
  const out: Entry[][] = Array.from({ length: GROUPS }, () => []);
  for (const entry of entries) {
    let h = 0;
    for (let i = 0; i < entry[0].length; i++) h = (h * 31 + entry[0].charCodeAt(i)) >>> 0;
    out[h % GROUPS].push(entry);
  }
  return out.filter((g) => g.length > 0);
}

const translateGroup = unstable_cache(
  async (lang: string, texts: string[]) => {
    const ask = () => translateChunk(new Anthropic({ maxRetries: 4 }), `${languageName(lang, "en")} (${lang})`, texts);
    // Av og til mangler en tekst i svaret. Da spørres det én gang til.
    return ask().catch(ask);
  },
  ["translations-v3", MODEL],
  { revalidate: 30 * 86400 }
);

async function readyTranslations(lang: string): Promise<Record<string, string>> {
  try {
    return (await import(`@/lib/i18n/base/${lang}.json`)).default;
  } catch {
    return {};
  }
}

async function translateAll(lang: string): Promise<{ translations: Record<string, string>; complete: boolean }> {
  const ready = await readyTranslations(lang);
  const entries = Object.entries(EN);
  const dict: Record<string, string> = {};
  for (const [key] of entries) if (ready[key]) dict[key] = ready[key];

  const waiting = groups(entries.filter(([key]) => !dict[key]));
  let failure: unknown;
  const work = async () => {
    for (let group = waiting.shift(); group; group = waiting.shift()) {
      const en = group.map(([, text]) => text);
      try {
        const translated = checkTranslations(en, await translateGroup(lang, en));
        group.forEach(([key], i) => (dict[key] = translated[i]));
      } catch (error) {
        // Resten gjøres ferdig og lagres, så neste forsøk går fort.
        failure = error;
      }
    }
  };
  await Promise.all(Array.from({ length: AT_ONCE }, work));
  if (failure) {
    if (Object.keys(ready).length === 0) throw failure;
    console.error(`Nye tekster på ${lang} ble ikke oversatt:`, failure);
  }
  return { translations: dict, complete: !failure };
}

export async function GET(request: NextRequest) {
  const lang = request.nextUrl.searchParams.get("lang");
  if (!isSupportedLang(lang) || lang === "no") return NextResponse.json({ error: "Ukjent språk." }, { status: 400 });
  if (lang === "en") return NextResponse.json({ translations: EN });
  if (!process.env.ANTHROPIC_API_KEY) return NextResponse.json({ error: "Oversettelse er ikke satt opp." }, { status: 503 });

  try {
    const { translations, complete } = await translateAll(lang);
    return NextResponse.json(
      { translations, complete },
      // Samme versjon gir samme svar: la nettleseren og Vercel huske det, men ikke hvis noe mangler.
      { headers: { "Cache-Control": complete ? "public, max-age=86400, s-maxage=2592000" : "no-store" } }
    );
  } catch (error) {
    console.error(`Oversettelse til ${lang} feilet:`, error);
    return NextResponse.json({ error: "Oversettelsen feilet." }, { status: 502 });
  }
}
