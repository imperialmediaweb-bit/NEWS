import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage, type PDFImage } from "pdf-lib";
import sharp from "sharp";
import type { AgencyArticle } from "@/lib/agency-plans";

/**
 * White-label PDFs for agencies: the agency's own logo and name on top, nothing naming us as the
 * seller. The newspapers' names and links stay, since that is where the article is published.
 */
const A4: [number, number] = [595.28, 841.89];
const M = 50;
const ink = rgb(0.07, 0.07, 0.07), grey = rgb(0.45, 0.47, 0.5), rule = rgb(0.86, 0.88, 0.9), link = rgb(0.04, 0.37, 0.66);

export type Brand = { name: string; logo: string | null };

/** The standard fonts draw WinAnsi only: typographic quotes and dashes become plain ones. */
function ascii(s: string): string {
  return (s || "").replace(/[‘’ʼ]/g, "'").replace(/[“”]/g, '"').replace(/[–—]/g, "-").replace(/…/g, "...")
    .replace(/ /g, " ").replace(/[^\x20-\x7E\xA0-\xFF\n]/g, "");
}
const day = (v: string | null | undefined) => {
  if (!v) return "";
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? "" : d.toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "America/New_York" });
};
const plain = (html: string) => ascii(html.replace(/<\/(p|h[1-6]|li|div)>/gi, "\n\n").replace(/<br\s*\/?>/gi, "\n").replace(/<[^>]+>/g, "")
  .replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">")).replace(/\n{3,}/g, "\n\n").trim();

async function image(doc: PDFDocument, url: string | null, width: number): Promise<PDFImage | null> {
  if (!url) return null;
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(10000) });
    if (!res.ok) return null;
    const jpg = await sharp(Buffer.from(await res.arrayBuffer())).resize({ width, withoutEnlargement: true }).flatten({ background: "#ffffff" }).jpeg({ quality: 82 }).toBuffer();
    return await doc.embedJpg(jpg);
  } catch { return null; }
}

/** A page writer that wraps text and adds pages as it goes. */
class Writer {
  page: PDFPage; y: number;
  constructor(public doc: PDFDocument, public reg: PDFFont, public bold: PDFFont) { this.page = doc.addPage(A4); this.y = A4[1] - M; }
  need(h: number) { if (this.y - h < 70) { this.page = this.doc.addPage(A4); this.y = A4[1] - M; } }
  text(s: string, o: { size?: number; font?: PDFFont; color?: ReturnType<typeof rgb>; gap?: number; width?: number } = {}) {
    const size = o.size ?? 10.5, font = o.font ?? this.reg, width = o.width ?? A4[0] - 2 * M, lh = size * 1.38;
    for (const para of ascii(s).split("\n")) {
      if (!para.trim()) { this.y -= lh * 0.6; continue; }
      let line = "";
      const flush = () => { this.need(lh); this.page.drawText(line, { x: M, y: this.y - size, size, font, color: o.color ?? ink }); this.y -= lh; line = ""; };
      for (const w of para.split(/\s+/)) {
        let word = w;
        while (font.widthOfTextAtSize(word, size) > width) { // very long links: cut
          let cut = word.length; while (cut > 1 && font.widthOfTextAtSize(word.slice(0, cut), size) > width) cut--;
          if (line) flush();
          line = word.slice(0, cut); flush(); word = word.slice(cut);
        }
        const next = line ? `${line} ${word}` : word;
        if (font.widthOfTextAtSize(next, size) > width && line) { flush(); line = word; } else line = next;
      }
      if (line) flush();
    }
    this.y -= o.gap ?? 0;
  }
  rule(gap = 14) { this.need(gap); this.page.drawLine({ start: { x: M, y: this.y }, end: { x: A4[0] - M, y: this.y }, thickness: 0.8, color: rule }); this.y -= gap; }
}

