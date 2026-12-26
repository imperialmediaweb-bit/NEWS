import { withHeard } from "@/lib/heard";
import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";
import pool from "@/lib/db";
import { getSiteByDomain } from "@/config/sites";
import { r2Put, r2Ready, r2Url } from "@/lib/r2";
import { ensurePaidTable, PRODUCTS, PREMIUM_CENTS, stripe, bannedReason, isPremium, LISTING_CATEGORIES, SPOTLIGHT_ADDON_CENTS, type Product } from "@/lib/paid";
import { catBySlug } from "@/lib/directory-categories";
import { ownerBusinesses } from "@/lib/directory-owner";
import { welcomeEligible, WELCOME_CENTS } from "@/lib/owner-agent";

/** POST /api/paid/checkout (multipart) — saves the order, returns the Stripe Checkout URL. */
export const dynamic = "force-dynamic";

const clean = (v: FormDataEntryValue | null, max: number) => String(v ?? "").replace(/\u0000/g, "").trim().slice(0, max);

export async function POST(req: NextRequest) {
  if (!process.env.STRIPE_SECRET_KEY) return NextResponse.json({ error: "Payments are not set up yet." }, { status: 503 });
  const host = (req.headers.get("host") || "").split(":")[0].replace(/^www\./, "");
  const site = getSiteByDomain(host);
  if (!site) return NextResponse.json({ error: "Unknown site" }, { status: 400 });
  const form = await req.formData();
  if (clean(form.get("company_url"), 10)) return NextResponse.json({ ok: true }); // honeypot
  const product = clean(form.get("product"), 20) as Product;
  if (!(product in PRODUCTS)) return NextResponse.json({ error: "Unknown product" }, { status: 400 });
  const isListing = product === "listing";
  const title = isListing ? clean(form.get("business"), 160) : clean(form.get("title"), 160);
  const city = clean(form.get("city"), 80);
  const phone = clean(form.get("phone"), 40);
  const listingCategory = clean(form.get("listing_category"), 60);
  const body = clean(form.get("body"), 6000);
  const name = clean(form.get("name"), 120);
  const email = clean(form.get("email"), 200);
  const business = clean(form.get("business"), 160);
  const website = clean(form.get("website"), 300);
  if (isListing) {
    if (title.length < 2 || body.length < 40) return NextResponse.json({ error: "Please give the business name and a short description (40+ characters)." }, { status: 400 });
    if (!city || !(LISTING_CATEGORIES as readonly string[]).includes(listingCategory)) return NextResponse.json({ error: "Please choose a category and the city." }, { status: 400 });
  } else if (title.length < 8 || body.length < 80) return NextResponse.json({ error: "Please add a headline and at least a short paragraph." }, { status: 400 });
  if (!name || !/^[^@\s]+@[^@\s]+\.[a-z]{2,}$/i.test(email)) return NextResponse.json({ error: "Please give your name and a valid email." }, { status: 400 });
  const bizStory = product === "owner_interview" || product === "grand_opening";
  if ((product === "sponsored" || product === "featured" || product === "press_release" || isListing || bizStory) && !business) return NextResponse.json({ error: "Please give the business name." }, { status: 400 });
  if (website && !/^https?:\/\//i.test(website)) return NextResponse.json({ error: "The website must start with http:// or https://" }, { status: 400 });
  if (form.get("consent") !== "on") return NextResponse.json({ error: "Please confirm the terms box." }, { status: 400 });
  if (product === "sponsored" || product === "featured" || product === "press_release" || isListing || bizStory) {
    const banned = bannedReason(title, body, business, website);
    if (banned) return NextResponse.json({ error: `We don't publish sponsored content about ${banned}. Nothing was charged.` }, { status: 400 });
  }

  let photoUrl: string | null = null;
  const photo = form.get("photo");
  if (photo && typeof photo !== "string" && photo.size > 0) {
    if (photo.size > 8 * 1024 * 1024 || !/^image\/(jpeg|png|webp)$/i.test(photo.type)) return NextResponse.json({ error: "The photo must be JPG, PNG or WebP, up to 8 MB." }, { status: 400 });
    if (r2Ready()) {
      const key = `paid/${site.slug}/${Date.now()}-${crypto.randomBytes(6).toString("hex")}.${photo.type.split("/")[1].replace("jpeg", "jpg")}`;
      await r2Put(key, new Uint8Array(await photo.arrayBuffer()), photo.type);
      photoUrl = r2Url(key);
    }
  }
  // up to two more photos, placed inside the story
  const extraUrls: string[] = [];
  for (const x of form.getAll("photo_extra").slice(0, 2)) {
    if (typeof x === "string" || x.size === 0) continue;
    if (x.size > 8 * 1024 * 1024 || !/^image\/(jpeg|png|webp)$/i.test(x.type)) return NextResponse.json({ error: "Photos must be JPG, PNG or WebP, up to 8 MB." }, { status: 400 });
    if (!r2Ready()) continue;
    const key = `paid/${site.slug}/${Date.now()}-${crypto.randomBytes(6).toString("hex")}.${x.type.split("/")[1].replace("jpeg", "jpg")}`;
    await r2Put(key, new Uint8Array(await x.arrayBuffer()), x.type);
    extraUrls.push(r2Url(key));
  }

  await ensurePaidTable();
  const p = PRODUCTS[product];
  // casinos, gaming and 18+ shows are published at the premium price
  const isSponsored = product === "sponsored" || product === "featured" || product === "press_release";
  const premium = isSponsored && isPremium(title, body, business, website);
  const addon = product === "featured" ? Number(process.env.PRICE_FEATURE_ADDON_CENTS || 10000) : 0;
  const addonCat = product === "press_release" && form.get("addon_spotlight") === "on" ? clean(form.get("addon_category"), 60) : "";
  if (addonCat && (!catBySlug(addonCat) || !city)) return NextResponse.json({ error: "For the launch pack, choose your field and give your city or town." }, { status: 400 });
  let cents = (premium ? PREMIUM_CENTS + addon : p.cents) + (addonCat ? SPOTLIGHT_ADDON_CENTS : 0);
  // welcome price from the owner's assistant: a business that joined within 7 days, first purchase, same email
  const ownerT = clean(form.get("owner_t"), 64), ownerB = Number(form.get("owner_b") || 0);
  if (product === "press_release" && !premium && !addonCat && ownerT && ownerB) {
    const own = await ownerBusinesses(ownerT, site.slug).catch(() => null);
    const b = own?.businesses.find((x: { id: number }) => x.id === ownerB);
    if (b && own!.email.toLowerCase() === email.toLowerCase() && (await welcomeEligible(b))) cents = WELCOME_CENTS;
  }
  // the free article earned with the sticker or the badge: once per business, no payment
  const rewardT = clean(form.get("reward_t"), 64), rewardB = Number(form.get("reward_b") || 0);
  if (product === "owner_interview" && rewardT && rewardB) {
    const own = await ownerBusinesses(rewardT, site.slug).catch(() => null);
    const biz = own?.businesses.find((x: { id: number }) => x.id === rewardB);
    const { rewardOf } = await import("@/lib/sticker-reward");
    const rw = biz ? await rewardOf(biz.id) : null;
    if (!biz || !rw || rw.status !== "approved" || rw.used_order) return NextResponse.json({ error: "This free article isn't available. Open the link from your owner account again." }, { status: 400 });
    const { rows: fr } = await pool.query(
      `INSERT INTO paid_orders (site_slug, product, title, body, business, website, name, email, photo_url, cents, city, phone, source_info, status, paid_at, auto_publish_at, business_id)
       VALUES ($1,'owner_interview',$2,$3,$4,$5,$6,$7,$8,0,$9,$10,'sticker-reward','paid',now(),now() + interval '30 minutes',$11) RETURNING id`,
      [site.slug, title, body, business || biz.name, website || biz.website || null, name, email, photoUrl, city || biz.city || null, phone || null, biz.id]);
    await pool.query(`UPDATE sticker_rewards SET used_order = $2 WHERE id = $1 AND used_order IS NULL`, [rw.id, fr[0].id]);
    return NextResponse.json({ url: `https://${site.domain}/meet-the-owner?paid=1&free=1` });
  }
  const { rows } = await pool.query(
    `INSERT INTO paid_orders (site_slug, product, title, body, business, website, name, email, photo_url, cents, city, phone, listing_category, source_info, addon_spotlight)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15) RETURNING id`,
    [site.slug, product, title, body, business || null, website || null, name, email, photoUrl, cents, city || null, phone || null, listingCategory || null,
     withHeard(String(form.get("src") || "").slice(0, 1500) || JSON.stringify({ ref: req.headers.get("referer") || "" }), form.get("heard")), addonCat || null]
  );
  const id = rows[0].id;
  if (extraUrls.length) await pool.query("UPDATE paid_orders SET extra_photos = $2 WHERE id = $1", [id, JSON.stringify(extraUrls)]);
  const back = product === "obituary" ? "obituaries/submit" : isListing ? "directory/join" : product === "press_release" ? "press-release" : product === "owner_interview" ? "meet-the-owner" : product === "grand_opening" ? "grand-opening" : "promote";
  const session = await stripe<{ id: string; url: string }>("checkout/sessions", {
    mode: isListing ? "subscription" : "payment",
    ...(isListing ? { "line_items[0][price_data][recurring][interval]": "month", "subscription_data[metadata][order_id]": String(id) } : {}),
    customer_email: email,
    "line_items[0][quantity]": "1",
    "line_items[0][price_data][currency]": "usd",
    "line_items[0][price_data][unit_amount]": String(cents),
    "line_items[0][price_data][product_data][name]": `${p.name}${premium ? " (casino, gaming or 18+ entertainment)" : ""}${addonCat ? " + Business Spotlight, 12 months" : ""} — ${site.name}`,
    "metadata[order_id]": String(id),
    "metadata[site]": site.slug,
    success_url: `https://${site.domain}/${back}?paid=1`,
    cancel_url: `https://${site.domain}/${back}?cancelled=1`,
  });
  await pool.query("UPDATE paid_orders SET stripe_session = $2 WHERE id = $1", [id, session.id]);
  return NextResponse.json({ url: session.url });
}
