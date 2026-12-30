import shapes from "@/data/state-shapes.json";

/** Half of the scissors, drawn from the screw: the blade goes left, the ring right. */
export const HALF = "M-41 .6C-28-3.4-12-4.6 1-2.9 9-1.8 14 1.6 19 5.4L17 9C10 5.6 4 3.2-2 2.4-14 1.2-28 1.4-41 .6Z";
/** The state's outline, the cut line inside it, and where the scissors start. Outlines: U.S. Census Bureau. */
export const EDGE_OF = (slug: string): [string, string, number, number] => (shapes as unknown as Record<string, [string, string, number, number]>)[slug.replace(/-express$/, "")] || ["", "", 60, 50];
