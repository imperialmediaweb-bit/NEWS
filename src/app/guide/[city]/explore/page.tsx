import type { Metadata } from "next";
import { notFound } from "next/navigation";
import "../../guide.css";
import Explore from "@/components/city-guide/Explore";
import ToolShell, { toolMeta } from "@/components/city-guide/ToolShell";
import { guideFor, mapUrl } from "@/lib/city-guides";
import type { CityGuide } from "@/lib/city-guides/types";
import { liveDeals } from "@/lib/directory";
import { guideStops } from "@/lib/guide-ads";
import { PRODUCTS } from "@/lib/paid";
import { siteFromHeaders } from "@/lib/topic-page";

/** Photo helper, talking walk and coin hunt. */
export const dynamic = "force-dynamic";
const load = (city: string) => { const site = siteFromHeaders(); return { site, g: guideFor(site.slug, city) }; };
const head = (g: CityGuide) => ({
  slug: "explore", title: `${g.name} Photo Guide: Snap a Building, Hear Its Story`,
  description: `Take a photo in ${g.name} and find out what you are looking at. ${g.landmarks!.length} landmark stories read out loud as you walk, plus a free pirate coin hunt.`,
  h1: `Point your phone at ${g.name}`, small: "it tells you what you see", img: "ybor", checked: g.landmarksChecked || g.checked,
  answer: `Take a photo of anything in ${g.name} and the guide tells you what it is. For ${g.landmarks!.length} landmarks it reads you a true story we checked, and each one hides a coin. It is free, works in your browser and needs no app.`,
});

export async function generateMetadata({ params }: { params: { city: string } }): Promise<Metadata> {
  const { site, g } = load(params.city);
  return g?.landmarks ? toolMeta(site, g, head(g)) : {};
}

export default async function ExplorePage({ params }: { params: { city: string } }) {
  const { site, g } = load(params.city);
  if (!g?.landmarks) notFound();
  const [deals, paid] = await Promise.all([liveDeals(site.slug, { city: g.slug, limit: 3 }).catch(() => []), guideStops(site.slug, g.slug).catch(() => [])]);
  const base = `https://${site.domain}`;
  const faqs: Array<[string, string]> = [
    [`How do I find out what building I'm looking at in ${g.name}?`, "Open this page on your phone, tap Take a photo and point it at the building. You get its name and its story in a few seconds, in the language your phone uses."],
    ["Do I need an app or an account?", "No. It runs in your phone's browser, with no sign-up. Your coins are saved on your phone."],
    ["Do you keep my photo or my location?", "No. The photo is sent to an AI service to be read, and we don't store it. Your location stays on your phone; the page uses it there to find the closest stop."],
    ["Can the photo guide be wrong?", `Yes. The ${g.landmarks.length} landmark stories come from the linked sources. For anything else, the answer is AI's best guess and the page says so.`],
    ["How long does the coin hunt take?", "Six stops are downtown or on Channelside Drive and the river, and five are in Ybor City. The free streetcar links the two areas, so a day is enough. The train station is between them."],
  ];
  return (
    <ToolShell site={site} g={g} h={head(g)} faqs={faqs} ld={[{ "@context": "https://schema.org", "@type": "ItemList", name: `${g.name} landmarks`, itemListElement: g.landmarks.filter((l) => l.lat !== null).map((l, i) => ({ "@type": "ListItem", position: i + 1, item: { "@type": "TouristAttraction", name: l.name, description: l.story, address: `${l.at}, ${g.name}, ${g.abbr}`, geo: { "@type": "GeoCoordinates", latitude: l.lat, longitude: l.lon }, url: `${base}/guide/${g.slug}/explore#stop-${l.id}` } })) }]}>
      <Explore city={g.slug} name={g.name} price={`$${PRODUCTS.guide_stop.cents / 100}`}
        partners={paid.map((s) => ({ id: `p${s.id}`, name: s.business, line: s.line, url: s.url, img: s.img, at: s.address, lat: s.lat, lon: s.lon, offer: s.offer, terms: s.terms, map: mapUrl(`${s.address}, ${g.name}, ${g.abbr}`) }))}
        stops={g.landmarks.map((l) => ({ id: l.id, name: l.name, at: l.at, lat: l.lat, lon: l.lon, story: l.story, source: l.source, coin: l.coin, map: mapUrl(`${l.lat === null ? "Tarpon Weigh Station, Bayshore Blvd" : `${l.name}, ${l.at}`}, ${g.name}, ${g.abbr}`) }))}
        coupons={deals.map((d) => ({ id: d.id, title: d.title, biz: d.biz_name, href: `/directory/listing/${d.biz_slug}`, until: new Date(d.expires_at).toLocaleDateString("en-US", { month: "long", day: "numeric", timeZone: "UTC" }) }))} />
    </ToolShell>
  );
}
