/** Business photos and logos are stored as sent, up to several hundred KB. These addresses give the same picture as a small WebP. */
export const PIC_WIDTHS = [160, 480, 900];
const OURS = /^https:\/\/img\.texasexpres\.com\/((?:listing-photos|listing-logos|directory)\/[A-Za-z0-9._\/-]+\.(?:jpe?g|png|webp))$/i;

export function pic(url: string, w: 160 | 480 | 900): string {
  const m = (url || "").match(OURS);
  return m && !m[1].includes("..") ? `/pic/${w}/${m[1]}` : url;
}
export function picSet(url: string): string | undefined {
  return pic(url, 480) === url ? undefined : `${pic(url, 480)} 480w, ${pic(url, 900)} 900w`;
}
