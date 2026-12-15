// Finner drops automatisk i produktdataene butikkene legger ut: tagger, tittel, produkttype og beskrivelse.
// Ren funksjon (ingen nettverk), så den kan testes og brukes både på server og klient.
import { dropLabel } from "./drop-tags";

export type DetectedDrop = {
  label: string; // «Drop 1», «Drop», «Kommer snart»
  releaseAt?: string; // ISO, hvis butikken har skrevet en dato
  comingSoon: boolean; // ikke sluppet ennå (kan ikke kjøpes, eller datoen er i fremtiden)
};

type Input = { title: string; tags?: string[]; category?: string; description?: string; available?: boolean };

// Moteord og andre ting med «drop» i seg som ikke handler om slipp.
const FALSE_DROP = /\b(drop[\s-]?shoulders?|dropped[\s-]?shoulders?|drop[\s-]?earrings?|drop[\s-]?øredobber|tear[\s-]?drops?|rain[\s-]?drops?|dew[\s-]?drops?|drop[\s-]?ship\w*|drop[\s-]?down|drop[\s-]?in|drop[\s-]?leaf|drop[\s-]?waist|drop[\s-]?crotch|drop[\s-]?proof|drop[\s-]?protection|drop[\s-]?test\w*|drop[\s-]?resistant|drops?\s+of)\b/gi;

