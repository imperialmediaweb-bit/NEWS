/**
 * Industry pages for press releases: /press-release/{slug} on every paper
 * (one per state, never per town, so no near-duplicate pages). Each has its
 * own topics, rules and questions. Law firms keep their own hand-made page.
 */
export type Industry = {
  slug: string;
  name: string; // "Medical practices"
  who: string; // "medical and dental practices" (in a sentence)
  icon: string;
  topics: [string, string, string][]; // icon, title, examples
  rule?: string; // the rule readers of that field expect us to know
  faqs: [string, string][];
  storiesPattern: string; // Postgres regex for related local news
};

export const PRESS_INDUSTRIES: Industry[] = [
  {
    slug: "medical-practices", name: "Medical and dental practices", who: "medical, dental and health practices", icon: "🩺",
    topics: [["👩‍⚕️", "New doctors and dentists", "A new physician, dentist or nurse practitioner joins the practice."], ["🏥", "New clinics and services", "A second location, a new specialty, extended hours, telehealth."], ["🎓", "Certifications and awards", "Board certification, a top-doctor list, an accreditation."], ["🤝", "Community health", "Free screenings, vaccination days, health fairs, school programs."]],
    rule: "Nothing that identifies a patient (HIPAA). Patient stories only with written consent, and no promises of medical results.",
    faqs: [["Can a clinic announce a new doctor?", "Yes. New physicians, dentists and specialists are among the most common health press releases. Include their training and what patients they will see."], ["Can we mention a patient's story?", "Only with the patient's written consent, and without health details they did not agree to share. Our checker flags anything that looks like patient information."]],
    storiesPattern: "\\m(hospital|clinic|doctor|dentist|health)\\M",
  },
  {
    slug: "real-estate", name: "Real estate agents and brokerages", who: "real estate agents, brokerages and developers", icon: "🏡",
    topics: [["🏆", "Sales milestones and awards", "Top producer awards, sales volume records, a designation like CRS or ABR."], ["🏢", "New offices and agents", "A brokerage opens an office or welcomes new agents."], ["🏗️", "New developments", "A new subdivision, apartment community or commercial project."], ["📊", "Market reports", "Your own local market numbers: prices, inventory, days on market."]],
    rule: "Fair Housing rules: no wording that prefers or excludes buyers by race, religion, sex, disability, family status or national origin.",
    faqs: [["Can an agent announce an award?", "Yes. Name the award, who gives it and the year. Releases about awards and new offices are published as written after a review."], ["Can we publish our local market report?", "Yes, if the numbers are yours or the source is named (MLS, a board of Realtors). Readers and AI search engines trust releases that cite their data."]],
    storiesPattern: "\\m(real estate|housing|home sales|homes)\\M",
  },
  {
    slug: "home-services", name: "Construction and home services", who: "builders, contractors, plumbers, HVAC, roofing and home service companies", icon: "🔨",
    topics: [["🏗️", "Projects completed", "A school, a church, a commercial building or a big renovation finished."], ["👷", "Hiring and growth", "New jobs, a new service area, a new truck fleet or office."], ["🏅", "Licenses and awards", "Angi or BBB awards, manufacturer certifications, safety records."], ["❤️", "Community work", "Free repairs for veterans or seniors, Habitat for Humanity builds."]],
    faqs: [["What news can a contractor publish?", "Finished projects, new jobs, new service areas, awards and certifications, and community work. A release with a town name and a date reads like local news."], ["Can we include photos of our work?", "Yes, one main photo with the release. Use photos you own or have permission to use."]],
    storiesPattern: "\\m(construction|contractor|builder|renovation)\\M",
  },
  {
    slug: "restaurants", name: "Restaurants, bars and cafes", who: "restaurants, bars, cafes, bakeries and breweries", icon: "🍽️",
    topics: [["🎉", "Openings", "A new restaurant, a second location, a grand reopening after renovation."], ["📜", "New menus and chefs", "A new chef, a seasonal menu, brunch or late-night hours."], ["🏆", "Awards and features", "Best-of lists, a James Beard nod, a TV feature."], ["🎟️", "Events", "Tastings, live music, holiday dinners, fundraisers."]],
    faqs: [["How early should a restaurant announce an opening?", "Two to three weeks before the date, with the address, opening hours and anything special about the first days. Then a second release for the first-year anniversary works well too."], ["Can a bar or brewery publish?", "Yes. Alcohol venues publish openings and events like anyone else; promotions must not target people under 21."]],
    storiesPattern: "\\m(restaurant|cafe|brewery|bakery|chef)\\M",
  },
  {
    slug: "hotels-tourism", name: "Hotels, tourism and attractions", who: "hotels, B&Bs, attractions, tour companies and visitor bureaus", icon: "🏨",
    topics: [["🛎️", "Openings and renovations", "A new hotel, rooms renovated, a new pool, spa or restaurant."], ["🎡", "Seasons and events", "Summer season, festivals, holiday packages, new tours."], ["🏆", "Ratings and awards", "Travelers' Choice, a star rating, a green certification."], ["🤝", "Partnerships", "Packages with local attractions, wedding and meeting offers."]],
    faqs: [["Can a visitor bureau publish events?", "Yes. Festivals, seasons and new attractions are published as written, with dates, addresses and a link for tickets or bookings."], ["Will travelers find it?", "Releases stay online permanently on the state news site, are listed in its sitemap and are announced to search engines, so they keep showing up for searches about the town."]],
    storiesPattern: "\\m(hotel|tourism|visitors|festival|attraction)\\M",
  },
  {
    slug: "nonprofits", name: "Nonprofits and churches", who: "nonprofits, charities, foundations and churches", icon: "🤲",
    topics: [["💝", "Fundraisers and galas", "A gala, a 5K, a giving day, a matching gift."], ["📢", "Programs and milestones", "A new program, families served, an anniversary."], ["🙋", "Volunteers and board", "New director, board members, volunteer calls."], ["🎁", "Grants and donations", "A grant received or given, a major donation."]],
    faqs: [["Is there a nonprofit price?", "The price is the same for everyone, $49. Many nonprofits use one release for the event and a second one after it with the results."], ["Can a church announce events?", "Yes: services, concerts, food drives, anniversaries and new pastors are published as written."]],
    storiesPattern: "\\m(nonprofit|charity|church|foundation|volunteers)\\M",
  },
  {
    slug: "schools", name: "Schools, colleges and training", who: "private schools, colleges, academies and training centers", icon: "🎓",
    topics: [["🏫", "New programs", "A new degree, a certificate course, a STEM lab, a sports team."], ["🏆", "Student achievements", "Scholarships, competitions, graduation numbers (no minors' details without consent)."], ["👩‍🏫", "Leadership", "A new principal, president or dean."], ["📅", "Open houses and enrollment", "Enrollment dates, open houses, scholarships available."]],
    rule: "No personal details of minors without a parent's consent (FERPA for student records).",
    faqs: [["Can a school publish enrollment dates?", "Yes. Open houses and enrollment deadlines are published as written, with dates and a link to apply."], ["Can we name students?", "Adult students yes, with their agreement. For minors, only with a parent's consent."]],
    storiesPattern: "\\m(school|college|students|university|academy)\\M",
  },
  {
    slug: "auto-dealers", name: "Car dealers and auto shops", who: "car dealerships, auto repair shops and body shops", icon: "🚗",
    topics: [["🏢", "Openings and expansions", "A new dealership, a new service center, more bays."], ["🏅", "Manufacturer awards", "President's Award, customer satisfaction honors, certified collision status."], ["👔", "New managers and hiring", "A new general manager, technician jobs, apprenticeships."], ["❤️", "Community", "Sponsorships, car shows, drives for local charities."]],
    rule: "No advertised prices or financing offers in a press release: those belong in an ad, with the disclosures the FTC requires.",
    faqs: [["Can a dealer announce a sale?", "A release is for news: openings, awards, new managers, community work. Price offers and financing go in a sponsored story with the required disclosures."], ["Can an auto shop publish?", "Yes. New services (EV repair, ADAS calibration), certifications and new locations are good news for local drivers."]],
    storiesPattern: "\\m(dealership|auto|car|vehicle)\\M",
  },
  {
    slug: "financial-services", name: "Financial advisors, insurance and accountants", who: "financial advisors, insurance agencies, CPAs and banks", icon: "💼",
    topics: [["🤝", "New advisors and partners", "A new advisor, a partner, a merger of practices."], ["🏢", "New offices", "A new branch or office, a new service like retirement planning."], ["🏆", "Recognition", "Forbes or Barron's lists, a CFP or CPA milestone, an anniversary."], ["📚", "Free workshops", "Tax season seminars, retirement workshops, Medicare sessions."]],
    rule: "Securities and insurance rules (FINRA, SEC, state insurance boards): no promised returns, and rankings must name the source and year. Many firms need compliance approval first: we publish exactly the approved text.",
    faqs: [["Our compliance team must approve the text. Is that possible?", "Yes. We publish exactly the text you send, word for word, after our review, so the approved version is the one that goes live."], ["Can an insurance agency publish?", "Yes: new agents, new offices, awards and free information sessions are published as written."]],
    storiesPattern: "\\m(bank|insurance|financial|accounting|tax)\\M",
  },
  {
    slug: "startups-tech", name: "Startups and tech companies", who: "startups, software companies and tech firms", icon: "🚀",
    topics: [["💰", "Funding rounds", "Seed, Series A, a grant, an accelerator."], ["🛠️", "Product launches", "A new app, a new feature, a partnership."], ["👥", "Hiring and offices", "New jobs in the state, a new office, a new executive."], ["🏆", "Awards and customers", "An award, a big customer, a milestone of users."]],
    faqs: [["Why publish a startup release on a state news site?", "Local news sites are where investors, hires and customers in the state look, and AI search engines cite local news when people ask about companies in a town."], ["Can we embargo the release?", "Tell us the date and time in the notes and we publish it then, not before."]],
    storiesPattern: "\\m(startup|tech|technology|software)\\M",
  },
  {
    slug: "events", name: "Events and festivals", who: "event organizers, festivals, fairs and venues", icon: "🎟️",
    topics: [["📅", "Event announcements", "Dates, place, tickets, the lineup."], ["🎤", "Speakers and performers", "Headliners, keynote speakers, special guests."], ["🤝", "Sponsors and vendors", "New sponsors, calls for vendors and volunteers."], ["📸", "After the event", "Attendance, money raised, winners, photos."]],
    faqs: [["When should we announce an event?", "Four to six weeks before, then a reminder a week before. Include date, time, address, prices and where to buy tickets."], ["Can a venue publish a whole season?", "Yes: one release for the season lineup, then one per big show if you want."]],
    storiesPattern: "\\m(festival|concert|fair|event)\\M",
  },
  {
    slug: "small-business", name: "Small businesses and shops", who: "small businesses, shops, salons, gyms and local services", icon: "🏪",
    topics: [["🎉", "Openings and anniversaries", "A grand opening, a new location, 10 or 25 years in business."], ["🆕", "New products and services", "A new line, a new service, longer hours."], ["👥", "People", "A new owner, new hires, an employee honored."], ["❤️", "Community", "Sponsoring a team, a charity drive, a free class."]],
    faqs: [["Is a press release worth it for a small shop?", "Yes, if there is real news: an opening, an anniversary, a new service. It stays online permanently with a link to your website, and people searching the town find it."], ["Can you write it for us?", "Use “Write it for me”: give the facts and it drafts the release from them only. You change what you want before paying."]],
    storiesPattern: "\\m(business|shop|store|owner)\\M",
  },
];

