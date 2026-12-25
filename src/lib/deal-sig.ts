import crypto from "crypto";

/** Signs the free-coupon confirmation link (server only). */
export const dealSig = (id: number) => crypto.createHmac("sha256", process.env.CRON_SECRET || "x").update(`deal:${id}`).digest("hex").slice(0, 24);
