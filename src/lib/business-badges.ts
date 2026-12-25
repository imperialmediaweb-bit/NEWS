import pool from "@/lib/db";

/**
 * Free badges an owner ticks on their listing ("Family owned", "Se habla
 * español"...). Self-declared, so they are labelled "from the owner" on the
 * listing and only claimed (owner-confirmed) listings show them.
 */
import { BADGES } from "@/lib/badge-list";
export { BADGES };
export { badgeOf, badgesFor } from "@/lib/badge-list";
export type { BadgeKey } from "@/lib/badge-list";
let ready: Promise<unknown> | null = null;
export function badgeSchema() {
  ready ??= pool.query(`ALTER TABLE businesses ADD COLUMN IF NOT EXISTS badges TEXT[]`).catch((e) => { ready = null; throw e; });
  return ready;
}
