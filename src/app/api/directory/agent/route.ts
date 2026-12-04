import { NextRequest, NextResponse } from "next/server";
import { getSiteByDomain } from "@/config/sites";
import { ownerBusinesses } from "@/lib/directory-owner";
import { agentDraft, agentAnswer, welcomeEligible, UPSELL, remember, websiteRead, agentMemory } from "@/lib/owner-agent";

/**
 * The owner's assistant. POST {t, b, mode: "draft"} → the prepared article (+ ideas, welcome price);
 * POST {t, b, q, history} → an answer. Only for a business the owner token owns.
 */
export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function POST(req: NextRequest) {
  const host = (req.headers.get("host") || "").split(":")[0].replace(/^www\./, "");
  const site = getSiteByDomain(host);
  if (!site) return NextResponse.json({ error: "Unknown site" }, { status: 400 });
  const body = await req.json().catch(() => ({}));
  const own = body.t ? await ownerBusinesses(String(body.t), site.slug) : null;
  const b = own?.businesses.find((x: { id: number }) => x.id === Number(body.b));
  if (!b) return NextResponse.json({ error: "Please open your account link again." }, { status: 401 });
  if (body.mode === "remember") {
    // "Tell me about your business": kept for every later article and answer
    await remember(b.id, String(body.facts || "").slice(0, 1200));
    return NextResponse.json({ ok: true });
  }
  if (body.mode === "draft") {
    const d = await agentDraft(b, site.slug, body.fresh === true, String(body.notes || "").trim().slice(0, 1200));
    return NextResponse.json({ draft: d, welcome: await welcomeEligible(b), siteRead: await websiteRead(b.id), known: !!(await agentMemory(b.id)) });
  }
  const q = String(body.q || "").trim();
  if (q.length < 2) return NextResponse.json({ error: "Ask a question." }, { status: 400 });
  const history = Array.isArray(body.history) ? body.history.filter((h: unknown) => h && typeof h === "object").slice(-4) : [];
  const r = await agentAnswer(b, site.slug, q, history);
  if ("limit" in r) return NextResponse.json({ answer: UPSELL, action: "spotlight" });
  return NextResponse.json(r);
}
