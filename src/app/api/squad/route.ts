import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { Resend } from "resend";
import pool from "@/lib/db";
import { getSiteByDomain } from "@/config/sites";
import { citiesOf } from "@/lib/local-data";
import { customerEmail, sendCustomer } from "@/lib/customer-email";
import { bannedReason, stripe } from "@/lib/paid";
import { STORE_CENTS, autoCheck, cleanUrl, loginLink, loginOk, mine, partnerRule, rootOf, sigOk, squadSchema, squadSig } from "@/lib/squad";

/**
 * POST (multipart): a reader or an online store sends a coupon -> saved, and one email with a confirm link.
 * GET ?confirm=id&s=sig: the link from that email -> the coupon goes to the editors (a store's second coupon pays first).
 * POST kind=login: a reader asks for a link into their account. GET ?login=id&e=until&s=sig: that link, good for an hour.
 * GET with "x-squad: token": a reader's own coupons and points.
 */
export const dynamic = "force-dynamic";
export const maxDuration = 45;
const siteOf = (req: NextRequest) => getSiteByDomain((req.headers.get("host") || "").split(":")[0].replace(/^www\./, ""));
const bad = (error: string, status = 400) => NextResponse.json({ error }, { status });
const esc = (x: string) => x.replace(/[<>&"]/g, (c) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", '"': "&quot;" })[c]!);
const FREE_MAIL = /@(gmail|yahoo|hotmail|outlook|aol|icloud|live|msn|proton|protonmail|gmx|mail|yandex)\./i;

