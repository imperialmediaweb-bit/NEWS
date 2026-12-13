import pool from "@/lib/db";
import { sites } from "@/config/sites";
import { catBySlug } from "@/lib/directory-categories";
import { categoryPhoto } from "@/lib/directory";
import { parseHours, type Week } from "@/lib/opening-hours";

/**
 * One original story a week per paper, written from our own directory data, with no
 * language model: how many businesses of one kind a town has, which open on weekends,
 * early, late or around the clock. Every number is counted from the listings, every
 * business is linked. Content no other site has, which search engines and AI answers cite.
 * At most PER_RUN papers per run, so the network fills in over the week.
 */
const PER_RUN = Number(process.env.DATA_STORIES_PER_RUN || 8);
const AUTHOR = "Data Desk";

type Row = { name: string; slug: string; hours: string | null; phone: string | null; website: string | null };
const esc = (x: string) => x.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const list = (a: string[]) => (a.length <= 1 ? a.join("") : `${a.slice(0, -1).join(", ")} and ${a[a.length - 1]}`);
const slugify = (t: string) => t.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "").slice(0, 90);

export async function publishDataStories(): Promise<number> {
  if (process.env.DATA_STORIES === "0") return 0;
  await (await import("@/lib/pipeline/publisher")).ensureSourceCount();
  const { rows: due } = await pool.query(
    `SELECT s.id, s.slug FROM sites s
      WHERE NOT EXISTS (SELECT 1 FROM articles a WHERE a.site_id = s.id AND a.author = $1 AND a.published_at > now() - interval '7 days')
      ORDER BY random() LIMIT $2`, [AUTHOR, PER_RUN]);
  let made = 0;
  for (const s of due) {
    const site = sites[s.slug];
    if (!site) continue;
    // a town and field with enough listings and opening hours, not written about before
    const { rows: picks } = await pool.query(
      `SELECT city, city_slug, category, count(*)::int n, count(hours)::int h FROM businesses
        WHERE site_slug = $1 AND status = 'active'
        GROUP BY city, city_slug, category HAVING count(*) >= 10 AND count(hours) >= 6
        ORDER BY count(hours) DESC LIMIT 40`, [s.slug]).catch(() => ({ rows: [] as { city: string; city_slug: string; category: string; n: number; h: number }[] }));
    let done = false;
    for (const p of picks) {
      const cat = catBySlug(p.category);
      if (!cat) continue;
      const title = `${p.n} ${cat.name.toLowerCase()} in ${p.city}: which open on weekends, early or late`;
      const slug = slugify(`${p.city}-${cat.slug}-open-weekends-early-late`);
      const { rows: seen } = await pool.query("SELECT 1 FROM articles WHERE site_id = $1 AND slug = $2", [s.id, slug]);
      if (seen.length) continue;
      const { rows: biz } = await pool.query<Row>(
        `SELECT name, slug, hours, phone, website FROM businesses WHERE site_slug = $1 AND city_slug = $2 AND category = $3 AND status = 'active' ORDER BY name LIMIT 400`,
        [s.slug, p.city_slug, p.category]);
      const withHours = biz.map((b) => ({ b, w: parseHours(b.hours) })).filter((x): x is { b: Row; w: Week } => !!x.w);
      if (withHours.length < 6) continue;
      const link = (b: Row) => `<a href="/directory/listing/${esc(b.slug)}">${esc(b.name)}</a>`;
      const names = (xs: Row[], max = 8) => list(xs.slice(0, max).map(link).concat(xs.length > max ? [`${xs.length - max} more`] : []));
      const sat = withHours.filter((x) => x.w[5].length).map((x) => x.b);
      const sun = withHours.filter((x) => x.w[6].length).map((x) => x.b);
      const allDay = withHours.filter((x) => x.w.every((d) => d.some(([a, z]) => a === 0 && z === 1440))).map((x) => x.b);
      const early = withHours.filter((x) => x.w.slice(0, 5).some((d) => d.some(([a]) => a <= 7 * 60))).map((x) => x.b);
      const late = withHours.filter((x) => x.w.some((d) => d.some(([, z]) => z >= 21 * 60))).map((x) => x.b);
      const phone = biz.filter((b) => b.phone).length, web = biz.filter((b) => b.website).length;
      const kind = cat.name.toLowerCase();
      const pct = (k: number) => Math.round((k / withHours.length) * 100);
      const parts: string[] = [];
      parts.push(`<p>The ${esc(site.name)} Business Guide lists ${p.n} ${esc(kind)} in ${esc(p.city)}, ${esc(site.state)}. ${withHours.length} of them publish their opening hours, and this is what those hours show: who opens on Saturday and Sunday, who starts early and who stays open late.</p>`);
      parts.push(`<h2>Open on weekends</h2><p>${sat.length} of the ${withHours.length} (${pct(sat.length)}%) open on Saturday${sat.length ? `: ${names(sat)}` : ""}. ${sun.length ? `${sun.length} open on Sunday: ${names(sun)}.` : "None list Sunday hours."}</p>`);
      if (allDay.length) parts.push(`<h2>Open 24 hours</h2><p>${allDay.length === 1 ? "One lists" : `${allDay.length} list`} round-the-clock hours: ${names(allDay)}.</p>`);
      if (early.length) parts.push(`<h2>Open by 7 a.m. on weekdays</h2><p>${names(early)}.</p>`);
      if (late.length) parts.push(`<h2>Open until 9 p.m. or later</h2><p>${names(late)}.</p>`);
      parts.push(`<h2>How to reach them</h2><p>${phone} of the ${p.n} list a phone number and ${web} a website. The full list, with hours, addresses and reader reviews, is on the <a href="/directory/${esc(p.city_slug)}/${esc(cat.slug)}">${esc(cat.name)} in ${esc(p.city)}</a> page.</p>`);
      parts.push(`<h2>About these numbers</h2><p>The figures come from the listings in the ${esc(site.name)} Business Guide as of ${new Date().toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" })}, partly from OpenStreetMap contributors and partly from owners who manage their own listing. Hours change; call ahead before you go. Owners can correct their hours for free on their listing.</p>`);
      const summary = `${sat.length} of ${withHours.length} ${kind} in ${p.city} with listed hours open on Saturday and ${sun.length} on Sunday, according to the ${site.name} Business Guide.`;
      const photo = await categoryPhoto(cat.slug).catch(() => null);
      await pool.query(
        `INSERT INTO articles (site_id, title, slug, content, summary, category, author, featured_image, published_at, source_url, auto_generated, image_credit, source_count)
         VALUES ($1, $2, $3, $4, $5, 'business', $6, $7, now(), NULL, true, $8, NULL) ON CONFLICT (site_id, slug) DO NOTHING`,
        [s.id, title.charAt(0).toUpperCase() + title.slice(1), slug, parts.join("\n"), summary.slice(0, 300), AUTHOR, photo?.url || null, photo?.credit || null]);
      made++;
      done = true;
      break;
    }
    if (!done) continue;
  }
  return made;
}
