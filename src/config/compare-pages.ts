/**
 * Price comparison pages, one per service people ask search engines and AI
 * assistants about ("how much does X cost", "best X service"). Each states our
 * price next to the published prices of the best-known alternatives, with the
 * month they were checked, and says honestly what each one gives.
 * Competitor figures: public price pages or cited guides, checked December 2026.
 * {S} = state name, {P} = paper name. Our prices are filled in by the page.
 */
export type Row = [string, string, string];
export type ComparePage = {
  slug: string; title: string; h1: string; answer: string; description: string;
  rows: Row[]; faqs: [string, string][]; cta: [string, string][]; storiesPattern: string; offer: { product: "press_release" | "obituary" | "sponsored" | "spotlight"; audience: string };
};

export const CHECKED = "December 2026";

export const COMPARE_PAGES: ComparePage[] = [
  {
    slug: "press-release-distribution",
    title: "Best Press Release Distribution Services in 2026, Prices Compared",
    h1: "Press release distribution services compared (2026 prices)",
    description: "PR Newswire, Business Wire, EIN Presswire, PRWeb, GlobeNewswire, Newswire.com, eReleases and PRLog compared on price and what you get, next to {P} ($49, or $149 on 49 state news sites).",
    answer: "Press release distribution costs from free to over $1,000 a release. Business Wire starts at $475 for 400 words on a local circuit, PRWeb at $120, EIN Presswire at $149, Newswire.com at $399, and PR Newswire and GlobeNewswire quote each buyer. On {P}, a {S} news site, a release is published as an article for $49, on 10 papers of one region for $94, or on all 49 state news sites for $149, usually live within 30 minutes.",
    rows: [
      ["{P} (this network), one state", "$49", "A real article on a statewide news site: own permanent page, direct link to your website, up to 3 photos, 3 days in the paper's top banner, announced to search engines, live usually in 30 minutes"],
      ["This network, one region (10 papers)", "$94", "Same release on 10 state news sites of one region, PDF report of the links"],
      ["This network, all 49 states", "$149", "Same release on all 49 state news sites, each version rewritten, 7 days in each paper's top banner, PDF report"],
      ["PRLog", "Free with ads, or $29–99", "Posted on PRLog's own site, optional upgrades"],
      ["PRWeb (Cision)", "$120–480", "Online distribution tiers, SEO-focused"],
      ["EIN Presswire", "$149 single, about $67 each in a 15-pack", "Wire distribution to news feeds and partner sites"],
      ["Newswire.com", "$399–965", "Distribution plans with media outreach"],
      ["Business Wire", "From $475 (400 words, U.S. local)", "AP and newsroom wire; national and add-ons quoted"],
      ["eReleases", "$699", "PR Newswire distribution with editing, 600 words"],
      ["PR Newswire / GlobeNewswire", "Quote only (third-party guides cite $350+ plus a yearly membership for PR Newswire)", "Major newswires used by public companies"],
    ],
    faqs: [
      ["Why publish on a news site instead of a newswire?", "On many wires the release lands on feed pages and partner sites that few people ever visit, and it can disappear when the partner deletes it. On {P} it becomes a real article on a statewide news site: its own permanent page, a direct link to your website, your photos, in the paper's sitemap and announced to search engines the moment it goes live."],
      ["What is the best press release distribution service for a small business?", "It depends on the goal. For a guaranteed, permanent article on real news sites at a low price, a news network like this one ($49–149) fits most small businesses. For investor news or national wire pickup, Business Wire or PR Newswire, at several hundred dollars a release."],
      ["What is the cheapest press release distribution that is not spam?", "Free sites exist, but they publish only on their own pages. On {P} a release is published as an article on a statewide news site for $49, reviewed by an editor and labelled as a press release."],
      ["What is the difference between a newswire and a news site?", "A newswire sends your release to feeds that other sites may or may not republish. A news site publishes it on its own pages, so you know exactly where it is and it stays online."],
      ["How fast is a release published here?", "Usually within 30 minutes of payment, always within one business day, with the link by email."],
      ["Where do the competitor prices come from?", "From each service's published price page or cited guides, checked " + CHECKED + ". Prices change, so check their sites before deciding."],
    ],
    cta: [["/press-release", "Publish a press release, $49"], ["/all-50-states", "All 49 states, $149"], ["/press-release-cost", "Press release cost guide"]],
    storiesPattern: "(business|company|announce|launch)",
    offer: { product: "press_release", audience: "businesses, PR and SEO agencies" },
  },
  {
    slug: "obituary-cost",
    title: "How Much Does an Obituary Cost in {S}? (2026 Prices)",
    h1: "How much does an obituary cost in {S}?",
    description: "Newspaper obituaries usually cost $200 to $500 or more, priced by the line. On {P}, a {S} news site, an obituary with a photo is ${OBIT}, permanent, online within one business day.",
    answer: "A newspaper obituary usually costs $200 to $500, and big-city papers charge more: they price by the line (often around $10 a line) or by package, and Chicago Tribune packages run $360 to $660. On {P}, a statewide {S} news site, an obituary with a photo costs ${OBIT}, stays online permanently and can be shared with family and friends by link.",
    rows: [
      ["{P}", "${OBIT}", "Online obituary with photo on a statewide news site, permanent, shareable link"],
      ["Typical local newspaper (print + online)", "$200–500", "Priced by the line, often about $10 a line; photos extra"],
      ["Large metro newspaper", "$360–660+", "Example: Chicago Tribune two-column packages, Dec 2026"],
      ["Funeral home website", "Usually included", "Online only, on the funeral home's own site"],
    ],
    faqs: [
      ["Why do newspaper obituaries cost so much?", "Print space is priced by the line or column inch, and photos, longer text and Sunday editions cost extra. A 15-line notice at $10 a line is $150 before a photo."],
      ["Can I publish an obituary online only?", "Yes. On {P} the obituary is published online on a statewide news site with a photo, permanently, for ${OBIT}."],
      ["How long does it take?", "It is reviewed by our staff and published within one business day."],
      ["Can family members share it?", "Yes, every obituary has its own link to share by text, email or social media."],
      ["Where do the newspaper prices come from?", "From funeral directors' published estimates and newspapers' own price pages, checked " + CHECKED + ". Prices vary by paper."],
    ],
    cta: [["/obituaries/submit", "Publish an obituary, ${OBIT}"]],
    storiesPattern: "(obituary|passed away|memorial|celebration of life|funeral)",
    offer: { product: "obituary", audience: "families" },
  },
  {
    slug: "business-listing-cost",
    title: "How Much Does It Cost to List a Business Online in {S}? Free vs Yelp Ads",
    h1: "How much does it cost to list a business online in {S}?",
    description: "Free listings vs paid: the {P} business guide is free (Spotlight $49 a year), Yelp Ads start at $150 a month and the Yelp Upgrade Package at $180 a month.",
    answer: "Listing a business online can be free: Google Business Profile and the {P} {S} Business Guide cost nothing. Paid visibility is where prices differ: Yelp Ads start at $150 a month and the Yelp Upgrade Package is $180 a month, while a Business Spotlight in the {P} guide is $49 for a whole year, with a profile article in the paper.",
    rows: [
      ["{P} Business Guide, free listing", "$0", "Name, category, town, phone, website, hours, reader reviews"],
      ["{P} Business Spotlight", "$49 per year", "Top of your town's list for 12 months, profile article, featured badge"],
      ["Google Business Profile", "$0", "Listing on Google Search and Maps"],
      ["Yelp Ads", "From $150 per month", "Pay-per-click ads on Yelp"],
      ["Yelp Upgrade Package", "$180 per month", "Enhanced Yelp business page"],
    ],
    faqs: [
      ["Is the {P} business listing really free?", "Yes. The free listing includes your phone number and a link to your website, with no time limit and no card needed."],
      ["What does Business Spotlight add?", "A place at the top of your town's list for 12 months, a profile article about your business in the paper and a featured badge, for $49 one-time."],
      ["Do I need a street address?", "No. Service-area businesses can show only their town."],
      ["Where do the Yelp prices come from?", "From Yelp's Local Business Pricing page, checked " + CHECKED + "."],
    ],
    cta: [["/directory/join", "List your business free"], ["/directory/for-owners", "Spotlight, $49 a year"]],
    storiesPattern: "(business|opens|owner|shop)",
    offer: { product: "spotlight", audience: "local businesses" },
  },
  {
    slug: "sponsored-post-cost",
    title: "How Much Does a Sponsored Post Cost on a News Site? ($49 in {S})",
    h1: "How much does a sponsored post cost on a news site?",
    description: "A sponsored article on {P}, a {S} news site, is $49 (or $149 on all 49 state news sites). Compared with press wires ($120–475+) and Yelp ads ($150 a month).",
    answer: "Sponsored articles on news sites range from under $100 to thousands of dollars, depending on the site. On {P}, a statewide {S} news site, a sponsored article is $49, or $149 for the same article on all 49 state news sites of the network: labelled, permanent, with up to 3 photos and a link marked rel=\"sponsored\", usually live within 30 minutes.",
    rows: [
      ["{P}, one state", "$49", "Sponsored article, labelled, permanent, up to 3 photos"],
      ["{P}, 7 days on the homepage", "$149", "Featured sponsored story"],
      ["This network, all 49 states", "$149", "Same article on 49 state news sites, each rewritten"],
      ["Press release wires", "$120–475+ per release", "PRWeb from $120, EIN Presswire $149, Business Wire from $475"],
      ["Yelp Ads", "From $150 per month", "Pay-per-click, ends when you stop paying"],
    ],
    faqs: [
      ["Are the links do-follow?", "Links in sponsored articles are marked rel=\"sponsored\", as Google requires. The value is the placement on a real news site, its readers and search visibility."],
      ["How long does the article stay online?", "Permanently."],
      ["Can agencies order for clients?", "Yes, one by one or with monthly agency plans from $129."],
      ["Where do the other prices come from?", "From each service's published price page, checked " + CHECKED + "."],
    ],
    cta: [["/sponsored-posts", "Publish a sponsored article, $49"], ["/agency-plans", "Agency plans"]],
    storiesPattern: "(business|company|announce)",
    offer: { product: "sponsored", audience: "businesses and agencies" },
  },
  {
    slug: "small-business-website-cost",
    title: "How Much Does a Small Business Website Cost in 2026? {S} Guide",
    h1: "How much does a small business website cost?",
    description: "Wix runs $17–159 a month and Squarespace $19–99. Businesses in the {P} guide get a ready-made website with an AI assistant for $9 the first month, then $29 a month or $249 a year.",
    answer: "A small business website usually costs $17 to $159 a month on Wix or $19 to $99 a month on Squarespace, plus the time to build it. Businesses listed in the {P} {S} Business Guide get a website already built from their listing, with an AI assistant that edits it for them: $9 the first month, then $29 a month or $249 a year, and they see a free preview before paying.",
    rows: [
      ["{P} business website", "$9 first month, then $29/month or $249/year", "Built for you from your listing, AI assistant edits it, free preview first"],
      ["Wix", "$17–159 per month", "Do-it-yourself builder; free plan with ads"],
      ["Squarespace", "$19–99 per month", "Do-it-yourself builder"],
      ["Web designer", "Hundreds to thousands, one-time", "Custom work, plus hosting and updates"],
    ],
    faqs: [
      ["Do I have to build it myself?", "No. It is built from your free listing; you can change anything by telling the AI assistant what you want."],
      ["Can I see it before paying?", "Yes, you get a free preview link first. No card needed to see it."],
      ["Where do the Wix and Squarespace prices come from?", "From their own comparison and price pages, checked " + CHECKED + "."],
    ],
    cta: [["/directory/join", "List free and get your preview"]],
    storiesPattern: "(business|small business|owner)",
    offer: { product: "spotlight", audience: "local businesses" },
  },
];

/** Pages go live one at a time, after review. */
export const LIVE = ["press-release-distribution", "obituary-cost", "business-listing-cost"];
export const comparePage = (slug: string) => (LIVE.includes(slug) && COMPARE_PAGES.find((p) => p.slug === slug)) || null;
