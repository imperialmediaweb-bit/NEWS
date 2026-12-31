/** Pictures for business coupons (made with OpenAI, no text in them). The first match wins; else the category's street picture. */
const ART: Array<[RegExp, string]> = [
  [/\b(yard|lawn|leaf|leaves|landscap\w*|garden)\b/i, "yard-cleanup"],
];

export function dealArt(text: string, siteSlug: string, category: string): string {
  const hit = ART.find(([re]) => re.test(text));
  return hit ? `/coupon-art/${hit[1]}.webp` : `/main-street-art/${siteSlug}/${category}-1536.webp?v=1`;
}
