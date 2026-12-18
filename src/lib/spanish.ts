import crypto from "crypto";
import pool from "@/lib/db";
import { llmJson } from "@/lib/llm-json";

/**
 * Spanish business profiles (/directory/listing/{slug}/es) on the papers of
 * states with large Spanish-speaking populations. The owner's description
 * and the trade name are machine-translated once and cached; facts (phone,
 * address, hours) are shown as they are.
 */
const ES_STATES = new Set((process.env.ES_STATES || "TX,FL,CA,AZ").split(",").map((x) => x.trim().toUpperCase()));
export const esOn = (stateAbbr: string) => ES_STATES.has(stateAbbr.toUpperCase());

let ready: Promise<unknown> | null = null;
const schema = () => (ready ??= pool.query(`CREATE TABLE IF NOT EXISTS business_es (business_id INT PRIMARY KEY, src_hash TEXT NOT NULL, about TEXT, trade TEXT, created_at TIMESTAMPTZ NOT NULL DEFAULT now())`).catch(() => { ready = null; }));

/** Translated description and trade name; null when the translation isn't possible right now. */
export async function spanishOf(id: number, about: string, trade: string): Promise<{ about: string; trade: string } | null> {
  await schema();
  const h = crypto.createHash("sha1").update(`v2\u0000${about}\u0000${trade}`).digest("hex");
  const { rows } = await pool.query(`SELECT about, trade FROM business_es WHERE business_id = $1 AND src_hash = $2`, [id, h]);
  if (rows[0]) return { about: rows[0].about || "", trade: rows[0].trade || trade };
  const out = await llmJson<{ about: string; trade: string }>(`Translate into natural, neutral Latin American Spanish for a local business directory. Keep names of businesses, people, streets and brands unchanged, but always translate the TRADE (e.g. "Plumbers" -> "Plomeros", "Insurance Agents" -> "Agentes de seguros"). Do not add or drop any information.
Return JSON {"about": "...", "trade": "..."}.
TRADE (a category name, singular or plural as given): ${trade}
ABOUT: ${about.slice(0, 2500) || "(empty)"}`, 1500).catch(() => null);
  if (!out?.trade) return null;
  const res = { about: about ? String(out.about || "").slice(0, 3000) : "", trade: String(out.trade).slice(0, 80) };
  await pool.query(`INSERT INTO business_es (business_id, src_hash, about, trade) VALUES ($1, $2, $3, $4) ON CONFLICT (business_id) DO UPDATE SET src_hash = EXCLUDED.src_hash, about = EXCLUDED.about, trade = EXCLUDED.trade, created_at = now()`, [id, h, res.about, res.trade]);
  return res;
}

export const DIAS = ["Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado", "Domingo"];
export const rangoEs = (t: string) => t.replace("Open 24 hours", "Abierto 24 horas").replace("Closed", "Cerrado");
