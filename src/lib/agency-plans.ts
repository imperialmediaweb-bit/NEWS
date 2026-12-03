/**
 * Monthly plans for PR agencies, paid by card through Stripe (subscription, cancel any time).
 * The agency sends its releases by email; the newsroom publishes them from the admin.
 */
export type AgencyPlan = { id: string; name: string; cents: number; short: string; points: string[]; popular?: boolean };

export const AGENCY_PLANS: AgencyPlan[] = [
  {
    id: "agency5", name: "Agency 5", cents: 17900, short: "5 releases a month on any of the 50 papers",
    points: ["Up to 5 press releases or sponsored stories a month", "On any of the 50 state papers, your choice each time", "About $36 per release instead of $49"],
  },
  {
    id: "agency10", name: "Agency 10", cents: 29900, short: "10 releases a month on any of the 50 papers", popular: true,
    points: ["Up to 10 press releases or sponsored stories a month", "On any of the 50 state papers, your choice each time", "About $30 per release instead of $49"],
  },
  {
    id: "agency15", name: "Agency 15", cents: 39900, short: "15 releases a month on any of the 50 papers",
    points: ["Up to 15 press releases or sponsored stories a month", "On any of the 50 state papers, your choice each time", "About $27 per release instead of $49"],
  },
];

export const agencyPlan = (id: string) => AGENCY_PLANS.find((p) => p.id === id);
