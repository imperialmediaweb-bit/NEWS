import crypto from "crypto";
import pool from "@/lib/db";

/**
 * Public questions and answers on a listing ("Do you work Saturdays?"). A
 * question is published only once the owner answers it, from a signed link in
 * the email we send them; unanswered questions are never shown, so the page
 * carries no unmoderated text. Owners can also remove a question.
 */
let ready: Promise<unknown> | null = null;
export function qaSchema() {
  ready ??= pool.query(`
    CREATE TABLE IF NOT EXISTS business_questions (
      id SERIAL PRIMARY KEY, business_id INT NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
      question TEXT NOT NULL, asker TEXT NOT NULL, email TEXT NOT NULL, answer TEXT,
      status VARCHAR(12) NOT NULL DEFAULT 'pending', ip_hash TEXT,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now(), answered_at TIMESTAMPTZ
    );
    CREATE INDEX IF NOT EXISTS business_questions_biz ON business_questions (business_id, status);
  `).catch((e) => { ready = null; throw e; });
  return ready;
}
export const qaSig = (id: number) => crypto.createHmac("sha256", process.env.CRON_SECRET || "x").update(`qa:${id}`).digest("hex").slice(0, 24);

export type QA = { id: number; question: string; asker: string; answer: string; answered_at: string };
export async function answeredQuestions(businessId: number, limit = 20): Promise<QA[]> {
  await qaSchema();
  const { rows } = await pool.query<QA>(`SELECT id, question, split_part(asker, ' ', 1) AS asker, answer, answered_at FROM business_questions
     WHERE business_id = $1 AND status = 'answered' ORDER BY answered_at DESC LIMIT $2`, [businessId, limit]).catch(() => ({ rows: [] as QA[] }));
  return rows;
}
