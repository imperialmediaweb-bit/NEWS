/** Our own coupon codes: free for confirmed owners. Client-safe (no db). */
export const siteCode = (siteName: string) => siteName.toUpperCase().replace(/[^A-Z]/g, "");
/** Short state code instead of the long site name: TXEXPRESS, not TEXASEXPRESS. */
export const expressCodes = (abbr: string) => ["EXPRESS10", "EXPRESS15", "EXPRESS25", `${abbr.toUpperCase()}EXPRESS`];
/** Also accepts the older long site-name code, so coupons already printed keep working. */
export const isExpressCode = (code: string, abbr: string, siteName = "") => {
  const c = (code || "").trim().toUpperCase();
  return !!c && (expressCodes(abbr).includes(c) || (!!siteName && c === siteCode(siteName)));
};
