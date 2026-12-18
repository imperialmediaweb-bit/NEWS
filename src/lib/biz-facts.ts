import { reviewsOf, type getBusiness } from "@/lib/directory";
import { catBySlug } from "@/lib/directory-categories";
import { parseHours, rangeText, DAY_NAMES, openNow } from "@/lib/opening-hours";
import { TZ } from "@/config/timezones";
import { bizSiteFor, isLive } from "@/lib/business-site";
import type { SiteConfig } from "@/config/site-config";

/** Everything we know about one business, as plain lines for an AI that must answer only from them. */
export async function bizFacts(site: SiteConfig, b: NonNullable<Awaited<ReturnType<typeof getBusiness>>>) {
  const reviews = await reviewsOf(b.id);
  const week = parseHours(b.hours);
  const tz = TZ[site.state] || "America/New_York";
  const status = week ? openNow(week, tz) : null;
  const today = new Date().toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric", timeZone: tz });
  const facts = [
    `Name: ${b.name}`,
    `Type: ${catBySlug(b.category)?.name || b.category}`,
    `Address: ${[b.address, b.city, site.stateAbbr, b.zip].filter(Boolean).join(", ")}`,
    b.phone && `Phone: ${b.phone}`,
    b.website && `Website: ${b.website}`,
    week ? `Opening hours: ${DAY_NAMES.map((d, i) => `${d} ${rangeText(week[i])}`).join("; ")}` : b.hours ? `Opening hours (as listed): ${b.hours}` : "Opening hours: not listed",
    status && `Right now (${today}, local time): ${status.label}`,
    b.description && `Description from the business: ${b.description}`,
    b.facebook && `Facebook: ${b.facebook}`,
    reviews.length ? `Verified reader reviews (${reviews.length}): ${reviews.slice(0, 12).map((r) => `${r.rating}/5 "${r.body.slice(0, 300)}"`).join(" | ")}` : "Reviews: none yet",
  ].filter(Boolean).join("\n")
    + (await (async () => {
      // a live Business Website trains the assistant on the owner's own content
      const bs = await bizSiteFor(b.id).catch(() => null);
      if (!bs || !isLive(bs)) return "";
      return `\nFrom the business's own website on ${site.name}:\n${bs.tagline || ""}\n${bs.about || ""}\nServices: ${bs.services.map((x) => `${x.name}${x.price ? ` (${x.price})` : ""}${x.desc ? `: ${x.desc}` : ""}`).join("; ")}\nFAQ: ${bs.faqs.map((x) => `Q: ${x.q} A: ${x.a}`).join(" | ")}`;
    })());
  return { facts, week, tz, today };
}
