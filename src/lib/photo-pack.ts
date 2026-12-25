import pool from "@/lib/db";
import { sites } from "@/config/sites";
import { mockupOf } from "@/config/design-cfg";
import { catBySlug } from "@/lib/directory-categories";

/**
 * AI Photo Pack ($19, one-time): one AI-painted background in the paper's
 * colours, themed on the business's trade and town. The owner's browser then
 * lays the name on it in four sizes (Facebook cover, Zoom background,
 * Instagram post, Google Business post). One OpenAI image per paid order.
 */
export const PACK_CENTS = Number(process.env.PRICE_PHOTO_PACK_CENTS || 1900);
let ready: Promise<unknown> | null = null;
export const packSchema = () => (ready ??= pool.query(`CREATE TABLE IF NOT EXISTS photo_packs (business_id INT PRIMARY KEY, site_slug VARCHAR(100) NOT NULL, status VARCHAR(12) NOT NULL DEFAULT 'pending', art_url TEXT, error TEXT, paid_session TEXT, created_at TIMESTAMPTZ NOT NULL DEFAULT now())`).catch(() => { ready = null; }));

export async function packOf(businessId: number) {
  await packSchema();
  const { rows } = await pool.query(`SELECT status, art_url FROM photo_packs WHERE business_id = $1`, [businessId]);
  return (rows[0] || null) as { status: string; art_url: string | null } | null;
}

export function packPrompt(b: { category: string; city: string }, siteSlug: string) {
  const site = sites[siteSlug], m = mockupOf(siteSlug);
  const trade = catBySlug(b.category)?.name || b.category;
  return `A premium, wide brand background for a local ${trade} business in ${b.city}, ${site?.state || "USA"}.
Show an atmospheric, softly blurred, photo-realistic scene that clearly says "${trade}" (tools, materials or setting of the trade), with warm natural light and shallow depth of field.
Colour grade toward ${m?.ink || "#14213d"} with accents of ${m?.acc || "#b91c1c"}. The left half is darker and calm so white text can sit on it.
Absolutely no text, no letters, no numbers, no logos, no signs with writing, no people's faces. Fills the canvas edge to edge.`;
}

/** Paint the background (after payment) and email the owner. */
export async function makePack(businessId: number) {
  await packSchema();
  const { rows } = await pool.query(`SELECT b.id, b.name, b.category, b.city, b.site_slug, b.owner_email FROM businesses b WHERE b.id = $1`, [businessId]);
  const b = rows[0];
  if (!b) return;
  try {
    const key = process.env.OPENAI_API_KEY;
    if (!key) throw new Error("OPENAI_API_KEY not set");
    const res = await fetch("https://api.openai.com/v1/images/generations", {
      method: "POST", headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({ model: process.env.KIT_IMAGE_MODEL || "gpt-image-2.5-flare", prompt: packPrompt(b, b.site_slug), size: "1536x1024", quality: process.env.PHOTO_PACK_QUALITY || "medium", n: 1 }),
      signal: AbortSignal.timeout(240000),
    });
    const j = (await res.json().catch(() => ({}))) as { data?: Array<{ b64_json?: string }>; error?: { message?: string } };
    const b64 = j.data?.[0]?.b64_json;
    if (!res.ok || !b64) throw new Error(j.error?.message || `OpenAI ${res.status}`);
    const sharp = (await import("sharp")).default;
    const jpg = await sharp(Buffer.from(b64, "base64")).jpeg({ quality: 86, mozjpeg: true }).toBuffer();
    const { r2Put, r2Url } = await import("@/lib/r2");
    const k = `photo-pack/${b.site_slug}/${b.id}-${Date.now().toString(36)}.jpg`;
    await r2Put(k, new Uint8Array(jpg), "image/jpeg");
    await pool.query(`UPDATE photo_packs SET status = 'ready', art_url = $2, error = NULL WHERE business_id = $1`, [b.id, r2Url(k)]);
  } catch (e) {
    await pool.query(`UPDATE photo_packs SET status = 'failed', error = $2 WHERE business_id = $1`, [b.id, String((e as Error).message).slice(0, 300)]);
    return;
  }
  const site = sites[b.site_slug];
  if (!process.env.RESEND_API_KEY || !b.owner_email || !site) return;
  const { newOwnerToken } = await import("@/lib/directory-owner");
  const t = await newOwnerToken(b.owner_email, b.site_slug);
  const { customerEmail, sendCustomer } = await import("@/lib/customer-email");
  const { Resend } = await import("resend");
  await sendCustomer(new Resend(process.env.RESEND_API_KEY), site.name, {
    to: b.owner_email, subject: `Your photo pack for ${b.name} is ready`,
    html: customerEmail({ site: site.name, domain: site.domain, title: "Your photo pack is ready", intro: `<p>Thank you! Your Facebook cover, Zoom background, Instagram post and Google Business post for <b>${String(b.name).replace(/[<>&]/g, "")}</b> are ready to download.</p>`, button: { label: "Download my photos", href: `https://${site.domain}/directory/owner?t=${t}#photo-pack` } }),
  });
}
