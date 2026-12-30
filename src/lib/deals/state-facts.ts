import facts from "@/data/state-shopping.json";
import { usd } from "./calc";

/**
 * Shopping facts of one state, for /coupons. Sources, all read on December 30, 2026:
 *  ftc    FTC Consumer Sentinel, April to June 2026: reports, loss in $ million, median loss, imposter reports, online shopping reports
 *  tax    Tax Foundation, July 1, 2026: state rate, average local rate, highest local rate, combined rate
 *  food   Federation of Tax Administrators: state tax on groceries in percent, "taxed" (the general rate, or one the table does not give) or "none" (no state sales tax)
 *  days   Federation of Tax Administrators, 2026 tax-free days: name, dates, items, official page
 *  office the state's consumer office, as listed on USA.gov
 */
type Facts = { ftc: [number, number, number, number, number]; tax: [number, number, number, number]; food: number | "taxed" | "none"; days: Array<[string, string, string, string]>; office: [string, string] };
const US_MEDIAN = 350;
export const SRC = {
  ftc: "https://public.tableau.com/views/FraudandIDTheftMaps/FraudbyState?:showVizHome=no",
  tax: "https://taxfoundation.org/data/all/state/2026-sales-tax-rates-midyear/",
  days: "https://taxadmin.org/2026-sales-tax-holidays/",
  food: "https://taxadmin.org/state-sales-taxes-food-and-drug-exemptions/",
};
const n = (x: number) => x.toLocaleString("en-US");
const pc = (x: number) => `${Number(x.toFixed(2))}%`;
const and = (x: string[]) => (x.length < 2 ? x.join("") : `${x.slice(0, -1).join(", ")} and ${x[x.length - 1]}`);

export function stateFacts(slug: string, state: string) {
  const f = (facts as unknown as Record<string, Facts>)[slug.replace(/-express$/, "")];
  if (!f) return null;
  const [reports, loss, median, imposter, online] = f.ftc, [base, , top, rate] = f.tax, [name, officeUrl] = f.office;
  const office = /attorney general/i.test(name) ? `the ${state} Attorney General` : /^(division|department|bureau|office|consumer (assistance|protection (division|unit|section|and)))/i.test(name) ? `the ${state} ${name}` : `the ${state} consumer protection office`;
  const vs = median > US_MEDIAN ? `above the national ${usd(US_MEDIAN)}` : median < US_MEDIAN ? `below the national ${usd(US_MEDIAN)}` : "the same as the national figure";
  const fraud = `From April to June 2026, people in ${state} sent the Federal Trade Commission ${n(reports)} fraud reports, with $${loss} million in losses. ${n(online)} reports were about online shopping and reviews, and ${n(imposter)} about someone posing as a company, an agency or a relative. Half of the people who lost money lost ${usd(median)} or more, ${vs}.`;
  const sales = rate === 0 ? `${state} has no sales tax, so the price after the coupon is what you pay.`
    : base === 0 ? `${state} has no state sales tax, but towns charge their own. The average is ${pc(rate)}, and the highest is ${pc(top)}.`
    : top > 0 ? `The state sales tax is ${pc(base)}. With the average local tax it comes to ${pc(rate)}, so ${usd(100)} of goods costs about ${usd(Math.round((100 + rate) * 100) / 100)}.`
    : `The sales tax is ${pc(base)} in the whole state, so ${usd(100)} of goods costs ${usd(100 + base)}.`;
  const food = f.food === "none" ? (rate > 0 ? "There is no state tax on groceries. A town may still tax them." : `Groceries are not taxed in ${state}.`)
    : f.food === "taxed" ? `${state} charges state sales tax on groceries.`
    : f.food === 0 ? `${state} does not charge its state sales tax on most groceries. A local tax may still apply.`
    : `Groceries pay a lower state rate, ${pc(f.food)}. Local tax can come on top.`;
  const days = f.days.length ? `In 2026 ${state} had ${f.days.length === 1 ? "one tax-free period" : `${f.days.length} tax-free periods`}: ${and(f.days.map(([a, b]) => `${a} (${b})`))}. Check the official page for the 2027 dates before you plan the trip.`
    : base === 0 ? `${state} does not need tax-free days, because it has no state sales tax.` : `${state} had no sales tax holiday in 2026.`;
  const faqs: Array<[string, string]> = [
    [`Where do I report a fake coupon in ${state}?`, `Report it to ${office} at ${new URL(officeUrl).hostname.replace(/^www\./, "")}, and to the Federal Trade Commission at ReportFraud.ftc.gov. If you gave a card number, call your bank first.`],
    [`How much is sales tax in ${state}?`, sales],
    [`Are groceries taxed in ${state}?`, food],
    ...(base === 0 ? [] : [[`Does ${state} have a tax-free weekend?`, days] as [string, string]]),
  ];
  return { fraud, sales, food, days, list: f.days, office, officeUrl, rate, faqs, reports: n(reports), loss, median: usd(median), online: n(online) };
}
