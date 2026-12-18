import crypto from "crypto";
import pool from "@/lib/db";
import { llmJson } from "@/lib/llm-json";
import { proActive } from "@/lib/verified-pro";

/**
 * Verified Pro perk: when a new review is confirmed, the AI drafts the owner's
 * reply and emails it with a one-click "Publish this reply" button. Nothing is
 * published until the owner clicks.
 */
async function schema() {
  await pool.query(`CREATE TABLE IF NOT EXISTS review_reply_drafts (review_id INT PRIMARY KEY, token TEXT NOT NULL UNIQUE, reply TEXT NOT NULL, created_at TIMESTAMPTZ NOT NULL DEFAULT now(), used_at TIMESTAMPTZ)`);
}

export async function draftReplyForOwner(reviewId: number) {
  if (!process.env.RESEND_API_KEY) return;
  const { rows } = await pool.query(`SELECT r.id, r.rating, r.body, r.name, r.owner_reply, b.id AS bid, b.name AS biz, b.slug, b.site_slug, b.owner_email, b.claimed FROM business_reviews r JOIN businesses b ON b.id = r.business_id WHERE r.id = $1 AND r.verified AND NOT r.hidden`, [reviewId]);
  const r = rows[0];
  if (!r || r.owner_reply || !r.claimed || !r.owner_email) return;
  const pro = await proActive(r.bid);
  // without Verified Pro: only the hard ones (1-2 stars) get a drafted reply, to post from the dashboard
  if (!pro && r.rating > 2) return;
  await schema();
  const out = await llmJson<{ reply: string }>(`Write a short, warm, professional reply from the owner of "${r.biz}" to this customer review. Thank them by first name, respond to what they actually said, apologize sincerely if they were unhappy and invite them to get in touch, without promising refunds, discounts or anything specific. 2-4 sentences, American English, no emojis. Return JSON {"reply": "..."}.
REVIEW (${r.rating}/5 by ${r.name}): ${r.body}`, 400).catch(() => null);
  const reply = String(out?.reply || "").trim().slice(0, 1000);
  if (reply.length < 10) return;
  const token = crypto.randomBytes(20).toString("hex");
  const ins = await pool.query(`INSERT INTO review_reply_drafts (review_id, token, reply) VALUES ($1, $2, $3) ON CONFLICT (review_id) DO NOTHING RETURNING token`, [r.id, token, reply]);
  if (!ins.rows[0]) return;
  const { sites } = await import("@/config/sites");
  const site = sites[r.site_slug];
  if (!site) return;
  const { newOwnerToken } = await import("@/lib/directory-owner");
  const ot = await newOwnerToken(r.owner_email, r.site_slug);
  const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]!));
  const { customerEmail, sendCustomer } = await import("@/lib/customer-email");
  const { Resend } = await import("resend");
  await sendCustomer(new Resend(process.env.RESEND_API_KEY), site.name, {
    to: r.owner_email,
    subject: r.rating <= 2 ? `${r.biz} got a ${r.rating}-star review: a reply is ready for you` : `New ${r.rating}-star review for ${r.biz}: your reply is ready`,
    html: customerEmail({
      site: site.name, domain: site.domain,
      title: `${r.name} left a ${r.rating}-star review`,
      intro: `<p style="margin:0 0 12px">“${esc(String(r.body).slice(0, 800))}”</p><p style="margin:0 0 6px"><b>Suggested reply</b> (written for you; nothing is posted until you click):</p><p style="margin:0;padding:12px;background:#f3f4f6;border-radius:8px">${esc(reply)}</p>`,
      button: pro ? { label: "Publish this reply", href: `https://${site.domain}/api/directory/review/publish-reply?t=${token}` } : { label: "Reply from my dashboard", href: `https://${site.domain}/directory/owner?t=${ot}` },
      body: pro
        ? `<p>Want to change it first? <a href="https://${site.domain}/directory/owner?t=${ot}">Edit it in your dashboard</a>.</p><p style="color:#6b7280;font-size:13px">You get ready-made replies because your listing is Verified Pro.</p>`
        : `<p>A calm, quick reply to a hard review shows future customers you care, and they read it more than the review itself. Copy the reply above into your dashboard, change anything you like, and post it.</p><p style="color:#6b7280;font-size:13px">With Verified Pro ($9/month), every new review arrives with a reply ready to post in one click.</p>`,
    }),
  });
}

/** The one-click button: posts the drafted reply if the owner hasn't replied yet. */
export async function publishDraft(token: string) {
  await schema();
  const { rows } = await pool.query(`UPDATE review_reply_drafts SET used_at = now() WHERE token = $1 AND used_at IS NULL RETURNING review_id, reply`, [String(token).slice(0, 64)]);
  const d = rows[0];
  if (d) await pool.query(`UPDATE business_reviews SET owner_reply = $2 WHERE id = $1 AND owner_reply IS NULL`, [d.review_id, d.reply]);
  const { rows: b } = await pool.query(`SELECT b.slug FROM review_reply_drafts x JOIN business_reviews r ON r.id = x.review_id JOIN businesses b ON b.id = r.business_id WHERE x.token = $1`, [String(token).slice(0, 64)]);
  return b[0]?.slug as string | undefined;
}
