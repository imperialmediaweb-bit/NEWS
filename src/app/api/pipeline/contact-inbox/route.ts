import { NextRequest, NextResponse } from "next/server";
import PostalMime from "postal-mime";
import { getSiteByDomain } from "@/config/sites";
import { handleContactMail, recentContactLog } from "@/lib/contact-inbox";

/**
 * contact@{paper}: the Email Worker forwards each message to the newsroom inbox, then POSTs a copy
 * here for the automatic answers (see lib/contact-inbox). GET lists what was done. Bearer CRON_SECRET.
 */
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const auth = (req: NextRequest) => !!process.env.CRON_SECRET && req.headers.get("authorization") === `Bearer ${process.env.CRON_SECRET}`;

export async function POST(req: NextRequest) {
  if (!auth(req)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (process.env.CONTACT_AUTOREPLY === "0") return NextResponse.json({ skipped: "auto answers off" });
  const to = (req.headers.get("x-envelope-to") || "").toLowerCase();
  const site = getSiteByDomain(to.split("@")[1] || "");
  if (!site) return NextResponse.json({ skipped: `no site for ${to}` });
  const mail = await PostalMime.parse(await req.arrayBuffer());
  const h = (name: string) => (mail.headers || []).find((x) => x.key.toLowerCase() === name)?.value || "";
  const text = (mail.text || (mail.html || "").replace(/<style[\s\S]*?<\/style>/gi, " ").replace(/<[^>]+>/g, " ")).replace(/[ \t]+/g, " ").trim();
  const r = await handleContactMail(site, {
    from: mail.from?.address || "", fromName: mail.from?.name || "", subject: (mail.subject || "").trim(), text,
    autoSubmitted: /auto-(generated|replied)/i.test(h("auto-submitted")) || /bulk|list|junk/i.test(h("precedence")),
    listMail: !!h("list-unsubscribe") || !!h("list-id"), inReplyTo: mail.inReplyTo || "",
  }, req.headers.get("x-dry-run") === "1");
  return NextResponse.json(r);
}

export async function GET(req: NextRequest) {
  if (!auth(req)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  return NextResponse.json({ recent: await recentContactLog(Number(req.nextUrl.searchParams.get("limit") || 50)) });
}
