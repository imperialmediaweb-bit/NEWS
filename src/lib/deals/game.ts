import type { StateDeals } from "./types";
import { cheapest, usd } from "./calc";

/** "Worth it?": five questions a day for every paper, worked out from arithmetic, the state's gas price and checked ticket prices. */
export type Question = { kind: string; q: string; a: [string, string]; right: 0 | 1; why: string };

export type Offer = { type: "pct" | "off" | "free" | "half"; n: number };
/** what `qty` items of one price cost under an offer */
export function total(price: number, qty: number, o: Offer): number {
  const full = price * qty;
  if (o.type === "pct") return full * (1 - Math.min(o.n, 100) / 100);
  if (o.type === "off") return Math.max(0, full - o.n);
  if (o.type === "free") return full - Math.floor(qty / (Math.max(1, Math.round(o.n)) + 1)) * price;
  return full - Math.floor(qty / 2) * price * 0.5;
}

const seeded = (s: string) => {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return () => { h = Math.imul(h ^ (h >>> 15), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); h ^= h >>> 16; return (h >>> 0) / 4294967296; };
};
type R = () => number;
const pick = <T,>(r: R, x: T[]): T => x[Math.floor(r() * x.length)];
const make = (r: R, kind: string, q: string, x: [string, number], y: [string, number], why: string): Question | null => {
  // too close to call is no fun, and rounding could decide it
  if (Math.abs(x[1] - y[1]) < Math.max(0.5, 0.02 * Math.max(x[1], y[1]))) return null;
  const [a, b] = r() < 0.5 ? [x, y] : [y, x];
  return { kind, q, a: [a[0], b[0]], right: a[1] < b[1] ? 0 : 1, why };
};

const SHOP: Array<(r: R) => Question | null> = [
  (r) => { const [n, p] = pick(r, [["T-shirts", 18], ["candles", 15], ["bags of dog treats", 12], ["pairs of socks", 9], ["bottles of shampoo", 11]] as Array<[string, number]>), c = pick(r, [20, 25, 30, 40, 45]);
    const f = total(p, 3, { type: "free", n: 2 }), d = total(p, 3, { type: "pct", n: c });
    return make(r, "Clothing and home", `You need 3 ${n} at ${usd(p)} each. Which offer costs less?`, ["Buy 2, get 1 free", f], [`${c}% off everything`, d], `Buy 2, get 1 free comes to ${usd(f)}. ${c}% off comes to ${usd(d)}. On three items, one free is the same as 33% off.`); },
  (r) => { const [n, p] = pick(r, [["sneakers", 60], ["jeans", 48], ["running shoes", 85], ["boots", 90]] as Array<[string, number]>), c = pick(r, [20, 30, 35]);
    const h = total(p, 2, { type: "half", n: 0 }), d = total(p, 2, { type: "pct", n: c });
    return make(r, "Shoes and clothes", `You want 2 pairs of ${n} at ${usd(p)} a pair. Which offer costs less?`, ["Buy one, get one half off", h], [`${c}% off both`, d], `Half off the second pair comes to ${usd(h)}. ${c}% off comes to ${usd(d)}. Half off the second item is only 25% off the two.`); },
  (r) => { const p = pick(r, [80, 120, 150, 200, 260]), a = pick(r, [20, 30, 40]), b = pick(r, [10, 20, 25]), flat = pick(r, [35, 40, 45, 50]), n = pick(r, ["coat", "desk chair", "suitcase", "blender"]);
    const s = p * (1 - a / 100) * (1 - b / 100), f = p * (1 - flat / 100);
    return make(r, "Online sale", `A ${n} costs ${usd(p)}. Which sale costs less?`, [`${a}% off, plus an extra ${b}% at checkout`, s], [`${flat}% off, one time`, f], `The two discounts together come to ${usd(s)}, which is ${Math.round(100 - (100 * s) / p)}% off and not ${a + b}%. The single ${flat}% comes to ${usd(f)}.`); },
  (r) => { const cart = pick(r, [36, 39, 42, 44]), ship = pick(r, [5.99, 6.99, 7.99]), add = pick(r, [8, 12, 15, 18]);
    const a = cart + ship, b = cart + add;
    return make(r, "Shipping", `Your cart is ${usd(cart)}. Shipping is ${usd(ship)}, or free from $50. The cheapest thing to add costs ${usd(add)}, and you do not need it. What costs less?`, ["Pay for shipping", a], ["Add the item for free shipping", b], b < 50 ? `Adding ${usd(add)} brings the cart to ${usd(b)}, still under $50, so you would pay shipping too.` : `Paying shipping comes to ${usd(a)}. Adding the item comes to ${usd(b)}.`); },
  (r) => { const [n, s, l, p] = pick(r, [["dishwasher tabs", 30, 78, 9.5], ["coffee pods", 12, 72, 8.4], ["trash bags", 40, 110, 8.8], ["diapers", 32, 96, 11.9]] as Array<[string, number, number, number]>), lp = Math.round(l * (p / s) * pick(r, [0.8, 0.88, 1.1, 1.18]) * 2) / 2;
    const u = (p / s) * 100, v = (lp / l) * 100;
    const q = make(r, "Groceries", `Same ${n}, two packs. Which one is cheaper for each piece?`, [`${s} for ${usd(p)}`, u], [`${l} for ${usd(lp)}`, v], `The small pack is ${u.toFixed(1)} cents each and the big pack ${v.toFixed(1)} cents each. A big pack is not always the better price.`);
    return q; },
  (r) => { const p = pick(r, [55, 64, 90, 110, 140]), off = pick(r, [10, 15, 20]), c = pick(r, [10, 15, 20, 25]);
    const a = p - off, b = p * (1 - c / 100);
    return make(r, "Coupon code", `Your order is ${usd(p)} and the store takes one code. Which code saves more?`, [`${usd(off)} off`, a], [`${c}% off`, b], `${usd(off)} off leaves ${usd(a)}. ${c}% off leaves ${usd(b)}. Divide the dollar amount by your total to compare.`); },
  (r) => { const fee = pick(r, [49, 79, 99]), n = pick(r, [6, 9, 14, 18, 24]), ship = pick(r, [5.99, 6.99]);
    const b = n * ship;
    return make(r, "Membership", `A store sells free shipping for ${usd(fee)} a year. Without it, shipping is ${usd(ship)}. You order ${n} times a year. What costs less?`, ["Buy the membership", fee], ["Pay each time", b], `${n} orders at ${usd(ship)} come to ${usd(b)} a year, against ${usd(fee)}.`); },
];

