import { NextResponse } from "next/server";
import { foundingSlotsLeft } from "@/lib/pricing";

export const dynamic = "force-dynamic";

// Hvor mange «gratis for alltid»-plasser som er ledige (vises der butikker melder seg inn).
export async function GET() {
  return NextResponse.json({ left: await foundingSlotsLeft() });
}