export const industryBySlug = (s: string) => PRESS_INDUSTRIES.find((i) => i.slug === s) || null;

/** The press-release page for a directory category (e.g. "lawyers" → law-firms). */
const FIELD_OF: Record<string, string[]> = {
  restaurants: ["restaurants", "pizza", "mexican-restaurants", "bbq", "coffee-shops", "bakeries", "bars", "breweries", "fast-food", "ice-cream"],
  "home-services": ["plumbers", "electricians", "hvac", "roofers", "gutter-services", "contractors", "home-inspectors", "landscapers", "locksmiths", "pest-control", "cleaning-services", "painters", "movers", "junk-removal", "self-storage", "metal-buildings", "solar-installers", "fence-companies", "pool-services", "appliance-repair", "garage-doors", "flooring-stores", "tree-services", "glass-windows"],
  "medical-practices": ["dentists", "doctors", "chiropractors", "optometrists", "physical-therapy", "pharmacies", "urgent-care", "therapists"],
  "auto-dealers": ["car-dealers", "auto-repair", "tire-shops", "car-washes", "auto-body", "towing", "car-rental", "bike-shops"],
  "law-firms": ["lawyers", "process-servers"],
  "financial-services": ["accountants", "insurance-agents", "financial-advisors", "banks"],
  "real-estate": ["real-estate-agents"],
  "hotels-tourism": ["hotels", "bed-and-breakfasts", "travel-transportation"],
  events: ["event-venues", "party-rentals"],
  schools: ["child-care", "driving-schools", "cpr-first-aid-training"],
  "startups-tech": ["it-services"],
};
const FIELD_BY_CATEGORY: Record<string, string> = Object.fromEntries(Object.entries(FIELD_OF).flatMap(([f, cats]) => cats.map((c) => [c, f])));