function gasQuestion(r: R, state: string, price: number): Question | null {
  const c = pick(r, [5, 10, 15, 20, 30]), d = pick(r, [3, 5, 8, 12]), save = 12 * c / 100, cost = ((2 * d) / 25) * price;
  return make(r, `${state} gas`, `Regular gas averages ${usd(price)} in ${state}. A station ${d} miles away is ${c} cents cheaper. You need 12 gallons and your car gets 25 miles per gallon. What costs less?`,
    ["Drive there", cost], ["Fill up here", save], `The cheaper gas saves ${usd(save)}. The ${2 * d} extra miles burn ${usd(cost)} of gas.`);
}
function ticketQuestion(r: R, d: StateDeals): Question | null {
  const c = d.calc; if (!c) return null;
  const n = 1 + Math.floor(r() * 4), on: number[] = [];
  while (on.length < n) { const i = Math.floor(r() * c.places.length); if (!on.includes(i)) on.push(i); }
  const p = pick(r, c.passes.filter((x) => !on.some((i) => x.not?.includes(i)) && on.length <= x.covers));
  if (!p) return null;
  const all = on.reduce((s, i) => s + c.places[i][1], 0), names = on.sort((a, b) => a - b).map((i) => c.places[i][0].replace(", booked online", ""));
  const best = cheapest(c, on);
  return make(r, "Tickets", `One adult wants to see ${names.length > 1 ? `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}` : names[0]}. What costs less?`, [`${p.name}, ${usd(p.price)}`, p.price], ["Single tickets", all],
    `Single tickets come to ${usd(all)}, against ${usd(p.price)} for the pass.${best && best.total < Math.min(all, p.price) - 0.5 ? ` Cheaper still: ${best.buy} at ${usd(best.total)}.` : ""} Prices read on ${d.checked}.`);
}

export function questions(o: { site: string; state: string; date: string; gas: number | null; deals: StateDeals | null }): Question[] {
  const r = seeded(`${o.site}|${o.date}`); for (let i = 0; i < 5; i++) r();
  const get = (f: () => Question | null) => { for (let i = 0; i < 40; i++) { const q = f(); if (q) return q; } return null; };
  const local = [o.gas ? get(() => gasQuestion(r, o.state, o.gas!)) : null, o.deals ? get(() => ticketQuestion(r, o.deals!)) : null].filter((x): x is Question => !!x);
  const shop = SHOP.map((f) => [r(), f] as const).sort((a, b) => a[0] - b[0]).map(([, f]) => f), out: Question[] = [];
  for (const f of shop) { if (out.length >= 5 - local.length) break; const q = get(() => f(r)); if (q) out.push(q); }
  if (local[0]) out.splice(1, 0, local[0]);
  if (local[1]) out.splice(3, 0, local[1]);
  return out.slice(0, 5);
}
