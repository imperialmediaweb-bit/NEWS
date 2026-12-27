import { ServerResponse } from "http";

/**
 * The middleware sets the storage header before the page is rendered, so an error left with "keep
 * for a day" and Cloudflare could serve one bad minute until tomorrow. The status is known here:
 * a server error is never stored, a missing page for ten minutes at most.
 */
export function errorHeaders() {
  const p = ServerResponse.prototype as unknown as { writeHead: (...a: unknown[]) => unknown; __errorHeaders?: boolean };
  if (p.__errorHeaders) return;
  p.__errorHeaders = true;
  const original = p.writeHead;
  p.writeHead = function (this: ServerResponse, ...a: unknown[]) {
    const status = Number(a[0]);
    if (!this.headersSent && this.getHeader("cdn-cache-control") !== undefined) {
      if (status >= 500) {
        this.setHeader("Cache-Control", "no-store");
        this.setHeader("CDN-Cache-Control", "no-store");
      } else if (status === 404 && !String(this.getHeader("cdn-cache-control")).includes("no-store")) {
        this.setHeader("Cache-Control", "public, max-age=0, s-maxage=600");
        this.setHeader("CDN-Cache-Control", "public, max-age=600");
      }
    }
    return original.apply(this, a);
  };
}
