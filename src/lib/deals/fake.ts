/** Warning signs in a coupon message a reader pastes. Runs in the reader's browser; nothing is sent. It never says a coupon is real. */

/** Offers the company itself (or Snopes, for the restaurant one) called fake. Newest first; add only with a source that was read. */
export const FAKES: Array<{ who: string; what: string; when: string; said: string; src: string; href: string; hit: RegExp }> = [
  { who: "H-E-B", what: "A large gift card or a shopping spree for clicking or sharing a post", when: "December 2026", said: "H-E-B said it had no giveaways running on social media.", src: "KHOU", href: "https://www.khou.com/article/life/shopping/heb-fake-gift-card-giveaway-scam-warning/285-c6796e51-a878-4c2e-acc8-326076fc43c9", hit: /h-?e-?b\b[\s\S]*(gift ?card|spree)|(gift ?card|spree)[\s\S]*\bh-?e-?b\b/i },
  { who: "Dick’s Sporting Goods", what: "A free YETI backpack for three answers and $11 in shipping", when: "June 2026", said: "Dick’s said such ads and sites are not authorized by the company.", src: "WKBN", href: "https://www.wkbn.com/news/national-world/that-dicks-yeti-offer-on-facebook-is-a-scam/", hit: /dick.?s[\s\S]*yeti|yeti[\s\S]*dick.?s/i },
  { who: "Chick-fil-A and Olive Garden", what: "A voucher for a meal for two with drinks for everyone who shares and comments", when: "March 2022", said: "Snopes rated both offers a scam.", src: "Snopes", href: "https://www.snopes.com/fact-check/olive-garden-chickfila-voucher/", hit: /(chick-?fil-?a|olive garden)[\s\S]*(voucher|meal for two)|(voucher|meal for two)[\s\S]*(chick-?fil-?a|olive garden)/i },
  { who: "Aldi", what: "A Christmas box with $75 of groceries and a $25 voucher for sharing a post", when: "November 2020", said: "Aldi said the page had no affiliation with the company.", src: "NBC Los Angeles", href: "https://www.nbclosangeles.com/news/national-international/scam-alert-aldi-warns-customers-about-fake-ad-for-free-groceries/2475016/", hit: /\baldi\b[\s\S]*(voucher|food box|free groceries|\$ ?75)|(voucher|food box|free groceries|\$ ?75)[\s\S]*\baldi\b/i },
  { who: "Kroger", what: "A year of free groceries for families who share and comment", when: "December 2019", said: "Kroger called the page fraudulent.", src: "NBC Los Angeles", href: "https://www.nbclosangeles.com/news/national-international/scam-alert-aldi-warns-customers-about-fake-ad-for-free-groceries/2475016/", hit: /kroger[\s\S]*free groceries|free groceries[\s\S]*kroger/i },
  { who: "Costco", what: "A $75 coupon for the store’s anniversary", when: "November 2018 and again in November 2019", said: "Costco said it was not giving away $75 coupons.", src: "Today", href: "https://www.today.com/food/75-costco-coupon-being-shared-facebook-scam-t167104", hit: /costco[\s\S]*\$ ?75|\$ ?75[\s\S]*costco/i },
];

const STORES: Array<[string, RegExp, string[]]> = [
  ["Walmart", /wal-?mart/i, ["walmart.com"]], ["Target", /\btarget\b/i, ["target.com"]], ["Costco", /costco/i, ["costco.com"]], ["Aldi", /\baldi\b/i, ["aldi.us"]], ["Kroger", /kroger/i, ["kroger.com"]], ["H-E-B", /\bh-?e-?b\b/i, ["heb.com"]],
  ["Amazon", /amazon/i, ["amazon.com", "amzn.to", "a.co"]], ["Home Depot", /home ?depot/i, ["homedepot.com"]], ["Lowe’s", /\blowe.?s\b/i, ["lowes.com"]], ["Best Buy", /best ?buy/i, ["bestbuy.com"]], ["Kohl’s", /\bkohl.?s\b/i, ["kohls.com"]], ["Macy’s", /\bmacy.?s\b/i, ["macys.com"]],
  ["Walgreens", /walgreens/i, ["walgreens.com"]], ["CVS", /\bcvs\b/i, ["cvs.com"]], ["Dollar General", /dollar ?general/i, ["dollargeneral.com"]], ["Starbucks", /starbucks/i, ["starbucks.com"]], ["Chick-fil-A", /chick-?fil-?a/i, ["chick-fil-a.com"]], ["Olive Garden", /olive ?garden/i, ["olivegarden.com"]],
  ["Texas Roadhouse", /texas ?roadhouse/i, ["texasroadhouse.com"]], ["Dick’s Sporting Goods", /\bdick.?s\b/i, ["dickssportinggoods.com"]], ["Michaels", /\bmichaels\b/i, ["michaels.com"]], ["Publix", /publix/i, ["publix.com"]],
];
const SHORT = /^(bit\.ly|tinyurl\.com|t\.co|goo\.gl|ow\.ly|is\.gd|cutt\.ly|rb\.gy|rebrand\.ly|shorturl\.at|s\.id)$/;
const under = (host: string, d: string) => host === d || host.endsWith(`.${d}`);

