import { NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";
import { escapeHtml, sendEmail } from "@/lib/email";
import { REVIEW_EMAIL } from "@/lib/store-review";
import { APP_URL } from "@/lib/app-url";

// Melding om ulovlig eller upassende innhold (annonse, kommentar, produkt eller butikk), jf. DSA art. 16.
// Lagres sammen med kontaktmeldingene og sendes på e-post til oss.
const KINDS = ["annonse", "kommentar", "produkt", "butikk"] as const;
const REASONS = ["Ulovlig innhold", "Svindel eller falske produkter", "Krenker opphavsrett eller varemerke", "Hets, trusler eller trakassering", "Seksuelt innhold", "Spam", "Annet"];

const hits = new Map<string, number[]>();
function limited(ip: string): boolean {
  const now = Date.now();
  const recent = (hits.get(ip) || []).filter((t) => now - t < 60 * 60 * 1000);
  recent.push(now);
  hits.set(ip, recent);
  return recent.length > 10;
}

export async function POST(request: Request) {
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "ukjent";
  if (limited(ip)) return NextResponse.json({ error: "For mange meldinger. Prøv igjen senere." }, { status: 429 });

  const body = await request.json().catch(() => ({}));
  const kind = KINDS.includes(body.kind) ? (body.kind as (typeof KINDS)[number]) : null;
  const target = String(body.target || "").slice(0, 200);
  const reason = REASONS.includes(body.reason) ? String(body.reason) : null;
  const details = String(body.details || "").trim().slice(0, 2000);
  const email = String(body.email || "").trim().slice(0, 200);
  const link = String(body.link || "").slice(0, 500);
  if (!kind || !target || !reason) return NextResponse.json({ error: "Velg hva som er galt." }, { status: 400 });
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return NextResponse.json({ error: "Ugyldig e-postadresse." }, { status: 400 });

  const text = `RAPPORT (${kind} ${target})\nGrunn: ${reason}\nLenke: ${link || "-"}\n\n${details || "(ingen beskrivelse)"}`;
  const { error } = await supabase.from("messages").insert({ name: `Rapport: ${kind}`, email: email || "anonym", messages: text });
  if (error) return NextResponse.json({ error: "Kunne ikke sende. Prøv igjen." }, { status: 500 });

  const safeLink = /^\//.test(link) ? `${APP_URL}${link}` : /^https:\/\//.test(link) ? link : "";
  await sendEmail(
    REVIEW_EMAIL,
    `Rapport: ${kind} – ${reason}`,
    `<p><strong>Hva:</strong> ${escapeHtml(kind)} ${escapeHtml(target)}</p>
     <p><strong>Grunn:</strong> ${escapeHtml(reason)}</p>
     ${safeLink ? `<p><a href="${escapeHtml(safeLink)}">${escapeHtml(safeLink)}</a></p>` : ""}
     <p><strong>Fra:</strong> ${escapeHtml(email || "anonym")}</p>
     <p>${escapeHtml(details || "(ingen beskrivelse)").replace(/\n/g, "<br>")}</p>
     <p style="color:#888">Sjekk innholdet og fjern det hvis det bryter loven eller vilkårene. Svar den som meldte fra hvis e-post er oppgitt.</p>`
  );
  return NextResponse.json({ success: true });
}
