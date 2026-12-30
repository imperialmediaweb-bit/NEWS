import { catalog, priceLabel, usd, type Offer } from "@/lib/catalog";

/**
 * The owner dashboard's "Grow your business" card: personal (their rank in town, their visitors),
 * the three offers most owners take in front, everything else one tap away. Hides what they have.
 */
export default function GrowPanel({ siteName, slug, spotHref, city, catName, acc, ink, standing, views, has }: {
  siteName: string; slug: string; spotHref: string; city: string; catName: string; acc: string; ink: string;
  standing: { position: number; total: number } | null; views: number; has: { spotlight: boolean; pro: boolean; ai: boolean };
}) {
  const all = catalog(siteName);
  const get = (id: string) => all.find((o) => o.id === id)!;
  const href = (o: Offer) => (o.id === "spotlight" || o.id === "spotlight_home" ? spotHref : o.id === "interview" || o.id === "opening" ? `${o.href}?b=${slug}` : o.id === "pro_ai" || o.id === "ai" ? "#assistant" : o.id === "pro" ? "#pro" : o.href);
  const hook = !has.spotlight && standing && standing.total > 1
    ? standing.position === 1 ? `You're #1 of ${standing.total} ${catName.toLowerCase()} in ${city}. Spotlight keeps you on top all year.` : `You're #${standing.position} of ${standing.total} ${catName.toLowerCase()} in ${city}. Spotlight puts you first for 12 months.`
    : `Be the first ${catName.toLowerCase().replace(/s$/, "")} customers see in ${city}.`;
  const front = [!has.spotlight && "spotlight", !has.ai && !has.pro && "pro_ai", has.pro && !has.ai && "ai", "interview"].filter(Boolean).slice(0, 3) as string[];
  const rest = ["spotlight_home", "sponsored", "press", "opening", "deal", "photos"].filter((id) => !(has.spotlight && id === "spotlight_home"));
  const tag: Record<string, string> = { spotlight: "Most chosen", pro_ai: `Save ${usd(get("pro_ai").save || 0)}`, ai: "Bookings 24/7", interview: "In the paper" };
  return (
    <section className="mt-5 overflow-hidden rounded-2xl text-white shadow-lg" style={{ background: `linear-gradient(125deg, ${ink} 0%, ${ink} 55%, ${acc} 130%)` }}>
      <div className="p-5 md:p-6">
        <p className="text-[12.5px] font-black uppercase tracking-[.18em] opacity-80">Grow {views >= 100 ? `· ${views.toLocaleString("en-US")} people saw your page this month` : "your business"}</p>
        <p className="pf-display mt-1 text-[24px] font-black leading-tight md:text-[28px]">{hook}</p>
        <div className="mt-4 grid gap-3 md:grid-cols-3">
          {front.map((id, i) => { const o = get(id); return (
            <a key={id} href={href(o)} className="group relative flex flex-col rounded-xl bg-white p-4 text-gray-900 shadow transition hover:-translate-y-0.5 hover:shadow-xl">
              {tag[id] && <span className="absolute -top-2.5 right-3 rounded-full px-2.5 py-0.5 text-[11.5px] font-black text-white" style={{ background: i === 0 ? acc : ink }}>{tag[id]}</span>}
              <b className="text-[16.5px]">{o.name}</b>
              <span className="pf-display text-[24px] font-black" style={{ color: acc }}>{priceLabel(o)}</span>
              <span className="mt-1 line-clamp-3 flex-1 text-[13.5px] text-gray-600">{o.blurb}</span>
              <span className="mt-3 inline-block w-fit rounded-full px-4 py-1.5 text-[13.5px] font-black text-white" style={{ background: i === 0 ? acc : ink }}>{o.per === "once" ? "Order" : "Get it"} ›</span>
            </a>
          ); })}
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          {rest.map((id) => { const o = get(id); return <a key={id} href={href(o)} className="rounded-full border border-white/40 bg-white/10 px-3.5 py-1.5 text-[13px] font-bold hover:bg-white/20">{o.name} · {priceLabel(o)}</a>; })}
          <a href="/directory/for-owners" className="rounded-full bg-white px-3.5 py-1.5 text-[13px] font-black" style={{ color: ink }}>See everything ›</a>
        </div>
      </div>
    </section>
  );
}
