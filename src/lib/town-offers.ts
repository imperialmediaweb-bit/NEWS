import pool from "@/lib/db";
import { sites } from "@/config/sites";
import { applyClaim, dirSchema } from "@/lib/directory";
import { websiteConfirms } from "@/lib/auto-approve";
import { firstPageOf } from "@/lib/one-free-page";
import { slugOf } from "@/lib/topic-page";
import { parseTown, townLine, usPhone } from "@/lib/town-packs";

/**
 * Businesses that asked for many towns before the one-free-page rule (December 2026), picked by hand in the admin
 * (directory-edit?offer=first:other,other). One page goes live free, the owner gets ONE email with the price of the
 * others, and the other requests are closed. Whoever already has a page is left alone: no change, no email.
 */
const PER_DAY = 20, PER_RUN = 2;
type Claim = { vetted?: boolean; id: number; business_id: number; site_slug: string; email: string; data: Record<string, string> };

/** Mark one request as the free page (offer_of = its own id) and the others as its paid towns. Only waiting requests of the same sender. `sure` = checked by hand, its website need not confirm; `noAddress` = the street they gave is in another town, so it is not shown; kind 'agency' = a marketing agency, its email is about its clients. */
export async function pickOffer(first: number, others: number[], sure = false, noAddress = false, kind: string | null = null): Promise<number> {
  await dirSchema();
  const { rowCount } = await pool.query(`
    UPDATE business_claims c SET offer_of = f.id, offer_note = NULL, vetted = (c.id = f.id AND $3), offer_kind = $4 FROM business_claims f, businesses b
     WHERE f.id = $1 AND f.status = 'pending' AND b.id = c.business_id AND b.status = 'pending' AND c.status = 'pending' AND c.order_id IS NULL
       AND c.id = ANY($2::int[]) AND (lower(c.email) = lower(f.email) OR lower(trim(c.name)) = lower(trim(f.name)))`, [first, [first, ...others], sure, kind]);
  if (noAddress && rowCount) {
    await pool.query(`UPDATE business_claims SET data = data - 'address' - 'zip' WHERE offer_of = $1 AND status = 'pending'`, [first]);
    await pool.query(`UPDATE businesses SET address = NULL, zip = NULL, lat = NULL, lon = NULL WHERE status = 'pending' AND id = (SELECT business_id FROM business_claims WHERE id = $1)`, [first]);
  }
  return rowCount || 0;
}

/** "Miami, FL @ 12 Bay St" for every other town or location asked for, without repeats of the free page. */
export function otherTowns(first: Claim, others: Claim[]): string[] {
  const line = (c: Claim) => {
    const st = sites[c.site_slug]?.stateAbbr, d = c.data;
    const t = st ? parseTown(String(d.city || "").split(",")[0], st) : null;
    if (!t) return null;
    // "9555 SW 175th Terrace, Palmetto Bay, FL 33157" → the street only; the free page's own address repeated in another town isn't a location there
    const street = (x = "", city = "") => { const k = city ? x.toLowerCase().indexOf(`, ${city.toLowerCase()}`) : -1; return (k > 0 ? x.slice(0, k) : x).trim(); };
    const plain = (x: string) => x.toLowerCase().replace(/[^a-z0-9]/g, "");
    const key = `${st}/${slugOf(t.town)}`, address = street(d.address, t.town);
    const own = plain(street(first.data.address, String(first.data.city || "").split(",")[0]));
    const borrowed = c !== first && own.length > 4 && plain(address).startsWith(own) && slugOf(t.town) !== slugOf(String(first.data.city || "").split(",")[0]);
    return { key, address: borrowed ? "" : plain(address), text: townLine({ ...t, address: borrowed ? "" : address, phone: usPhone(d.phone) === usPhone(first.data.phone) ? "" : d.phone }) };
  };
  const mine = line(first), seen = mine ? [mine] : [], out: string[] = [];
  for (const c of others) {
    const x = line(c);
    // the same town counts again only for a second street address
    if (!x || seen.some((s) => s.key === x.key && (!x.address || !s.address || s.address === x.address))) continue;
    seen.push(x); out.push(x.text);
  }
  return out;
}

export async function townOffersTick(): Promise<number> {
  await dirSchema();
  const { rows: used } = await pool.query(`SELECT COUNT(*)::int n FROM business_claims WHERE reviewed_by = 'offer' AND reviewed_at > now() - interval '24 hours'`);
  const { rows } = await pool.query<Claim>(`SELECT id, business_id, site_slug, email, data, vetted FROM business_claims WHERE offer_of = id AND status = 'pending' AND offer_note IS NULL ORDER BY id LIMIT 8`);
  let left = Math.min(PER_RUN, PER_DAY - used[0].n), sent = 0;
  for (const c of rows) {
    if (left <= 0) break;
    const d = c.data, skip = (why: string) => pool.query(`UPDATE business_claims SET offer_note = $2 WHERE id = $1`, [c.id, why]);
    const { rows: has } = await pool.query(`SELECT 1 FROM businesses WHERE lower(owner_email) = lower($1) AND claimed AND status = 'active' LIMIT 1`, [c.email]);
    if (has[0] || await firstPageOf({ name: d.name || "", city: d.city || "", address: d.address, phone: d.phone, website: d.website }, c.business_id)) { await skip("already has a page"); continue; }
    if (!c.vetted && !await websiteConfirms(d.website, String(d.phone || "").replace(/\D/g, "").slice(-10), d.name || "")) { await skip("website doesn't confirm"); continue; }
    const { rows: others } = await pool.query<Claim>(`SELECT id, business_id, site_slug, email, data FROM business_claims WHERE offer_of = $1 AND id <> $1 AND status = 'pending' ORDER BY id`, [c.id]);
    const towns = otherTowns(c, others);
    await pool.query(`UPDATE business_claims SET data = data || jsonb_build_object('more_towns', $2::text), reviewed_by = 'offer', reviewed_at = now() WHERE id = $1`, [c.id, towns.join("\n")]);
    if (!await applyClaim(c.id)) continue;
    // one email only: no later offers by email
    await pool.query(`UPDATE businesses SET marketing_optout = TRUE WHERE id = $1`, [c.business_id]);
    await pool.query(`UPDATE business_claims SET status = 'rejected', reviewed_by = 'one-free', reviewed_at = now() WHERE id = ANY($1::int[]) AND status = 'pending'`, [others.map((o) => o.id)]);
    await pool.query(`UPDATE businesses SET status = 'hidden' WHERE id = ANY($1::int[]) AND status = 'pending'`, [others.map((o) => o.business_id)]);
    left--; sent++;
  }
  return sent;
}