export function pressPageFor(category: string): string {
  const c = category.toLowerCase();
  // directory categories: an exact list (a word match once filed barbers under restaurants and child care under cars)
  if (FIELD_BY_CATEGORY[c]) return `/press-release/${FIELD_BY_CATEGORY[c]}`;
  // any other directory category (a slug) is small business; free text goes through the word match below
  if (/^[a-z0-9]+(-[a-z0-9]+)+$/.test(c) || ["barbers", "gyms", "tattoo", "yoga", "massage", "florists", "jewelers", "bookstores", "veterinarians", "photographers"].includes(c)) return "/press-release/small-business";
  const f = /lawyer|attorney|legal/.test(c) ? "law-firms" : /restaurant|cafe|bar|bakery|food/.test(c) ? "restaurants" : /dentist|doctor|clinic|health|medical/.test(c) ? "medical-practices"
    : /real.?estate/.test(c) ? "real-estate" : /plumb|electric|roof|hvac|contractor|builder|construction|home/.test(c) ? "home-services" : /hotel|motel|lodging|tour/.test(c) ? "hotels-tourism"
    : /car|auto/.test(c) ? "auto-dealers" : /insurance|account|financ|bank/.test(c) ? "financial-services" : /school|college|tutor/.test(c) ? "schools" : /church|nonprofit|charity/.test(c) ? "nonprofits" : "small-business";
  return `/press-release/${f}`;
}

