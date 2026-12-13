// Godkjenning av nye butikker (kun server). Nye butikker vises ikke på Scavenger før Magnus har godkjent dem.
// Han får en e-post med «Godkjenn» og «Avvis» (signerte lenker, gyldige i 30 dager).
import { supabase } from "./supabase";
import { escapeHtml, sendEmail } from "./email";
import { signData } from "./session";
import { APP_URL } from "./app-url";

export const REVIEW_EMAIL = process.env.ADMIN_EMAIL || "magnus.scavengers@gmail.com";
const LINK_MINUTES = 30 * 24 * 60;

export type ReviewAction = "approve" | "reject";
export type ReviewToken = { domain: string; action: ReviewAction };

export function reviewLink(domain: string, action: ReviewAction): string {
  return `${APP_URL}/api/admin/review-store?t=${encodeURIComponent(signData({ domain, action }, LINK_MINUTES))}`;
}

// Kalles etter at en butikk er lagret eller har fått navn. Sender e-posten én gang per butikk,
// og først når butikken har valgt navn. Gjør ingenting før supabase/godkjenning.sql er kjørt.
export async function notifyIfPending(domain: string): Promise<void> {
  try {
    const { data, error } = await supabase
      .from("stores")
      .select("store_domain, display_name, approved, review_notified_at, client_id")
      .eq("store_domain", domain)
      .maybeSingle();
    if (error || !data || data.approved !== false || data.review_notified_at || !data.display_name) return;

    const platform = domain.endsWith(".myshopify.com")
      ? "Shopify"
      : String(data.client_id || "").startsWith("wix:")
        ? "Wix"
        : /^(feed|site):/.test(String(data.client_id || ""))
          ? "Produktfeed"
          : "WooCommerce";
    const name = escapeHtml(data.display_name);
    const site = escapeHtml(`https://${domain}`);
    const button = (href: string, label: string, color: string) =>
      `<a href="${href}" style="display:inline-block;padding:12px 22px;margin-right:10px;border-radius:10px;background:${color};color:#fff;font-weight:600;text-decoration:none">${label}</a>`;
    const html = `
      <p>En ny butikk har koblet seg til Scavenger og venter på godkjenning:</p>
      <p><strong>${name}</strong><br>${platform} · <a href="${site}">${site}</a></p>
      <p>Sjekk nettsiden deres. Ser den seriøs ut?</p>
      <p>${button(reviewLink(domain, "approve"), "Godkjenn", "#2e7d32")}${button(reviewLink(domain, "reject"), "Avvis", "#c62828")}</p>
      <p style="color:#888;font-size:13px">Butikken vises ikke på Scavenger før du har godkjent den. Lenkene virker i 30 dager.</p>`;
    if (await sendEmail(REVIEW_EMAIL, `Ny butikk venter på godkjenning: ${data.display_name}`, html)) {
      await supabase.from("stores").update({ review_notified_at: new Date().toISOString() }).eq("store_domain", domain);
    }
  } catch (err) {
    console.error("Godkjenningsvarsel feilet:", err instanceof Error ? err.message : err);
  }
}
