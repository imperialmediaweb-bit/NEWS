import { mdFixHtml, mdSummary } from "@/lib/markdown-lite";
import { NextRequest, NextResponse } from "next/server";
import pool from "@/lib/db";
import { getSiteId } from "@/lib/site-id";
import { submitGoogleIndexing } from "@/lib/indexing";

export const dynamic = "force-dynamic";
export const maxDuration = 120;

/**
 * Replace a published article's text and append a correction notice.
 *
 * Someone who has been written about inaccurately usually asks for the article
 * to be fixed, not deleted — which is what happened here. Deleting is easy and
 * quietly pretends nothing was published; correcting is the thing a
 * publication is supposed to do, and it needs the correction to be visible
 * rather than a silent edit.
 *
 *   POST /api/admin/correct
 *     {
 *       key, site, slug,
 *       title?, summary?, content?,
 *       featuredImage?: string | null,   // null removes the image
 *       correction: "what was wrong and what changed",
 *       keepSlug?: boolean               // default true
 *     }
 *
 * The URL is preserved by default. Anyone who read the wrong version, or who
 * finds it through a search result or a link someone sent them, lands on the
 * corrected one — which is the entire point.
 */
export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  const key =
    body.key ||
    req.nextUrl.searchParams.get("key") ||
    req.headers.get("authorization")?.replace("Bearer ", "");
  if (!process.env.CRON_SECRET || key !== process.env.CRON_SECRET) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { site: siteSlug, slug, correction } = body;
  if (!siteSlug || !slug) {
    return NextResponse.json({ error: "site and slug are required" }, { status: 400 });
  }
  // formatOnly: Markdown symbols (** and #) turned into real formatting; not a word changes, so no notice
  // clientEdit: a paid release changed at its customer's request (published as submitted, so no notice);
  // takes `replace` pairs and also cleans the Markdown marks
  if (body.formatOnly === true || body.clientEdit === true) {
    const sid = await getSiteId(siteSlug);
    const { rows: f } = await pool.query(`SELECT id, title, content, summary FROM articles WHERE site_id = $1 AND slug = $2 LIMIT 1`, [sid, slug]);
    if (!f[0]) return NextResponse.json({ error: "Not found" }, { status: 404 });
    let html: string = f[0].content;
    const missed: string[] = [];
    if (body.clientEdit === true && Array.isArray(body.replace)) for (const r of body.replace as { from?: string; to?: string }[]) {
      if (!r.from) continue;
      if (!html.includes(r.from)) missed.push(r.from); else html = html.split(r.from).join(r.to ?? "");
    }
    if (missed.length) return NextResponse.json({ error: "not found in the article", missed }, { status: 400 });
    // clientEdit can also replace the whole text and the title (a paid profile published wrong, fixed at once)
    if (body.clientEdit === true && typeof body.content === "string" && body.content.trim().length > 200) html = body.content;
    if (body.clientEdit === true && typeof body.title === "string" && body.title.trim().length >= 10) {
      await pool.query(`UPDATE articles SET title = $2 WHERE id = $1`, [f[0].id, body.title.trim().slice(0, 200)]);
      f[0].title = body.title.trim().slice(0, 200);
    }
    // clientEdit can also move the story to another section (one of the paper's five)
    if (body.clientEdit === true && ["local-news", "politics", "business", "sports", "life"].includes(body.category))
      await pool.query(`UPDATE articles SET category = $2 WHERE id = $1`, [f[0].id, body.category]);
    const fixed = mdFixHtml(html, f[0].title);
    // the summary from the release itself, without the paid-content notices or the company box
    const own = fixed.replace(/<aside[\s\S]*?<\/aside>/g, "").replace(/<p>(?:(?!<\/p>)[\s\S])*?(Attorney Advertising|published as submitted)[\s\S]*?<\/p>/g, "");
    // clientEdit can also set the photo the sender supplied, with its credit
    if (body.clientEdit === true && typeof body.featuredImage === "string" && /^https:\/\//.test(body.featuredImage))
      await pool.query(`UPDATE articles SET featured_image = $2, image_credit = $3 WHERE id = $1`, [f[0].id, body.featuredImage, String(body.imageCredit || "").slice(0, 200) || null]);
    if (fixed !== f[0].content || /\*\*|(^|\s)#{1,4}\s/.test(f[0].summary || "")) await pool.query(`UPDATE articles SET content = $2, summary = $3 WHERE id = $1`, [f[0].id, fixed, body.keepSummary === true ? f[0].summary : mdSummary(own.replace(/<\/p>/g, "\n"), f[0].title)]);
    return NextResponse.json({ ok: true, changed: fixed !== f[0].content });
  }
  if (!correction || String(correction).trim().length < 10) {
    return NextResponse.json(
      {
        error:
          "correction is required — a correction without a note saying what changed is a silent edit, which is the thing to avoid",
      },
      { status: 400 }
    );
  }

  const siteId = await getSiteId(siteSlug);
  if (siteId === null) {
    return NextResponse.json({ error: `Unknown site: ${siteSlug}` }, { status: 400 });
  }

  const { rows } = await pool.query(
    `SELECT a.id, a.title, a.slug, a.category, a.content, s.domain
       FROM articles a JOIN sites s ON a.site_id = s.id
      WHERE a.site_id = $1 AND a.slug = $2`,
    [siteId, slug]
  );
  if (rows.length === 0) {
    return NextResponse.json({ error: "Article not found" }, { status: 404 });
  }
  const existing = rows[0];

  const noticeDate = new Date().toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });

  // Placed at the top: a reader who arrives from a search result showing the
  // old headline should see immediately that it was wrong, not discover it in
  // a footnote after reading the whole thing.
  // label "Update" for added information (e.g. a statement from the other side), "Correction" for errors
  const label = body.label === "Update" ? "Update" : "Correction";
  const notice = `<p><strong>${label} — ${noticeDate}:</strong> ${escapeHtml(
    String(correction).trim()
  )}</p><hr />`;

  // A one-word fix (a name, an affiliation) should not need the whole body
  // retyped. `replace` swaps exact strings in the stored text and refuses if
  // any of them is not there, so a typo in the request cannot pass as a fix.
  let base: string = body.content || existing.content;
  if (Array.isArray(body.replace)) {
    for (const r of body.replace as { from?: string; to?: string }[]) {
      if (!r?.from || typeof r.to !== "string" || !base.includes(r.from)) {
        return NextResponse.json(
          { error: `replace: text not found in the article: ${String(r?.from).slice(0, 120)}` },
          { status: 400 }
        );
      }
      base = base.split(r.from).join(r.to);
    }
  }

  // `append`: extra paragraphs added at the end of the article (plain text, one paragraph per blank line)
  if (typeof body.append === "string" && body.append.trim()) {
    base += String(body.append).trim().split(/\n\s*\n/).map((x) => `<p>${escapeHtml(x.trim())}</p>`).join("");
  }
  const newContent = notice + base;

  const sets: string[] = ["content = $2"];
  const params: unknown[] = [existing.id, newContent];
  let n = 3;

  if (body.title) {
    sets.push(`title = $${n++}`);
    params.push(body.title);
  }
  if (body.summary !== undefined) {
    sets.push(`summary = $${n++}`);
    params.push(body.summary);
  }
  // An explicit null clears the image — the right move when the picture is of
  // somebody else, which is a complaint that comes up on its own.
  if (body.featuredImage !== undefined) {
    sets.push(`featured_image = $${n++}`);
    params.push(body.featuredImage);
  }

  await pool.query(`UPDATE articles SET ${sets.join(", ")} WHERE id = $1`, params);

  const url = `https://${existing.domain}/${existing.category || "local-news"}/${existing.slug}`;

  // Ask Google to re-crawl so the corrected version replaces the cached one.
  const reindexed = body.reindex === false ? false : await submitGoogleIndexing(url, "URL_UPDATED").catch(() => false);

  return NextResponse.json({
    ok: true,
    url,
    titleChanged: Boolean(body.title),
    imageRemoved: body.featuredImage === null,
    reindexRequested: reindexed,
    correction: String(correction).trim(),
  });
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}
