import { NextRequest, NextResponse } from "next/server";
import pool from "@/lib/db";
import { agencyFromLink, agencyArticles } from "@/lib/agency-plans";
import { reportPdf, articlePdf, monthPdf, pdfName, type Brand } from "@/lib/agency-pdf";

/** White-label PDFs from an agency's panel: ?kind=report|article&o=<order>, or ?kind=month&m=YYYY-MM. */
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const q = req.nextUrl.searchParams;
  const ag = await agencyFromLink(q.get("a"), q.get("t"));
  if (!ag) return new NextResponse("Not found", { status: 404 });
  const brand: Brand = { name: ag.display_name || ag.agency, logo: ag.logo_url };
  const kind = q.get("kind");
  let bytes: Uint8Array, name: string;
  if (kind === "month") {
    const m = /^\d{4}-\d{2}$/.test(q.get("m") || "") ? q.get("m")! : new Date().toISOString().slice(0, 7);
    bytes = await monthPdf(brand, m, (await agencyArticles(ag.id, m)).reverse());
    name = pdfName(`${brand.name} report ${m}`);
  } else {
    const a = (await agencyArticles(ag.id)).find((x) => x.id === Number(q.get("o")));
    if (!a) return new NextResponse("Not found", { status: 404 });
    if (kind === "article") {
      // the text as it was published on the paper, if it is live
      const [cat, slug] = (a.url || "").split("/").slice(3);
      const { rows } = slug ? await pool.query(`SELECT content FROM articles WHERE slug = $1 AND category = $2 ORDER BY id DESC LIMIT 1`, [slug, cat]).catch(() => ({ rows: [] })) : { rows: [] };
      bytes = await articlePdf(brand, a, rows[0]?.content || null);
      name = pdfName(`${a.client} ${a.title}`);
    } else {
      bytes = await reportPdf(brand, a);
      name = pdfName(`${a.client} report`);
    }
  }
  return new NextResponse(Buffer.from(bytes), {
    headers: { "Content-Type": "application/pdf", "Content-Disposition": `attachment; filename="${name}"`, "Cache-Control": "private, no-store", "X-Robots-Tag": "noindex" },
  });
}
