import type { Card } from "@/app/worth-it/Coupons";
import { partnerLink, partnerStores, rideLink, stateOffers } from "@/lib/cj";
import { squadLive } from "@/lib/squad";
import { bizHref, liveDeals } from "@/lib/directory";
import { catBySlug } from "@/lib/directory-categories";
import { dealsFor } from "@/lib/deals";

const day = (d: string | Date) => new Date(d).toLocaleDateString("en-US", { month: "long", day: "numeric", timeZone: "America/New_York" });

/** Every coupon live on a paper today: approved partners first, then local businesses. */
export async function liveCards(site: { slug: string; state: string }) {
  const [codes, local, ride, stores, squad] = await Promise.all([
    stateOffers({ site: site.slug, state: site.state, city: dealsFor(site.slug)?.codes.city || "" }).catch(() => []),
    liveDeals(site.slug, { limit: 60 }).catch(() => []), rideLink(site.slug, site.state).catch(() => null), partnerStores(site.slug).catch(() => []),
    squadLive(site.slug).catch(() => []),
  ]);
  // a sale at a store we work with goes through our link; the reader is named in its tag (sq12), so a sale can be traced to who brought it
  const own = await Promise.all(squad.map(async (o) => ({ o, link: !o.url ? null : o.kind === "reader" && !o.code ? await partnerLink(o.url, site.slug, `sq${o.member_id || 0}`).then((l) => (l.rel.startsWith("sponsored") ? l : { ...l, rel: "ugc nofollow noopener" })) : { href: o.url, rel: o.kind === "reader" ? "ugc nofollow noopener" : o.paid_at ? "sponsored nofollow noopener" : "nofollow noopener" } })));
  const cards: Card[] = [
    ...codes.flatMap(([group, x]) => x.map((o) => ({ id: o.id, group, seller: o.advertiser, title: o.title, code: o.code, href: o.url, rel: "sponsored nofollow noopener", ends: o.ends_at ? day(o.ends_at) : null, votes: { worked: o.worked, failed: o.failed, last: o.last_ok ? day(o.last_ok) : null } }))),
    ...own.map(({ o, link }) => ({ id: `q${o.id}`, group: o.kind === "store" ? "Posted by stores" : "Brought by readers", seller: o.store, title: o.details ? `${o.title}. ${o.details}` : o.title, code: o.code, href: link?.href || "", rel: link?.rel || "", ends: day(o.ends_at), by: o.kind === "store" ? (o.paid_at ? "Ad, paid for by the store" : "Posted by the store") : `Brought by ${o.nick}, Snip Squad`, ...(o.scope === "city" && o.city ? { city: o.city } : {}), votes: { worked: o.worked, failed: o.failed, last: null } })),
    ...local.map((o) => ({ id: `b${o.id}`, group: (catBySlug(o.category)?.group as string) || "Local businesses", seller: `${o.biz_name}, ${o.city}`, title: o.title, code: o.code || null, href: bizHref({ slug: o.biz_slug }), rel: "", ends: day(o.expires_at), city: o.city, print: `/directory/coupon/${o.id}`, votes: null })),
  ];
  return { cards, ride, stores, paid: codes.length > 0 || !!ride || own.some((x) => x.o.kind === "reader" && x.link?.rel.startsWith("sponsored")) };
}