export async function POST(req: NextRequest) {
  const site = siteOf(req);
  if (!site) return bad("Unknown site");
  const f = await req.formData().catch(() => null);
  if (!f) return bad("It did not go through. Please try again.");
  if (f.get("website")) return NextResponse.json({ ok: true }); // honeypot
  const s = (k: string, n: number) => String(f.get(k) ?? "").replace(/[\u0000-\u001f<>]/g, " ").replace(/\s+/g, " ").trim().slice(0, n);
  if (s("kind", 10) === "login") return signIn(req, site, s("email", 200).toLowerCase());
  const kind = s("kind", 10) === "store" ? "store" : "reader", store = s("store", 60), title = s("title", 100), details = s("details", 300), code = s("code", 30), email = s("email", 200).toLowerCase(), nick = s("nick", 24), name = s("name", 80);
  if (store.length < 2) return bad("Which store is it?");
  if (title.length < 6) return bad("Write the offer in a few words, like “20% off all shoes”.");
  if (code && !/^[\w-]{2,30}$/.test(code)) return bad("A code has only letters, numbers and dashes.");
  if (!/^[^@\s]+@[^@\s]+\.[a-z]{2,}$/i.test(email)) return bad("Please check your email address.");
  if (f.get("consent") !== "on") return bad("Please tick the box at the end.");
  const ends = s("ends", 10), today = new Date().toISOString().slice(0, 10), max = new Date(Date.now() + (kind === "store" ? 30 : 60) * 86400000).toISOString().slice(0, 10);
  if (ends && (!/^\d{4}-\d{2}-\d{2}$/.test(ends) || Number.isNaN(Date.parse(ends)))) return bad("Please check the end date.");
  if (ends && ends < today) return bad("That coupon has ended already.");
  const last = ends && ends < max ? ends : max;
  const scope = s("scope", 10) === "us" ? "us" : kind === "store" ? "state" : "city", city = scope === "city" ? citiesOf(site.state).find(([n]) => n === s("city", 80))?.[0] : null;
  if (scope === "city" && !city) return bad("Pick the city where it works, or choose all of America.");
  const raw = s("url", 500), link = raw ? cleanUrl(raw) : null;
  if (link && "error" in link) return bad(link.error);
  const url = link && "url" in link ? link.url : null, host = link && "host" in link ? link.host : null;
  const no = bannedReason(title, details, store);
  if (no) return bad(`We cannot show coupons for ${no}.`);

  const file = f.get("proof"), photo = file instanceof Blob && file.size > 0 ? file : null;
  if (kind === "reader") {
    if (!/^[A-Za-z0-9\u00c0-\u024f][A-Za-z0-9\u00c0-\u024f ._'-]{1,22}$/.test(nick) || /https?|www|\.com|express|admin|editor|staff/i.test(nick) || bannedReason(nick)) return bad("Pick another name for the board: 2 to 23 letters or numbers.");
    if (!url && !photo) return bad("Add proof: the link to the store’s page, or a photo of the coupon.");
    if (scope === "us" && !url) return bad("For all of America we need the link to the store’s page.");
    const rule = await partnerRule(store, host, code || null);
    if (rule) return bad(rule);
  } else {
    if (!url || !host) return bad("Add the address of your store.");
    if (!name) return bad("Please give your name.");
    const at = rootOf(email.split("@")[1]);
    if (FREE_MAIL.test(email) || at !== rootOf(host)) return bad(`Use an email at ${rootOf(host)}, so we know the store sent it.`);
  }

  await squadSchema();
  // never confirmed in a week: the coupon, its photo and an account with nothing else go
  await pool.query(`DELETE FROM squad_coupons WHERE status = 'unconfirmed' AND created_at < now() - interval '7 days'`);
  await pool.query(`DELETE FROM squad_members m WHERE NOT confirmed AND NOT banned AND created_at < now() - interval '7 days' AND NOT EXISTS (SELECT 1 FROM squad_coupons c WHERE c.member_id = m.id)`);
  const ip = (req.headers.get("cf-connecting-ip") || req.headers.get("x-forwarded-for") || "").split(",")[0].trim(), ipHash = crypto.createHash("sha256").update(`${ip}:${process.env.CRON_SECRET || ""}`).digest("hex").slice(0, 32);
  const { rows: n } = await pool.query(`SELECT count(*) FILTER (WHERE ip_hash = $1)::int ip, count(*) FILTER (WHERE email = $2)::int mail FROM squad_coupons WHERE created_at > now() - interval '1 day'`, [ipHash, email]);
  if (n[0].ip >= 8 || n[0].mail >= 5) return bad("That is enough for today, thank you. Please come back tomorrow.", 429);
  const { rows: dup } = await pool.query(`SELECT 1 FROM squad_coupons WHERE status IN ('live','review') AND ends_at >= current_date AND (lower(store) = lower($1) OR (host IS NOT NULL AND host = $2)) AND ((code IS NOT NULL AND lower(code) = lower($3)) OR lower(title) = lower($4)) LIMIT 1`, [store, host, code || null, title]);
  if (dup.length) return bad("Someone already brought this one. Thank you anyway!");
  let proof: Buffer | null = null;
  if (kind === "reader" && photo) {
    if (photo.size > 8e6) return bad("That photo is too big. Please keep it under 8 MB.");
    proof = await (await import("sharp")).default(Buffer.from(await photo.arrayBuffer()), { limitInputPixels: 60e6 }).rotate().resize(1200, 1200, { fit: "inside", withoutEnlargement: true }).webp({ quality: 72 }).toBuffer().catch(() => null);
    if (!proof) return bad("We could not read that photo. Please send a JPG or PNG.");
  }
  let member: number | null = null;
  if (kind === "reader") {
    const { rows: m } = await pool.query(`SELECT id, banned, nick, confirmed FROM squad_members WHERE email = $1`, [email]);
    if (m[0]?.banned) return bad("This account was closed because of a fake coupon.", 403);
    if (m[0]) member = m[0].id;
    else {
      const ins = await pool.query(`INSERT INTO squad_members (nick, email, site_slug, city, token) VALUES ($1,$2,$3,$4,$5) ON CONFLICT DO NOTHING RETURNING id`, [nick, email, site.slug, city, crypto.randomBytes(20).toString("hex")]);
      if (!ins.rows[0]) return bad("Someone on the board has that name. Please pick another.");
      member = ins.rows[0].id;
    }
  }
  if (!process.env.RESEND_API_KEY) return bad("Email is not set up yet.", 503);
  const { rows: c } = await pool.query(`INSERT INTO squad_coupons (kind, site_slug, scope, city, store, host, url, title, details, code, ends_at, member_id, name, email, proof, ip_hash) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16) RETURNING id`,
    [kind, site.slug, scope, city, store, host, url, title, details || null, code || null, last, member, name || null, email, proof, ipHash]);
  const id = c[0].id as number, page = `https://${site.domain}/${kind === "store" ? "coupons/store" : "snip-squad"}`;
  await sendCustomer(new Resend(process.env.RESEND_API_KEY), site.name, {
    to: email, subject: `Confirm your ${store} coupon`,
    html: customerEmail({ site: site.name, domain: site.domain, accent: site.accent, title: "One tap and we check it",
      intro: `<p>You sent this coupon to ${esc(site.name)}:</p><p style="font-size:18px"><b>${esc(store)}</b>: ${esc(title)}${code ? `, code <b>${esc(code)}</b>` : ""}</p><p>Tap the button to confirm it was you. Then we check it, and it shows only if it is real.</p>`,
      button: { label: "Yes, I sent it", href: `https://${site.domain}/api/squad?confirm=${id}&s=${squadSig(id)}` }, body: `<p style="color:#6b7280;font-size:14px">Not you? Ignore this email and nothing happens. <a href="${page}">${esc(page.replace("https://", ""))}</a></p>` }),
  }).catch(() => null);
  return NextResponse.json({ ok: true });
}

/** The answer is the same whether the email has an account or not, so nobody can find out who is on the board. */
async function signIn(req: NextRequest, site: NonNullable<ReturnType<typeof siteOf>>, email: string) {
  if (!/^[^@\s]+@[^@\s]+\.[a-z]{2,}$/i.test(email)) return bad("Please check your email address.");
  if (!process.env.RESEND_API_KEY) return bad("Email is not set up yet.", 503);
  await squadSchema();
  const hash = (x: string) => crypto.createHash("sha256").update(`${x}:${process.env.CRON_SECRET || ""}`).digest("hex").slice(0, 32), who = hash(email), ip = hash((req.headers.get("cf-connecting-ip") || req.headers.get("x-forwarded-for") || "").split(",")[0].trim());
  await pool.query(`DELETE FROM squad_logins WHERE at < now() - interval '1 day'`);
  const { rows: n } = await pool.query(`SELECT count(*) FILTER (WHERE email_hash = $1)::int mail, count(*) FILTER (WHERE ip_hash = $2)::int ip FROM squad_logins`, [who, ip]);
  if (n[0].mail >= 4 || n[0].ip >= 10) return bad("That is enough links for today. Use the last one we sent, or try again tomorrow.", 429);
  await pool.query(`INSERT INTO squad_logins (email_hash, ip_hash) VALUES ($1, $2)`, [who, ip]);
  const { rows: m } = await pool.query<{ id: number; nick: string }>(`SELECT id, nick FROM squad_members WHERE email = $1 AND confirmed AND NOT banned`, [email]);
  if (m[0]) void sendCustomer(new Resend(process.env.RESEND_API_KEY), site.name, {
    to: email, subject: "Your Snip Squad sign-in link",
    html: customerEmail({ site: site.name, domain: site.domain, accent: site.accent, title: `Welcome back, ${esc(m[0].nick)}`, intro: `<p>Tap the button to see your points and your coupons. The link works for one hour.</p>`,
      button: { label: "Open my account", href: `https://${site.domain}${loginLink(m[0].id)}` }, body: `<p style="color:#6b7280;font-size:14px">Did not ask for this? Ignore it and nothing happens.</p>` }),
  }).catch((e) => console.error("[squad-login]", String(e).slice(0, 200)));
  return NextResponse.json({ ok: true });
}

export async function GET(req: NextRequest) {
  const site = siteOf(req);
  if (!site) return bad("Unknown site");
  const token = req.headers.get("x-squad");
  if (token) { const m = /^[a-f0-9]{40}$/.test(token) ? await mine(token) : null; return m ? NextResponse.json(m) : bad("Not found", 404); }
  const p = req.nextUrl.searchParams, id = Number(p.get("confirm")), to = (path: string) => NextResponse.redirect(`https://${site.domain}${path}`, 303);
  if (p.get("login")) {
    const who = Number(p.get("login"));
    if (!loginOk(who, Number(p.get("e")), String(p.get("s") || ""))) return to("/snip-squad?link=old#account");
    await squadSchema();
    const { rows: m } = await pool.query(`SELECT token FROM squad_members WHERE id = $1`, [who]);
    return to(m[0] ? `/snip-squad#me=${m[0].token}` : "/snip-squad");
  }
  if (!Number.isInteger(id) || id < 1 || !sigOk(id, String(p.get("s") || ""))) return new NextResponse("This link is not valid.", { status: 400 });
  await squadSchema();
  const { rows } = await pool.query(`SELECT c.*, m.token, m.banned FROM squad_coupons c LEFT JOIN squad_members m ON m.id = c.member_id WHERE c.id = $1 AND c.site_slug = $2`, [id, site.slug]);
  const c = rows[0];
  if (!c || c.banned) return new NextResponse("This coupon was not found.", { status: 404 });
  const done = c.kind === "store" ? "/coupons/store?sent=1" : `/snip-squad#me=${c.token}`;
  if (c.status !== "unconfirmed") return to(done);
  if (c.kind === "store") {
    // the first coupon of a store is free; the next ones pay before the check, and get the money back if we say no
    const root = rootOf(c.host), { rows: had } = await pool.query(`SELECT 1 FROM squad_coupons WHERE kind = 'store' AND id <> $1 AND status IN ('review','live') AND (host = $2 OR host LIKE '%.' || $2) LIMIT 1`, [id, root]);
    if (had.length && !c.paid_at) {
      if (!process.env.STRIPE_SECRET_KEY) return new NextResponse("Payments are not set up yet.", { status: 503 });
      const session = await stripe<{ id: string; url: string }>("checkout/sessions", {
        mode: "payment", customer_email: c.email, "line_items[0][quantity]": "1", "line_items[0][price_data][currency]": "usd", "line_items[0][price_data][unit_amount]": String(STORE_CENTS),
        "line_items[0][price_data][product_data][name]": `Coupon for ${c.store} on ${c.scope === "us" ? "all Express papers" : site.name}, up to 30 days`.slice(0, 250), "metadata[kind]": "store_coupon", "metadata[coupon_id]": String(id),
        success_url: `https://${site.domain}/coupons/store?sent=1`, cancel_url: `https://${site.domain}/coupons/store?cancelled=1`,
      });
      await pool.query(`UPDATE squad_coupons SET stripe_session = $2 WHERE id = $1`, [id, session.id]);
      return NextResponse.redirect(session.url, 303);
    }
  }
  const checks = await autoCheck(c);
  await pool.query(`UPDATE squad_coupons SET status = 'review', checks = $2 WHERE id = $1 AND status = 'unconfirmed'`, [id, JSON.stringify(checks)]);
  if (c.member_id) await pool.query(`UPDATE squad_members SET confirmed = true WHERE id = $1`, [c.member_id]);
  return to(done);
}
