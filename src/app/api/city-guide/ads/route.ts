import { termFields, yearCents } from "@/lib/yearly";
import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";
import pool from "@/lib/db";
import { getSiteByDomain } from "@/config/sites";
import { guideFor } from "@/lib/city-guides";
import { ensurePaidTable, PRODUCTS, stripe, bannedReason } from "@/lib/paid";
import { geocode, guideStops, MAX_STOPS, sponsorTaken, type StopInfo } from "@/lib/guide-ads";
import { r2Put, r2Ready, r2Url } from "@/lib/r2";

/**
 * Buy a spot in a city guide (form fields: city, spot, business, line, url, email, image; a coin hunt stop adds address, offer, terms) -> Stripe Checkout.
 * With {action:"cancel", session}: stop the renewal of a sponsor or a stop; the spot stays until the paid month ends.
 */
export const dynamic = "force-dynamic";
const SPOTS = { sponsor: "guide_sponsor", casino: "guide_casino", stop: "guide_stop", "3": "guide_banner_3", "7": "guide_banner_7" } as const;
/** The papers take casino stories at the premium price; the city guides take only a licensed local casino, as the sponsor. */
const GAMBLING = /casino|gambling|sportsbook|\b(sports betting|betting|poker|slot machines?|roulette|blackjack)\b/i;
/** Online casinos are not legal in most states, Florida included, whatever they pay. */
const ONLINE = /online\s*(casinos?|slots?|poker|gambling|betting|blackjack|roulette)|(casinos?|slots?|poker) online|real money|free spins?|no deposit|(sweepstakes?|social) casinos?|play (from|at) home/i;
const bad = (error: string, status = 400) => NextResponse.json({ error }, { status });

