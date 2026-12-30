"use client";

import { dealsFor } from "@/lib/deals";
import { SiteConfig } from "@/config/site-config";
import { liveVars } from "@/components/design/live/shared";
import { FamilyFooter } from "@/components/design/FamilyChrome";
import { specialPagesFor } from "@/config/special-pages";
import { Mail } from "lucide-react";
import Link from "next/link";
import { publishedGuides } from "@/lib/city-guides";

const categories = ["Home", "Local News", "US News", "World", "Politics", "Sports", "Technology", "Entertainment", "Lifestyle", "Opinion"];

const companyLinks = [
  { label: "About Us", href: "/about" },
  { label: "Contact", href: "/contact" },
  { label: "Careers", href: "/careers" },
  { label: "Advertise", href: "/advertise" },
  { label: "Ethics Policy", href: "/ethics" },
  { label: "Corrections", href: "/corrections" },
  { label: "Terms of Use", href: "/terms" },
  { label: "Privacy Policy", href: "/privacy" },
];

interface FooterProps {
  site: SiteConfig;
  about: string;
}

/** The original footer, kept for reference. */
export function ClassicFooter({ site, about }: FooterProps) {
  return (
    <footer className="bg-[#111] text-white mt-10">
      {/* Main footer */}
      <div className="max-w-[1300px] mx-auto px-4 py-12">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-10">
          {/* About */}
          <div className="md:col-span-4">
            <h3 className="flex items-baseline gap-2 mb-4">
              <span className="text-2xl md:text-3xl text-white" style={{ fontFamily: "'Playfair Display', serif", fontWeight: 900 }}>
                {site.logoFirst}
              </span>
              <span className="text-2xl md:text-3xl text-[var(--accent)]" style={{ fontFamily: "'Playfair Display', serif", fontWeight: 900 }}>
                {site.logoSecond}
              </span>
            </h3>
            <p className="text-gray-400 text-sm leading-relaxed mb-5">{about}</p>
            {/* Social icons removed — dead "#" links hurt AdSense site-quality review.
                Re-add only with real per-site social profile URLs. */}
          </div>

          {/* Categories */}
          <div className="md:col-span-3">
            <h4 className="text-sm font-bold uppercase tracking-wider mb-4 text-[var(--accent)]" style={{ fontFamily: "'Oswald', sans-serif" }}>
              Categories
            </h4>
            <ul className="space-y-2">
              {categories.map((cat) => {
                const href = cat === "Home" ? "/" : `/${cat.toLowerCase().replace(/\s+/g, "-")}`;
                return (
                  <li key={cat}>
                    <Link href={href} className="text-gray-400 text-sm hover:text-white hover:pl-1 transition-all">
                      {cat}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>

          {/* Quick Links */}
          <div className="md:col-span-2">
            <h4 className="text-sm font-bold uppercase tracking-wider mb-4 text-[var(--accent)]" style={{ fontFamily: "'Oswald', sans-serif" }}>
              Company
            </h4>
            <ul className="space-y-2">
              {companyLinks.map((link) => (
                <li key={link.href}>
                  <Link href={link.href} className="text-gray-400 text-sm hover:text-white hover:pl-1 transition-all">
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Newsletter */}
          <div className="md:col-span-3">
            <h4 className="text-sm font-bold uppercase tracking-wider mb-4 text-[var(--accent)]" style={{ fontFamily: "'Oswald', sans-serif" }}>
              Newsletter
            </h4>
            <p className="text-gray-400 text-sm mb-4">Get breaking news and top stories delivered to your inbox every morning.</p>
            <div className="flex gap-2">
              <input
                type="email"
                placeholder="Your email"
                className="flex-1 px-3 py-2.5 rounded text-sm bg-white/10 border border-white/20 text-white placeholder:text-gray-500 focus:outline-none focus:border-[var(--accent)]"
              />
              <button className="bg-[var(--accent)] hover:bg-[var(--accent-dark)] px-4 py-2.5 rounded transition-colors">
                <Mail className="w-4 h-4" />
              </button>
            </div>
            <p className="text-gray-600 text-[10px] mt-2">By subscribing, you agree to our Privacy Policy.</p>
          </div>
        </div>
      </div>

      {/* Bottom bar */}
      <div className="border-t border-white/10">
        <div className="max-w-[1300px] mx-auto px-4 py-4 flex flex-col md:flex-row items-center justify-between gap-2">
          <p className="text-gray-500 text-xs">
            &copy; {new Date().getFullYear()} {site.name}. All rights reserved.
          </p>
          <div className="flex flex-wrap gap-x-3 gap-y-1 text-gray-600 text-[10px]">
            <Link href="/privacy" className="hover:text-gray-400 transition-colors">Privacy Policy</Link>
            <span>&bull;</span>
            <Link href="/terms" className="hover:text-gray-400 transition-colors">Terms of Use</Link>
            <span>&bull;</span>
            <Link href="/dmca" className="hover:text-gray-400 transition-colors">DMCA</Link>
            <span>&bull;</span>
            <Link href="/editorial-policy" className="hover:text-gray-400 transition-colors">Editorial Policy</Link>
            <span>&bull;</span>
            <Link href="/advertise" className="hover:text-gray-400 transition-colors">Advertise With Us</Link>
          </div>
        </div>
      </div>
    </footer>
  );
}

/** The site footer on secondary pages: the new design's. */
export default function Footer({ site }: FooterProps) {
  return (
    <div style={liveVars(site)}>
      <nav aria-label={`${site.state} guides`} className="border-t border-[#dde1ea] bg-white px-4 py-5 text-[14px] text-[#1b2233]">
        <div className="mx-auto flex max-w-[1240px] flex-wrap gap-x-5 gap-y-2">
          <b>{site.state} guides:</b>
          <a href="/swipe" className="font-bold hover:underline">▶ Express Swipe</a>
          <a href="/guides" className="font-bold hover:underline">Guides</a>
          <a href="/quiz" className="font-bold hover:underline">Weekly Quiz</a>
          <a href="/live" className="font-bold hover:underline">● Live</a>
          <a href="/directory" className="font-bold hover:underline">Business Directory</a>
          <a href="/coupons" className="font-bold hover:underline">Coupons &amp; Fake Coupon Check</a>
          <a href="/worth-it" className="font-bold hover:underline">Is This Deal Worth It?</a>
          {dealsFor(site.slug) && <a href="/deals" className="font-bold hover:underline">{site.state} Deals &amp; Coupons</a>}
          {publishedGuides(site.slug).map((g) => <a key={g.href} href={g.href} className="font-bold hover:underline">{g.name} City Guide</a>)}
          <a href="/readers-choice" className="font-bold hover:underline">🏆 Readers&apos; Choice 2027 · Vote</a>
          <a href="/press-release" className="font-bold hover:underline">Publish a Press Release</a>
          <a href="/meet-the-owner" className="hover:underline">Meet the Owner · $79</a>
          <a href="/grand-opening" className="hover:underline">Announce a Grand Opening · $39</a>
          <a href="/agency-plans" className="font-bold hover:underline">For PR Agencies · from $129/mo</a>
          <a href="/guides/advertise-small-business" className="hover:underline">Advertise a Small Business</a>
          <a href="/guides/get-your-business-in-the-news" className="hover:underline">Get Your Business in the News</a>
          <a href="/guides/how-to-write-a-press-release" className="hover:underline">How to Write a Press Release</a>
          {["/alerts", "/gas-prices", "/things-to-do", ...specialPagesFor(site.stateAbbr)].map((p) => (
            <a key={p} href={p} className="hover:underline">{p.slice(1).replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase())}</a>
          ))}
        </div>
      </nav>
      <FamilyFooter site={site} />
    </div>
  );
}
