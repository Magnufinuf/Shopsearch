import Anthropic from "@anthropic-ai/sdk";
import { NextRequest, NextResponse } from "next/server";
import { unstable_cache } from "next/cache";
import { EN } from "@/lib/i18n/en";
import { isSupportedLang, languageName } from "@/lib/i18n/languages";

// Oversetter nettsiden til et språk med Claude første gang noen velger det.
// Svaret lagres i 30 dager, så hvert språk oversettes bare én gang.
// Krever ANTHROPIC_API_KEY i Vercel. Uten den vises engelsk.

export const maxDuration = 120;

const MODEL = process.env.AI_SEARCH_MODEL || "claude-opus-5-5";
const GROUPS = 16; // kall som går samtidig, rundt 30 tekster i hvert

const SCHEMA = {
  type: "object",
  properties: { translations: { type: "array", items: { type: "string" } } },
  required: ["translations"],
  additionalProperties: false,
};

// Plassholdere som {antall} må stå uendret i oversettelsen.
function placeholders(text: string) {
  return (text.match(/\{[^}]+\}/g) || []).sort().join();
}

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

// Tekstene deles i faste grupper etter innhold. Endres én tekst, oversettes bare gruppen den ligger i,
// og feiler én gruppe, er de andre allerede lagret til neste forsøk.
function groups(): [string, string][][] {
  const out: [string, string][][] = Array.from({ length: GROUPS }, () => []);
  for (const [key, en] of Object.entries(EN)) {
    let h = 0;
    for (let i = 0; i < key.length; i++) h = (h * 31 + key.charCodeAt(i)) >>> 0;
    out[h % GROUPS].push([key, en]);
  }
  return out.filter((g) => g.length > 0);
}

const translateGroup = unstable_cache(
  async (lang: string, texts: string[]) => {
    const ask = () => translateChunk(new Anthropic(), `${languageName(lang, "en")} (${lang})`, texts);
    // Av og til mangler en tekst i svaret. Da spørres det én gang til.
    return ask().catch(ask);
  },
  ["translations-v3", MODEL],
  { revalidate: 30 * 86400 }
);

async function translateAll(lang: string): Promise<Record<string, string>> {
  const all = groups();
  // Venter på alle, også når én feiler, så det som ble ferdig blir lagret.
  const results = await Promise.allSettled(all.map((group) => translateGroup(lang, group.map(([, en]) => en))));
  const dict: Record<string, string> = {};
  all.forEach((group, g) => {
    const result = results[g];
    if (result.status === "rejected") throw result.reason;
    group.forEach(([key, en], i) => {
      const translated = result.value[i];
      // Mangler en plassholder, brukes engelsk for den teksten.
      dict[key] = typeof translated === "string" && translated && placeholders(translated) === placeholders(en) ? translated : en;
    });
  });
  return dict;
}

export async function GET(request: NextRequest) {
  const lang = request.nextUrl.searchParams.get("lang");
  if (!isSupportedLang(lang) || lang === "no") return NextResponse.json({ error: "Ukjent språk." }, { status: 400 });
  if (lang === "en") return NextResponse.json({ translations: EN });
  if (!process.env.ANTHROPIC_API_KEY) return NextResponse.json({ error: "Oversettelse er ikke satt opp." }, { status: 503 });

  try {
    const translations = await translateAll(lang);
    return NextResponse.json(
      { translations },
      // Samme versjon gir samme svar: la nettleseren og Vercel huske det.
      { headers: { "Cache-Control": "public, max-age=86400, s-maxage=2592000" } }
    );
  } catch (error) {
    console.error(`Oversettelse til ${lang} feilet:`, error);
    return NextResponse.json({ error: "Oversettelsen feilet." }, { status: 502 });
  }
}
