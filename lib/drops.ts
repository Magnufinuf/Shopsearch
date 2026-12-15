// Drops: kommende slipp fra butikkene, med nedtelling og e-postvarsel (kun server).
import { supabase } from "./supabase";
import { getStoreProfiles, fallbackStoreName } from "./store-names";
import { escapeHtml, sendEmail } from "./email";
import { APP_URL } from "./app-url";
import { storePath } from "./store-slug";

export type Drop = {
  id: number;
  storeDomain: string;
  storeName: string;
  storeLogo: string | null;
  title: string;
  description: string | null;
  image: string | null;
  url: string | null;
  releaseAt: string;
  subscribed?: boolean;
};

type DropRow = {
  id: number;
  store_domain: string;
  title: string;
  description: string | null;
  image_url: string | null;
  url: string | null;
  release_at: string;
  notified_at?: string | null;
};

// Hvor lenge en sluppet drop vises som «Ute nå».
export const RELEASED_DAYS = 7;
const DAY = 24 * 60 * 60 * 1000;

// Kommende drops og de som kom ut nylig, tidligst først. Skjulte (ikke godkjente) butikker vises ikke.
export async function listDrops(opts: { store?: string; userId?: string | null } = {}): Promise<Drop[]> {
  let q = supabase
    .from("drops")
    .select("id, store_domain, title, description, image_url, url, release_at")
    .gte("release_at", new Date(Date.now() - RELEASED_DAYS * DAY).toISOString())
    .order("release_at", { ascending: true })
    .limit(50);
  if (opts.store) q = q.eq("store_domain", opts.store);
  const { data, error } = await q;
  if (error || !data?.length) return [];
  const rows = data as DropRow[];

  const domains = Array.from(new Set(rows.map((r) => r.store_domain)));
  const [profiles, { data: stores }] = await Promise.all([
    getStoreProfiles(domains),
    supabase.from("stores").select("*").in("store_domain", domains),
  ]);
  const hidden = new Set((stores || []).filter((s) => s.approved === false).map((s) => s.store_domain));
  const known = new Set((stores || []).map((s) => s.store_domain));

  let subscribed = new Set<number>();
  if (opts.userId) {
    const { data: alerts } = await supabase
      .from("drop_alerts")
      .select("drop_id")
      .eq("user_id", opts.userId)
      .in("drop_id", rows.map((r) => r.id));
    subscribed = new Set((alerts || []).map((a) => Number(a.drop_id)));
  }

  return rows
    .filter((r) => known.has(r.store_domain) && !hidden.has(r.store_domain))
    .map((r) => ({
      id: r.id,
      storeDomain: r.store_domain,
      storeName: profiles.get(r.store_domain)?.name || fallbackStoreName(r.store_domain),
      storeLogo: profiles.get(r.store_domain)?.logo || null,
      title: r.title,
      description: r.description,
      image: r.image_url,
      url: r.url,
      releaseAt: r.release_at,
      ...(opts.userId ? { subscribed: subscribed.has(r.id) } : {}),
    }));
}

function dropEmail(drop: DropRow, storeName: string): string {
  const link = drop.url && /^https:\/\//.test(drop.url) ? drop.url : `${APP_URL}${storePath(drop.store_domain)}`;
  const image = drop.image_url && /^https:\/\//.test(drop.image_url)
    ? `<a href="${escapeHtml(link)}"><img src="${escapeHtml(drop.image_url)}" alt="" width="480" style="width:100%;max-width:480px;border-radius:14px;display:block;margin:0 0 16px"></a>`
    : "";
  return `<div style="font-family:Arial,sans-serif;color:#3A2A1F;max-width:480px;margin:0 auto;padding:24px">
    <p style="margin:0 0 6px;font-size:13px;color:#8a7a6d">${escapeHtml(storeName)}</p>
    <h1 style="margin:0 0 16px;font-size:24px">${escapeHtml(drop.title)} er ute nå!</h1>
    ${image}
    ${drop.description ? `<p style="margin:0 0 16px;line-height:1.5">${escapeHtml(drop.description)}</p>` : ""}
    <a href="${escapeHtml(link)}" style="display:inline-block;padding:12px 22px;border-radius:999px;background:#C1502E;color:#fff;font-weight:bold;text-decoration:none">Se dropen</a>
    <p style="margin:24px 0 0;font-size:12px;color:#8a7a6d">Du får denne e-posten fordi du trykket «Varsle meg» på Scavenger. Du får bare én e-post per drop.</p>
  </div>`;
}

// Sender e-post for drops som har sluppet. Hver drop «tas» med en betinget oppdatering,
// så den bare sendes én gang selv om flere kall kjører samtidig.
export async function sendDueDropAlerts(): Promise<number> {
  const now = new Date();
  const { data, error } = await supabase
    .from("drops")
    .select("id, store_domain, title, description, image_url, url, release_at, notified_at")
    .is("notified_at", null)
    .lte("release_at", now.toISOString())
    .gte("release_at", new Date(now.getTime() - 2 * DAY).toISOString())
    .limit(20);
  if (error || !data?.length) return 0;

  let sent = 0;
  for (const drop of data as DropRow[]) {
    const { data: claimed } = await supabase
      .from("drops")
      .update({ notified_at: now.toISOString() })
      .eq("id", drop.id)
      .is("notified_at", null)
      .select("id");
    if (!claimed?.length) continue;

    const { data: alerts } = await supabase.from("drop_alerts").select("user_id").eq("drop_id", drop.id);
    const userIds = (alerts || []).map((a) => a.user_id as string);
    if (!userIds.length) continue;
    const storeName = (await getStoreProfiles([drop.store_domain])).get(drop.store_domain)?.name || fallbackStoreName(drop.store_domain);
    const html = dropEmail(drop, storeName);
    for (let i = 0; i < userIds.length; i += 200) {
      const { data: users } = await supabase.from("users").select("email").in("id", userIds.slice(i, i + 200));
      const emails = (users || []).map((u) => u.email as string).filter(Boolean);
      for (let j = 0; j < emails.length; j += 5) {
        const results = await Promise.all(emails.slice(j, j + 5).map((e) => sendEmail(e, `${drop.title} fra ${storeName} er ute nå`, html)));
        sent += results.filter(Boolean).length;
      }
    }
  }
  return sent;
}
