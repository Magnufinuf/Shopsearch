import { NextResponse, after } from "next/server";
import { listDrops, sendDueDropAlerts } from "@/lib/drops";
import { getSessionUserId } from "@/lib/session";

export const maxDuration = 60;

// Kommende og nylig sluppede drops. ?store=<domene> gir bare den butikkens.
export async function GET(request: Request) {
  const store = new URL(request.url).searchParams.get("store") || undefined;
  const userId = await getSessionUserId();
  const drops = await listDrops({ store, userId });
  // Sender varsler for drops som nettopp har sluppet, etter at svaret er sendt.
  // (Cron-jobben i /api/cron/price-alerts tar resten én gang i døgnet.)
  if (drops.some((d) => d.releaseAt && new Date(d.releaseAt).getTime() <= Date.now())) {
    after(() => sendDueDropAlerts().catch((err) => console.error("Drop-varsler feilet:", err)));
  }
  return NextResponse.json({ drops });
}
