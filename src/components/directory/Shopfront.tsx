import "./main-street.css";
import signs from "@/config/main-street-signs.json";
import { mockupOf } from "@/config/design-cfg";

/** URL of a Main Street drawing in the paper's colours. */
export const artUrl = (site: string, name: string, w: 360 | 720 | 1536 = 720) => `/main-street-art/${site}/${name}-${w}.webp?v=1`;
/** The street at dusk under a page heading, darkened with the paper's colour. */
export const streetBg = (site: string, ink: string) => mockupOf(site) ? `linear-gradient(${ink}e0, ${ink}a6), url(${artUrl(site, "hero", 1536)}) center 62% / cover ${ink}` : ink;

const SIGNS = signs as unknown as Record<string, [number, number, number, number]>;
/** Largest type that fits the sign: one line for short names, two for long ones. */
export function signSize(name: string) {
  const n = name.length;
  return n <= 28 ? `min(64cqh, ${(134 / Math.max(n, 5)).toFixed(1)}cqw)` : `min(40cqh, ${(225 / n).toFixed(1)}cqw)`;
}

/** One drawn storefront: the trade's own shop, the real name on its sign, lights off when closed. */
export default function Shopfront({ site, cat, name, open, neon = false, size = "s", eager = false }: { site: string; cat: string; name: string; open?: boolean | null; neon?: boolean; size?: "s" | "m" | "l"; eager?: boolean }) {
  const art = SIGNS[cat] ? cat : cat === "process-servers" ? "notaries" : cat === "gutter-services" ? "roofers" : "contractors", [x, y, w, h] = SIGNS[art] || [10, 11, 80, 14];
  // phones take the 720 px file (49 KB instead of 191 KB): sharp enough at that width, and the page opens sooner
  const sizes = size === "l" ? "(max-width: 700px) 55vw, 100vw" : size === "m" ? "(max-width: 700px) 100vw, 560px" : "270px";
  return (
    <span className="ms-shop" data-closed={open === false ? "" : undefined}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={artUrl(site, art, size === "l" ? 1536 : 720)} srcSet={`${artUrl(site, art, 360)} 360w, ${artUrl(site, art, 720)} 720w, ${artUrl(site, art, 1536)} 1536w`} sizes={sizes} alt="" width={1536} height={1024} loading={eager ? "eager" : "lazy"} {...(eager ? { fetchPriority: "high" as const } : {})} />
      <span className="ms-sign" aria-hidden style={{ left: `${x}%`, top: `${y}%`, width: `${w}%`, height: `${h}%` }}><span style={{ fontSize: signSize(name) }}>{name}</span></span>
      {neon && open && <span className="ms-neon" aria-hidden>OPEN</span>}
    </span>
  );
}

/** A storefront across the whole page top. */
export const ShopHero = (p: { site: string; cat: string; name: string; open?: boolean | null; neon?: boolean }) => <div className="ms-front"><Shopfront {...p} size="l" eager /></div>;

/** The town's welcome sign. */
export function TownSign({ site, city, href, note }: { site: string; city: string; href: string; note: string }) {
  return (
    <a href={href} className="ms-town">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={artUrl(site, "town", 720)} alt="" loading="lazy" width={720} height={480} />
      <span style={{ "--fs": `${Math.min(17, 145 / Math.max(city.length, 5)).toFixed(1)}cqw` } as React.CSSProperties}><b>{city}</b><i>{note}</i></span>
    </a>
  );
}
