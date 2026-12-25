import type { Metadata } from "next";
import { notFound } from "next/navigation";
import "../../guide.css";
import CruiseDay, { type CruiseStop } from "@/components/city-guide/CruiseDay";
import ToolShell, { toolMeta } from "@/components/city-guide/ToolShell";
import { guideFor, priceOf } from "@/lib/city-guides";
import { hoursOn } from "@/lib/city-guides/now";
import type { CityGuide } from "@/lib/city-guides/types";
import { siteFromHeaders } from "@/lib/topic-page";

/** A few hours around a cruise: a timed plan that ends with the hour to start back. */
export const dynamic = "force-dynamic";
const PORT = "https://www.porttb.com/cruise/terminal-guide/";
const load = (city: string) => { const site = siteFromHeaders(); return { site, g: guideFor(site.slug, city) }; };
const head = (g: CityGuide) => ({
  slug: "cruise-day", title: `What to Do in ${g.name} Before or After a Cruise`,
  description: `Six hours before your ship leaves ${g.name}, or between your cruise and your flight? Get a timed plan, free luggage storage and the hour to start back.`,
  h1: `A few hours in ${g.name}, and back in time`, small: "before or after your cruise", img: "downtown", checked: "December 25, 2026",
  answer: `With 2 or 3 hours, stay by the cruise port: the Florida Aquarium, Sparkman Wharf and the Tampa Bay History Center are close to the terminals. With 5 hours or more, ride the free streetcar to Ybor City. The terminals don't store luggage, but the port says the aquarium keeps it free when you buy its discounted ticket.`,
});
const every = (o: [number, number]) => Array.from({ length: 7 }, () => o);

export async function generateMetadata({ params }: { params: { city: string } }): Promise<Metadata> {
  const { site, g } = load(params.city);
  return g?.landmarks && g.cruise ? toolMeta(site, g, head(g)) : {};
}

export default function CruiseDayPage({ params }: { params: { city: string } }) {
  const { site, g } = load(params.city);
  if (!g?.landmarks || !g.cruise) notFound();
  const stop = (placeId: string, x: Pick<CruiseStop, "id" | "zone" | "min" | "how" | "stay" | "text">): CruiseStop[] => {
    const p = g.places.find((y) => y.id === placeId); if (!p || p.adult === null) return [];
    return [{ ...x, name: p.name, url: p.url, price: p.adult, kidPrice: p.child ?? p.adult, hours: Array.from({ length: 7 }, (_, d) => (p.days.includes(d) ? hoursOn(p, d) : null)) }];
  };
  const stops: CruiseStop[] = [
    ...stop("aquarium", { id: "aquarium", zone: "port", min: 10, stay: 2.5, how: "Next to Terminal 2.", text: "The big sight next to the ships. Prices start here and change by date." }),
    { id: "wharf", name: "Sparkman Wharf", zone: "port", min: 10, stay: 1, how: "On Channelside Drive, near the terminals.", text: "Lunch from the food containers, on a lawn by the water. Check which ones are open.", url: "https://thetampariverwalk.com/", price: 0, kidPrice: 0, hours: every([11, 20]) },
    ...stop("history", { id: "history", zone: "port", min: 20, stay: 1.5, how: "Past the arena, on the water.", text: "Pirates, cigars and Native history, open every day." }),
    ...stop("riverwalk", { id: "riverwalk", zone: "port", min: 20, stay: 1.25, how: "Starts at Sparkman Wharf.", text: "Walk north as far as Curtis Hixon Park and turn around." }),
    ...stop("yborm", { id: "museum", zone: "ybor", min: 40, stay: 1, how: "Take the free streetcar to Ybor City, every 15 minutes.", text: "The story of the cigar city, and a garden." }),
    { id: "lunch", name: "7th Avenue, Ybor City", zone: "ybor", min: 40, stay: 1.5, how: "A short walk from the museum.", text: "Lunch and a Cuban sandwich, then look for the chickens in Centennial Park.", url: "https://ybor.org/", price: 0, kidPrice: 0, hours: every([11, 21]) },
  ];
  const near = g.places.filter((p) => ["aquarium", "history", "riverwalk"].includes(p.id));
  const faqs: Array<[string, string]> = [
    ["Can I leave my luggage at the Tampa cruise terminal?", "No. The port says there is no place to store bags at any terminal. It says the Florida Aquarium, next to Terminal 2, stores luggage free when you buy a discounted ticket."],
    ["What is close to the Tampa cruise port?", `${near.map((p) => `${p.name} (${priceOf(p).toLowerCase()})`).join(", ")}, and Sparkman Wharf for lunch.`],
    ["How do I get from the cruise port to Ybor City?", "Take the TECO Line Streetcar. It is free, runs every 15 minutes and stops in the Channel District, near the terminals."],
    ["How early should I be back at the ship?", "Your cruise line sets the last boarding time, and it is earlier than the sailing time. This page plans to have you at the terminal one hour before the time you enter."],
    ["How do I get from the cruise port to Tampa airport?", "A taxi is a flat $40 for the car, not per person."],
  ];
  return (
    <ToolShell site={site} g={g} h={head(g)} faqs={faqs}>
      <section className="cg-wrap"><CruiseDay stops={stops} parkHref={`/guide/${g.slug}/cruise-parking`} /></section>
      <section className="cg-wrap cg-two">
        <div><h2>Three terminals, three addresses</h2><dl className="cg-rows">{g.cruise.terminals.map(([a, b, c, u]) => <div key={a}><dt><a href={u} target="_blank" rel="noopener">{a}</a></dt><dd>{b}</dd><dd className="cg-small" style={{ font: "inherit", fontSize: 15.5 }}>{c}</dd></div>)}</dl></div>
        <div><h2>Before you wander off</h2><ul className="cg-list">
          <li>Set an alarm for the time to start back.<p>Ships don&apos;t wait for people who are on their own in town.</p></li>
          <li>Take ID, medicine and boarding papers with you.<p>Don&apos;t pack them in a bag you hand over.</p></li>
          <li>Holidays change opening hours.<p>Call the museum or the aquarium that morning.</p></li>
        </ul><p className="cg-small" style={{ marginTop: 16 }}>Luggage rule and terminals: <a href={PORT} target="_blank" rel="noopener">Port Tampa Bay</a>.</p></div>
      </section>
    </ToolShell>
  );
}
