import { createHash } from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { getSiteByDomain } from "@/config/sites";
import { WISH, wish } from "@/lib/cj";

export const dynamic = "force-dynamic";
const hits = new Map<string, number[]>();

/** {store} -> one vote for the store a reader wants coupons from */
export async function POST(req: NextRequest) {
  const site = getSiteByDomain((req.headers.get("host") || "").split(":")[0].replace(/^www\./, ""));
  const { store } = (await req.json().catch(() => ({}))) as { store?: string };
  if (!site || !store || !WISH.includes(store)) return NextResponse.json({ error: "Bad request" }, { status: 400 });
  const ip = (req.headers.get("cf-connecting-ip") || req.headers.get("x-forwarded-for") || "").split(",")[0].trim(), now = Date.now();
  if (hits.size > 5000) hits.clear();
  const arr = (hits.get(ip) || []).filter((t) => now - t < 3600000);
  if (arr.length >= 30) return NextResponse.json({ error: "Too many requests" }, { status: 429 });
  arr.push(now); hits.set(ip, arr);
  await wish(site.slug, store, createHash("sha256").update(`${process.env.CRON_SECRET || ""}|${ip}`).digest("hex"));
  return NextResponse.json({ ok: true });
}
