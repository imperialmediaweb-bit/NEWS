import pool from "@/lib/db";
import { EDITABLE } from "@/lib/directory";

/** Fields a signed-in owner changes at once. The name and the town wait for a person: they would turn a free page into another business. */
const DIRECT = ["category", "address", "zip", "phone", "website", "hours", "description", "facebook", "instagram"] as const;
const CHECKED = ["name", "city"] as const;
const MAX_A_DAY = 20;
const same = (a: unknown, b: unknown) => String(a ?? "").trim() === String(b ?? "").trim();

let ready: Promise<unknown> | null = null;
const schema = () => (ready ??= pool.query(`CREATE TABLE IF NOT EXISTS listing_edits (id SERIAL PRIMARY KEY, business_id INT NOT NULL, before JSONB NOT NULL, after JSONB NOT NULL, at TIMESTAMPTZ NOT NULL DEFAULT now())`)
  .catch((e) => { ready = null; throw e; }));

type Listing = Record<string, unknown> & { id: number; status: string };

/**
 * An owner's correction (the owner was already verified by the signed link from our email).
 * Every change is kept in listing_edits with the old values, so it can be put back.
 */
export async function editListing(b: Listing, next: Record<string, string>, o: { hideAddress: boolean; site: string; email: string; owner: string }): Promise<{ changed: string[]; waiting: string[]; tooMany?: boolean }> {
  await schema();
  const { rows: today } = await pool.query(`SELECT COUNT(*)::int n FROM listing_edits WHERE business_id = $1 AND at > now() - interval '24 hours'`, [b.id]);
  if (today[0].n >= MAX_A_DAY) return { changed: [], waiting: [], tooMany: true };
  const want: Record<string, string> = { ...next };
  if (o.hideAddress) { want.address = ""; want.zip = ""; }

  const changed = DIRECT.filter((k) => k in want && !same(b[k], want[k])) as string[];
  if (want.photo_url) changed.push("photo_url");
  if (changed.length) {
    const vals: unknown[] = [b.id];
    const sets = changed.map((k) => { vals.push(want[k] || null); return `${k} = $${vals.length}`; });
    // the old map pin belongs to the old address
    if (changed.includes("address") || o.hideAddress) sets.push("lat = NULL", "lon = NULL");
    await pool.query(`UPDATE businesses SET ${sets.join(", ")}, updated_at = now() WHERE id = $1`, vals);
    const pick = (x: Record<string, unknown>) => JSON.stringify(Object.fromEntries(changed.map((k) => [k, x[k] ?? null])));
    await pool.query(`INSERT INTO listing_edits (business_id, before, after) VALUES ($1, $2, $3)`, [b.id, pick(b), pick(want)]);
  }

  const waiting = CHECKED.filter((k) => want[k] && !same(b[k], want[k])) as string[];
  if (b.status === "active") {
    // this form replaces the owner's older requests, so none of them can bring the old details back
    await pool.query(`UPDATE business_claims SET status = 'applied', reviewed_by = 'owner', reviewed_at = now() WHERE business_id = $1 AND status = 'pending' AND order_id IS NULL AND lower(email) = lower($2) AND (data->>'edit' IS NULL OR $3)`, [b.id, o.email, waiting.length > 0]);
    if (waiting.length) {
      const data = { name: want.name, city: want.city, edit: "1" };
      await pool.query(`INSERT INTO business_claims (business_id, site_slug, data, name, email) VALUES ($1, $2, $3, $4, $5)`, [b.id, o.site, JSON.stringify(data), o.owner, o.email]);
    }
  } else {
    // not live yet: the request that waits gets the new details (an empty one is not written over the listing)
    const data = Object.fromEntries([...changed, ...waiting].map((k) => [k, want[k] || ""]));
    await pool.query(`UPDATE business_claims SET data = data || $2::jsonb WHERE business_id = $1 AND status = 'pending'`, [b.id, JSON.stringify(data)]);
  }
  return { changed, waiting };
}

/** The page is kept for hours at the edge: show the new version now. */
export async function refreshListing(domain: string, slug: string) {
  try {
    const { getZoneMap, purgeUrls, hasCloudflareCredentials } = await import("@/lib/cloudflare");
    if (!hasCloudflareCredentials()) return;
    const zone = (await getZoneMap()).get(domain);
    const page = `https://${domain}/directory/listing/${slug}`;
    if (zone) await purgeUrls(zone, [page, `${page}/es`]);
  } catch (e) { console.error("[listing-edit] refresh:", (e as Error).message); }
}

/** Requests that wait although the listing is already live: what they would change, and whether they come from the owner's own email. */
export async function waitingChanges() {
  const { rows } = await pool.query(
    `SELECT c.id, c.created_at, c.site_slug, c.data, lower(c.email) = lower(coalesce(b.owner_email, '')) AS same_email, b.claimed, b.updated_at > c.created_at AS changed_since,
            b.id AS business_id, b.slug, ${EDITABLE.map((k) => `b.${k} AS cur_${k}`).join(", ")}
       FROM business_claims c JOIN businesses b ON b.id = c.business_id WHERE c.status = 'pending' AND c.order_id IS NULL AND b.status = 'active' ORDER BY c.id`);
  return rows.map((r) => ({
    id: r.id, business_id: r.business_id, at: r.created_at, site: r.site_slug, slug: r.slug, same_email: r.same_email, claimed: r.claimed, changed_since: r.changed_since,
    diff: Object.fromEntries(EDITABLE.filter((k) => r.data?.[k] && !same(r.data[k], r[`cur_${k}`])).map((k) => [k, [r[`cur_${k}`], r.data[k]]])),
  }));
}
