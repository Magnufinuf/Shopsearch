import { NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";
import { getSessionUserId } from "@/lib/session";

// «Varsle meg» på en drop: { dropId, on }. Krever innlogget bruker (e-posten er da bekreftet).
export async function POST(request: Request) {
  const userId = await getSessionUserId();
  if (!userId) return NextResponse.json({ error: "Logg inn for å få varsel." }, { status: 401 });
  const body = await request.json().catch(() => ({}));
  const dropId = Number(body.dropId);
  if (!Number.isInteger(dropId) || dropId <= 0) return NextResponse.json({ error: "Ugyldig drop." }, { status: 400 });

  if (body.on === false) {
    await supabase.from("drop_alerts").delete().eq("drop_id", dropId).eq("user_id", userId);
    return NextResponse.json({ subscribed: false });
  }
  const { data: drop } = await supabase.from("drops").select("release_at").eq("id", dropId).maybeSingle();
  if (!drop) return NextResponse.json({ error: "Fant ikke dropen." }, { status: 404 });
  if (drop.release_at && new Date(drop.release_at).getTime() <= Date.now()) return NextResponse.json({ error: "Dropen er allerede ute." }, { status: 400 });
  const { error } = await supabase.from("drop_alerts").upsert({ drop_id: dropId, user_id: userId }, { onConflict: "drop_id,user_id", ignoreDuplicates: true });
  if (error) return NextResponse.json({ error: "Kunne ikke lagre varselet." }, { status: 500 });
  return NextResponse.json({ subscribed: true });
}