/** Law firms keep their hand-made state page; this is their entry for the town pages. */
export const LAW_FIRMS_INDUSTRY: Industry = {
  slug: "law-firms", name: "Law firms", who: "law firms and attorneys", icon: "⚖️",
  topics: [["🏆", "Verdicts and settlements", "A case result the client agreed to make public, with the court and the year."], ["👩‍⚖️", "New attorneys and partners", "A lawyer joins the firm or is named partner."], ["🏢", "New offices and practice areas", "A new location or a new area of law."], ["🎖️", "Awards and rankings", "Super Lawyers, Best Lawyers, bar association honors."], ["📄", "Lawsuits filed", "A complaint the firm filed, written as allegations, with the court."]],
  rule: "Attorney advertising rules apply: the release is labelled \"Attorney Advertising\" and \"Prior results do not guarantee a similar outcome\" when it mentions case results.",
  faqs: [["Can a law firm announce a verdict or settlement?", "Yes, if the client agreed to make it public. Say the court and the year, and avoid promises about future results."], ["Can a firm announce a lawsuit it filed?", "Yes, written as allegations: what the complaint says, the court, and that the claims have not been proven."]],
  storiesPattern: "\\m(court|lawsuit|attorney|judge|law firm|legal)\\M",
};

/** Directory categories that belong to a press-release field (e.g. law-firms → lawyers). */
export function dirCategoriesFor(industry: string, all: string[]): string[] {
  return all.filter((c) => pressPageFor(c) === `/press-release/${industry}`);
}

/** Smaller towns come from the business guide: any town where it lists 20+ businesses. */
export const DIR_TOWN_MIN = 20;
/** A field page of a town is indexed with 8+ businesses of the field listed there (or local stories). */
export const FIELD_TOWN_LISTED = 8;

/** What each kind of business in a field usually announces: the words its owners search with. */
export const FIELD_AREAS: Record<string, [string, string][]> = {
  "law-firms": [
    ["Personal injury lawyers", "a new office, a verdict the client agreed to make public, a safety campaign"],
    ["Family law and divorce attorneys", "a new partner, a mediation service, a ranking"],
    ["Criminal defense and DUI lawyers", "a former prosecutor joining, a board certification, a know-your-rights talk"],
    ["Immigration lawyers", "a second office, service in another language, a free information evening"],
    ["Estate planning and probate attorneys", "a free wills workshop, a new attorney, a merger"],
    ["Business and employment lawyers", "a new practice area, a lateral hire, a complaint filed, written as allegations"],
  ],
  "medical-practices": [
    ["Dentists and orthodontists", "a new dentist, a second office, a free care day"],
    ["Medical clinics and urgent care", "an opening, longer hours, a new physician"],
    ["Chiropractors and physical therapists", "a new location, a certification, a community screening"],
    ["Med spas and dermatologists", "a new provider, a new service, an accreditation"],
  ],
  "home-services": [
    ["Roofers", "a storm-response team, a manufacturer certification, a donated roof"],
    ["Plumbers and electricians", "24-hour service, new trucks, an apprenticeship program"],
    ["HVAC companies", "a new service area, a winter heating giveaway, hiring"],
    ["Builders and remodelers", "a finished project, a new showroom, an industry award"],
  ],
  "real-estate": [
    ["Realtors and agents", "a sales milestone, a designation, a move to a new brokerage"],
    ["Brokerages", "a new office, new agents, a merger"],
    ["Developers and builders", "a groundbreaking, a new community, leasing now open"],
    ["Property managers", "new buildings under management, a new local office"],
  ],
  "financial-services": [
    ["Financial advisors", "a new certification, a new office, a retirement workshop"],
    ["Insurance agencies", "an opening, a new carrier, storm-season advice"],
    ["Accountants and CPAs", "a new partner, tax-season hours, a merger"],
  ],
};
