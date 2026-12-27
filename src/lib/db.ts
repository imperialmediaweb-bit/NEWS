import { Pool } from "pg";
import crypto from "crypto";

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  max: 12,
  idleTimeoutMillis: 10000,
  connectionTimeoutMillis: 10000,
});

/*
 * Table setup runs once, not at every start.
 *
 * Each feature creates its own tables and columns with "IF NOT EXISTS" on first use. Harmless as
 * that sounds, ALTER TABLE locks the whole table even when there is nothing to add, so after every
 * deploy three servers locked the same busy tables at once and waited for each other: "deadlock
 * detected", and hundreds of pages failed in that minute. A setup text that has already run is now
 * remembered in schema_done and skipped; a new or changed one runs once, one server at a time.
 */
const STEP = /^(CREATE TABLE IF NOT EXISTS|CREATE (UNIQUE )?INDEX IF NOT EXISTS|ALTER TABLE [\w"]+\s+ADD COLUMN IF NOT EXISTS)\b/i;
function isSetup(sql: string) {
  if (!/IF NOT EXISTS/i.test(sql)) return false;
  const steps = sql.replace(/--[^\n]*/g, "").replace(/'[^']*'/g, "''").split(";").map((s) => s.trim()).filter(Boolean);
  return steps.length > 0 && steps.every((s) => STEP.test(s));
}

const plain = pool.query.bind(pool) as (...a: unknown[]) => Promise<unknown>;
const EMPTY = { rows: [], rowCount: 0, command: "", oid: 0, fields: [] };
let known: Promise<Set<string>> | null = null;
const running = new Map<string, Promise<unknown>>();

function knownSetups() {
  if (!known) {
    known = (async () => {
      const has = (await plain("SELECT to_regclass('schema_done') AS t")) as { rows: { t: string | null }[] };
      if (!has.rows[0].t) await plain("CREATE TABLE IF NOT EXISTS schema_done (hash TEXT PRIMARY KEY, at TIMESTAMPTZ NOT NULL DEFAULT now())");
      const done = (await plain("SELECT hash FROM schema_done")) as { rows: { hash: string }[] };
      return new Set(done.rows.map((r) => r.hash));
    })().catch((e) => { known = null; throw e; });
  }
  return known;
}

async function setupOnce(sql: string) {
  const hash = crypto.createHash("sha256").update(sql).digest("hex").slice(0, 32);
  const done = await knownSetups();
  if (done.has(hash)) return EMPTY;
  const now = running.get(hash);
  if (now) return now;
  const run = (async () => {
    const c = await pool.connect();
    try {
      await c.query("BEGIN");
      await c.query("SELECT pg_advisory_xact_lock(740211)");
      const { rows } = await c.query("SELECT 1 FROM schema_done WHERE hash = $1", [hash]);
      if (!rows.length) {
        await c.query(sql);
        await c.query("INSERT INTO schema_done (hash) VALUES ($1) ON CONFLICT DO NOTHING", [hash]);
      }
      await c.query("COMMIT");
      done.add(hash);
      return EMPTY;
    } catch (e) {
      await c.query("ROLLBACK").catch(() => {});
      throw e;
    } finally {
      c.release();
    }
  })().finally(() => running.delete(hash));
  running.set(hash, run);
  return run;
}

(pool as unknown as { query: (...a: unknown[]) => unknown }).query = (...a: unknown[]) =>
  a.length === 1 && typeof a[0] === "string" && isSetup(a[0]) ? setupOnce(a[0]) : plain(...a);

export default pool;

export async function query(text: string, params?: unknown[]) {
  const client = await pool.connect();
  try {
    return await client.query(text, params);
  } finally {
    client.release();
  }
}
