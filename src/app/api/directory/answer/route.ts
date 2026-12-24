import { NextRequest, NextResponse } from "next/server";
import pool from "@/lib/db";
import { qaSchema, qaSig } from "@/lib/business-qa";

/** The owner's answer (or removal) from the signed link; an answered question goes public. */
export const dynamic = "force-dynamic";
export async function POST(req: NextRequest) {
  const f = await req.formData();
  const id = Number(f.get("q")), s = String(f.get("s") || ""), answer = String(f.get("answer") || "").trim().slice(0, 1200), remove = f.get("remove") === "1";
  const host = req.headers.get("host") || "";
  if (!id || s !== qaSig(id)) return NextResponse.redirect(`https://${host}/directory`, 303);
  await qaSchema();
  if (remove) await pool.query(`UPDATE business_questions SET status = 'removed' WHERE id = $1`, [id]);
  else if (answer.length >= 2) await pool.query(`UPDATE business_questions SET answer = $2, status = 'answered', answered_at = now() WHERE id = $1`, [id, answer]);
  const { rows } = await pool.query(`SELECT b.slug FROM business_questions q JOIN businesses b ON b.id = q.business_id WHERE q.id = $1`, [id]);
  return NextResponse.redirect(`https://${host}/directory/listing/${rows[0]?.slug || ""}${remove ? "" : "#questions"}`, 303);
}
