import type { Card } from "@/app/worth-it/Coupons";
import { partnerStores, rideLink, stateOffers } from "@/lib/cj";
import { bizHref, liveDeals } from "@/lib/directory";
import { catBySlug } from "@/lib/directory-categories";
import { dealsFor } from "@/lib/deals";

const day = (d: string | Date) => new Date(d).toLocaleDateString("en-US", { month: "long", day: "numeric", timeZone: "America/New_York" });

/** Every coupon live on a paper today: approved partners first, then local businesses. */
export async function liveCards(site: { slug: string; state: string }) {
  const [codes, local, ride, stores] = await Promise.all([
    stateOffers({ site: site.slug, state: site.state, city: dealsFor(site.slug)?.codes.city || "" }).catch(() => []),
    liveDeals(site.slug, { limit: 60 }).catch(() => []), rideLink(site.slug, site.state).catch(() => null), partnerStores(site.slug).catch(() => []),
  ]);
  const cards: Card[] = [
    ...codes.flatMap(([group, x]) => x.map((o) => ({ id: o.id, group, seller: o.advertiser, title: o.title, code: o.code, href: o.url, rel: "sponsored nofollow noopener", ends: o.ends_at ? day(o.ends_at) : null, votes: { worked: o.worked, failed: o.failed, last: o.last_ok ? day(o.last_ok) : null } }))),
    ...local.map((o) => ({ id: `b${o.id}`, group: (catBySlug(o.category)?.group as string) || "Local businesses", seller: `${o.biz_name}, ${o.city}`, title: o.title, code: o.code || null, href: bizHref({ slug: o.biz_slug }), rel: "", ends: day(o.expires_at), city: o.city, print: `/directory/coupon/${o.id}`, votes: null })),
  ];
  return { cards, ride, stores, paid: codes.length > 0 || !!ride };
}
