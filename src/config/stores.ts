/**
 * Stores we applied to in CJ. One shows on /coupons only after CJ lists it as joined, with this text and its plain link;
 * its coupons show above when it has any. `noOffers`: the store does not allow product brands in our text, so its offer titles stay out.
 */
export type Store = { re: RegExp; name: string; group: string; what: string; noOffers?: boolean };
const g = (group: string, rows: Array<[RegExp, string, string, true?]>): Store[] => rows.map(([re, name, what, noOffers]) => ({ re, name, group, what, noOffers }));

export const STORES: Store[] = [
  ...g("Flowers and gifts", [
    [/just ?flowers/i, "JustFlowers", "Flower and gift delivery"], [/wine ?basket/i, "Winebasket", "Gift baskets; wine for 21 and older"], [/z ?chocolat/i, "zChocolat", "French chocolates in gift boxes"],
    [/^ftd|\bftd\b/i, "FTD", "Flowers, plants and gifts"], [/pro ?flowers/i, "Proflowers", "Flower and plant delivery"], [/from you flowers/i, "From You Flowers", "Flower and gift delivery"],
  ]),
  ...g("Beauty, glasses and pharmacy", [
    [/fragrance ?shop/i, "FragranceShop", "Perfume and cologne"], [/walgreens/i, "Walgreens", "Pharmacy, health and beauty"], [/eye ?buy ?direct/i, "EyeBuyDirect", "Prescription glasses and sunglasses"],
    [/contacts ?direct/i, "ContactsDirect", "Contact lenses"], [/glasses ?shop/i, "GlassesShop", "Prescription glasses and sunglasses"], [/paula.?s choice/i, "Paula’s Choice", "Skin care"], [/elizabeth arden/i, "Elizabeth Arden", "Skin care, makeup and perfume"],
  ]),
  ...g("Clothing and shoes", [
    [/jc ?penney/i, "JCPenney", "Clothing, shoes and home goods"], [/^belk/i, "Belk", "Department store"], [/t\.?j\.? ?maxx/i, "TJ Maxx", "Clothing and home goods", true], [/marshalls/i, "Marshalls", "Clothing and home goods", true],
    [/j\.? ?crew/i, "J.Crew Factory", "Clothing for adults and kids"], [/boscov/i, "Boscov’s", "Department store"], [/wss/i, "ShopWSS", "Shoes for the family"], [/lands.? ?end/i, "Lands’ End", "Clothing, swimwear and outerwear"],
  ]),
  ...g("Home", [[/frontgate/i, "Frontgate", "Furniture and outdoor living"], [/aosom/i, "Aosom", "Furniture, garden and pet supplies"], [/keetsa/i, "Keetsa", "Mattresses"]]),
  ...g("Electronics", [
    [/dell refurb/i, "Dell Refurbished", "Refurbished laptops and desktops"], [/^dell(?!.*refurb)/i, "Dell", "Laptops, desktops and monitors"], [/monoprice/i, "Monoprice", "Cables, audio and electronics"], [/otter ?box/i, "OtterBox", "Phone and tablet cases"],
    [/eco ?flow/i, "EcoFlow", "Portable power stations and solar panels"], [/bluetti/i, "Bluetti", "Portable power stations and solar panels"],
  ]),
  ...g("Kids", [[/pat ?pat/i, "PatPat", "Clothes for babies, kids and families"], [/picasso ?tiles/i, "PicassoTiles", "Magnetic building tiles"]]),
  ...g("Pets", [[/just ?food ?for ?dogs/i, "JustFoodForDogs", "Fresh dog food"], [/usa ?pet ?express/i, "UsaPetExpress", "Pet supplies"], [/funny ?fuzzy/i, "FunnyFuzzy", "Dog beds and car seats"], [/blain/i, "Blain’s Farm & Fleet", "Farm, pet, home and work gear"]]),
  ...g("Food", [[/m ?& ?m/i, "M&M’s", "Personalized candy"], [/chicago steak/i, "Chicago Steak Company", "Steaks by mail"], [/grassland beef|wellness meats/i, "Grassland Beef", "Grass-fed meat by mail"], [/home ?chef/i, "Home Chef", "Meal kits"]]),
  ...g("Cars", [[/hertz/i, "Hertz", "Car rental"], [/carla/i, "Carla Car Rental", "Car rental comparison"], [/vip ?cars/i, "VIP Cars", "Car rental comparison"], [/find ?it ?parts/i, "FinditParts", "Truck and trailer parts"], [/drivers ?ed/i, "DriversEd.com", "Online driving courses"]]),
  ...g("Travel and tickets", [
    [/priceline/i, "Priceline", "Hotels, flights and rental cars"], [/rv ?share/i, "RVshare", "RV rentals from owners"], [/cruise ?direct/i, "CruiseDirect", "Cruise bookings"], [/ripley/i, "Ripley’s", "Museums, aquariums and attractions"],
    [/ticket ?smarter/i, "TicketSmarter", "Resale tickets for concerts and sports"], [/ticket ?network/i, "TicketNetwork", "Resale tickets for concerts, sports and theater"], [/ticket ?liquidator/i, "TicketLiquidator", "Resale tickets for concerts and sports"],
  ]),
  ...g("Sports and outdoors", [[/coleman/i, "Coleman", "Camping gear"], [/marmot/i, "Marmot", "Jackets, tents and sleeping bags"], [/mountain ?hardwear/i, "Mountain Hardwear", "Outdoor clothing and tents"], [/rawlings/i, "Rawlings", "Baseball and softball gear"], [/soccer ?garage/i, "SoccerGarage", "Soccer gear"]]),
  ...g("Books and hobbies", [[/books.?a.?million/i, "Books-A-Million", "Books, toys and gifts"], [/bigger ?books/i, "BiggerBooks", "Books and textbooks"], [/^singer/i, "SINGER", "Sewing machines and supplies"], [/calendars\.com/i, "Calendars.com", "Calendars, games and puzzles"], [/discount ?mags/i, "DiscountMags", "Magazine subscriptions"]]),
  ...g("Software and taxes", [[/\beset\b/i, "ESET", "Antivirus software"], [/tax ?slayer/i, "TaxSlayer", "Online tax filing"], [/tax ?act/i, "TaxAct", "Online tax filing"], [/liberty ?tax/i, "Liberty Tax", "Tax preparation"]]),
  ...g("Cards, photos and parties", [[/gallery collection/i, "The Gallery Collection", "Greeting cards for business"], [/wristband ?express/i, "Wristband Express", "Event wristbands"], [/canvas ?people/i, "CanvasPeople", "Photos printed on canvas"]]),
];
export const storeOf = (advertiser: string) => STORES.find((s) => s.re.test(advertiser)) || null;
