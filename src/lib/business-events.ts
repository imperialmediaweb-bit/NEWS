import pool from "@/lib/db";

/**
 * Events posted by a business owner from their dashboard (openings, tastings,
 * weekend sales, classes). Owners only, so there's nothing to moderate; free.
 * Shown on the listing and on the town guide until the day has passed, with
 * schema.org Event data. The table is business_happenings: business_events already
 * holds the daily counters of calls, clicks and messages.
 */
let ready: Promise<unknown> | null = null;
export function eventSchema() {
  ready ??= pool.query(`
    CREATE TABLE IF NOT EXISTS business_happenings (
      id SERIAL PRIMARY KEY, business_id INT NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
      title TEXT NOT NULL, starts_on DATE NOT NULL, time_text TEXT, description TEXT,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now()
    );
    CREATE INDEX IF NOT EXISTS business_happenings_day ON business_happenings (starts_on);
  `).catch((e) => { ready = null; throw e; });
  return ready;
}
export type BizEvent = { id: number; title: string; starts_on: string; time_text: string | null; description: string | null; name: string; slug: string; address: string | null; city: string };
export async function upcomingEvents(where: { businessId?: number; site?: string; citySlug?: string }, limit = 6): Promise<BizEvent[]> {
  await eventSchema();
  const { rows } = await pool.query<BizEvent>(
    `SELECT e.id, e.title, to_char(e.starts_on, 'YYYY-MM-DD') AS starts_on, e.time_text, e.description, b.name, b.slug, b.address, b.city
       FROM business_happenings e JOIN businesses b ON b.id = e.business_id
      WHERE e.starts_on >= current_date AND e.starts_on < current_date + 60 AND b.status = 'active'
        AND ($1::int IS NULL OR b.id = $1) AND ($2::text IS NULL OR b.site_slug = $2) AND ($3::text IS NULL OR b.city_slug = $3)
      ORDER BY e.starts_on LIMIT $4`, [where.businessId ?? null, where.site ?? null, where.citySlug ?? null, limit]).catch(() => ({ rows: [] as BizEvent[] }));
  return rows;
}
export const eventLd = (e: BizEvent, domain: string, state: string) => ({
  "@context": "https://schema.org", "@type": "Event", name: e.title, startDate: e.starts_on, description: e.description || e.title,
  eventAttendanceMode: "https://schema.org/OfflineEventAttendanceMode", eventStatus: "https://schema.org/EventScheduled",
  location: { "@type": "Place", name: e.name, address: { "@type": "PostalAddress", streetAddress: e.address || undefined, addressLocality: e.city, addressRegion: state } },
  organizer: { "@type": "Organization", name: e.name, url: `https://${domain}/directory/listing/${e.slug}` },
});