// Sterke tegn, gjelder også i beskrivelsen.
const STRONG = /\b(dropp(?:et|en|ene)?|drop(?:en|ene|et)|drop\s*#?\s*\d{1,3}|(?:the|new|next|neste|nytt?|vårt|our|limited|exclusive|eksklusiv[et]?)\s+drop|kommer snart|coming soon|pre[\s-]?order|pre[\s-]?drop\w*|forhåndsbestill\w*)\b/i;
// Teller bare når det står en dato fremover i tid (spill har f.eks. «Release date: 2018»).
const RELEASE_WORDS = /\b(slippes|lanseres|release date|releases? on|launch(?:es)? on)\b/i;
// I tittel og produkttype holder ordet «drop» alene.
const WORD = /\bdrops?\b/i;
const SOON = /\b(kommer snart|coming soon|pre[\s-]?order|forhåndsbestill\w*|upcoming)\b/i;
const SOON_TAG = /^(coming[\s_-]?soon|kommer[\s_-]?snart|pre[\s_-]?order|upcoming|unreleased)$/i;

const MONTHS: Record<string, number> = {
  januar: 1, january: 1, jan: 1, februar: 2, february: 2, feb: 2, mars: 3, march: 3, mar: 3, april: 4, apr: 4,
  mai: 5, may: 5, juni: 6, june: 6, jun: 6, juli: 7, july: 7, jul: 7, august: 8, aug: 8, september: 9, sept: 9, sep: 9,
  oktober: 10, october: 10, okt: 10, oct: 10, november: 11, nov: 11, desember: 12, december: 12, des: 12, dec: 12,
};
const MONTH_RE = Object.keys(MONTHS).sort((a, b) => b.length - a.length).join("|");

// Klokkeslett i Norge (sommer-/vintertid) som tidspunkt.
function osloTime(y: number, mo: number, d: number, h: number, mi: number): Date | null {
  if (mo < 1 || mo > 12 || d < 1 || d > 31 || h > 23 || mi > 59) return null;
  const guess = Date.UTC(y, mo - 1, d, h, mi);
  const name = new Intl.DateTimeFormat("en-US", { timeZone: "Europe/Oslo", timeZoneName: "shortOffset" })
    .formatToParts(new Date(guess))
    .find((p) => p.type === "timeZoneName")?.value || "GMT+1";
  const m = name.match(/GMT([+-]\d{1,2})(?::(\d{2}))?/);
  const offset = m ? Number(m[1]) * 60 + Math.sign(Number(m[1])) * Number(m[2] || 0) : 60;
  // 31. februar o.l. ruller over til neste måned: avvis.
  if (new Date(Date.UTC(y, mo - 1, d)).getUTCMonth() !== mo - 1) return null;
  return new Date(guess - offset * 60_000);
}

const CLOCK = String.raw`(?:\s*(?:kl\.?|klokka|klokken|at|@|,)?\s*(\d{1,2})[:.](\d{2}))?`;

// Første dato i teksten som er fremover i tid (innen ett år). Mangler året, brukes neste gang datoen kommer.
export function findReleaseDate(text: string, now = Date.now()): Date | null {
  const found: Date[] = [];
  const push = (y: number | null, mo: number, d: number, h?: string, mi?: string) => {
    const hh = h ? Number(h) : 0;
    const mm = mi ? Number(mi) : 0;
    let year = y ?? new Date(now).getUTCFullYear();
    if (year < 100) year += 2000;
    let date = osloTime(year, mo, d, hh, mm);
    if (date && y === null && date.getTime() < now - 12 * 3600_000) date = osloTime(year + 1, mo, d, hh, mm);
    if (date) found.push(date);
  };
  for (const m of text.matchAll(new RegExp(String.raw`\b(20\d{2})-(\d{2})-(\d{2})(?:[ T](\d{1,2}):(\d{2}))?`, "g"))) push(Number(m[1]), Number(m[2]), Number(m[3]), m[4], m[5]);
  for (const m of text.matchAll(new RegExp(String.raw`\b(\d{1,2})[./](\d{1,2})(?:[./](20\d{2}|\d{2}))?\b` + CLOCK, "g"))) {
    // «1.5» o.l. uten år og klokkeslett er for usikkert (kan være mål eller versjon).
    if (!m[3] && !m[4]) continue;
    push(m[3] ? Number(m[3]) : null, Number(m[2]), Number(m[1]), m[4], m[5]);
  }
  for (const m of text.matchAll(new RegExp(String.raw`\b(\d{1,2})\.?\s+(${MONTH_RE})\b\.?(?:\s+(20\d{2}))?` + CLOCK, "gi"))) push(m[3] ? Number(m[3]) : null, MONTHS[m[2].toLowerCase()], Number(m[1]), m[4], m[5]);
  for (const m of text.matchAll(new RegExp(String.raw`\b(${MONTH_RE})\.?\s+(\d{1,2})(?!\d)(?:st|nd|rd|th)?(?:,?\s+(20\d{2}))?` + CLOCK, "gi"))) push(m[3] ? Number(m[3]) : null, MONTHS[m[1].toLowerCase()], Number(m[2]), m[4], m[5]);
  const year = 366 * 24 * 3600_000;
  return found.filter((d) => d.getTime() > now && d.getTime() < now + year).sort((a, b) => a.getTime() - b.getTime())[0] || null;
}

export function detectDrop(p: Input, now = Date.now()): DetectedDrop | null {
  const tags = p.tags || [];
  const tagLabel = dropLabel(tags);
  const soonTag = tags.some((t) => SOON_TAG.test(t.trim()));
  const head = `${p.title} ${p.category || ""}`.replace(FALSE_DROP, " ");
  const body = (p.description || "").replace(FALSE_DROP, " ");
  const tagText = tags.join(" ").replace(FALSE_DROP, " ");
  const strong = STRONG.test(head) || STRONG.test(body) || STRONG.test(tagText);
  const release = findReleaseDate(`${p.title}\n${tags.join("\n")}\n${p.description || ""}`, now);
  const releaseWords = !!release && (RELEASE_WORDS.test(head) || RELEASE_WORDS.test(body) || RELEASE_WORDS.test(tagText));
  const isDrop = !!tagLabel || soonTag || strong || releaseWords || WORD.test(head);
  if (!isDrop) return null;
  const soonWords = soonTag || SOON.test(head) || SOON.test(body) || SOON.test(tagText);
  // Kommende = dato fremover, eller «kommer snart»/pre-order. Et utsolgt drop-produkt uten slike ord er bare utsolgt.
  const comingSoon = !!release || (soonWords && p.available !== true);
  const label = tagLabel || dropLabel([head.match(/\bdrop\s*#?\s*(\d{1,3})\b/i)?.[0].replace(/[#\s]/g, "") || ""]) || (comingSoon ? "Kommer snart" : "Drop");
  return { label, ...(release ? { releaseAt: release.toISOString() } : {}), comingSoon };
}
