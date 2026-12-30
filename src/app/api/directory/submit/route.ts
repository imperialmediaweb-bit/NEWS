import { withHeard } from "@/lib/heard";
import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";
import pool from "@/lib/db";
import { MAX_TOWNS, parseTown, townLine } from "@/lib/town-packs";
import { getSiteByDomain } from "@/config/sites";
import { r2Put, r2Ready, r2Url } from "@/lib/r2";
import { slugOf } from "@/lib/topic-page";
import { ensurePaidTable, PRODUCTS, stripe, bannedReason } from "@/lib/paid";
import { dirSchema, getBusiness, uniqueSlug, isSpotlight, EDITABLE } from "@/lib/directory";
import { catBySlug } from "@/lib/directory-categories";
import { Resend } from "resend";
import { ADMIN_URL } from "@/lib/admin-url";

/**
 * POST (multipart) from /directory/join.
 *  mode=new   → a business not in the directory yet
 *  mode=claim → an existing listing (business_slug), with the owner's corrections
 *  tier=free  → saved for review (free listing / free claim), the newsroom is emailed
 *  tier=spotlight | spotlight_home → Stripe Checkout; on payment the listing is
 *  upgraded and the profile article goes live 24 hours later unless declined.
 */
export const dynamic = "force-dynamic";
const clean = (v: FormDataEntryValue | null, max: number) => String(v ?? "").replace(/\u0000/g, "").trim().slice(0, max);
const url = (v: string) => (v && !/^https?:\/\//i.test(v) ? `https://${v}` : v);

export async function POST(req: NextRequest) {
  const host = (req.headers.get("host") || "").split(":")[0].replace(/^www\./, "");
  const site = getSiteByDomain(host);
  if (!site) return NextResponse.json({ error: "Unknown site" }, { status: 400 });
  const f = await req.formData();
  if (clean(f.get("company_url"), 10)) return NextResponse.json({ ok: true }); // honeypot
  const mode = clean(f.get("mode"), 10) === "claim" ? "claim" : "new";
  const tier = clean(f.get("tier"), 20);
  if (!["free", "spotlight", "spotlight_home", "spotlight_bundle"].includes(tier)) return NextResponse.json({ error: "Choose a plan." }, { status: 400 });
  const d: Record<string, string> = {};
  for (const k of EDITABLE) if (k !== "photo_url") d[k] = clean(f.get(k), k === "description" ? 900 : 300);
  d.website = url(d.website); d.facebook = url(d.facebook); d.instagram = url(d.instagram);
  const owner = clean(f.get("owner_name"), 120), email = clean(f.get("owner_email"), 200);
  if (!owner || !/^[^@\s]+@[^@\s]+\.[a-z]{2,}$/i.test(email)) return NextResponse.json({ error: "Please give your name and a valid email." }, { status: 400 });
  if (clean(f.get("consent"), 5) !== "on") return NextResponse.json({ error: "Please confirm the box at the end." }, { status: 400 });
  if (!d.name || !d.city || !catBySlug(d.category)) return NextResponse.json({ error: "Business name, city and category are required." }, { status: 400 });
  if (!d.phone && !d.website) return NextResponse.json({ error: "Add a phone number or a website so customers can reach you." }, { status: 400 });
  for (const k of ["website", "facebook", "instagram"]) if (d[k] && !/^https:\/\/[^\s/]+\.[^\s]+$/i.test(d[k].replace(/^http:/, "https:"))) return NextResponse.json({ error: `The ${k} address doesn't look right.` }, { status: 400 });
  // the sender's network address, hashed: same person behind several names/emails
  const ipHash = crypto.createHash("sha256").update(`${process.env.CRON_SECRET || ""}:${req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "?"}`).digest("hex").slice(0, 32);
  const banned = bannedReason(d.name, d.description, clean(f.get("article"), 6000), d.website);
  if (banned) return NextResponse.json({ error: `We can't list businesses related to ${banned}. Nothing was charged.` }, { status: 400 });

  // other locations and towns they asked for: kept with the request; the welcome email carries the link to pay for them
  const { siteOfState } = await import("@/lib/extra-towns");
  const more = String(f.get("more_towns") || "").slice(0, 6000).split("\n").map((x) => parseTown(x)).filter((t) => t && siteOfState(t.st)).slice(0, MAX_TOWNS).map((t) => townLine(t!));
  if (more.length) d.more_towns = Array.from(new Set(more)).join("\n");

  // a client of a Spotlight pack: the place is checked before anything is saved
  const { packOf, takePlace } = await import("@/lib/spotlight-packs");
  const packKey = clean(f.get("pack"), 60), pack = packKey ? await packOf(packKey) : null;
  if (packKey) {
    if (!pack?.paid || pack.expired) return NextResponse.json({ error: "This pack link doesn't work. Open it again from our email." }, { status: 400 });
    if (!pack.left) return NextResponse.json({ error: "All the places in your pack are used." }, { status: 400 });
    if (tier !== "spotlight") return NextResponse.json({ error: "Your pack is for Business Spotlight." }, { status: 400 });
    if ((clean(f.get("article"), 6000) || d.description).length < 120) return NextResponse.json({ error: "The article needs a few sentences. Press “Write it for me”, or write it yourself." }, { status: 400 });
    if (mode === "claim") {
      const b = await getBusiness(site.slug, clean(f.get("business_slug"), 200)) as { tier?: string; tier_until?: string | null } | null;
      if (b?.tier && b.tier !== "free" && b.tier_until && new Date(b.tier_until).getTime() > Date.now()) return NextResponse.json({ error: `${d.name} already has Spotlight. No place was used.` }, { status: 400 });
    }
  }

  await dirSchema();
  // one free page per business; other locations and towns are paid (src/lib/one-free-page.ts)
  if (mode === "new" && tier === "free") {
    const { firstPageOf, oneFreeMessage } = await import("@/lib/one-free-page");
    const asked = { name: d.name, city: d.city, address: d.address, phone: d.phone, website: d.website };
    const first = await firstPageOf(asked).catch((e) => { console.error("[one-free-page]", e); return null; });
    if (first) return NextResponse.json(oneFreeMessage(asked, first, site), { status: 409 });
  }
  const photo = f.get("photo");
  if (photo && typeof photo !== "string" && photo.size > 0) {
    if (photo.size > 8 * 1024 * 1024 || !/^image\/(jpeg|png|webp)$/i.test(photo.type)) return NextResponse.json({ error: "The photo must be JPG, PNG or WebP, up to 8 MB." }, { status: 400 });
    if (r2Ready()) {
      const key = `directory/${site.slug}/${Date.now()}-${crypto.randomBytes(6).toString("hex")}.${photo.type.split("/")[1].replace("jpeg", "jpg")}`;
      // a failed photo upload must not lose the listing: save it without the photo
      try {
        await r2Put(key, new Uint8Array(await photo.arrayBuffer()), photo.type);
        d.photo_url = r2Url(key);
      } catch (e) { console.error("[directory] photo upload failed:", (e as Error).message); }
    }
  }

  // the business row: existing (claim) or a new pending one
  let businessId: number;
  let slug: string;
  if (mode === "claim") {
    const b = await getBusiness(site.slug, clean(f.get("business_slug"), 200));
    if (!b) return NextResponse.json({ error: "We couldn't find that listing." }, { status: 400 });
    businessId = b.id; slug = b.slug;
  } else {
    slug = await uniqueSlug(site.slug, d.name, slugOf(d.city));
    const { rows } = await pool.query(
      `INSERT INTO businesses (site_slug, slug, name, category, city, city_slug, address, zip, phone, website, hours, description, facebook, instagram, photo_url, owner_email, source, status)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,'owner','pending') RETURNING id`,
      [site.slug, slug, d.name, d.category, d.city, slugOf(d.city), d.address || null, d.zip || null, d.phone || null, d.website || null, d.hours || null, d.description || null, d.facebook || null, d.instagram || null, d.photo_url || null, email]
    );
    businessId = rows[0].id;
  }
  const srcInfo = withHeard(clean(f.get("src"), 1500) || JSON.stringify({ ref: req.headers.get("referer") || "" }), f.get("heard"));
  const { rows: cl } = await pool.query(`INSERT INTO business_claims (business_id, site_slug, data, name, email, source_info, ip_hash) VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING id`, [businessId, site.slug, JSON.stringify(d), owner, email, srcInfo, ipHash]);
  const claimId = cl[0].id;

  if (tier === "free") {
    // the owner of a live page used this form again: a link to their email opens the edit page with these details, to save at once
    if (mode === "claim" && process.env.RESEND_API_KEY) {
      const { rows: mine } = await pool.query(`SELECT 1 FROM businesses WHERE id = $1 AND status = 'active' AND parent_id IS NULL AND lower(owner_email) = lower($2)`, [businessId, email]);
      if (mine.length) {
        const { newOwnerToken } = await import("@/lib/directory-owner");
        const link = `https://${site.domain}/directory/owner/edit?b=${encodeURIComponent(slug)}&t=${await newOwnerToken(email, site.slug)}&c=${claimId}`;
        const x = (v: string) => v.replace(/[<>&"]/g, "");
        const sent = await new Resend(process.env.RESEND_API_KEY).emails.send({
          from: `${site.name} <contact@alabama-express.com>`, to: email, subject: `Save the changes to ${d.name}`.slice(0, 180),
          html: `<p>Hi,</p><p>You asked to change the page of <b>${x(d.name)}</b> on ${site.name}. Open this link, check the details and press “Save changes”. They show on your page right away.</p><p><a href="${link}" style="background:#111;color:#fff;padding:12px 20px;text-decoration:none;font-weight:bold">Check and save</a></p><p>The link works for 7 days. If you didn't ask for this, ignore this email.</p>`,
        }).then((r) => !r.error).catch(() => false);
        if (sent) return NextResponse.json({ ok: true, confirm: true });
      }
    }
    // free listings and claims are approved automatically (src/lib/auto-approve.ts): no email to the admin;
    // the doubtful ones wait in /admin/directory
    if (process.env.RESEND_API_KEY && process.env.NOTIFY_FREE_LISTINGS === "1") {
      await new Resend(process.env.RESEND_API_KEY).emails.send({
        from: `${site.name} <contact@alabama-express.com>`, to: process.env.SUBMISSIONS_EMAIL || "ainewss2023@gmail.com",
        subject: `[Directory] ${mode === "claim" ? "Claim" : "New free listing"}: ${d.name} (${d.city})`.slice(0, 180),
        html: `<p>${mode === "claim" ? "Claim request" : "New free listing"} on ${site.name}: <b>${d.name}</b>, ${d.city}, from ${owner} &lt;${email}&gt;.</p><p><a href="${ADMIN_URL}/admin/directory">Approve or reject</a></p>`,
      }).catch(() => null);
    }
    // right after listing: a short review of how it went (about the guide, shown only with consent)
    const { testimonialSig } = await import("@/lib/guide-testimonials");
    const { claimKey, subjectOf } = await import("@/lib/spotlight-offer");
    const offer = await subjectOf(site.slug, claimKey(claimId)).then((x) => (x && !isSpotlight(x.b) ? claimKey(claimId) : null)).catch(() => null);
    return NextResponse.json({ ok: true, review: true, offer, testimonial: `/directory/testimonial?b=${businessId}&s=${testimonialSig(businessId)}` });
  }

  if (!pack && !process.env.STRIPE_SECRET_KEY) return NextResponse.json({ error: "Payments are not set up yet." }, { status: 503 });
  // a customer who types the button's words ("Write it for me") as the headline gets the standard one
  const typed = clean(f.get("article_title"), 140);
  const title = (typed && !/^\W*(write|improve|make|do)\b.*\b(for me|my text|it)\W*$/i.test(typed) && typed.length >= 12 ? typed : "") || `${d.name}: a ${catBySlug(d.category)!.one} in ${d.city}`;
  const article = clean(f.get("article"), 6000) || d.description;
  if (article.length < 120) return NextResponse.json({ error: "The Spotlight article needs a few sentences. Use \"Write it for me\" or write it yourself." }, { status: 400 });
  await ensurePaidTable();
  if (pack) {
    const used = await takePlace(pack, { site_slug: site.slug, title, body: article, business: d.name, website: d.website || null, name: owner, email, photo_url: d.photo_url || null, city: d.city, phone: d.phone || null, business_id: businessId });
    if (!used) return NextResponse.json({ error: "All the places in your pack are used." }, { status: 400 });
    await pool.query(`UPDATE business_claims SET order_id = $2 WHERE id = $1`, [claimId, used.id]);
    const { activateSpotlight } = await import("@/lib/spotlight-activate");
    await activateSpotlight(used, claimId, false);
    if (process.env.RESEND_API_KEY) {
      const e = (x: string) => x.replace(/[<>&"]/g, "");
      await new Resend(process.env.RESEND_API_KEY).emails.send({
        from: `${site.name} <contact@alabama-express.com>`, to: process.env.SUBMISSIONS_EMAIL || "ainewss2023@gmail.com",
        subject: `[Spotlight pack] ${d.name} (${d.city}), place ${pack.used.length + 1} of ${pack.total}`.slice(0, 180),
        html: `<p><b>${e(d.name)}</b>, ${e(d.city)}, was added from a paid pack by ${e(owner)} (${e(email)}). The listing is first in its town now. The article goes live in 24 hours. To stop it, open <a href="${ADMIN_URL}/admin/paid">paid orders</a>: declining gives the place back to the pack.</p>`,
      }).catch(() => null);
    }
    return NextResponse.json({ ok: true, packLeft: Math.max(0, pack.left - 1), slug });
  }
  const p = PRODUCTS[tier as "spotlight" | "spotlight_home" | "spotlight_bundle"];
  const { rows: o } = await pool.query(
    `INSERT INTO paid_orders (site_slug, product, title, body, business, website, name, email, photo_url, cents, city, phone, business_id, source_info)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14) RETURNING id`,
    [site.slug, tier, title, article, d.name, d.website || null, owner, email, d.photo_url || null, p.cents, d.city, d.phone || null, businessId, srcInfo]
  );
  const orderId = o[0].id;
  await pool.query(`UPDATE business_claims SET order_id = $2 WHERE id = $1`, [claimId, orderId]);
  const session = await stripe<{ id: string; url: string }>("checkout/sessions", {
    mode: "payment",
    customer_email: email,
    "line_items[0][quantity]": "1",
    "line_items[0][price_data][currency]": "usd",
    "line_items[0][price_data][unit_amount]": String(p.cents),
    "line_items[0][price_data][product_data][name]": `${p.name}: ${d.name} on ${site.name}`.slice(0, 250),
    "metadata[order_id]": String(orderId),
    "metadata[site]": site.slug,
    "metadata[claim_id]": String(claimId),
    success_url: `https://${site.domain}/directory/join?paid=1&b=${encodeURIComponent(slug)}`,
    cancel_url: `https://${site.domain}/directory/join?cancelled=1`,
  });
  await pool.query("UPDATE paid_orders SET stripe_session = $2 WHERE id = $1", [orderId, session.id]);
  return NextResponse.json({ url: session.url });
}
