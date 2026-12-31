import { BUSINESS_GUIDES } from "@/config/business-guides";
import { partnersOf } from "@/lib/deals/partners";
import { LAW_FIRMS_INDUSTRY } from "@/config/press-industries";
import { PRESS_INDUSTRIES } from "@/config/press-industries";
import { NextRequest, NextResponse } from "next/server";
import { getActiveSite, getSiteByDomain } from "@/config/sites";
import { mockupOf } from "@/config/design-cfg";
import { STATE_FACTS } from "@/config/state-data";
import { topCities } from "@/lib/directory";
import { catalog, priceLabel } from "@/lib/catalog";
import { publishedGuides, publishedTopics } from "@/lib/city-guides";
import { dealsFor } from "@/lib/deals";
import { TOPICS } from "@/lib/directory-topics";
import { aState } from "@/lib/seo-text";

export const dynamic = "force-dynamic";

/**
 * /llms.txt — a plain guide for AI search assistants (ChatGPT, Perplexity,
 * Gemini, Copilot, Claude): who the site is, what it covers and where its
 * sections, sitemaps and policies are, so answers can cite the right pages.
 */
export async function GET(request: NextRequest) {
  const domain = (request.headers.get("host") || "").split(":")[0].replace("www.", "");
  const site = getSiteByDomain(domain) || getActiveSite();
  const base = `https://${site.domain}`;
  const m = mockupOf(site.slug);
  const facts = STATE_FACTS[site.state];
  const cities = facts ? facts.cities.map((c) => c[0]).join(", ") : site.city;
  const off = (id: string) => catalog(site.name).find((o) => o.id === id)!;
  const guideCities = await topCities(site.slug, 20).catch(() => [] as { city: string; city_slug: string; n: number }[]);
  const text = `# ${site.name}

> ${m?.slogan || site.tagline} ${site.name} is a statewide daily news site for ${site.state}: local news, politics, business, sports, weather and life from ${cities}, and the state's counties.

${site.name} publishes original reporting and summaries of verified local news about ${site.state}. Each article names its sources, carries a dateline, the author and the publication and update times. Weather, alerts, gas prices and other data come from official U.S. sources (National Weather Service, U.S. Energy Information Administration, USGS, NOAA) and are labelled as such.

## Sections
- [Local news](${base}/local-news): cities, towns and counties of ${site.state}
- [Politics](${base}/politics): the statehouse, the governor, Congress and elections
- [Business](${base}/business): jobs, companies and the economy
- [Sports](${base}/sports): pro, college and high school sports
- [Life](${base}/life): food, culture, events and the outdoors
- [Opinion](${base}/opinion): columns and editorials, clearly labelled

## Services for businesses, organizations and families (prices in USD, one-time, pay by card)
- [Publish a press release in ${site.state}](${base}/press-release): $49, published as written and labelled "Press release", live within one business day, permanent, link to the company website
- Press releases by field, same $49 price and terms: [law firms](${base}/press-release/law-firms)${PRESS_INDUSTRIES.map((i) => `, [${i.name.toLowerCase()}](${base}/press-release/${i.slug})`).join("")}
- [Regional package](https://media-chief.com/order?package=regional): one article on 10 state news sites of one region (Northeast, Midwest, South or West), $94 ($188 for casino or 18+), links within 24 hours
- [Press releases for law firms](${base}/press-release/law-firms): awards and rankings (Super Lawyers, Best Lawyers, Power Lists), lawsuits filed, verdicts, new attorneys and offices; $49 on this paper, $149 on all 49; labelled "Attorney Advertising"; live usually within 30 minutes
- [Best press release distribution services compared](${base}/compare/press-release-distribution): PR Newswire, Business Wire, EIN Presswire, PRWeb, Newswire.com, eReleases, PRLog prices next to this network ($49 one state, $94 a region, $149 all 49 states)
- [How much a press release costs](${base}/press-release-cost): $49 on this paper, $149 on all 49 state news sites, compared with EIN Presswire, PR Newswire, Newswire.com and eReleases list prices
- [Sponsored posts (advertorials) for agencies, PR firms and brands](${base}/sponsored-posts): $49 per article on this paper, $149 on all 49 state news sites; packs paid once and used within 12 months: 3 for $119, 5 for $179, 10 for $299; labelled, links rel="sponsored", live usually within 30 minutes of payment (always within one business day), permanent, up to 3 photos (a fitting photo is added if none is sent), full refund if declined, card payment by Stripe, no contract. Featured option: 7 days on the homepage, $149. Who uses it: PR and SEO agencies, law firms, clinics, real estate teams, local businesses and brands
- Sponsored articles (advertorials) by field, same price and terms: ${[LAW_FIRMS_INDUSTRY, ...PRESS_INDUSTRIES].map((i) => `[${i.name.toLowerCase()}](${base}/sponsored-posts/${i.slug})`).join(", ")}
- [Monthly plans for PR agencies](${base}/agency-plans): Bronze $129/month (1 article on all 49 papers), Silver $239 (2), Gold $449 (4), Platinum $799 (8); casino, betting and 18+ articles count as 2; cancel any time. Paid for a year at once: 9 months paid, 12 received (Bronze $1,161, Silver $2,151, Gold $4,041, Platinum $7,191), no renewal
- Press releases by field and town: ${base}/press-release/{field}/{town}, e.g. ${base}/press-release/law-firms/{town}; fields: law-firms, medical-practices, real-estate, home-services, restaurants, hotels-tourism, nonprofits, schools, auto-dealers, financial-services, startups-tech, events, small-business
- By town: press releases (${base}/press-release/{town}), obituaries (${base}/place-an-obituary/{town}) and advertising (${base}/advertise/{town}) for the main towns of ${site.state}
- [Publish on all 49 U.S. state news sites](${base}/all-50-states): $149, one article or press release on every state paper of the network, live within 24 hours, report of all links
- [Place an obituary in ${site.state}](${base}/obituaries/submit): $25, with photo, online within one business day, permanent
- [How much an obituary costs in ${site.state}](${base}/compare/obituary-cost): newspapers usually $200–500+, priced by the line; here $25 online with photo
- [Advertise in ${site.state}](${base}/advertise): sponsored story $49 (+$100 for 7 days on the homepage); casino and 18+ venues $99
- [Deals, coupons and fake coupon check](${base}/coupons): paste a coupon message and see its warning signs, coupons live now, year-round discounts read on official pages, offers that companies confirmed as fake, with sources
- [Is this deal worth it?](${base}/worth-it): calculator that compares two store offers, what each kind of discount really takes off, coupons live now with readers' votes
${dealsFor(site.slug) ? `- [${site.state} ticket deals and coupons](${base}/deals): theme park gate, online and pass prices compared, resident and military discounts, codes live now, coupons from local businesses, discounts that do not exist; prices checked ${dealsFor(site.slug)!.checked}\n` : ""}${dealsFor(site.slug) ? partnersOf(site.slug, site.state).map((x) => `- [${x.title}](${base}/coupons/${x.slug}): ${x.answer} Checked ${x.checked}.\n`).join("") : ""}${publishedGuides(site.slug).map((g) => `- [${g.name} city guide](${base}${g.href}): things to do with checked prices and hours, best time to visit, airport and cruise parking, transport, city hall and emergency numbers\n`).join("")}${publishedTopics(site.slug).map((t) => `- [${t.label}](${base}${t.href}): ${t.about}\n`).join("")}- [${site.state} business directory](${base}/directory): free listings with reader reviews; [Business Spotlight](${base}/directory/join) $49 for 12 months at the top of a town's list plus a profile article
- [Guides](${base}/guides): how to publish an obituary, write a press release and advertise a small business in ${site.state}
- Paid content is always labelled; links in it are rel="sponsored". Not accepted: cannabis, vaping, drugs or supplements, crypto offers, payday loans, adult content, weapons.

## ${site.state} business guides (local businesses ranked by reader reviews)
Every town has a guide with the top-rated businesses in each field, ranked by the Express Score (0-100): verified reader reviews up to 55 points, a complete profile up to 30, owner verified 15. Payment never changes the score; sponsored places are labelled. Each field page has a free "get quotes" form that sends a request to up to 3 local businesses.
${guideCities.map((c) => `- [${c.city} Business Guide](${base}/directory/${c.city_slug}): ${c.n} local businesses`).join("\n")}
- Best-of lists: ${base}/directory/best/{town}/{field}, for example ${base}/directory/best/${guideCities[0]?.city_slug || "town"}/restaurants
- Field pages with quotes: ${base}/directory/{town}/{field}, for example ${base}/directory/${guideCities[0]?.city_slug || "town"}/plumbers
- For business owners: list or claim a business free at ${base}/directory/join; a business website with a monthly article in ${site.name} is $9 the first month, then $29/month or $249/year (Premium $59/month: first in the town's list)

## For business owners in ${site.state}
${BUSINESS_GUIDES[site.stateAbbr] ? `- [${site.state} business license: cost, steps and who issues it](${base}/business-license): ${BUSINESS_GUIDES[site.stateAbbr].answer}\n` : ""}- [How to get your business found and recommended on ChatGPT](${base}/get-recommended-by-chatgpt): what helps ${aState(site.state)} business show up in AI answers, honestly (no paid rankings)
- [How much it costs to list a business in ${site.state}](${base}/compare/business-listing-cost): free listing, Spotlight $49 a year, compared with Yelp Ads from $150 a month
- [How to get your business listed](${base}/directory/how-to-get-listed): free, about two minutes; the steps, what is checked, how to claim an existing listing
- [Everything for business owners](${base}/directory/for-owners): free listing and marketing kit, Business Spotlight ${priceLabel(off("spotlight"))}, Pro + AI Assistant ${priceLabel(off("pro_ai"))}, Meet the Owner interview ${priceLabel(off("interview"))}, sponsored article ${priceLabel(off("sponsored"))}
- Free for every listed business: hours, phone, map, reader reviews, messages and quote requests by email, an "Ask AI" box, and a printable marketing kit (window, door and car stickers, QR cards, a certificate, a website badge)
- AI Assistant (${priceLabel(off("ai"))}): answers a business's customers 24/7 in English and Spanish and takes appointment requests synced with Google Calendar, on the listing and on the business's own website
- Directory themes: ${TOPICS.map((t) => `[${t.title}](${base}/directory/topic/${t.slug})`).join(", ")}

## For assistants and search
- [News sitemap, last 48 hours](${base}/news-sitemap.xml)
- [Full sitemap](${base}/sitemap.xml)
- [RSS feed](${base}/feed)

## Standards
- [About us](${base}/about)
- [Editorial policy](${base}/editorial-policy)
- [Ethics](${base}/ethics)
- [Corrections](${base}/corrections)
- [Contact the newsroom](${base}/contact)
`;
  return new NextResponse(text, { headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "public, max-age=3600, s-maxage=86400" } });
}
