/** Branded email shell for customers (receipts, "it's live"): newspaper masthead, one clear button, footer. */
export function customerEmail(o: { site: string; domain: string; title: string; intro: string; button?: { label: string; href: string }; body?: string; accent?: string }): string {
  const acc = o.accent || "#b91c1c";
  const e = (x: string) => x.replace(/[<>&"]/g, (c) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", '"': "&quot;" })[c]!);
  return tagOwnLinks(o.domain, `<!doctype html><html><body style="margin:0;background:#f3f1ec;font-family:Georgia,'Times New Roman',serif;color:#1f2937">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f3f1ec;padding:24px 0"><tr><td align="center">
<table role="presentation" width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;background:#fff;border-radius:14px;overflow:hidden">
<tr><td style="background:#0b2545;padding:20px 28px;color:#fff;font-size:24px;font-weight:bold;letter-spacing:.3px">${e(o.site)}</td></tr>
<tr><td style="height:4px;background:${acc}"></td></tr>
<tr><td style="padding:28px;font-family:Arial,Helvetica,sans-serif;font-size:16px;line-height:1.6">
<h1 style="font-family:Georgia,serif;font-size:24px;line-height:1.25;margin:0 0 14px">${e(o.title)}</h1>
${o.intro}
${o.button ? `<p style="margin:26px 0"><a href="${o.button.href}" style="display:inline-block;background:${acc};color:#fff;padding:14px 26px;border-radius:999px;text-decoration:none;font-weight:bold;font-size:16px">${e(o.button.label)}</a></p>` : ""}
${o.body || ""}
</td></tr>
<tr><td style="padding:18px 28px;border-top:1px solid #eee;font-family:Arial,Helvetica,sans-serif;font-size:12px;color:#6b7280">${e(o.site)} · <a href="https://${o.domain}" style="color:#6b7280">${e(o.domain)}</a> · Questions? Just reply to this email.</td></tr>
</table></td></tr></table></body></html>`);
}

/**
 * Marks the links to the paper's own pages with utm_source=email, so an order placed after a click
 * in one of our emails says so (the visit tracker keeps the first tagged page). Links that already
 * carry a source, action links under /api/ and links to other sites are left as they are.
 */
export function tagOwnLinks(domain: string, html: string): string {
  const d = domain.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return html.replace(new RegExp(`href="(https://(?:www\\.)?${d}(?:/[^"]*)?)"`, "g"), (m, url: string) => {
    if (/[?&](?:amp;)?utm_source=/.test(url) || /^https:\/\/[^/]+\/api\//.test(url)) return m;
    const i = url.indexOf("#"), base = i < 0 ? url : url.slice(0, i), hash = i < 0 ? "" : url.slice(i);
    return `href="${base}${base.includes("?") ? "&amp;" : "?"}utm_source=email&amp;utm_medium=customer${hash}"`;
  });
}

/**
 * Sender for emails to paying customers: the newspaper's name at
 * contact@media-chief.com. If that address is refused, the same email goes
 * out from the old address, so a customer never misses one.
 */
type Mail = { from: string; to: string; subject: string; html: string; replyTo?: string };
type Sender = { emails: { send: (m: Mail) => Promise<{ error?: unknown } | unknown> } };
export async function sendCustomer(resend: Sender, siteName: string, m: Omit<Mail, "from">) {
  const primary = process.env.CUSTOMER_FROM_EMAIL || "contact@media-chief.com";
  const r = (await resend.emails.send({ ...m, from: `${siteName} <${primary}>` }).catch((e) => ({ error: e }))) as { error?: unknown } | null;
  if (r && r.error) {
    console.error("[customer-email] primary sender refused, using fallback", r.error);
    await resend.emails.send({ ...m, from: `${siteName} <contact@alabama-express.com>` }).catch(() => null);
  }
}
