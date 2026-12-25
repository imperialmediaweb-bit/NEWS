/** Our own coupon codes: free for confirmed owners. Client-safe (no db). */
export const siteCode = (siteName: string) => siteName.toUpperCase().replace(/[^A-Z]/g, "");
export const expressCodes = (siteName: string) => ["EXPRESS10", "EXPRESS15", "EXPRESS25", siteCode(siteName)];
export const isExpressCode = (code: string, siteName: string) => !!code && expressCodes(siteName).includes(code.trim().toUpperCase());
