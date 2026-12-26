import pool from "@/lib/db";
import { sites } from "@/config/sites";
import { dirSchema, uniqueSlug } from "@/lib/directory";
import { slugOf } from "@/lib/topic-page";
import { parseTown } from "@/lib/town-packs";

/**
 * A business's page in more towns (first page free, the others paid, 12 months).
 * Each extra page is a copy of the first one (parent_id): labelled sponsored, kept out of
 * Google (the same text in many towns), no owner emails of its own; a street address only when the owner gave one there.
 * The pages go live right after payment. An order with a town we don't know waits in /admin/paid.
 */
export const siteOfState = (st: string) => Object.values(sites).find((s) => s.stateAbbr === st && s.slug !== "south-dakota-express") || null;

/** States with a working paper, for the form. */
export const townStates = () => Object.values(sites).filter((s) => siteOfState(s.stateAbbr)?.slug === s.slug).map((s) => ({ st: s.stateAbbr, name: s.state })).sort((x, y) => x.name.localeCompare(y.name));

/** Pages the business already has, as "florida-express/tampa/12 bay st" (the address is empty for a town it only serves). */
export async function townsOf(parentId: number): Promise<Set<string>> {
  await dirSchema();
  const { rows } = await pool.query<{ k: string }>(`SELECT site_slug || '/' || city_slug || '/' || lower(COALESCE(address, '')) AS k FROM businesses WHERE (id = $1 OR parent_id = $1) AND status = 'active'`, [parentId]);
  return new Set(rows.map((r) => r.k));
}
/** Already there: the same address, or any page in that town when no address is given. */
export const hasTown = (have: Set<string>, site: string, city: string, address: string) => address ? have.has(`${site}/${city}/${address.toLowerCase()}`) : Array.from(have).some((k) => k.startsWith(`${site}/${city}/`));

/** Create the pages of a paid order; returns their addresses. Safe to run twice. */
export async function publishExtraTowns(o: { id: number; business_id?: number | null; body: string; email: string }): Promise<{ town: string; url: string }[]> {
  await dirSchema();
  const { rows: p } = await pool.query(`SELECT id FROM businesses WHERE id = $1 AND status = 'active'`, [o.business_id]);
  if (!p[0]) throw new Error("The first page of this business is not live.");
  const have = await townsOf(p[0].id);
  for (const line of o.body.split("\n")) {
    const t = parseTown(line), site = t && siteOfState(t.st);
    if (!t || !site || hasTown(have, site.slug, slugOf(t.town), t.address)) continue;
    const { rows: b } = await pool.query(`SELECT name FROM businesses WHERE id = $1`, [p[0].id]);
    const slug = await uniqueSlug(site.slug, b[0].name, slugOf(t.town));
    await pool.query(
      `INSERT INTO businesses (site_slug, slug, name, category, city, city_slug, address, phone, website, hours, description, facebook, instagram, photo_url, owner_email, source, status, claimed, parent_id, parent_order, listed_until, marketing_optout)
       SELECT $2, $3, name, category, $4, $5, $7, phone, website, hours, description, facebook, instagram, photo_url, owner_email, 'extra_town', 'active', TRUE, id, $6, now() + interval '12 months', TRUE FROM businesses WHERE id = $1`,
      [p[0].id, site.slug, slug, t.town, slugOf(t.town), o.id, t.address || null]);
    have.add(`${site.slug}/${slugOf(t.town)}/${t.address.toLowerCase()}`);
  }
  await pool.query(`UPDATE paid_orders SET status = 'published', published_at = COALESCE(published_at, now()) WHERE id = $1`, [o.id]);
  const { rows } = await pool.query<{ city: string; slug: string; site_slug: string }>(`SELECT city, slug, site_slug FROM businesses WHERE parent_order = $1 AND status = 'active' ORDER BY city`, [o.id]);
  return rows.map((r) => ({ town: `${r.city}, ${sites[r.site_slug]?.stateAbbr}`, url: `https://${sites[r.site_slug]?.domain}/directory/listing/${r.slug}` }));
}

/** Publish an order and email its links to the buyer, once. */
export async function publishTownOrder(o: { id: number; site_slug: string; business_id?: number | null; body: string; email: string }) {
  const pages = await publishExtraTowns(o);
  const site = sites[o.site_slug];
  if (process.env.RESEND_API_KEY && pages.length && site) {
    const { customerEmail, sendCustomer } = await import("@/lib/customer-email");
    const { Resend } = await import("resend");
    await sendCustomer(new Resend(process.env.RESEND_API_KEY), site.name, {
      to: o.email, replyTo: process.env.SUBMISSIONS_EMAIL || "ainewss2023@gmail.com", subject: `Your ${pages.length} new ${pages.length === 1 ? "page is" : "pages are"} live`,
      html: customerEmail({ site: site.name, domain: site.domain, accent: site.accent, title: `Your new ${pages.length === 1 ? "page is" : "pages are"} live`,
        intro: `<p>They stay up for 12 months. Changes you make on your first page reach these pages within the hour.</p>`, body: `<ul>${pages.map((p) => `<li><a href="${p.url}">${p.town}</a></li>`).join("")}</ul>` }),
    }).catch(() => null);
  }
  return pages;
}

/** Towns of an order that our directory doesn't know (a typo, or not a town): the order then waits for a person. */
export async function unknownTowns(body: string): Promise<string[]> {
  await dirSchema();
  const out: string[] = [];
  for (const line of body.split("\n")) {
    const t = parseTown(line), site = t && siteOfState(t.st);
    const { rows } = site ? await pool.query(`SELECT 1 FROM businesses WHERE site_slug = $1 AND city_slug = $2 AND parent_id IS NULL AND source LIKE 'osm%' LIMIT 1`, [site.slug, slugOf(t!.town)]) : { rows: [] };
    if (!rows[0]) out.push(line);
  }
  return out;
}

/** Refund or end: the order's pages leave the directory. */
export async function hideExtraTowns(orderId: number) {
  await dirSchema();
  await pool.query(`UPDATE businesses SET status = 'hidden', updated_at = now() WHERE parent_order = $1`, [orderId]);
}

/** Every half hour: expired pages leave, and an edit or removal of the first page reaches its copies. */
export async function extraTownsTick() {
  await dirSchema();
  const gone = await pool.query(`UPDATE businesses c SET status = 'hidden', updated_at = now() FROM businesses p WHERE c.parent_id = p.id AND c.status = 'active' AND (c.listed_until < now() OR p.status = 'hidden')`);
  const same = await pool.query(
    `UPDATE businesses c SET name = p.name, category = p.category, phone = p.phone, website = p.website, hours = p.hours, description = p.description, facebook = p.facebook,
            instagram = p.instagram, photo_url = p.photo_url, owner_email = p.owner_email, updated_at = now()
       FROM businesses p WHERE c.parent_id = p.id AND c.status = 'active' AND p.updated_at > c.updated_at`);
  return { gone: gone.rowCount || 0, synced: same.rowCount || 0 };
}
