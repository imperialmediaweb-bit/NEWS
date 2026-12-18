import pool from "@/lib/db";

/**
 * Verified Pro ($9/month): a "Verified" mark, a richer profile in the style of Clutch and
 * Crunchbase (founded, team size, services with their share, rates, areas, licences, the
 * people behind it). The owner fills
 * the profile in; nothing is invented, and empty fields are simply not shown.
 * Business Website subscribers get the same, included.
 */
export const PRO_CENTS = Number(process.env.PRICE_VERIFIED_PRO_CENTS || 900);

export type Profile = {
  founded?: number; employees?: string; hourly?: string; min_project?: string; price_range?: string;
  areas?: string; languages?: string; licenses?: string; payment?: string;
  services?: Array<{ name: string; pct: number }>;
  owned?: string[];
  team?: Array<{ name: string; role: string; photo?: string; years?: number }>;
  owner?: { name: string; role?: string; quote?: string; photo?: string };
};

let ready: Promise<unknown> | null = null;
export function proSchema() {
  ready ??= pool.query(`ALTER TABLE businesses ADD COLUMN IF NOT EXISTS pro_status VARCHAR(12);
    ALTER TABLE businesses ADD COLUMN IF NOT EXISTS pro_sub TEXT;
    ALTER TABLE businesses ADD COLUMN IF NOT EXISTS profile JSONB;`).catch(() => { ready = null; });
  return ready;
}

/** Pro features are on: a Verified Pro subscription, or a live Business Website. */
export async function proActive(businessId: number): Promise<boolean> {
  await proSchema();
  const { rows } = await pool.query(
    `SELECT (b.pro_status = 'active') OR EXISTS (SELECT 1 FROM business_sites s WHERE s.business_id = b.id AND s.status = 'active') AS on
       FROM businesses b WHERE b.id = $1`, [businessId]).catch(() => ({ rows: [] as { on: boolean }[] }));
  return !!rows[0]?.on;
}

const str = (v: unknown, max = 160) => String(v ?? "").replace(/[<>]/g, "").replace(/\s+/g, " ").trim().slice(0, max);

/** What the owner sent, cleaned: short plain strings, services adding up to at most 100%. */
export function cleanProfile(p: Record<string, unknown>): Profile {
  const out: Profile = {};
  const year = Number(p.founded);
  if (year >= 1800 && year <= new Date().getFullYear()) out.founded = year;
  for (const k of ["employees", "hourly", "min_project", "price_range", "areas", "languages", "licenses", "payment"] as const) {
    const v = str(p[k], k === "areas" || k === "licenses" ? 300 : 80);
    if (v) out[k] = v;
  }
  const services = Array.isArray(p.services) ? p.services : [];
  let total = 0;
  out.services = services.slice(0, 8).map((s) => ({ name: str((s as { name?: string }).name, 60), pct: Math.max(0, Math.min(100, Math.round(Number((s as { pct?: number }).pct) || 0))) }))
    .filter((s) => s.name && s.pct > 0).filter((s) => (total += s.pct) <= 100);
  const team = Array.isArray(p.team) ? p.team : [];
  out.team = team.slice(0, 8).map((t) => ({ name: str((t as { name?: string }).name, 60), role: str((t as { role?: string }).role, 60), years: Math.max(0, Math.min(60, Math.round(Number((t as { years?: number }).years) || 0))) || undefined, photo: /^https:\/\//.test(String((t as { photo?: string }).photo || "")) ? str((t as { photo?: string }).photo, 400) : undefined }))
    .filter((t) => t.name);
  const okPhoto = (v: unknown) => (/^https:\/\/[^\s"<>]+$/.test(String(v || "")) ? String(v).slice(0, 300) : undefined);
  const o = (p.owner || {}) as Record<string, unknown>;
  if (str(o.name, 60)) out.owner = { name: str(o.name, 60), role: str(o.role, 60) || undefined, quote: str(o.quote, 240) || undefined, photo: okPhoto(o.photo) };
    const OWNED = ["locally", "woman", "veteran", "family", "minority", "black"];
  const owned = (Array.isArray(p.owned) ? p.owned : []).map(String).filter((o) => OWNED.includes(o));
  if (owned.length) out.owned = Array.from(new Set(owned));
  if (!out.services.length) delete out.services;
  if (!out.team.length) delete out.team;
  return out;
}

export const OWNED_LABEL: Record<string, string> = { locally: "Locally owned", woman: "Woman-owned", veteran: "Veteran-owned", family: "Family-owned", minority: "Minority-owned", black: "Black-owned" };
