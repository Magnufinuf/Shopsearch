import { NextRequest, NextResponse } from "next/server";
import { revalidateTag } from "next/cache";
import { supabase } from "@/lib/supabase";
import { readSignedData } from "@/lib/session";
import { escapeHtml, sendEmail } from "@/lib/email";
import type { ReviewToken } from "@/lib/store-review";

// Lenkene fra godkjennings-e-posten. GET viser bare en knapp (e-postprogrammer åpner lenker automatisk
// for å sjekke dem); selve godkjenningen skjer først når Magnus trykker (POST).

function page(title: string, body: string, status = 200) {
  const html = `<!doctype html><html lang="no"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${title}</title></head><body style="font-family:system-ui,sans-serif;max-width:480px;margin:60px auto;padding:0 16px;line-height:1.5">
<h1 style="font-size:22px">${title}</h1>${body}</body></html>`;
  return new NextResponse(html, { status, headers: { "Content-Type": "text/html; charset=utf-8" } });
}

function readToken(t: string | null): ReviewToken | null {
  const data = readSignedData<ReviewToken>(t || undefined);
  return data && typeof data.domain === "string" && (data.action === "approve" || data.action === "reject") ? data : null;
}

export async function GET(request: NextRequest) {
  const t = request.nextUrl.searchParams.get("t");
  const token = readToken(t);
  if (!token) return page("Lenken virker ikke", "<p>Lenken er ugyldig eller for gammel.</p>", 400);
  const approve = token.action === "approve";
  const domain = escapeHtml(token.domain);
  return page(
    approve ? "Godkjenne butikken?" : "Avvise butikken?",
    `<p><a href="https://${domain}" target="_blank" rel="noopener">${domain}</a></p>
     <form method="post"><input type="hidden" name="t" value="${escapeHtml(t!)}">
     <button style="padding:12px 22px;border:none;border-radius:10px;background:${approve ? "#2e7d32" : "#c62828"};color:#fff;font-size:16px;font-weight:600;cursor:pointer">
     ${approve ? "Ja, godkjenn" : "Ja, avvis"}</button></form>`
  );
}

export async function POST(request: NextRequest) {
  const form = await request.formData();
  const token = readToken(String(form.get("t") || ""));
  if (!token) return page("Lenken virker ikke", "<p>Lenken er ugyldig eller for gammel.</p>", 400);

  const update = token.action === "approve" ? { approved: true, hidden: false } : { approved: false, hidden: true };
  const { data, error } = await supabase.from("stores").update(update).eq("store_domain", token.domain).select("display_name, contact_email").maybeSingle();
  if (error) return page("Noe gikk galt", `<p>${escapeHtml(error.message)}</p>`, 500);
  if (!data) return page("Fant ikke butikken", "<p>Butikken kan ha koblet seg fra.</p>", 404);
  revalidateTag("products", { expire: 0 });

  if (token.action === "approve") {
    if (data.contact_email) {
      await sendEmail(
        data.contact_email,
        "Butikken deres er nå på Scavenger",
        `<p>Hei!</p><p>${escapeHtml(data.display_name || token.domain)} er godkjent, og produktene deres er nå søkbare på <a href="https://scavengers.shop">Scavenger</a>.</p><p>Hilsen Magnus, Scavenger</p>`
      );
    }
    return page("Godkjent ✓", `<p>${escapeHtml(data.display_name || token.domain)} vises nå på Scavenger.</p>`);
  }
  return page("Avvist", `<p>${escapeHtml(data.display_name || token.domain)} er skjult og vises ikke på Scavenger.</p>`);
}
