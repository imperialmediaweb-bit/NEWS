import { NextRequest, NextResponse } from "next/server";
import { legalCheck } from "@/lib/legal-check";

/** Try the pre-publication legal check on a text: POST {title, body, product?}. Bearer CRON_SECRET. */
export const dynamic = "force-dynamic";
export async function POST(req: NextRequest) {
  if (!process.env.CRON_SECRET || req.headers.get("authorization") !== `Bearer ${process.env.CRON_SECRET}`) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const b = await req.json().catch(() => ({}));
  return NextResponse.json(await legalCheck({ product: b.product || "press_release", title: String(b.title || ""), body: String(b.body || "") }));
}
