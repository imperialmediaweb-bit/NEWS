import type { Metadata } from "next";
import { siteFromHeaders } from "@/lib/topic-page";
import { liveDeals } from "@/lib/directory";
import DealsView from "@/components/directory/DealsView";

/** Local deals and coupons in the state, from businesses in the directory. */
export const dynamic = "force-dynamic";
export async function generateMetadata(): Promise<Metadata> {
  const site = siteFromHeaders();
  const n = (await liveDeals(site.slug, { limit: 10 }).catch(() => [])).length;
  return { title: `${site.state} Deals and Coupons From Local Businesses`, description: `Current deals and coupons from ${site.state} businesses, on ${site.name}.`, alternates: { canonical: `https://${site.domain}/directory/deals` }, robots: n >= 3 ? undefined : { index: false, follow: true } };
}

export default function Deals() {
  return DealsView({});
}
