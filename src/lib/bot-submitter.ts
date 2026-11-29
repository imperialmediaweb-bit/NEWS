/**
 * Listing services that submit businesses to many directories with their own
 * mailboxes (e.g. ...@mail.grokbot.com). Their listings are reviewed like any
 * other, but our owner emails (welcome, offers, monthly news) would reach a
 * robot, so they are not sent.
 */
const BOT_DOMAINS = ["grokbot.com"];
export function isBotSubmitter(email: string | null | undefined): boolean {
  const e = String(email || "").toLowerCase().trim();
  const domain = e.split("@")[1] || "";
  return BOT_DOMAINS.some((d) => domain === d || domain.endsWith(`.${d}`));
}
