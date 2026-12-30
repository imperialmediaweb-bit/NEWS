import type { StateDeals } from "./types";

const IMG = "https://img.texasexpres.com/p/florida-guide-", ORLANDO = "/life/orlando-citypass-what-it-is-prices-who-it-suits";
const TAMPA = 0, ORL = 1, SPACE = 2;

export const florida: StateDeals = {
  checked: "December 30, 2026",
  areas: ["Tampa Bay", "Orlando area", "Space Coast"],
  tickets: [
    { id: "citypass", name: "Tampa Bay CityPASS, 5 attractions", areas: [TAMPA], was: 338.15, now: 149.95, upTo: true, note: "Costs less than one day at Busch Gardens at the box office price. Hard to justify if you skip Busch Gardens.", url: "https://www.citypass.com/tampa", cta: "See Tampa Bay CityPASS", guide: "/life/tampa-bay-citypass-price-attractions-worth-it", img: `${IMG}busch-942e1d8baaef-1200.webp`, alt: "Giraffe at Busch Gardens Tampa Bay" },
    { id: "two-parks", name: "Two parks: SeaWorld, Aquatica, Busch Gardens or Adventure Island", areas: [ORL, TAMPA], was: 222, now: 99, note: "$27 more than one day at SeaWorld alone, which was $72. Make the first visit within 6 months and the second within 14 days of the first.", url: "https://www.citypass.com/orlando", cta: "See the 2-Park Ticket", guide: ORLANDO, img: `${IMG}sea-9f7fc1e20040-1200.webp`, alt: "Sea Carousel at SeaWorld Orlando" },
    { id: "legoland", name: "LEGOLAND Florida and SEA LIFE, one day", areas: [ORL], was: 128, now: 64, from: true, note: "The price depends on the date. Aimed at families with children ages 2 to 12.", url: "https://www.citypass.com/orlando", cta: "See LEGOLAND tickets", guide: ORLANDO, img: "https://img.texasexpres.com/p/florida-guide-lego-cd0499e48dc1-1200.webp", alt: "Entrance of LEGOLAND Florida in Winter Haven" },
    { id: "c3", name: "Tampa Bay C3, 3 attractions", areas: [TAMPA], was: 145.9, now: 89, upTo: true, note: "Already cheaper with just ZooTampa and The Florida Aquarium. Does not include Busch Gardens.", url: "https://www.citypass.com/tampa-c3", cta: "See Tampa Bay C3", guide: "/life/florida-aquarium-tickets-prices-discounts", img: `${IMG}aq-70a7aca7aade-1200.webp`, alt: "Coral reef habitat at The Florida Aquarium" },
    { id: "ksc", name: "Kennedy Space Center, one day", areas: [SPACE, ORL], was: null, now: 77, note: "CityPASS charges the same as the space center. Military members save $5, and so do seniors 55 and older who buy at the visitor complex.", url: "https://www.citypass.com/orlando", cta: "See Kennedy tickets", guide: "/life/kennedy-space-center-tickets-prices-tours-from-orlando", img: `${IMG}ksc-6007bbbcbd3f-1200.webp`, alt: "Rocket Garden at Kennedy Space Center Visitor Complex" },
  ],
  calc: {
    question: "What do you want to see in Tampa Bay?",
    // adult box office prices as CityPASS lists them
    places: [["Busch Gardens Tampa Bay", 158.02], ["ZooTampa", 53.95], ["The Florida Aquarium", 50], ["Clearwater Marine Aquarium", 41.95], ["Tropics Boat Tours", 34.23], ["Glazer Children's Museum", 27.95], ["MOSI science center", 20]],
    passes: [{ ticket: "citypass", name: "Tampa Bay CityPASS", price: 149.95, covers: 5 }, { ticket: "c3", name: "Tampa Bay C3", price: 89, covers: 3, not: [0] }],
    start: [1, 2],
  },
  codes: { city: "Tampa", citySlug: "tampa" },
  myths: {
    who: "The Florida Aquarium", source: "https://www.flaquarium.org/visit/visitor-information/faqs/admissions-faqs/",
    items: [["Florida resident discount", "Not offered now"], ["AAA or AARP discount", "Not offered now"], ["Teacher discount", "Not offered now"], ["EBT discount", "No program now"], ["Museums on Us", "No longer takes part"]],
  },
  faqs: [
    ["Is there a promo code for Tampa Bay CityPASS?", "We found no public code among CityPASS's partner offers on December 30, 2026. The discount is already in the price: $149.95 for an adult and $139.95 for a child 3 to 11."],
    ["Is Tampa Bay CityPASS worth it?", "With Busch Gardens on your list, yes: the $149.95 ticket costs less than the $158.02 box office price for one day there, and it adds four more attractions. For one smaller place, a single ticket is cheaper."],
    ["How do I get cheaper SeaWorld Orlando tickets?", "CityPASS listed one day at $72, against a gate price of $146.99, and a two-park ticket at $99. Compare SeaWorld's own website for your date, since it may have a sale."],
    ["Does The Florida Aquarium have a Florida resident discount?", "No. Its website says it does not currently offer discounts for Florida residents, AAA or AARP members, teachers or EBT cardholders. Buying online ahead of time gets the lowest price for your date, and military members get 10% off at the ticket window."],
    ["Is there a coupon for Kennedy Space Center?", "We found no public code. One day is $77 for ages 12 and up. Military members get $5 off, and seniors 55 and older get $5 off when they buy at the visitor complex."],
  ],
  sources: [["Tampa Bay CityPASS", "https://www.citypass.com/tampa"], ["Orlando CityPASS", "https://www.citypass.com/orlando"], ["The Florida Aquarium", "https://www.flaquarium.org/visit/visitor-information/faqs/admissions-faqs/"], ["Kennedy Space Center Visitor Complex", "https://www.kennedyspacecenter.com/info/tickets"]],
  photos: [
    ["FirstDrop87, CC BY-SA 4.0", "https://commons.wikimedia.org/wiki/File:Giraffe_at_Busch_Gardens_Tampa.jpg"],
    ["SeaWorld, CC BY 2.0", "https://commons.wikimedia.org/wiki/File:Sea_Carousel,_SeaWorld_Orlando.jpg"],
    ["Jared from Clermont, CC BY 2.0", "https://commons.wikimedia.org/wiki/File:Winter_Haven_-_Legoland_Florida_-_Entrance_(9424257204).jpg"],
    ["MatthewHoobin, CC0", "https://commons.wikimedia.org/wiki/File:Large_aquarium_in_the_%22Coral_Reef%22_habitat_in_the_Florida_Aquarium_in_Tampa,_Florida,_on_13_January_2025_(01).jpg"],
    ["Daderot, CC0", "https://commons.wikimedia.org/wiki/File:Rocket_garden_-_Kennedy_Space_Center_-_Cape_Canaveral,_Florida_-_DSC02345.jpg"],
  ],
};
