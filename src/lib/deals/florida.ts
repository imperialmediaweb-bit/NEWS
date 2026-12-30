import type { StateDeals } from "./types";

const IMG = "https://img.texasexpres.com/p/florida-guide-", ORLANDO = "/life/orlando-citypass-what-it-is-prices-who-it-suits";
const TAMPA = 0, ORL = 1, SPACE = 2;

export const florida: StateDeals = {
  checked: "December 30, 2026",
  title: "Florida Theme Park Tickets: Deals and Coupons",
  hero: "/deals/dealsbg",
  areas: ["Tampa Bay", "Orlando area", "Space Coast"],
  tickets: [
    { id: "citypass", name: "Tampa Bay CityPASS, 5 attractions", areas: [TAMPA], was: 338.15, now: 149.95, upTo: true, note: "Pays off from about three places, Busch Gardens included. For Busch Gardens alone, its own site is cheaper: from $79.99.", url: "https://www.citypass.com/tampa", cta: "See Tampa Bay CityPASS", guide: "/life/tampa-bay-citypass-price-attractions-worth-it", img: `${IMG}busch-942e1d8baaef-1200.webp`, alt: "Giraffe at Busch Gardens Tampa Bay" },
    { id: "two-parks", name: "Two parks: SeaWorld, Aquatica, Busch Gardens or Adventure Island", areas: [ORL, TAMPA], was: 222, now: 99, note: "SeaWorld sells its own two-day, two-park ticket for $104. Make the first visit within 6 months and the second within 14 days of the first.", url: "https://www.citypass.com/orlando", cta: "See the 2-Park Ticket", guide: ORLANDO, img: `${IMG}sea-9f7fc1e20040-1200.webp`, alt: "Sea Carousel at SeaWorld Orlando" },
    { id: "legoland", name: "LEGOLAND Florida and SEA LIFE, one day", areas: [ORL], was: 128, now: 64, from: true, note: "LEGOLAND's own site starts at $69. The price depends on the date. Aimed at families with children ages 2 to 12.", url: "https://www.citypass.com/orlando", cta: "See LEGOLAND tickets", guide: ORLANDO, img: "https://img.texasexpres.com/p/florida-guide-lego-cd0499e48dc1-1200.webp", alt: "Entrance of LEGOLAND Florida in Winter Haven" },
    { id: "c3", name: "Tampa Bay C3, 3 attractions", areas: [TAMPA], was: 145.9, now: 89, upTo: true, note: "Already cheaper with just ZooTampa and The Florida Aquarium. Does not include Busch Gardens.", url: "https://www.citypass.com/tampa-c3", cta: "See Tampa Bay C3", guide: "/life/florida-aquarium-tickets-prices-discounts", img: `${IMG}aq-70a7aca7aade-1200.webp`, alt: "Coral reef habitat at The Florida Aquarium" },
    { id: "ksc", name: "Kennedy Space Center, one day", areas: [SPACE, ORL], was: null, now: 77, note: "CityPASS charges the same as the space center. Military members save $5, and so do seniors 55 and older who buy at the visitor complex.", url: "https://www.citypass.com/orlando", cta: "See Kennedy tickets", guide: "/life/kennedy-space-center-tickets-prices-tours-from-orlando", img: `${IMG}ksc-6007bbbcbd3f-1200.webp`, alt: "Rocket Garden at Kennedy Space Center Visitor Complex" },
  ],
  calc: {
    question: "What do you want to see in Tampa Bay?",
    // adult box office prices as CityPASS lists them; Busch Gardens at its own online price, which is far lower than the gate
    places: [["Busch Gardens, booked online", 79.99], ["ZooTampa", 53.95], ["The Florida Aquarium", 50], ["Clearwater Marine Aquarium", 41.95], ["Tropics Boat Tours", 34.23], ["Glazer Children's Museum", 27.95], ["MOSI science center", 20]],
    passes: [{ ticket: "citypass", name: "Tampa Bay CityPASS", price: 149.95, covers: 5 }, { ticket: "c3", name: "Tampa Bay C3", price: 89, covers: 3, not: [0] }],
    start: [1, 2],
  },
  prices: {
    partner: "CityPASS",
    rows: [
      { name: "SeaWorld Orlando", gate: "$151.99", own: ["from $69.99", "https://seaworld.com/orlando/tickets/"], partner: ["$72", "https://www.citypass.com/orlando"], best: "SeaWorld's own site" },
      { name: "Busch Gardens Tampa Bay", gate: "$150.99", own: ["from $79.99", "https://buschgardens.com/tampa/tickets/"], partner: ["In the 5-attraction pass", "https://www.citypass.com/tampa"], best: "Its own site for one day, the pass for three places or more" },
      { name: "LEGOLAND Florida", gate: "$129", own: ["from $69 until January 3", "https://www.legoland.com/florida/tickets-passes/tickets/"], partner: ["from $64", "https://www.citypass.com/orlando"], best: "CityPASS" },
      { name: "Universal Orlando, 1 day, 2 parks", gate: "from $189.99", own: ["Not compared", "https://www.universalorlando.com/web/en/us/tickets-packages/offers/florida-ticket-offer"], partner: ["from $187", "https://www.citypass.com/orlando"], best: "Little difference: $2.99 off the gate price" },
      { name: "Kennedy Space Center", gate: "$77", own: ["$77", "https://www.kennedyspacecenter.com/info/tickets"], partner: ["$77", "https://www.citypass.com/orlando"], best: "Same price" },
    ],
    note: "One adult, before tax and fees. Prices that say from change with the date you pick, and holiday sales end.",
  },
  who: {
    title: "Florida resident and military discounts",
    intro: "Each line comes from the park's own page. Bring proof: a Florida address, a military ID or an ID.me account.",
    rows: [
      { who: "Florida residents", place: "Universal Orlando", offer: "$75 off a 3-Day Park-to-Park Ticket and $25 off a 1-Day Epic Universe ticket, against the non-resident price. Online only, not at the gate.", source: "https://www.universalorlando.com/web/en/us/tickets-packages/offers/florida-ticket-offer" },
      { who: "Florida children 5 and under", place: "SeaWorld and Aquatica Orlando", offer: "Free all year with the Preschool Card. Registration for 2027 opens in January 2027 and places are limited.", source: "https://seaworld.com/orlando/tickets/preschool-free-admission/" },
      { who: "Active-duty military", place: "SeaWorld or Busch Gardens", offer: "One free visit a year to one park, with up to three direct dependents. Reservists and National Guard members qualify too.", source: "https://seaworld.com/orlando/tickets/military-discount/active-duty" },
      { who: "Veterans", place: "SeaWorld Orlando", offer: "50% off single-day tickets, up to six, for visits by December 31, 2027.", source: "https://seaworld.com/orlando/tickets/military-discount/veterans" },
      { who: "Military and veterans", place: "Kennedy Space Center", offer: "$5 off: $72 for an adult and $62 for a child 3 to 11.", source: "https://www.kennedyspacecenter.com/info/tickets" },
      { who: "Seniors 55 and older", place: "Kennedy Space Center", offer: "$72 for one day, sold only at the visitor complex.", source: "https://www.kennedyspacecenter.com/info/tickets" },
      { who: "Military and first responders", place: "LEGOLAND Florida", offer: "Reduced tickets after verification, and up to 10% off hotel rooms.", source: "https://www.legoland.com/florida/deals/military-offers/" },
    ],
  },
  codes: { city: "Tampa", citySlug: "tampa" },
  myths: {
    who: "The Florida Aquarium", source: "https://www.flaquarium.org/visit/visitor-information/faqs/admissions-faqs/",
    items: [["Florida resident discount", "Not offered now"], ["AAA or AARP discount", "Not offered now"], ["Teacher discount", "Not offered now"], ["EBT discount", "No program now"], ["Museums on Us", "No longer takes part"]],
  },
  faqs: [
    ["Is there a promo code for Tampa Bay CityPASS?", "We found no public code among CityPASS's partner offers on December 30, 2026. The discount is already in the price: $149.95 for an adult and $139.95 for a child 3 to 11."],
    ["Is Tampa Bay CityPASS worth it?", "Yes, if you visit about three places and Busch Gardens is one of them. The pass is $149.95. Busch Gardens, ZooTampa and The Florida Aquarium bought one by one come to $183.94, with Busch Gardens booked online from $79.99. For Busch Gardens alone, buy on its own site."],
    ["Where are SeaWorld Orlando tickets cheapest?", "On December 30, 2026, SeaWorld's own site had one day from $69.99, against $151.99 at the gate. CityPASS listed $72. For two parks, CityPASS had $99 and SeaWorld $104."],
    ["Where are LEGOLAND Florida tickets cheapest?", "CityPASS listed one day from $64 and LEGOLAND's own site from $69 until January 3, 2027. The gate price is $129, so book online before you go."],
    ["Do Florida residents get discounts on theme park tickets?", "Yes, at some parks. Universal Orlando takes $75 off a 3-Day Park-to-Park Ticket for Florida residents. Florida children 5 and under get into SeaWorld Orlando free with the Preschool Card, once they register."],
    ["Is SeaWorld Orlando free for military?", "Active-duty members, reservists and National Guard members get one free visit a year to one park, with up to three direct dependents. Veterans get 50% off up to six single-day tickets."],
    ["Does The Florida Aquarium have a Florida resident discount?", "No. Its website says it does not currently offer discounts for Florida residents, AAA or AARP members, teachers or EBT cardholders. Buying online ahead of time gets the lowest price for your date, and military members get 10% off at the ticket window."],
    ["Is there a coupon for Kennedy Space Center?", "We found no public code. One day is $77 for ages 12 and up. Military members get $5 off, and seniors 55 and older get $5 off when they buy at the visitor complex."],
  ],
  sources: [["Tampa Bay CityPASS", "https://www.citypass.com/tampa"], ["Orlando CityPASS", "https://www.citypass.com/orlando"], ["SeaWorld Orlando", "https://seaworld.com/orlando/tickets/"], ["Busch Gardens Tampa Bay", "https://buschgardens.com/tampa/tickets/"], ["LEGOLAND Florida", "https://www.legoland.com/florida/tickets-passes/tickets/"], ["Universal Orlando", "https://www.universalorlando.com/web/en/us/tickets-packages/offers/florida-ticket-offer"], ["The Florida Aquarium", "https://www.flaquarium.org/visit/visitor-information/faqs/admissions-faqs/"], ["Kennedy Space Center Visitor Complex", "https://www.kennedyspacecenter.com/info/tickets"]],
  photos: [
    ["FirstDrop87, CC BY-SA 4.0", "https://commons.wikimedia.org/wiki/File:Giraffe_at_Busch_Gardens_Tampa.jpg"],
    ["SeaWorld, CC BY 2.0", "https://commons.wikimedia.org/wiki/File:Sea_Carousel,_SeaWorld_Orlando.jpg"],
    ["Jared from Clermont, CC BY 2.0", "https://commons.wikimedia.org/wiki/File:Winter_Haven_-_Legoland_Florida_-_Entrance_(9424257204).jpg"],
    ["MatthewHoobin, CC0", "https://commons.wikimedia.org/wiki/File:Large_aquarium_in_the_%22Coral_Reef%22_habitat_in_the_Florida_Aquarium_in_Tampa,_Florida,_on_13_January_2025_(01).jpg"],
    ["Daderot, CC0", "https://commons.wikimedia.org/wiki/File:Rocket_garden_-_Kennedy_Space_Center_-_Cape_Canaveral,_Florida_-_DSC02345.jpg"],
  ],
};
