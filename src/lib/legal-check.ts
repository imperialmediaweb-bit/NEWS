import pool from "@/lib/db";
import { llmJson } from "@/lib/llm-json";

/**
 * Before a paid article goes live by itself: a check for what could bring a lawsuit or a complaint.
 * "ok" publishes as before; "hold" keeps it off the site until the editor presses Publish or
 * Decline in /admin/paid. The banned-subjects list already ran before payment.
 */
let ready: Promise<unknown> | null = null;
const schema = () => (ready ??= pool.query(`ALTER TABLE paid_orders ADD COLUMN IF NOT EXISTS legal_check TEXT`).catch(() => { ready = null; }));

export type LegalVerdict = { risk: "ok" | "hold"; reasons: string[] };

export async function legalCheck(o: { product: string; title: string; body: string; business?: string | null; website?: string | null }): Promise<LegalVerdict | null> {
  const prompt = `You are the legal reviewer of a U.S. local news website. A customer paid to publish the ${o.product.replace("_", " ")} below; it will be labelled as paid content. Decide if it can go live without an editor, or must be HELD for a human because it could bring a lawsuit, a takedown or a serious complaint.

HOLD if any of these is true:
- It accuses a named, identifiable private person or a named company of a crime, abuse, fraud or misconduct, as fact, without saying it is an allegation or a charge, or without a court case, an arrest or an official source.
- It names or identifies a victim of sexual abuse, a minor in a crime or legal matter, or gives private details of a person (home address, private phone, health, immigration status).
- It makes medical or health claims (cures, treats, prevents a disease), or promises financial returns or guaranteed legal outcomes.
- It promotes online gambling, or anything illegal in the U.S., or looks like a scam, impersonation of a brand or a public office, or a fake news story.
- It attacks people for race, religion, sex, origin, or is hate or harassment.
- It looks copied word for word from another outlet's news article (not the customer's own release).
- It is about an election or a candidate and makes factual claims that could be false.
- It is spam written for a link, not for readers: stuffed with repeated keywords, or a generic list or how-to about online services with no real local business, person or event behind it (essay writing, VPNs, crypto or forex trading, loans, SEO or backlink services, replica goods, adult sites), or mostly a vehicle for links.
- It is unreadable: machine-like gibberish, mostly repeated phrases, or text that says nothing.

Otherwise it is OK: ordinary company news, events, openings, awards, hires, product launches, and lawsuits or legal news written as allegations with a source are OK.

Answer only JSON: {"risk":"ok"|"hold","reasons":["short reason", ...]} (reasons empty when ok).

Company: ${o.business || ""}
Website: ${o.website || ""}
Title: ${o.title}
Text:
${o.body.slice(0, 9000)}`;
  const out = await llmJson<LegalVerdict>(prompt, 600).catch(() => null);
  if (!out || (out.risk !== "ok" && out.risk !== "hold")) return null;
  return { risk: out.risk, reasons: Array.isArray(out.reasons) ? out.reasons.map(String).slice(0, 5) : [] };
}

/**
 * For the auto-publish cron: true when the order may go live now. A hold takes it out of the
 * automatic queue and tells the editor; no answer from the checker means "try again next run",
 * and after 6 hours without an answer it is held too, never published unchecked.
 */
export async function clearToPublish(o: { id: number; product: string; title: string; body: string; business?: string | null; website?: string | null; site_slug: string; paid_at?: string | null; legal_check?: string | null }): Promise<boolean> {
  await schema();
  if (o.legal_check === "ok") return true;
  if (o.legal_check?.startsWith("hold")) return false;
  // a text carrying more than 2 web addresses is a link vehicle, not news: held without asking the model
  const urls = (o.body.match(/https?:\/\/|\bwww\.[a-z0-9-]+\.[a-z]{2,}/gi) || []).length;
  const v = urls > 2 ? { risk: "hold" as const, reasons: [`${urls} web addresses in the text (at most 2)`] } : await legalCheck(o);
  const stale = o.paid_at && Date.now() - new Date(o.paid_at).getTime() > 6 * 3600e3;
  if (!v && !stale) return false;
  const verdict: LegalVerdict = v || { risk: "hold", reasons: ["the automatic check did not answer for 6 hours"] };
  if (verdict.risk === "ok") {
    await pool.query(`UPDATE paid_orders SET legal_check = 'ok' WHERE id = $1`, [o.id]);
    return true;
  }
  await pool.query(`UPDATE paid_orders SET legal_check = $2, auto_publish_at = NULL WHERE id = $1`, [o.id, `hold: ${verdict.reasons.join("; ")}`.slice(0, 1000)]);
  if (process.env.RESEND_API_KEY) {
    const { sites } = await import("@/config/sites");
    const { Resend } = await import("resend");
    const site = sites[o.site_slug];
    const e = (x: string) => x.replace(/[<>&"]/g, (c) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", '"': "&quot;" })[c]!);
    await new Resend(process.env.RESEND_API_KEY).emails.send({
      from: `${site?.name || "Express"} <contact@alabama-express.com>`, to: process.env.SUBMISSIONS_EMAIL || "ainewss2023@gmail.com",
      subject: `[HOLD] Check before publishing: ${o.title}`.slice(0, 180),
      html: `<p>This paid article was <b>not published automatically</b>, because it could bring a legal problem:</p><ul>${verdict.reasons.map((r) => `<li>${e(r)}</li>`).join("")}</ul><p><b>${e(o.title)}</b> (${e(o.business || "")}, ${e(site?.name || o.site_slug)})</p><p>Open <a href="https://${site?.domain || "alabama-express.com"}/admin/paid">admin / paid</a> and press <b>Publish</b> if it is fine, or <b>Decline</b>.</p>`,
    }).catch(() => null);
    // the customer was told "live in about 30 minutes": tell them an editor is looking at it first
    const to = (o as { email?: string | null }).email;
    if (to) {
      const { sendCustomer } = await import("@/lib/customer-email");
      await sendCustomer(new Resend(process.env.RESEND_API_KEY), site?.name || "Express", {
        to, replyTo: process.env.SUBMISSIONS_EMAIL || "ainewss2023@gmail.com",
        subject: `${site?.name || "Express"}: your article is with an editor`,
        html: `<p>Hello,</p><p>Thank you for your order. Before <b>${e(o.title)}</b> goes live, one of our editors is reading it, so it will take a little longer than the usual 30 minutes, at most one business day.</p><p>You don't need to do anything. We'll email you the link as soon as it is published, or write to you if something needs to change.</p><p>${e(site?.name || "Express")}</p>`,
      }).catch(() => null);
    }
  }
  return false;
}