export async function POST(req: NextRequest) {
  const site = getSiteByDomain((req.headers.get("host") || "").split(":")[0].replace(/^www\./, ""));
  if (!site) return bad("Unknown site");
  const f = await req.formData().catch(() => null);
  if (!f) return bad("Please fill in the form.");
  const v = (k: string, n: number) => { const x = f.get(k); return typeof x === "string" ? x.replace(/\s+/g, " ").trim().slice(0, n) : ""; };
  await ensurePaidTable();

  if (v("action", 10) === "cancel") {
    const { rows } = await pool.query(`SELECT stripe_subscription AS sub FROM paid_orders WHERE stripe_session = $1 AND product IN ('guide_sponsor','guide_casino','guide_stop') AND status IN ('paid','published','past_due') AND site_slug = $2`, [v("session", 200), site.slug]);
    if (!rows[0]?.sub) return bad("We couldn't find this subscription.", 404);
    const s = await stripe<{ cancel_at?: number | null; current_period_end?: number }>(`subscriptions/${rows[0].sub}`, { cancel_at_period_end: "true" }).catch(() => null);
    if (!s) return bad("That didn't work. Please try again in a minute.", 502);
    return NextResponse.json({ ok: true, until: s.cancel_at || s.current_period_end || null });
  }

  if (v("company_fax", 50)) return NextResponse.json({ ok: true }); // honeypot
  const g = guideFor(site.slug, v("city", 60));
  if (!g?.published) return bad("No guide for this city yet.", 404);
  const spot = v("spot", 10) as keyof typeof SPOTS;
  if (!Object.hasOwn(SPOTS, spot)) return bad("Choose a spot.");
  const product = SPOTS[spot], p = PRODUCTS[product], isStop = product === "guide_stop", isCasino = product === "guide_casino", monthly = isStop || isCasino || product === "guide_sponsor";
  const year = monthly && v("term", 5) === "year", cents = year ? yearCents(p.cents) : p.cents;
  const business = v("business", 80), line = v("line", 90), email = v("email", 200);
  if (business.length < 2) return bad("Enter your business name.");
  if (line.length < 8) return bad("Write one short line, for example: Boat tours from the Riverwalk, every day at 5pm.");
  let url: URL;
  try { const raw = v("url", 400); url = new URL(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`); } catch { return bad("Enter your website address."); }
  if (!/^https?:$/.test(url.protocol) || !/^[a-z0-9.-]+\.[a-z]{2,}$/i.test(url.hostname) || url.username || url.password) return bad("Enter your website address.");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return bad("Enter a valid email for your receipt.");
  const address = isStop || isCasino ? v("address", 120) : "", offer = isStop ? v("offer", 60) : "", terms = isStop ? v("terms", 140) : "";
  if (isStop && !g.landmarks) return bad("This guide has no coin hunt yet.");
  if ((isStop || isCasino) && !/^\d+\s+\S+/.test(address)) return bad("Enter the street address with its number, for example: 1600 E 8th Ave.");
  if (isStop && offer.length < 5) return bad("Write your coupon, for example: 10% off lunch.");
  if (isCasino && v("licensed", 5) !== "yes") return bad("Confirm that you represent a licensed casino people can walk into.");
  const texts = [line, url.href.replace(/[-_/.]/g, " "), business, offer, terms];
  const banned = bannedReason(...texts) || (isCasino ? (ONLINE.test(texts.join(" \n ")) ? "online casinos" : null) : GAMBLING.test(texts.join(" \n ")) ? "casinos or gambling" : null);
  if (banned) return bad(`We can't run ads related to ${banned}. Nothing was charged.`);
  if (!process.env.STRIPE_SECRET_KEY) return bad("Payments are not set up yet.", 503);
  let stop: StopInfo | null = null;
  if (isStop || isCasino) {
    if (isStop && (await guideStops(site.slug, g.slug)).length >= MAX_STOPS) return bad("All the stops are taken right now. A banner is still open.", 409);
    const at = await geocode(new RegExp(`\\b${g.abbr}\\b`).test(address) ? address : `${address}, ${g.name}, ${g.abbr}`);
    if (at === undefined) return bad("We couldn't check the address right now. Nothing was charged. Please try again in a few minutes.", 502);
    if (!at || Math.hypot((at.lat - g.lat) * 69, (at.lon - g.lon) * 69 * Math.cos((g.lat * Math.PI) / 180)) > 20) return bad(`We couldn't find that address in the ${g.name} area. Write the number and the street, without the suite.`);
    if (isStop) stop = { address, lat: at.lat, lon: at.lon, offer, terms };
  }
  if (isCasino || product === "guide_sponsor") {
    const t = await sponsorTaken(site.slug, g.slug, email);
    if (t) return bad(t === "sold" ? "The sponsor spot is taken right now. A banner is still open." : "Someone is paying for the sponsor spot right now. Try again in half an hour, or take a banner.", 409);
  }
  let img: string | null = null;
  const pic = f.get("image");
  if (pic && typeof pic !== "string" && pic.size > 0) {
    if (pic.size > 4 * 1024 * 1024 || !/^image\/(jpeg|png|webp)$/.test(pic.type)) return bad("The picture must be JPG, PNG or WebP, up to 4 MB.");
    if (r2Ready()) {
      const key = `guide-ads/${site.slug}/${Date.now()}-${crypto.randomBytes(6).toString("hex")}.${pic.type.split("/")[1].replace("jpeg", "jpg")}`;
      try { await r2Put(key, new Uint8Array(await pic.arrayBuffer()), pic.type); img = r2Url(key); }
      catch (e) { console.error("[guide-ads] upload failed:", (e as Error).message); return bad("The picture didn't upload. Try again, or continue without it.", 502); }
    }
  }
  const { rows: o } = await pool.query(
    `INSERT INTO paid_orders (site_slug, product, title, body, business, website, name, email, photo_url, cents, city, listing_category, stop_info) VALUES ($1,$2,$3,$4,$5,$6,$5,$7,$8,$9,$10,$11,$12) RETURNING id`,
    [site.slug, product, line, `${p.name}: https://${site.domain}/guide/${g.slug}${isCasino ? `\nAddress: ${address}. Not live until you press Publish.` : ""}`, business, url.href, email, img, cents, g.name, g.slug, stop && JSON.stringify(stop)]);
  const page = `https://${site.domain}/guide/${g.slug}/advertise`;
  try {
    const session = await stripe<{ id: string; url: string }>("checkout/sessions", {
      mode: monthly ? "subscription" : "payment", customer_email: email,
      "line_items[0][quantity]": "1", "line_items[0][price_data][currency]": "usd", "line_items[0][price_data][unit_amount]": String(cents),
      ...(monthly ? { ...termFields(p.cents, year), "subscription_data[metadata][kind]": product, "subscription_data[metadata][order_id]": String(o[0].id), expires_at: String(Math.floor(Date.now() / 1000) + 1830) } : {}),
      "line_items[0][price_data][product_data][name]": `${g.name} Express Guide: ${(isStop ? `coin hunt stop, ${year ? "12 months" : "monthly"}` : p.name.replace(/^City guide /, "").replace("monthly", year ? "12 months" : "monthly"))} – ${business}`.slice(0, 250),
      "metadata[order_id]": String(o[0].id), "metadata[site]": site.slug,
      success_url: `${page}?order={CHECKOUT_SESSION_ID}`, cancel_url: isStop || isCasino ? `${page}?spot=${spot}` : page,
    });
    await pool.query("UPDATE paid_orders SET stripe_session = $2 WHERE id = $1", [o[0].id, session.id]);
    return NextResponse.json({ url: session.url });
  } catch (e) {
    console.error("[guide-ads] checkout failed:", (e as Error).message);
    return bad("The payment page didn't open. Nothing was charged. Please try again.", 502);
  }
}