async function start(brand: Brand, title: string) {
  const doc = await PDFDocument.create();
  doc.setTitle(ascii(title)); doc.setAuthor(ascii(brand.name)); doc.setProducer(ascii(brand.name)); doc.setCreator(ascii(brand.name));
  const w = new Writer(doc, await doc.embedFont(StandardFonts.Helvetica), await doc.embedFont(StandardFonts.HelveticaBold));
  const logo = await image(doc, brand.logo, 600);
  if (logo) {
    const h = 46, lw = Math.min(220, (logo.width / logo.height) * h);
    w.page.drawImage(logo, { x: M, y: w.y - h, width: lw, height: (lw / logo.width) * logo.height });
    w.page.drawText(ascii(brand.name), { x: A4[0] - M - w.bold.widthOfTextAtSize(ascii(brand.name), 11), y: w.y - 28, size: 11, font: w.bold, color: ink });
    w.y -= h + 16;
  } else w.text(brand.name, { size: 18, font: w.bold, gap: 8 });
  w.rule(22);
  return w;
}
function finish(w: Writer, brand: Brand) {
  const pages = w.doc.getPages();
  pages.forEach((pg, i) => {
    pg.drawText(ascii(`${brand.name} · page ${i + 1} of ${pages.length}`), { x: M, y: 30, size: 7.5, font: w.reg, color: grey });
  });
  return w.doc.save();
}
function placementsTable(w: Writer, a: AgencyArticle) {
  w.text(`PUBLISHED ON ${a.placements.filter((p) => p.url).length} NEWS SITE${a.placements.filter((p) => p.url).length === 1 ? "" : "S"}`, { size: 8.5, font: w.bold, color: grey, gap: 6 });
  a.placements.forEach((p, i) => {
    w.need(30);
    w.text(`${i + 1}. ${p.paper}${p.placed_at ? `  ·  ${day(p.placed_at)}` : ""}`, { size: 10, font: w.bold });
    w.text(p.url || "scheduled, the link will appear here once it is live", { size: 8.5, color: p.url ? link : grey, gap: 4 });
  });
}

/** Publication report: client, article, every link. */
export async function reportPdf(brand: Brand, a: AgencyArticle) {
  const w = await start(brand, `Publication report - ${a.client}`);
  w.text("PUBLICATION REPORT", { size: 9, font: w.bold, color: grey, gap: 6 });
  w.text(`Prepared for ${a.client || "our client"}`, { size: 20, font: w.bold, gap: 6 });
  w.text(a.title, { size: 12.5, font: w.bold, gap: 4 });
  w.text(`Submitted ${day(a.created_at)}${a.published_at ? `  ·  Published ${day(a.published_at)}` : ""}`, { size: 9, color: grey, gap: 10 });
  w.rule(18);
  placementsTable(w, a);
  w.y -= 10;
  w.text("Every placement is a permanent page on a U.S. state news site, labelled as a press release. Links to the client's site are marked rel=\"sponsored\", as search engines require for paid content.", { size: 8, color: grey });
  return finish(w, brand);
}

/** The article itself, as published, to forward or print. */
export async function articlePdf(brand: Brand, a: AgencyArticle, content: string | null) {
  const w = await start(brand, a.title);
  w.text(`Prepared for ${a.client || "our client"}`, { size: 9, font: w.bold, color: grey, gap: 10 });
  w.text(a.title, { size: 21, font: w.bold, gap: 6 });
  w.text(`${a.paper}${a.published_at ? `  ·  ${day(a.published_at)}` : ""}`, { size: 9.5, color: grey, gap: 2 });
  if (a.url) w.text(a.url, { size: 8.5, color: link, gap: 10 });
  const photo = await image(w.doc, a.photo_url, 1400);
  if (photo) {
    const pw = A4[0] - 2 * M, ph = Math.min(300, (photo.height / photo.width) * pw), rw = (ph / photo.height) * photo.width;
    w.need(ph + 12); w.page.drawImage(photo, { x: M, y: w.y - ph, width: rw, height: ph }); w.y -= ph + 14;
  }
  w.text(plain(content || a.body.replace(/\n/g, "<br>")), { size: 11, gap: 14 });
  if (a.placements.length > 1) { w.rule(18); placementsTable(w, a); }
  return finish(w, brand);
}

/** All articles of one month. */
export async function monthPdf(brand: Brand, month: string, list: AgencyArticle[]) {
  const label = new Date(`${month}-15T12:00:00Z`).toLocaleDateString("en-US", { month: "long", year: "numeric", timeZone: "UTC" });
  const w = await start(brand, `Monthly report - ${label}`);
  w.text("MONTHLY REPORT", { size: 9, font: w.bold, color: grey, gap: 6 });
  w.text(label, { size: 22, font: w.bold, gap: 6 });
  const links = list.reduce((n, a) => n + a.placements.filter((p) => p.url).length, 0);
  w.text(`${list.length} article${list.length === 1 ? "" : "s"}  ·  ${links} live placement${links === 1 ? "" : "s"}`, { size: 10, color: grey, gap: 10 });
  w.rule(18);
  if (!list.length) w.text("No articles this month.", { size: 11 });
  for (const a of list) {
    w.need(60);
    w.text(a.title, { size: 12, font: w.bold, gap: 2 });
    w.text(`${a.client ? `${a.client}  ·  ` : ""}${day(a.published_at || a.created_at)}`, { size: 9, color: grey, gap: 4 });
    for (const p of a.placements.slice(0, 60)) w.text(`${p.paper}: ${p.url || "scheduled"}`, { size: 8.5, color: p.url ? link : grey });
    w.y -= 6; w.rule(14);
  }
  return finish(w, brand);
}

export const pdfName = (s: string) => `${(s || "report").replace(/[^A-Za-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60) || "report"}.pdf`;
