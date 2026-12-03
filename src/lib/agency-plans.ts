/**
 * Monthly plans for PR agencies, paid by card through Stripe (subscription, cancel any time).
 * The agency sends its releases by email; the newsroom publishes them from the admin.
 */
export type AgencyPlan = { id: string; name: string; cents: number; short: string; points: string[] };

export const AGENCY_PLANS: AgencyPlan[] = [
  {
    id: "agency10", name: "Agency 10", cents: 29900, short: "10 releases a month on any one paper",
    points: ["Up to 10 press releases or sponsored stories a month", "On any one of the 50 state papers, your choice each time", "About $30 per release instead of $49"],
  },
  {
    id: "unlimited", name: "Agency Unlimited", cents: 59900, short: "Unlimited releases on all 50 papers, one paper per release",
    points: ["Unlimited press releases and sponsored stories", "Each one on the state paper that fits your client", "For agencies with many local clients"],
  },
  {
    id: "national", name: "Agency National", cents: 99900, short: "10 releases a month, each on all 50 papers",
    points: ["Up to 10 releases a month", "Every release on all 50 state news sites", "500 placements a month, with a report of every link"],
  },
];

export const agencyPlan = (id: string) => AGENCY_PLANS.find((p) => p.id === id);
