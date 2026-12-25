import type { Metadata } from "next";
import { notFound } from "next/navigation";
import "../../guide.css";
import ToolShell, { toolMeta } from "@/components/city-guide/ToolShell";
import TripCost from "@/components/city-guide/TripCost";
import { guideFor, priceOf, usd } from "@/lib/city-guides";
import type { CityGuide } from "@/lib/city-guides/types";
import { siteFromHeaders } from "@/lib/topic-page";

/** What a trip costs, from checked ticket, parking and transport prices. Food and hotel are the reader's own numbers. */
export const dynamic = "force-dynamic";
/** Florida's 6% plus Hillsborough County's 1.5%, from the state's 2025 list */
const TAX = 0.075, TAX_URL = "https://floridarevenue.com/Forms_library/current/dr15dss.pdf";
const load = (city: string) => { const site = siteFromHeaders(); return { site, g: guideFor(site.slug, city) }; };
const paid = (g: CityGuide) => g.places.filter((p) => p.adult);
const head = (g: CityGuide) => {
  const low = [...paid(g)].sort((a, b) => a.adult! - b.adult!), a = low[0], z = low[low.length - 1];
  return {
    slug: "trip-cost", title: `How Much Does a ${g.name} Trip Cost? Tickets, Parking, Taxi`,
    description: `Add up a ${g.name} trip from real prices: museum and zoo tickets, garages at up to $18 a day, the $40 airport taxi, food and sales tax. See the total per person.`,
    h1: `What a ${g.name} trip costs`, small: "with parking and tax counted", img: "airport", checked: g.checked,
    answer: `Paid sights in ${g.name} run from ${usd(a.adult!)} at ${a.name} to ${usd(z.adult!)} at ${z.name}. City garages downtown stop at $14 to $18 a day, and the airport taxi is a flat $40 each way. The Riverwalk, the streetcar and the cigar museum are free. Add your own numbers below for the full total.`,
  };
};

export async function generateMetadata({ params }: { params: { city: string } }): Promise<Metadata> {
  const { site, g } = load(params.city);
  return g?.landmarks ? toolMeta(site, g, head(g)) : {};
}

export default function TripCostPage({ params }: { params: { city: string } }) {
  const { site, g } = load(params.city);
  if (!g?.landmarks) notFound();
  const free = g.places.filter((p) => p.adult === 0);
  const faqs: Array<[string, string]> = [
    [`Is ${g.name} expensive to visit?`, `It depends on the tickets you pick. ${free.map((p) => p.name).join(", ")} cost nothing to visit. The zoo and the aquarium are the big ones, at ${priceOf(g.places.find((p) => p.id === "zoo")!)} and ${priceOf(g.places.find((p) => p.id === "aquarium")!)} per adult.`],
    ["Do I need to pay for a car?", "Not for downtown and Ybor City. The streetcar between them is free, and a city bus costs $2 a ride and never more than $4 a day. You want a car or a ride for the zoo, Busch Gardens and the beaches."],
    [`What is the sales tax in ${g.name}?`, "7.5%: 6% for the state and 1.5% for Hillsborough County, on the state's 2025 list. Menus and price tags usually leave it out."],
    ["Why is Busch Gardens not in the total?", "Its prices change by date and offer, and we could not confirm one price for everyone. Check the park's page and add it yourself."],
  ];
  return (
    <ToolShell site={site} g={g} h={head(g)} faqs={faqs}>
      <section className="cg-wrap"><TripCost tax={TAX} p={{ taxi: 40, garageDay: 18, busDay: 4, zooPark: 10 }}
        items={paid(g).map((p) => ({ id: p.id, name: p.name, adult: p.adult!, child: p.child ?? p.adult!, from: p.from, car: p.car, url: p.url, on: p.id === "history" || p.id === "plant", note: `${p.child !== null && p.child !== p.adult ? `Child ${usd(p.child)}${p.childNote ? `, ${p.childNote}` : ""}` : p.childNote || ""}` }))} /></section>
      <section className="cg-wrap cg-two">
        <div><h2>Pay less, see the same</h2><ul className="cg-list">
          <li>Go to the Museum of Art on Thursday, 4 to 8pm.<p>You pay what you wish instead of $25.</p></li>
          <li>Buy zoo tickets ahead.<p>They cost $3 more on the day.</p></li>
          <li>Tap the same bank card on the bus.<p>After $4 in one day, the rest of your rides are free.</p></li>
          <li>Park at Twiggs, not at the Convention Center.<p>$14 a day at most, against $18.</p></li>
        </ul></div>
        <div><h2>What it costs to see each place</h2><dl className="cg-rows">{paid(g).map((p) => <div key={p.id}><dt><a href={p.url} target="_blank" rel="noopener">{p.name}</a></dt><dd>{priceOf(p)}</dd><dd className="cg-small" style={{ font: "inherit", fontSize: 15.5 }}>{p.child !== null && p.child !== p.adult ? `Children ${usd(p.child)}` : p.childNote || "Same price for all"}</dd></div>)}</dl></div>
      </section>
      <p className="cg-wrap cg-small" style={{ paddingTop: 24 }}>Sources: the page linked on each place, <a href="https://www.tampa.gov/parking" target="_blank" rel="noopener">city parking</a>, <a href="https://www.gohart.org/Pages/fares-cards.aspx" target="_blank" rel="noopener">HART fares</a>, <a href="https://www.tampaairport.com/ground-transportation" target="_blank" rel="noopener">airport taxi</a>, <a href={TAX_URL} target="_blank" rel="noopener">Florida sales tax list</a>.</p>
    </ToolShell>
  );
}
