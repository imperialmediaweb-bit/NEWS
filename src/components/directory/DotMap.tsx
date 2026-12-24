import pool from "@/lib/db";

/**
 * The state drawn from its own businesses: every dot is a real listing (a
 * sample of up to 2,500), so the state's shape and its busy towns appear on
 * their own, with no map tiles or API. Spotlight businesses glow in the accent
 * color; the biggest towns are labelled and link to their guide. $0, no JS.
 */
type Pt = { lat: number; lon: number; star: boolean };
export default async function DotMap({ site, towns, acc, city }: { site: string; towns: { city: string; city_slug: string }[]; acc: string; city?: string }) {
  const { rows } = await pool.query<Pt>(
    `SELECT lat, lon, (tier <> 'free' AND (tier_until IS NULL OR tier_until > now())) AS star FROM businesses
      WHERE site_slug = $1 AND status = 'active' AND lat IS NOT NULL AND lon IS NOT NULL AND ($2::text IS NULL OR city_slug = $2) ORDER BY md5(id::text) LIMIT 2500`, [site, city || null]).catch(() => ({ rows: [] as Pt[] }));
  if (rows.length < (city ? 12 : 50)) return null;
  // trim outliers (bad coordinates) to the 1st–99th percentile box
  const q = (a: number[], p: number) => a.sort((x, y) => x - y)[Math.floor((a.length - 1) * p)];
  const lats = rows.map((r) => r.lat), lons = rows.map((r) => r.lon);
  const la0 = q([...lats], 0.005), la1 = q([...lats], 0.995), lo0 = q([...lons], 0.005), lo1 = q([...lons], 0.995);
  const k = Math.cos(((la0 + la1) / 2) * Math.PI / 180);
  const w = (lo1 - lo0) * k || 1, h = la1 - la0 || 1;
  const W = 600, H = Math.max(260, Math.min(560, Math.round((W * h) / w)));
  const xy = (lat: number, lon: number) => [((lon - lo0) * k / w) * (W - 40) + 20, ((la1 - lat) / h) * (H - 40) + 20];
  const pts = rows.filter((r) => r.lat >= la0 && r.lat <= la1 && r.lon >= lo0 && r.lon <= lo1);
  // town label position: average of that town's sampled businesses
  const { rows: tp } = await pool.query<{ city_slug: string; lat: number; lon: number }>(
    `SELECT city_slug, avg(lat) lat, avg(lon) lon FROM businesses WHERE site_slug = $1 AND status = 'active' AND lat IS NOT NULL AND city_slug = ANY($2::text[]) GROUP BY city_slug`,
    [site, towns.map((t) => t.city_slug)]).catch(() => ({ rows: [] as { city_slug: string; lat: number; lon: number }[] }));
  const pos = new Map(tp.map((t) => [t.city_slug, xy(Number(t.lat), Number(t.lon))]));
  // label the biggest towns, skipping any that would sit on top of one already labelled
  const placed: { t: { city: string; city_slug: string }; x: number; y: number }[] = [];
  for (const t of towns.slice(0, 8)) {
    const p = pos.get(t.city_slug); if (!p) continue;
    if (placed.some((o) => Math.abs(o.x - p[0]) < 70 && Math.abs(o.y - p[1]) < 22)) continue;
    placed.push({ t, x: p[0], y: p[1] });
    if (placed.length === 6) break;
  }
  return (
    <figure className="relative w-full">
      <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label="Map of listed businesses">
        <defs><radialGradient id="dmglow"><stop offset="0" stopColor={acc} stopOpacity=".9" /><stop offset="1" stopColor={acc} stopOpacity="0" /></radialGradient></defs>
        {pts.map((p, i) => { const [x, y] = xy(p.lat, p.lon); return p.star ? null : <circle key={i} cx={x.toFixed(1)} cy={y.toFixed(1)} r={city ? "3" : "1.6"} fill="#fff" opacity={city ? ".7" : ".55"} />; })}
        {pts.filter((p) => p.star).map((p, i) => { const [x, y] = xy(p.lat, p.lon); return <g key={"s" + i}><circle cx={x} cy={y} r="9" fill="url(#dmglow)" /><circle cx={x} cy={y} r="2.6" fill={acc} stroke="#fff" strokeWidth="1" /></g>; })}
        {placed.map(({ t, x, y }) => { const right = x < W * 0.7;
          return (
            <a key={t.city_slug} href={`/directory/${t.city_slug}`}>
              <circle cx={x} cy={y} r="5" fill={acc} stroke="#fff" strokeWidth="2" />
              <text x={right ? x + 9 : x - 9} y={y + 4} textAnchor={right ? "start" : "end"} fontSize="15" fontWeight="800" fill="#fff" stroke="rgba(0,0,0,.55)" strokeWidth="3" paintOrder="stroke">{t.city}</text>
            </a>
          ); })}
      </svg>
      <figcaption className="mt-1 text-right text-[12px] opacity-70">Each dot is a listed business · <span style={{ color: acc }} className="brightness-150">●</span> Spotlight</figcaption>
    </figure>
  );
}
