import { NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";
import { getSessionShop, notLoggedIn } from "@/lib/session";

const MAX_BYTES = 5 * 1024 * 1024;
const TYPES: Record<string, string> = { "image/png": "png", "image/jpeg": "jpg", "image/webp": "webp" };
const MAX_UPCOMING = 10;

const missingTable = (msg: string) => /drops|relation|does not exist|schema cache/i.test(msg);

// Butikkens egne drops, med hvor mange som vil ha varsel.
export async function GET() {
  const shop = await getSessionShop();
  if (!shop) return notLoggedIn();
  const { data, error } = await supabase
    .from("drops")
    .select("id, title, description, image_url, url, release_at, source_key, hidden, drop_alerts(count)")
    .eq("store_domain", shop)
    .order("release_at", { ascending: false, nullsFirst: true })
    .limit(50);
  if (error) return NextResponse.json({ ready: !missingTable(error.message), drops: [], error: error.message });
  return NextResponse.json({
    ready: true,
    drops: (data || []).map((d) => ({
      id: d.id,
      title: d.title,
      description: d.description,
      image: d.image_url,
      url: d.url,
      releaseAt: d.release_at,
      auto: !!d.source_key,
      hidden: !!d.hidden,
      alerts: (d.drop_alerts as { count: number }[] | null)?.[0]?.count ?? 0,
    })),
  });
}

// Ny drop: tittel, tidspunkt, valgfri lenke, beskrivelse og bilde (multipart/form-data).
export async function POST(request: Request) {
  const shop = await getSessionShop();
  if (!shop) return notLoggedIn();
  const form = await request.formData();
  const title = String(form.get("title") || "").trim().slice(0, 80);
  const description = String(form.get("description") || "").trim().slice(0, 300) || null;
  const url = String(form.get("url") || "").trim() || null;
  const releaseAt = new Date(String(form.get("releaseAt") || ""));
  if (!title) return NextResponse.json({ error: "Skriv et navn på dropen." }, { status: 400 });
  if (isNaN(releaseAt.getTime())) return NextResponse.json({ error: "Velg dato og klokkeslett." }, { status: 400 });
  if (releaseAt.getTime() < Date.now() - 60_000) return NextResponse.json({ error: "Tidspunktet har allerede vært." }, { status: 400 });
  if (releaseAt.getTime() > Date.now() + 366 * 24 * 60 * 60 * 1000) return NextResponse.json({ error: "Velg et tidspunkt innen ett år." }, { status: 400 });
  if (url && !/^https:\/\/[^\s]+$/i.test(url)) return NextResponse.json({ error: "Lenken må starte med https://" }, { status: 400 });

  const { count } = await supabase
    .from("drops")
    .select("id", { count: "exact", head: true })
    .eq("store_domain", shop)
    .is("source_key", null)
    .gt("release_at", new Date().toISOString());
  if ((count ?? 0) >= MAX_UPCOMING) return NextResponse.json({ error: `Du kan ha maks ${MAX_UPCOMING} kommende drops.` }, { status: 400 });

  let imageUrl: string | null = null;
  const file = form.get("image");
  if (file instanceof File && file.size > 0) {
    if (!TYPES[file.type]) return NextResponse.json({ error: "Bildet må være PNG, JPG eller WebP." }, { status: 400 });
    if (file.size > MAX_BYTES) return NextResponse.json({ error: "Bildet er for stort. Maks 5 MB." }, { status: 400 });
    const path = `drops/${shop}-${Date.now()}.${TYPES[file.type]}`;
    const { error: uploadError } = await supabase.storage.from("adverts").upload(path, Buffer.from(await file.arrayBuffer()), { contentType: file.type });
    if (uploadError) return NextResponse.json({ error: "Kunne ikke laste opp bildet." }, { status: 500 });
    imageUrl = supabase.storage.from("adverts").getPublicUrl(path).data.publicUrl;
  }

  const { error } = await supabase.from("drops").insert({
    store_domain: shop,
    title,
    description,
    url,
    image_url: imageUrl,
    release_at: releaseAt.toISOString(),
  });
  if (error) {
    return NextResponse.json({ error: missingTable(error.message) ? "Drops er ikke slått på ennå." : "Kunne ikke lagre dropen." }, { status: 500 });
  }
  return NextResponse.json({ success: true });
}

// Slett en av butikkens egne drops: ?id=123
export async function DELETE(request: Request) {
  const shop = await getSessionShop();
  if (!shop) return notLoggedIn();
  const id = Number(new URL(request.url).searchParams.get("id"));
  if (!Number.isInteger(id) || id <= 0) return NextResponse.json({ error: "Ugyldig drop." }, { status: 400 });
  // Automatiske drops skjules i stedet for å slettes, ellers ville de blitt funnet igjen ved neste henting.
  const { data: row } = await supabase.from("drops").select("source_key").eq("id", id).eq("store_domain", shop).maybeSingle();
  if (!row) return NextResponse.json({ error: "Fant ikke dropen." }, { status: 404 });
  const { error } = row.source_key
    ? await supabase.from("drops").update({ hidden: true }).eq("id", id)
    : await supabase.from("drops").delete().eq("id", id);
  if (error) return NextResponse.json({ error: "Kunne ikke slette." }, { status: 500 });
  return NextResponse.json({ success: true });
}
