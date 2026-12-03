/**
 * Monthly plans for PR agencies, paid by card through Stripe (subscription, cancel any time).
 * The agency sends its releases by email; the newsroom publishes them from the admin.
 */
export type AgencyPlan = { id: string; name: string; cents: number; short: string; points: string[]; popular?: boolean };

export const AGENCY_PLANS: AgencyPlan[] = [
  {
    id: "agency5", name: "Agency 5", cents: 9900, short: "5 releases a month on any of the 50 papers",
    points: ["5 articles a month (press releases or sponsored stories)", "Each article is published on one newspaper you pick, in any of the 50 states", "You pay about $20 per article instead of $49"],
  },
  {
    id: "agency10", name: "Agency 10", cents: 16900, short: "10 releases a month on any of the 50 papers", popular: true,
    points: ["10 articles a month (press releases or sponsored stories)", "Each article is published on one newspaper you pick, in any of the 50 states", "You pay about $17 per article instead of $49"],
  },
  {
    id: "agency15", name: "Agency 15", cents: 22900, short: "15 releases a month on any of the 50 papers",
    points: ["15 articles a month (press releases or sponsored stories)", "Each article is published on one newspaper you pick, in any of the 50 states", "You pay about $15 per article instead of $49"],
  },
];

export const agencyPlan = (id: string) => AGENCY_PLANS.find((p) => p.id === id);
