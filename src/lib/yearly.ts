/** Every monthly plan can be paid for a year at once: 9 months paid, 12 months received. It ends after 12 months and does not renew. */
export const PAID_MONTHS = 9;
export const yearCents = (monthCents: number) => monthCents * PAID_MONTHS;
export const usdYear = (monthCents: number) => `$${(yearCents(monthCents) / 100).toLocaleString("en-US", { maximumFractionDigits: 0 })}`;
export const YEAR_RULE = "One payment for 12 months. It does not renew. If you stop early, the unused months are not refunded.";
/** Stripe Checkout fields for a plan paid by the month or by the year (the webhook stops the yearly one from renewing). */
export const termFields = (monthCents: number, year: boolean): Record<string, string> => ({
  "line_items[0][price_data][unit_amount]": String(year ? yearCents(monthCents) : monthCents),
  "line_items[0][price_data][recurring][interval]": year ? "year" : "month",
  "metadata[term]": year ? "year" : "month", "subscription_data[metadata][term]": year ? "year" : "month",
  ...(year ? { "custom_text[submit][message]": YEAR_RULE } : {}),
});
