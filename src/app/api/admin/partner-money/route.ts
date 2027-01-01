import { NextRequest, NextResponse } from "next/server";
import { clickReport, commissions } from "@/lib/partner-clicks";

/** ?days=30 : clicks on partner links and the commissions CJ reports. ?cid= is our CJ company id, when CJ asks for it (or CJ_CID). */
export const dynamic = "force-dynamic";
export const maxDuration = 120;

export async function GET(req: NextRequest) {
  const q = req.nextUrl.searchParams, key = q.get("key") || req.headers.get("authorization")?.replace("Bearer ", "");
  if (!process.env.CRON_SECRET || key !== process.env.CRON_SECRET) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const days = Math.min(365, Math.max(1, Number(q.get("days")) || 30)), cid = (q.get("cid") || process.env.CJ_CID || "").replace(/\D/g, "");
  const [clicks, money] = await Promise.all([
    clickReport(days).catch((e) => ({ error: String(e).slice(0, 200) })),
    commissions(days, cid).catch((e) => ({ ok: false as const, error: String(e).slice(0, 200) })),
  ]);
  return NextResponse.json({ days, clicks, commissions: money });
}
