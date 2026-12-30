import { NextRequest, NextResponse } from "next/server";
import pool from "@/lib/db";

/**
 * Admin correction of a listing (renamed business, new website...):
 *   GET ?site=florida-express&q=Bonobo                 -> find listings by name
 *   GET ?id=123&name=New%20Name&website=https://...   -> update those fields
 */
export const dynamic = "force-dynamic";
// the cron secret, or a separate directory-admin key (ADMIN_API_KEY) that can be changed without touching cron
function authorized(req: NextRequest) {
  const key = req.nextUrl.searchParams.get("key") || req.headers.get("authorization")?.replace("Bearer ", "") || "";
  return !!key && [process.env.CRON_SECRET, process.env.ADMIN_API_KEY].some((k) => !!k && k.length >= 20 && key === k);
}

/** POST ?id=123 with an image body (JPEG/PNG/WebP): the listing's main photo, or with &logo=1 its logo, kept in R2. */
export async function POST(req: NextRequest) {
  if (!authorized(req)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const id = Number(req.nextUrl.searchParams.get("id"));
  const buf = Buffer.from(await req.arrayBuffer());
  if (!id || buf.length < 1000 || buf.length > 8e6) return NextResponse.json({ error: "id and an image up to 8 MB are required" }, { status: 400 });
  const sharp = (await import("sharp")).default;
  const img = await sharp(buf).rotate().resize(1200, 1200, { fit: "inside", withoutEnlargement: true }).jpeg({ quality: 86, mozjpeg: true }).toBuffer().catch(() => null);
  if (!img) return NextResponse.json({ error: "not an image" }, { status: 400 });
  const { r2Put, r2Url } = await import("@/lib/r2");
  const logo = req.nextUrl.searchParams.get("logo") === "1";
  const k = `listing-${logo ? "logos" : "photos"}/${id}-${Date.now().toString(36)}.jpg`;
  await r2Put(k, new Uint8Array(img), "image/jpeg");
  await pool.query(`ALTER TABLE businesses ADD COLUMN IF NOT EXISTS logo_url TEXT`);
  const { rows } = await pool.query(`UPDATE businesses SET ${logo ? "logo_url" : "photo_url"} = $2, updated_at = now() WHERE id = $1 RETURNING id, name, slug, photo_url, logo_url`, [id, r2Url(k)]);
  return NextResponse.json({ updated: rows[0] || null });
}

export async function GET(req: NextRequest) {
  const p = req.nextUrl.searchParams;
  if (!authorized(req)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  // ?stuck=1: listings still 'pending' with no request waiting in the approval queue (nobody can approve them there)
  // ideas=1: what owners asked us to build, newest first
  if (p.get("ideas") === "1") {
    const { rows } = await pool.query(`SELECT i.created_at, i.site_slug, COALESCE(b.name, i.business_name) AS name, b.city, b.category, i.email, i.idea FROM owner_ideas i LEFT JOIN businesses b ON b.id = i.business_id ORDER BY i.id DESC LIMIT 200`).catch(() => ({ rows: [] }));
    return NextResponse.json({ ideas: rows });
  }
  // vet=364,366: old waiting requests that look like real businesses; only these may be approved from the backlog
  if (p.get("vet")) {
    const { dirSchema } = await import("@/lib/directory");
    await dirSchema();
    const ids = p.get("vet")!.split(",").map(Number).filter((n) => Number.isInteger(n) && n > 0).slice(0, 300);
    const { rowCount } = await pool.query(`UPDATE business_claims SET vetted = TRUE WHERE id = ANY($1::int[]) AND status = 'pending'`, [ids]);
    return NextResponse.json({ vetted: rowCount });
  }
  // reject=125,126: turn down waiting requests by number (nothing else is touched, no email is sent)
  if (p.get("reject")) {
    const ids = p.get("reject")!.split(",").map(Number).filter((n) => Number.isInteger(n) && n > 0).slice(0, 50);
    const { rows } = await pool.query(`UPDATE business_claims SET status = 'rejected', reviewed_by = 'admin', reviewed_at = now() WHERE id = ANY($1::int[]) AND status = 'pending' AND order_id IS NULL RETURNING id, business_id, data->>'name' AS name`, [ids]);
    await pool.query(`UPDATE businesses SET status = 'hidden', updated_at = now() WHERE id = ANY($1::int[]) AND status = 'pending'`, [rows.map((r) => r.business_id)]);
    return NextResponse.json({ rejected: rows });
  }
  // detail=468,469: what those waiting requests say (read-only), with the page the sender already has, if any
  if (p.get("detail")) {
    await (await import("@/lib/directory")).dirSchema();
    const { rows } = await pool.query(
      `SELECT c.id, c.status, c.site_slug, c.email, c.offer_of, c.offer_note, c.name AS sender, c.reviewed_by, b.status AS biz_status, b.slug, c.data->>'name' AS name, c.data->>'city' AS city, c.data->>'address' AS address, c.data->>'phone' AS phone, c.data->>'website' AS website, left(c.data->>'description', 160) AS about, c.data->>'more_towns' AS more_towns,
              (SELECT string_agg(o.site_slug || '/' || o.slug, ', ') FROM businesses o WHERE lower(o.owner_email) = lower(c.email) AND o.claimed AND o.status = 'active') AS has
         FROM business_claims c JOIN businesses b ON b.id = c.business_id WHERE c.id = ANY($1::int[]) ORDER BY c.id`, [p.get("detail")!.split(",").map(Number).filter((n) => Number.isInteger(n) && n > 0).slice(0, 300)]);
    return NextResponse.json({ rows });
  }
  // offer=468:469,470: the first request gets the free page, the others become its paid towns (one email, sent by the half-hour run)
  if (p.get("offer")) {
    const [first, rest = ""] = p.get("offer")!.split(":");
    if (!/^\d+$/.test(first)) return NextResponse.json({ error: "offer=first:other,other" }, { status: 400 });
    const { pickOffer } = await import("@/lib/town-offers");
    return NextResponse.json({ marked: await pickOffer(Number(first), rest.split(",").map(Number).filter((n) => Number.isInteger(n) && n > 0).slice(0, 60), p.get("sure") === "1", p.get("noaddr") === "1", p.get("agency") === "1" ? "agency" : null) });
  }
  // queue=1: read-only picture of the requests waiting for approval, oldest first
  if (p.get("queue") === "1") {
    const { rows } = await pool.query(
      `SELECT c.id, c.created_at, c.site_slug, c.name AS sender, c.data->>'name' AS biz, c.data->>'city' AS city, c.data->>'category' AS category, c.data->>'website' AS website,
              length(regexp_replace(coalesce(c.data->>'phone', ''), '\\D', '', 'g')) >= 10 AS phone, b.status AS biz_status,
              (SELECT COUNT(*)::int FROM business_claims e WHERE (lower(e.name) = lower(c.name) OR (c.ip_hash IS NOT NULL AND e.ip_hash = c.ip_hash)) AND e.created_at BETWEEN c.created_at - interval '24 hours' AND c.created_at + interval '24 hours') AS near
         FROM business_claims c JOIN businesses b ON b.id = c.business_id WHERE c.status = 'pending' AND c.order_id IS NULL ORDER BY c.id LIMIT 2000`);
    const { rows: done } = await pool.query(`SELECT to_char(reviewed_at, 'YYYY-MM-DD') AS day, status, reviewed_by, COUNT(*)::int AS n FROM business_claims WHERE reviewed_at > now() - interval '20 days' GROUP BY 1, 2, 3 ORDER BY 1`);
    return NextResponse.json({ waiting: rows.length, rows, done });
  }
  // ?changes=1: requests waiting on listings that are already live, with what they would change
  // ?changes=1&apply=1,2: put those in place (only from the owner's own email; no email goes out)
  if (p.get("changes") === "1") {
    const { sites } = await import("@/config/sites");
    const { waitingChanges, editListing, refreshListing } = await import("@/lib/listing-edit");
    const ids = (p.get("apply") || "").split(",").map(Number).filter(Boolean);
    const all = await waitingChanges();
    if (!ids.length) return NextResponse.json({ changes: all });
    const done = [];
    for (const w of all.filter((x) => ids.includes(x.id) && x.same_email && x.claimed)) {
      const { rows: [biz] } = await pool.query(`SELECT * FROM businesses WHERE id = $1`, [w.business_id]);
      const r = await editListing(biz, Object.fromEntries(Object.entries(w.diff).map(([k, v]) => [k, String((v as unknown[])[1])])), { hideAddress: false, site: w.site, email: biz.owner_email, owner: "" });
      await refreshListing(sites[w.site]?.domain || "", w.slug);
      done.push({ id: w.id, slug: w.slug, ...r });
    }
    return NextResponse.json({ done });
  }
  if (p.get("stuck") === "1") {
    const { rows } = await pool.query(
      `SELECT b.id, b.site_slug, b.name, b.city, b.category, b.phone, b.website, b.owner_email, b.created_at,
              (SELECT string_agg(c.status || COALESCE(':' || c.reviewed_by, '') || CASE WHEN c.order_id IS NOT NULL THEN ':order' ELSE '' END, ', ') FROM business_claims c WHERE c.business_id = b.id) AS claims
         FROM businesses b
        WHERE b.status = 'pending' AND NOT EXISTS (SELECT 1 FROM business_claims c WHERE c.business_id = b.id AND c.status = 'pending' AND c.order_id IS NULL)
        ORDER BY b.id DESC LIMIT 300`);
    return NextResponse.json({ stuck: rows });
  }
  // ?create=1&site=...&name=...&category=...&city=...: a listing requested by its owner (verified, active)
  if (p.get("create") === "1") {
    const { dirSchema, uniqueSlug } = await import("@/lib/directory");
    const { catBySlug } = await import("@/lib/directory-categories");
    const { slugOf } = await import("@/lib/topic-page");
    await dirSchema();
    const site = p.get("site") || "", name = (p.get("name") || "").slice(0, 160), city = (p.get("city") || "").slice(0, 120), cat = p.get("category") || "";
    if (!site || !name || !city || !catBySlug(cat)) return NextResponse.json({ error: "site, name, city and a valid category are required" }, { status: 400 });
    const slug = await uniqueSlug(site, name, slugOf(city));
    const { rows } = await pool.query(
      // claimed only with an owner email: a page marked "claimed" with nobody behind it couldn't be claimed or edited
      `INSERT INTO businesses (site_slug, slug, name, category, city, city_slug, address, zip, phone, website, description, owner_email, source, status, claimed)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,'owner','active',$12::text IS NOT NULL) RETURNING id, slug`,
      [site, slug, name, cat, city, slugOf(city), p.get("address"), p.get("zip"), p.get("phone"), p.get("website"), p.get("description"), p.get("owner_email")]);
    return NextResponse.json({ created: rows[0] });
  }
  const id = Number(p.get("id"));
  if (!id) {
    const { rows } = await pool.query(`SELECT id, name, slug, city, website, phone, owner_email, status FROM businesses WHERE site_slug = $1 AND name ILIKE $2 ORDER BY id LIMIT 20`, [p.get("site") || "", `%${p.get("q") || "§"}%`]);
    return NextResponse.json({ found: rows });
  }
  // ?id=&ownerlink=1: a fresh 7-day account link for the business's owner (to send by hand, or to check the account)
  if (p.get("ownerlink") === "1") {
    const { rows: o } = await pool.query(`SELECT owner_email, site_slug FROM businesses WHERE id = $1`, [id]);
    if (!o[0]?.owner_email) return NextResponse.json({ error: "no owner email" }, { status: 400 });
    const { newOwnerToken } = await import("@/lib/directory-owner");
    const { sites } = await import("@/config/sites");
    return NextResponse.json({ link: `https://${sites[o[0].site_slug]?.domain}/directory/owner?t=${await newOwnerToken(o[0].owner_email, o[0].site_slug)}` });
  }
  const sets: string[] = [], vals: unknown[] = [id];
  // booking_url: the business's own online booking page, shown as a "Book online" button (https only)
  const bu = p.get("booking_url");
  if (bu !== null) {
    await pool.query(`ALTER TABLE businesses ADD COLUMN IF NOT EXISTS booking_url TEXT`);
    if (bu && !/^https:\/\/[^\s<>"]+$/.test(bu)) return NextResponse.json({ error: "booking_url must be an https link" }, { status: 400 });
    vals.push(bu.slice(0, 300) || null); sets.push(`booking_url = $${vals.length}`);
  }
  for (const f of ["name", "website", "phone", "address", "owner_email", "hours", "zip", "facebook", "instagram", "photo_url", "logo_url"]) {
    const v = p.get(f);
    if (v !== null) { vals.push(v.slice(0, 300) || null); sets.push(`${f} = $${vals.length}`); }
  }
  // city: a town typed wrong on the form (a zip code, a whole address)
  const town = (p.get("city") || "").trim().slice(0, 120);
  if (town) {
    const { slugOf } = await import("@/lib/topic-page");
    vals.push(town); sets.push(`city = $${vals.length}`);
    vals.push(slugOf(town)); sets.push(`city_slug = $${vals.length}`);
  }
  // a new page address (e.g. after a rename): lowercase words, not used by another listing on the site
  const newSlug = p.get("slug");
  if (newSlug !== null) {
    if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(newSlug)) return NextResponse.json({ error: "slug: lowercase words and dashes" }, { status: 400 });
    const { rows: taken } = await pool.query(`SELECT 1 FROM businesses WHERE slug = $1 AND id <> $2 AND site_slug = (SELECT site_slug FROM businesses WHERE id = $2)`, [newSlug, id]);
    if (taken.length) return NextResponse.json({ error: "slug already used" }, { status: 400 });
    // the old address keeps working: it sends visitors (and Google) to the new one
    const { rows: cur } = await pool.query(`SELECT slug FROM businesses WHERE id = $1`, [id]);
    if (cur[0]?.slug && cur[0].slug !== newSlug) await (await import("@/lib/directory")).recordSlugMove(id, cur[0].slug);
    vals.push(newSlug); sets.push(`slug = $${vals.length}`);
  }
  // moved_from=old-slug: record an address changed earlier, so it redirects too
  const movedFrom = p.get("moved_from");
  if (movedFrom && /^[a-z0-9]+(-[a-z0-9]+)*$/.test(movedFrom)) await (await import("@/lib/directory")).recordSlugMove(id, movedFrom);
  // publish=1: a listing stuck at 'pending' (its request is no longer in the approval queue) goes live
  if (p.get("publish") === "1") sets.push("status = 'active'");
  // unpublish=1: back to 'pending' (not listed, still reachable by its owner)
  if (p.get("unpublish") === "1") sets.push("status = 'pending'");
  // ai=on|off: switch the AI Assistant on or off by hand (a free trial, a test)
  if (p.get("ai") === "on" || p.get("ai") === "off") { await (await import("@/lib/ai-assistant")).aiSchema(); sets.push(p.get("ai") === "on" ? "ai_status = 'active'" : "ai_status = 'canceled'"); }
  // pro=on|off: Verified Pro by hand (a free trial, a test)
  if (p.get("pro") === "on" || p.get("pro") === "off") { await (await import("@/lib/verified-pro")).proSchema(); sets.push(p.get("pro") === "on" ? "pro_status = 'active'" : "pro_status = 'canceled'"); }
  // bookings=1: the assistant's appointment requests of this listing (admin view)
  if (p.get("bookings") === "1") {
    await (await import("@/lib/ai-assistant")).aiSchema();
    const { rows } = await pool.query(`SELECT id, name, email, to_char(day, 'YYYY-MM-DD') AS day, minute, service, status, token, reminded_at, review_asked_at FROM assistant_bookings WHERE business_id = $1 ORDER BY id DESC LIMIT 20`, [id]);
    return NextResponse.json({ bookings: rows });
  }
  // claimed=1: the owner's listing, kept as it is by later imports
  if (p.get("claimed") === "1") sets.push("claimed = TRUE");
  // clear_location=1: no map pin (service-area businesses that don't want their street shown)
  if (p.get("clear_location") === "1") { sets.push("lat = NULL", "lon = NULL"); }
  // a category only from our list
  const newCat = p.get("category");
  if (newCat !== null) {
    const { DIR_CATEGORIES } = await import("@/lib/directory-categories");
    if (!DIR_CATEGORIES.some((c) => c.slug === newCat)) return NextResponse.json({ error: "unknown category" }, { status: 400 });
    vals.push(newCat); sets.push(`category = $${vals.length}`);
  }
  // the description is longer than the other fields
  const desc = p.get("description");
  if (desc !== null) { vals.push(desc.slice(0, 2000) || null); sets.push(`description = $${vals.length}`); }
  if (!sets.length) return NextResponse.json({ error: "nothing to change" }, { status: 400 });
  const { rows } = await pool.query(`UPDATE businesses SET ${sets.join(", ")}, updated_at = now() WHERE id = $1 RETURNING id, name, slug, city, website, phone`, vals);
  // the owner's request still waiting for approval gets the same correction, or approving it would bring the old text back
  const fix: Record<string, string> = {};
  for (const f of ["name", "category", "city", "address", "zip", "phone", "website", "hours", "description", "facebook", "instagram", "photo_url"]) { const v = p.get(f); if (v) fix[f] = v.slice(0, f === "description" ? 2000 : 300); }
  const { rows: waiting } = Object.keys(fix).length
    ? await pool.query(`UPDATE business_claims SET data = data || $2::jsonb WHERE business_id = $1 AND status = 'pending' RETURNING id, created_at`, [id, JSON.stringify(fix)]) : { rows: [] };
  return NextResponse.json({ updated: rows[0] || null, waiting });
}
