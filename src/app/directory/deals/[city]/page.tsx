import type { Metadata } from "next";
import { siteFromHeaders } from "@/lib/topic-page";
import { liveDeals } from "@/lib/directory";
import DealsView from "@/components/directory/DealsView";

/** Coupons and deals in one town: indexed only while it has at least one live deal. */
export const dynamic = "force-dynamic";
export async function generateMetadata({ params }: { params: { city: string } }): Promise<Metadata> {
  const site = siteFromHeaders();
  const deals = await liveDeals(site.slug, { city: params.city, limit: 20 }).catch(() => []);
  const town = deals[0]?.city || params.city.replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
  return {
    title: `Coupons and Deals in ${town}, ${site.state} | ${site.name}`,
    description: deals.length ? `${deals.length} current ${deals.length === 1 ? "coupon" : "coupons"} from ${town} businesses: ${deals.slice(0, 3).map((d) => d.biz_name).join(", ")}. Printable, with the code.` : `Coupons from ${town} businesses on ${site.name}.`,
    alternates: { canonical: `https://${site.domain}/directory/deals/${params.city}` },
    robots: deals.length ? undefined : { index: false, follow: true },
  };
}
export default function CityDeals({ params }: { params: { city: string } }) {
  return DealsView({ city: params.city });
}
