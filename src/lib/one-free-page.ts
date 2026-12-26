import pool from "@/lib/db";
import { sites } from "@/config/sites";
import { dirSchema } from "@/lib/directory";
import { slugOf } from "@/lib/topic-page";
import { townLine } from "@/lib/town-packs";

/**
 * One free page per business, on all papers. The same business = the same own website, or the same phone with the same name.
 * Other locations and towns are paid pages (src/lib/extra-towns.ts); the sign-up form asks for them.
 */
type Asked = { name: string; city: string; address?: string; phone?: string; website?: string };
export type FirstPage = { id: number; site_slug: string; slug: string; name: string; city: string; city_slug: string; address: string | null; phone: string | null; status: string };

const digits = (v: unknown) => String(v || "").replace(/\D/g, "").slice(-10);
/** Addresses shared by many businesses say nothing about who owns them. */
const SHARED = /(^|\.)(facebook|instagram|linktr|google|goo|yelp|linkedin|tiktok|youtube|x|twitter|etsy|nextdoor|yellowpages|bit|tinyurl|wa|t|calendly|square|booksy|vagaro|doordash|ubereats|grubhub|toasttab|amazon|zillow|realtor)\.[a-z.]{2,6}$/i;
const ownHost = (u: unknown) => { try { const h = new URL(String(u)).hostname.replace(/^www\./, "").toLowerCase(); return SHARED.test(h) ? "" : h; } catch { return ""; } };

/** The page (or today's waiting request) this business already has; null when it is new to us. */
export async function firstPageOf(d: Asked, exceptId = 0): Promise<FirstPage | null> {
  await dirSchema();
  const host = ownHost(d.website), phone = digits(d.phone);
  if (!host && phone.length < 10) return null;
  const { rows } = await pool.query<FirstPage>(`
    SELECT b.id, b.site_slug, b.slug, b.name, b.city, b.city_slug, b.address, b.phone, b.status FROM businesses b
     WHERE b.id <> $1 AND b.parent_id IS NULL
       AND ((b.status = 'active' AND b.claimed) OR (b.status = 'pending' AND ($1 = 0 OR b.id < $1) AND EXISTS (SELECT 1 FROM business_claims c WHERE c.business_id = b.id AND c.status = 'pending' AND c.created_at >= '2026-12-26T00:00:00Z')))
       AND (($2 <> '' AND lower(regexp_replace(COALESCE(b.website, ''), '^https?://(www\\.)?([^/?#:]+).*$', '\\2', 'i')) = $2)
         OR ($3 <> '' AND right(regexp_replace(COALESCE(b.phone, ''), '\\D', '', 'g'), 10) = $3 AND regexp_replace(lower(b.name), '[^a-z0-9]', '', 'g') = regexp_replace(lower($4), '[^a-z0-9]', '', 'g')))
     ORDER BY (b.status = 'active') DESC, b.id LIMIT 1`, [exceptId, host, phone.length === 10 ? phone : "", d.name]);
  return rows[0] || null;
}

/** What to tell the owner, and where to go next. */
export function oneFreeMessage(d: Asked, first: FirstPage, here: { slug: string; stateAbbr: string }): { error: string; link?: { label: string; href: string } } {
  const home = sites[first.site_slug], same = first.site_slug === here.slug && first.city_slug === slugOf(d.city);
  const where = `${first.city}${home ? `, ${home.stateAbbr}` : ""}`;
  const line = townLine({ town: d.city.replace(/,.*$/, "").trim(), st: here.stateAbbr, address: d.address && /\d/.test(d.address) ? d.address : "" });
  if (first.status !== "active") return { error: `We already have your request for ${first.name} in ${where}. You don't need to send it again.${same ? "" : " Every business gets one page free. When it is live, you can add your other locations and towns from $19."}` };
  const moved = !!d.address && d.address.toLowerCase().trim() !== String(first.address || "").toLowerCase().trim();
  if (same && !moved) return { error: `${first.name} already has a page in ${where}.`, link: { label: "Edit my page", href: `https://${home?.domain}/directory/owner` } };
  return {
    error: `${first.name} already has its free page in ${where}. Every business gets one page free. Other locations and towns are from $19 for 12 months.`,
    link: { label: "Add this location", href: `https://${home?.domain}/directory/towns?b=${first.slug}&towns=${encodeURIComponent(line)}` },
  };
}
