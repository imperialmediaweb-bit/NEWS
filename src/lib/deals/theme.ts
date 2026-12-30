import type { SiteConfig } from "@/config/site-config";
import { mockupOf } from "@/config/design-cfg";

const lum = (hex: string) => {
  const h = hex.replace("#", ""), f = h.length === 3 ? h.split("").map((x) => x + x).join("") : h;
  const [r, g, b] = [0, 2, 4].map((i) => { const c = parseInt(f.slice(i, i + 2), 16) / 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

/** Each paper's own colours for the deals pages: --ink, --acc and the text colour that reads on --acc. */
export function dealsTheme(site: Pick<SiteConfig, "slug" | "accent">) {
  const m = mockupOf(site.slug), ink = m?.ink || "#14213d", acc = m?.acc || site.accent || "#b91c1c";
  return { "--ink": ink, "--acc": acc, "--onacc": /^#[0-9a-f]{3,6}$/i.test(acc) && lum(acc) > 0.21 ? "#0f1e22" : "#fff" } as React.CSSProperties;
}
