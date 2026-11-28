import { citiesOf } from "@/lib/local-data";

/**
 * More towns for the service pages (press releases, obituaries, advertising),
 * on top of each state's weather towns: the larger business centers people
 * name when they ask a search engine or an AI assistant "in {town}". Town
 * pages still stay out of Google until the paper has 3+ recent stories there.
 */
const EXTRA: Record<string, string[]> = {
  Alabama: ["Hoover", "Decatur", "Madison", "Florence", "Gadsden"],
  Arizona: ["Mesa", "Chandler", "Scottsdale", "Glendale", "Gilbert", "Tempe", "Peoria", "Surprise"],
  Arkansas: ["Rogers", "Springdale", "Conway"],
  California: ["Long Beach", "Oakland", "Bakersfield", "Anaheim", "Santa Ana", "Riverside", "Irvine", "Stockton", "Chula Vista", "Fremont", "San Bernardino", "Modesto", "Santa Clarita", "Pasadena", "Santa Barbara", "Oxnard"],
  Colorado: ["Aurora", "Lakewood", "Thornton", "Arvada", "Westminster", "Greeley"],
  Connecticut: ["Norwalk", "Greenwich", "West Hartford"],
  Florida: ["St. Petersburg", "Hialeah", "Port St. Lucie", "Cape Coral", "Fort Lauderdale", "Gainesville", "Sarasota", "Naples", "Boca Raton", "West Palm Beach", "Clearwater", "Lakeland", "Daytona Beach", "Ocala"],
  Georgia: ["Sandy Springs", "Roswell", "Alpharetta", "Marietta", "Johns Creek", "Warner Robins"],
  Idaho: ["Meridian", "Nampa", "Caldwell"],
  Illinois: ["Aurora", "Joliet", "Elgin", "Waukegan", "Schaumburg", "Evanston", "Bloomington", "Oak Brook"],
  Indiana: ["Carmel", "Fishers", "Noblesville", "Muncie", "Kokomo"],
  Iowa: ["West Des Moines", "Ankeny", "Dubuque"],
  Kansas: ["Overland Park", "Olathe", "Shawnee", "Lenexa"],
  Kentucky: ["Richmond", "Georgetown", "Florence", "Elizabethtown"],
  Louisiana: ["Metairie", "Kenner", "Bossier City", "Slidell"],
  Maryland: ["Columbia", "Germantown", "Silver Spring", "Bethesda", "Towson", "Gaithersburg"],
  Massachusetts: ["Quincy", "Lynn", "Newton", "Brockton", "Framingham", "Plymouth"],
  Michigan: ["Warren", "Sterling Heights", "Dearborn", "Troy", "Livonia", "Novi", "Southfield", "Saginaw"],
  Minnesota: ["Bloomington", "Plymouth", "Eagan", "Edina", "Maple Grove"],
  Mississippi: ["Southaven", "Olive Branch", "Madison"],
  Missouri: ["Independence", "Lee's Summit", "O'Fallon", "St. Charles", "Clayton", "Chesterfield", "Kirkwood", "Blue Springs"],
  Nebraska: ["Bellevue", "Papillion"],
  Nevada: ["North Las Vegas", "Sparks", "Summerlin"],
  "New Hampshire": ["Derry", "Dover", "Salem"],
  "New Jersey": ["Elizabeth", "Edison", "Woodbridge", "Clifton", "Camden", "Princeton", "Morristown", "Hoboken", "Cherry Hill"],
  "New Mexico": ["Rio Rancho"],
  "New York": ["Yonkers", "White Plains", "New Rochelle", "Brooklyn", "Queens", "Staten Island", "Ithaca", "Utica", "Saratoga Springs", "Hempstead"],
  "North Carolina": ["Cary", "High Point", "Concord", "Greenville", "Chapel Hill", "Huntersville", "Wake Forest"],
  Ohio: ["Canton", "Lorain", "Hamilton", "Mason", "Dublin", "Westerville", "Kettering"],
  Oklahoma: ["Broken Arrow", "Edmond", "Moore", "Midwest City"],
  Oregon: ["Gresham", "Hillsboro", "Beaverton", "Lake Oswego"],
  Pennsylvania: ["Reading", "Bethlehem", "King of Prussia", "Wilkes-Barre", "York", "Media", "West Chester", "Doylestown"],
  "South Carolina": ["North Charleston", "Mount Pleasant", "Summerville", "Greer", "Aiken"],
  "South Dakota": ["Huron", "Yankton"],
  Tennessee: ["Franklin", "Brentwood", "Jackson", "Hendersonville", "Kingsport", "Cleveland"],
  Texas: ["Fort Worth", "Arlington", "Plano", "Laredo", "Irving", "Garland", "Frisco", "McKinney", "Amarillo", "Grand Prairie", "Killeen", "McAllen", "Waco", "Round Rock", "The Woodlands", "Sugar Land", "Denton", "Midland", "Odessa", "Tyler", "Beaumont", "College Station"],
  Utah: ["West Valley City", "West Jordan", "Orem", "Sandy", "Lehi", "Draper"],
  Virginia: ["Chesapeake", "Alexandria", "Newport News", "Hampton", "Fairfax", "McLean", "Tysons", "Leesburg"],
  Washington: ["Bellevue", "Kent", "Everett", "Renton", "Redmond", "Kirkland", "Kennewick"],
  "West Virginia": ["Bridgeport"],
  Wisconsin: ["Kenosha", "Racine", "Waukesha", "Oshkosh", "Brookfield"],
};

/** Town names for a state's service pages: weather towns first, then the extra business centers. */
export function serviceTownsOf(state: string): string[] {
  const base = citiesOf(state).map(([n]) => n);
  const seen = new Set(base.map((n) => n.toLowerCase()));
  return [...base, ...(EXTRA[state] || []).filter((n) => !seen.has(n.toLowerCase()))];
}