const RULES: Array<[RegExp, number, string]> = [
  [/\b(share|forward|send|tag)\b[^.!?\n]{0,50}\b(friends?|groups?|people|contacts|post|page|this)\b|\b(shares?|comments?)\b[^.!?\n]{0,20}\b(and|&|\/)\s*(shares?|comments?)\b/i, 2, "It asks you to share, tag or comment. A store does not need that to give you a coupon."],
  [/\b(gift ?card|voucher|coupon|shopping spree|groceries)\b[^.!?\n]{0,60}\$ ?(5\d|[6-9]\d|\d{3,}|\d,\d{3})|\$ ?(5\d|[6-9]\d|\d{3,}|\d,\d{3})[^.!?\n]{0,40}\b(gift ?card|voucher|coupon|shopping spree|groceries)\b/i, 2, "The amount is very large. Real coupons are usually for one product or a small part of the bill."],
  [/\b(shipping|handling|processing|delivery) (fee|cost|charge)|\b(only|just) pay\b|\bpay(ing)?\b[^.!?\n]{0,25}\b(shipping|handling|delivery)\b/i, 2, "It asks for a small payment. That is how a thief gets a card number."],
  [/\b(social security|ssn|bank account|card number|credit card|debit card|cvv|password|verification code|log ?in details)\b/i, 3, "It asks for a card, a password or other private details. A coupon needs none of them."],
  [/\b(survey|quiz|spin (the|to)|answer (\d+|a few|three|these))\b/i, 1, "It wants a survey or a quiz first. These pages often collect names and phone numbers."],
  [/\b(congratulations|you('ve| have)? (won|been selected|been chosen)|lucky (winner|famil|customer))/i, 2, "It says you won or were chosen for something you did not enter."],
  [/\b(hurry|act now|expires? (today|tonight|in \d+)|only \d+ (left|remaining)|last chance|limited (time|number)|first \d+ (people|customers|shoppers))\b/i, 1, "It rushes you. Real sales do this too, so check it in the store’s app before you tap."],
  [/\b(buy|sell|selling|order)\b[^.!?\n]{0,30}\bcoupons?\b|\bcoupons? (for sale|bundle|pack)\b|\bcoupon (fairy|fairies)\b/i, 3, "Someone is selling coupons. Coupons are free, and paying for them can bring counterfeit or stolen ones."],
  [/\b(anniversary|birthday)\b[^.!?\n]{0,80}\b(free|giving|coupon|voucher|gift)\b|\b(free|giving)\b[^.!?\n]{0,80}\b(anniversary|birthday)\b/i, 1, "It uses a store anniversary. The fake Costco and Aldi offers did the same."],
];

export type Result = { level: "known" | "strong" | "some" | "none"; signs: string[]; store: string | null; site: string | null; fake: (typeof FAKES)[number] | null };

export function check(text: string): Result {
  const t = text.replace(/[‘’]/g, "'").slice(0, 4000), signs: string[] = [];
  const urls = Array.from(t.matchAll(/(?:https?:\/\/)?((?:[a-z0-9-]+\.)+[a-z]{2,})(?=[/?#:\s,;!)"']|\.?\s|\.?$)/gi)).filter((m) => t[(m.index || 0) - 1] !== "@").map((m) => m[1].toLowerCase().replace(/^www\./, ""));
  const plain = t.replace(/(?:https?:\/\/)?(?:[a-z0-9-]+\.)+[a-z]{2,}\S*/gi, " ");
  const named = STORES.find(([, re]) => re.test(plain)) || STORES.find(([, re]) => urls.some((u) => re.test(u)));
  let score = 0;
  for (const [re, n, why] of RULES) if (re.test(plain)) { score += n; signs.push(why); }
  const official = (u: string) => STORES.some(([, , ds]) => ds.some((d) => under(u, d)));
  const odd = urls.find((u) => !official(u) && !SHORT.test(u)), short = urls.find((u) => SHORT.test(u));
  if (odd && named) { score += 3; signs.unshift(`The link goes to ${odd}. ${named[0]}’s own site is ${named[2][0]}.`); }
  if (short) { score += 1; signs.push(`The link (${short}) hides where it goes.`); }
  const fake = FAKES.find((f) => f.hit.test(plain)) || null;
  return { level: fake ? "known" : score >= 3 ? "strong" : score > 0 ? "some" : "none", signs, store: named?.[0] || null, site: named?.[2][0] || null, fake };
}
