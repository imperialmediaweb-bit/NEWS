/**
 * One page per partner store, /coupons/aosom. Each page lives on one paper only, so no two of our pages compete for the
 * same search. Every fact was read on the partner's own site on the day in `checked`; codes are never written here, they
 * come live from the partner program. CityPASS is national on Florida and by city on the papers of its other states.
 */
export type Tool = "cost" | "wine" | "choc" | "flowers" | "cancel" | "fare" | "pass";
export type Partner = {
  slug: string; name: string; match: RegExp; papers: string[]; checked: string; site: string;
  h1: string; title: string; desc: string; answer: string; none: string;
  open: string; alt: [string, string]; tool: Tool; toolTitle: string; toolText: string;
  save: Array<[string, string, string]>; failTitle: string; fail: string[];
  rulesTitle: string; rules: Array<[string, string]>; faqs: Array<[string, string]>; sources: Array<[string, string]>;
};
const FL = ["florida-express"], DAY = "December 31, 2026";

export const PARTNERS: Partner[] = [
  {
    slug: "aosom", name: "Aosom", match: /aosom/i, papers: FL, checked: DAY, site: "https://www.aosom.com/",
    h1: "Aosom coupon codes and deals", title: "Aosom Coupon Codes and Deals: What Saves You Money",
    desc: "The Aosom coupon code running now, the 10% newsletter code, why a code gets refused, where Aosom ships and what a return costs.",
    answer: "Aosom takes one coupon per order. New newsletter subscribers get 10% off a first order, and referring a friend gives you both a $5 coupon. Sale items often refuse codes. Aosom ships to the 48 contiguous states, not to Alaska or Hawaii.",
    none: "Aosom has not sent us a public code today. The 10% newsletter code below is the best public offer we found.",
    open: "Open the box", alt: ["Closed cardboard delivery box on a garden patio", "The same box open, with a patio chair, a plant and a lantern inside"],
    tool: "cost", toolTitle: "What will your Aosom order cost?", toolText: "Pick your state. We check that Aosom ships there and add your state’s average sales tax.",
    save: [
      ["10% off your first order", "Sign up for the Aosom newsletter", "New subscribers only, on the first order"],
      ["$5 coupon", "Refer a friend", "Your friend gets $5 too, and it still counts as the one coupon"],
      ["Sale prices", "Look under Flash Sale, Top Deals and Clearance", "Some coupons do not work there"],
    ],
    failTitle: "Why Aosom refuses a code",
    fail: ["There is already a coupon on the order. Aosom takes one per order.", "The item is a limited-time sale item. Those cannot be combined with a coupon.", "The code is old. Most Aosom codes last about three months, and short ones last seven days.", "You typed the code too early. Some codes appear in the cart by themselves, and others go in the box at checkout."],
    rulesTitle: "Aosom shipping and returns",
    rules: [["Ships to", "The 48 contiguous states. No Alaska, Hawaii, Puerto Rico, PO boxes or military addresses."], ["Leaves the warehouse", "Mostly within 3 business days, up to 6."], ["Large items", "Come by freight truck with an appointment, to the driveway only."], ["Returns", "30 days from delivery. Ask for a return number first. There is no restocking fee."], ["Who pays the return", "You do, unless the item is faulty."], ["Holiday orders", "Bought November 1 to December 31, 2026: return by January 31, 2027."], ["Damaged on arrival", "Contact Aosom within 7 days."], ["Warranty", "One year."]],
    faqs: [
      ["Does Aosom have a student or military discount?", "Not in the United States. Aosom’s coupon policy says the student discount is for the United Kingdom, and it lists no military discount."],
      ["Can I use two Aosom coupons on one order?", "No. Aosom accepts one coupon per order. If you have a 10% code and a $5 coupon, the 10% code saves more once the order is over $50."],
      ["Does Aosom ship to Alaska or Hawaii?", "No. Aosom ships to the 48 contiguous states only, and not to PO boxes."],
      ["Which brands does Aosom sell?", "Its own brands include Outsunny for the garden, HomCom for the house, PawHut for pets, Soozier for sport, Qaba for children, Vinsetto for the office and Kleankin for the bathroom."],
    ],
    sources: [["Aosom coupon policy", "https://www.aosom.com/page/coupon-policy"], ["Aosom shipping policy", "https://www.aosom.com/page/shipping-policy"], ["Aosom return policy", "https://www.aosom.com/page/return-policy"]],
  },
  {
    slug: "fragranceshop", name: "FragranceShop", match: /fragrance ?shop/i, papers: FL, checked: DAY, site: "https://www.fragranceshop.com/",
    h1: "FragranceShop coupons and perfume deals", title: "FragranceShop Coupon Codes, Free Shipping and Returns",
    desc: "FragranceShop.com coupons running now, how to get free shipping, and the 15% fee on opened perfume that most shoppers miss.",
    answer: "FragranceShop.com ships free in the U.S. on orders over $50. Its coupons go out by email to people who join the coupon list. Keep the box sealed until you are sure: an opened perfume comes back with a 15% restocking fee.",
    none: "FragranceShop has not sent us a public code today. Its coupon list and free shipping over $50 are the offers open to everyone.",
    open: "Open the gift", alt: ["Closed ivory gift box with a satin ribbon on a marble vanity", "The same gift box open, with a glass perfume bottle inside"],
    tool: "cost", toolTitle: "Are you over the free shipping line?", toolText: "Type the price of your perfume. We show how far you are from free shipping, with your state’s average sales tax.",
    save: [
      ["Free U.S. shipping", "Spend more than $50", "A return that takes the order under $50 costs $7.95 or the real shipping price, if higher"],
      ["Coupons by email", "Join the coupon list on the newsletter page", "The discount changes from one email to the next"],
      ["Sale prices", "The sale price shows next to each product, with no code", "Compare the price per ounce between sizes"],
    ],
    failTitle: "What to check before you pay",
    fail: ["Size: compare the price per ounce, not per bottle.", "Type: eau de toilette, eau de parfum and cologne of the same name have different prices.", "Cancelling: FragranceShop says an order cannot be cancelled once placed. You can only return it.", "Skincare and haircare: these cannot be returned."],
    rulesTitle: "FragranceShop shipping and returns",
    rules: [["Free shipping", "U.S. orders over $50."], ["Return window", "30 days from delivery, for unopened items."], ["Opened box", "15% restocking fee."], ["Used item", "No refund."], ["Not returnable", "Skincare and haircare."], ["Return shipping", "You pay it."], ["Before you send it", "Email the store for a return number."], ["In business", "Since 1998, according to the store."]],
    faqs: [
      ["How do I get free shipping at FragranceShop?", "Order more than $50 of products for delivery in the United States. If you return something and the order falls under $50, the store takes $7.95 or the real shipping cost, if higher, from the refund."],
      ["Can I return perfume to FragranceShop?", "Yes, within 30 days if the box is unopened. An opened one has a 15% restocking fee, and a used one cannot be returned."],
      ["Is FragranceShop perfume authentic?", "The store says all its products are 100% authentic and that it has sold online since 1998. We have not tested its products."],
      ["Is FragranceShop.com the same as The Fragrance Shop in the UK?", "This page is about FragranceShop.com, the store that ships in the United States. Check the address before you use a code, because a British code will not work here."],
    ],
    sources: [["FragranceShop returns", "https://www.fragranceshop.com/returns/"], ["FragranceShop newsletter", "https://www.fragranceshop.com/newsletter/"]],
  },
  {
    slug: "winebasket", name: "Winebasket", match: /wine ?basket/i, papers: FL, checked: DAY, site: "https://www.winebasket.com/",
    h1: "Winebasket.com coupons and gift basket deals", title: "Winebasket Coupon Codes and the States It Ships Wine To",
    desc: "Winebasket.com coupons running now, eight states that cannot receive wine, the 3 p.m. cutoff and the fee when nobody signs.",
    answer: "Winebasket.com takes one discount code per order, and not on items already on sale. It cannot ship wine to eight states: Arizona, Indiana, Kentucky, Michigan, Mississippi, North Dakota, Tennessee and Utah. Someone 21 or older has to sign for the wine.",
    none: "Winebasket has not sent us a public code today. Look at its sale items first, because codes do not work on them anyway.",
    open: "Open the basket", alt: ["Closed wicker hamper with leather straps in a wine cellar", "The same hamper open, with wine, cheese, grapes and crackers"],
    tool: "wine", toolTitle: "Can Winebasket deliver to your state?", toolText: "Pick the state of the person who gets the gift and what is in the basket.",
    save: [
      ["5% off", "Create an account on the site", "One discount per order"],
      ["10% off", "Like the store on Facebook, as its help page describes", "One discount per order"],
      ["Sale baskets", "Look at the sale section", "Codes do not work on sale items"],
      ["Up to 15% off", "Order in volume for a company", "Corporate orders only"],
    ],
    failTitle: "What goes wrong with wine gifts",
    fail: ["Nobody is home. The driver tries three times, then the basket goes back, and $25 comes off your refund ($45 for express).", "The address is wrong. A correction costs $15, if it is still possible.", "The basket has fresh fruit and goes to California. State rules do not allow it.", "It is hot. From May to October, chocolate and cheese baskets that need over two days by ground go express, which costs more."],
    rulesTitle: "Winebasket shipping and returns",
    rules: [["Wine cannot go to", "AZ, IN, KY, MI, MS, ND, TN and UT."], ["Same-day shipping", "Order before 3 p.m. Eastern, Monday to Friday. Not before Christmas or on holidays."], ["Ships from", "New Jersey."], ["Sales tax", "Collected only on orders to New Jersey, according to the store."], ["Signature", "An adult 21 or older, for any basket with alcohol."], ["Alaska and Hawaii", "Express only."], ["Returns", "21 days, in the original packaging. No personalized items, fresh fruit or cheese."], ["Damaged or not happy", "Call within 14 days for a replacement or a refund."]],
    faqs: [
      ["What states can Winebasket not ship wine to?", "Arizona, Indiana, Kentucky, Michigan, Mississippi, North Dakota, Tennessee and Utah. The store says the list can change. Baskets without alcohol can go there."],
      ["Where do I put a Winebasket promo code?", "Click “Have a Promo Code?” at checkout, type it and click Apply. The discount shows at once."],
      ["Can I send wine to a PO box?", "No. Winebasket does not deliver to PO boxes. A work address is safest, because an adult has to sign."],
      ["Can Winebasket ship a gift the same day?", "It can ship the same day if you order before 3 p.m. Eastern on a weekday. The day it arrives depends on the distance from New Jersey."],
    ],
    sources: [["Winebasket help page", "https://www.winebasket.com/faqs/"]],
  },
  {
    slug: "zchocolat", name: "zChocolat", match: /z ?chocolat/i, papers: FL, checked: DAY, site: "https://www.zchocolat.com/",
    h1: "zChocolat coupons and the full price to the U.S.", title: "zChocolat Coupon Codes and Shipping Cost to the USA",
    desc: "zChocolat offers running now and what French chocolates really cost delivered to a U.S. address: shipping, gift fee and customs duties.",
    answer: "Look at the total, not only the box. For a U.S. address zChocolat adds $21.20 shipping per recipient, $1.59 per gift and a 10% line for customs duties. An 8-piece box from $40.26 comes to about $67 delivered.",
    none: "zChocolat has not sent us a public code today. Shipping is charged per recipient, so one bigger box to one address costs less than two small ones.",
    open: "Open the chocolates", alt: ["Closed dark wooden box with a red ribbon and cocoa beans", "The same box open, with nine handmade chocolates"],
    tool: "choc", toolTitle: "What does the box cost at the door?", toolText: "Type the price of the box. We add shipping, the gift fee and the customs line for the United States.",
    save: [
      ["One shipping fee", "Send several boxes to one address", "Shipping is $21.20 per recipient, then $1.59 per gift"],
      ["A lower price per piece", "Compare 8 pieces from $40.26 with 15 from $61.46", "That is about $5.03 a piece against $4.10"],
      ["No surprise at the door", "Customs is paid before the parcel leaves", "It shows as a 10% line at checkout"],
    ],
    failTitle: "Before you order chocolate from France",
    fail: ["Order before 2 p.m. Paris time, which is 8 a.m. Eastern, and it leaves the same working day.", "Most U.S. parcels arrive in three days. Give yourself more before Valentine’s Day and Mother’s Day.", "In a heatwave the store ships earlier or holds the parcel and tells you.", "Eat them within three weeks. There are no preservatives."],
    rulesTitle: "zChocolat delivery and guarantee",
    rules: [["Shipping to the U.S.", "$21.20 per recipient and $1.59 per gift."], ["Customs duties", "10% of the product price, on its own line at checkout."], ["How long", "Nearly 9 in 10 U.S. parcels arrive within 3 business days, according to zChocolat."], ["Packaging", "Insulated and tracked."], ["Damaged", "Send a photo within 24 hours. They replace the box or refund you."], ["Storage", "Cool and dry, 64 to 68°F."], ["Made in", "Provence, France."]],
    faqs: [
      ["How much is zChocolat shipping to the United States?", "$21.20 per recipient plus $1.59 per gift. A line for customs duties, 10% of the product price, is added at checkout."],
      ["Do I pay customs when the chocolates arrive?", "No. zChocolat settles the duties before the parcel leaves France, so nothing is due at the door."],
      ["How long does zChocolat take to arrive?", "The store says nearly 9 in 10 U.S. parcels arrive within three business days."],
      ["What if the chocolates arrive melted?", "Send a photo through the contact form within 24 hours of delivery. zChocolat says it sends a fresh box or refunds you in full."],
    ],
    sources: [["zChocolat shipping rates", "https://www.zchocolat.com/z/41-worldwide-shipping"], ["zChocolat questions and answers", "https://www.zchocolat.com/z/49-faqs"]],
  },
  {
    slug: "justflowers", name: "JustFlowers", match: /just ?flowers/i, papers: FL, checked: DAY, site: "https://www.justflowers.com/",
    h1: "JustFlowers coupons and same-day delivery", title: "JustFlowers Coupon Codes, Fees and Same-Day Cutoff",
    desc: "JustFlowers offers running now, the hour you must order by for same-day flowers, and the service fee that is not in the price you see.",
    answer: "For flowers today, order by 3 p.m. on a weekday, 1 p.m. on Saturday or 11 a.m. on Sunday, in the recipient’s time zone. The price under each picture leaves out the service fee, which starts at $9.99, so compare the total at checkout.",
    none: "JustFlowers has not sent us a public code today. Its On Sale section needs no code.",
    open: "Make it bloom", alt: ["Bouquet of closed peony and tulip buds in a glass vase", "The same bouquet in full bloom in pink, coral and white"],
    tool: "flowers", toolTitle: "Can flowers still get there today?", toolText: "Pick the time zone of the person who gets the flowers.",
    save: [
      ["On Sale bouquets", "Open the On Sale section", "The service fee still comes on top"],
      ["Regular size", "Keep Regular when you order; Deluxe and Premium cost more", "Fewer flowers than the larger sizes"],
      ["Order before the holiday rise", "Some prices go up from February 2 until after Valentine’s Day", "Pick the delivery date first to see the real price"],
    ],
    failTitle: "What delays a bouquet",
    fail: ["A high school address. Many schools do not take flowers for students.", "An office that is closed. The florist tries again the next business day.", "A PO box or military address. JustFlowers cannot deliver there.", "A wrong address. The correction costs $10."],
    rulesTitle: "JustFlowers fees and delivery",
    rules: [["Service fee", "Starts at $9.99 and shows before checkout."], ["Express option", "Usually within 4 hours, typically $4.99. The fee can be credited back if it is late."], ["Homes, hotels, hospitals", "By 6 p.m."], ["Businesses", "9 a.m. to 5 p.m."], ["Valentine’s and Mother’s Day", "8 a.m. to 9 p.m."], ["Sunday", "Most major cities, not guaranteed."], ["Changes", "Call 800-716-7559 before the florist starts. Same-day orders usually cannot be changed."], ["Wine gifts", "An adult 21 or older has to sign."]],
    faqs: [
      ["What time do I have to order for same-day flowers?", "By 3 p.m. Monday to Friday, 1 p.m. on Saturday and 11 a.m. on Sunday, in the time zone of the person who gets them. The site shows the first day available for each bouquet."],
      ["How much is the JustFlowers service fee?", "It starts at $9.99 and depends on the date, the item and how fast you need it. The site shows it before checkout."],
      ["Does JustFlowers deliver on Sunday?", "In most major cities, yes, but Sunday is not guaranteed. If it is not possible, the order goes on Saturday or Monday."],
      ["Do JustFlowers prices go up for Valentine’s Day?", "Some do, from February 2 until a few days after Valentine’s Day. Pick the delivery date and the price for that date appears."],
    ],
    sources: [["JustFlowers delivery information", "https://www.justflowers.com/cs_deliveryinfo.asp"]],
  },
  {
    slug: "carla-car-rental", name: "Carla Car Rental", match: /carla/i, papers: FL, checked: DAY, site: "https://www.rentcarla.com/",
    h1: "Carla Car Rental deals and promo codes", title: "Carla Car Rental Promo Codes, Deals and How It Works",
    desc: "Carla Car Rental offers running now, how the site works, the 48-hour free cancellation rule and what to check at the rental counter.",
    answer: "Carla compares car rental companies and you pick up the car from one of them. It shows taxes and airport fees in the price, and you can cancel free up to 48 hours before pickup. Some discounts appear only in its app.",
    none: "Carla has not sent us a public code today. Compare the app price with the website price, because some discounts are only in the app.",
    open: "Open the trunk", alt: ["Blue car with the trunk closed on a desert road at sunset", "The same car with the trunk open, packed with suitcases and a cooler"],
    tool: "cancel", toolTitle: "Until when can you cancel free?", toolText: "Type your pickup day and hour. Carla’s limit is 48 hours before.",
    save: [
      ["App-only discounts", "Open the same dates in the Carla app and on the site", "Not every car has one"],
      ["Book early, then check again", "Free cancellation until 48 hours before pickup", "Rebook first, then cancel the old one"],
      ["Pay later", "Pick an offer marked book now, pay later", "Read what is due at the counter"],
    ],
    failTitle: "Check these before you confirm",
    fail: ["The rental company’s name. Your contract at the counter is with that company, not with Carla.", "The deposit. The company holds it on a card in the driver’s name.", "The driver’s age. Younger drivers can pay more.", "Fuel and mileage. Look for full-to-full and unlimited miles."],
    rulesTitle: "Carla at a glance",
    rules: [["What it is", "A comparison site and app, not a rental company."], ["Free cancellation", "Up to 48 hours before pickup, with a full refund."], ["Price", "Taxes, airport surcharges and mandatory fees are shown upfront, according to Carla."], ["Same-day booking", "Yes."], ["Where", "Over 20,000 locations in 153 countries, according to Carla."], ["Help", "By email or in the app, at any hour."]],
    faqs: [
      ["Is Carla Car Rental legit?", "Carla is a working comparison service that sends you to known rental companies. Its site shows a 4.6 out of 5 rating from about 51,600 reviews. Read the rental company’s own reviews too, because that is who gives you the car."],
      ["How does Carla Car Rental work?", "You type the place and dates, Carla lists cars from several rental companies, and you book one. You then pick up the car at that company’s counter."],
      ["Can I cancel a Carla booking?", "Yes. Carla says you get a full refund if you cancel up to 48 hours before pickup."],
      ["What is the difference between Carla and VIP Cars?", "Both compare rental companies and both allow free cancellation 48 hours before pickup on most bookings. Check the same dates on both, because they do not always work with the same companies."],
    ],
    sources: [["Carla", "https://www.rentcarla.com/"]],
  },
  {
    slug: "vip-cars", name: "VIP Cars", match: /vip ?cars/i, papers: FL, checked: DAY, site: "https://www.vipcars.com/",
    h1: "VIP Cars rental deals and coupon codes", title: "VIP Cars Coupon Codes, Rental Deals and Deposit Rules",
    desc: "VIP Cars offers running now, how to filter for a low deposit, the cancellation rule and the documents the counter asks for.",
    answer: "VIP Cars compares rental companies and shows the security deposit before you book. You can filter for cars with a low or zero deposit. Most bookings are refunded in full if you cancel at least 48 hours before pickup.",
    none: "VIP Cars has not sent us a public code today. Its offers page lists deals by country and by state, and they need no code.",
    open: "Open the garage", alt: ["White garage door closed at dusk", "The same garage open, with a red convertible inside"],
    tool: "cancel", toolTitle: "Until when can you cancel free?", toolText: "Type your pickup day and hour. For most VIP Cars bookings the limit is 48 hours before.",
    save: [
      ["Deals by state", "Open the offers page and pick the state", "Florida, Texas, California, Colorado, Georgia, Illinois and New Mexico have their own lists"],
      ["Low or zero deposit", "Use the deposit filter on the results", "It is not available everywhere"],
      ["App deals", "Compare the same dates in the VIP Cars app", "Not every car has one"],
    ],
    failTitle: "What stops you at the counter",
    fail: ["The card. Most companies want a credit card in the main driver’s name.", "The age. The minimum is usually 21, and it changes by company and place.", "A missing document. Check the list on your voucher before you leave home.", "Being late. Tell the company, or it can count you as a no-show."],
    rulesTitle: "VIP Cars at a glance",
    rules: [["What it is", "A comparison site for over 1,000 rental companies, according to VIP Cars."], ["Where in the U.S.", "3,143 pickup places in 1,678 cities, as its site lists them."], ["Cancellation", "Full refund on most bookings, 48 hours before pickup."], ["Later cancellation", "Up to 2 hours before, if you buy Cancellation Protection where it is offered."], ["Deposit", "Shown next to each car, before you book."], ["One-way rentals", "Yes. The fee is in the total price shown."], ["Help", "Day and night, by phone or message."]],
    faqs: [
      ["Does VIP Cars charge a deposit?", "The rental company holds a refundable deposit at pickup. VIP Cars shows the amount next to each car, and you can filter for low or zero deposits where they exist."],
      ["Can I rent a car on VIP Cars with a debit card?", "Sometimes. Most companies ask for a credit card in the main driver’s name, and some take a debit card with conditions. The rental terms of each car say which."],
      ["How old do I have to be?", "Usually 21. Some companies rent to drivers from 18, often with a young driver fee."],
      ["Is there free cancellation on VIP Cars?", "Most bookings get a full refund when you cancel at least 48 hours before pickup. Read the policy of the car you pick."],
    ],
    sources: [["VIP Cars", "https://www.vipcars.com/"], ["VIP Cars offers", "https://www.vipcars.com/offers"]],
  },
  {
    slug: "getyourguide", name: "GetYourGuide", match: /get ?your ?guide/i, papers: FL, checked: DAY, site: "https://www.getyourguide.com/",
    h1: "GetYourGuide promo codes and tour deals", title: "GetYourGuide Promo Codes: How They Work and How to Save",
    desc: "GetYourGuide promo codes: who gets the 10% reward code, where to type it, when it is refused, and the price match that needs no code.",
    answer: "GetYourGuide sends its 10% reward code by email to chosen customers, and each code is personal. Type it on the payment screen before you order. It does not work with “reserve now, pay later”. With no code, use the price match on the same tour.",
    none: "GetYourGuide has not sent us a public code today. Its reward codes are personal, so a code copied from a coupon site will probably not work.",
    open: "Open the trunk", alt: ["Closed leather travel trunk on a terrace above an old town", "The same trunk open, with a map, a camera and a small hot air balloon"],
    tool: "cancel", toolTitle: "Until when can you cancel free?", toolText: "Type the day and hour of your tour. For most tours the limit is 24 hours before.",
    save: [
      ["10% off", "Use the reward code if GetYourGuide emailed you one", "Personal, one booking, before you place the order"],
      ["The price difference back", "Find the same tour cheaper and send the link or a screenshot", "Same tour, date, city, group size and supplier; no member-only prices"],
      ["No money now", "Pick a tour with reserve now, pay later", "The 10% code does not work with it"],
    ],
    failTitle: "Why GetYourGuide refuses a code",
    fail: ["The code was sent to someone else. Reward codes are personal.", "You chose “reserve now, pay later”.", "You already placed the order. A code cannot be added after.", "You are on another website. The code works only on GetYourGuide’s site and app."],
    rulesTitle: "GetYourGuide rules worth knowing",
    rules: [["Where the code goes", "The box “Enter gift code or promo code” on the payment screen."], ["Cancellation", "Full refund if you cancel more than 24 hours before the start, unless the tour says otherwise."], ["Late or no-show", "No refund."], ["Price match", "GetYourGuide pays the difference, as money back or a voucher."], ["Gift cards", "Valid for 3 years from the end of the year you bought them."]],
    faqs: [
      ["Is there a GetYourGuide promo code for new customers?", `We found no public one on ${DAY}. The 10% code we read the rules of goes by email to customers GetYourGuide picks.`],
      ["Where do I enter a GetYourGuide promo code?", "On the payment screen, in the box “Enter gift code or promo code”, before you place the order."],
      ["Does GetYourGuide match prices?", "Yes. If you find the same tour cheaper, with the same date, group size, supplier and services, it pays you the difference. You need to send the link or a screenshot."],
      ["Can I cancel a GetYourGuide tour for free?", "For most tours, yes, until 24 hours before the start. The tour page says if it has another rule."],
    ],
    sources: [["Reward code terms", "https://www.getyourguide.com/c/coupon-crm-terms-conditions"], ["GetYourGuide terms: price match, cancellation, gift cards", "https://www.getyourguide.com/terms_of_business"]],
  },
  {
    slug: "carmel-limo", name: "Carmel Limo", match: /carmel ?limo/i, papers: ["new-york-express"], checked: DAY, site: "https://www.carmellimo.com/",
    h1: "Carmel Limo coupons and airport prices", title: "Carmel Limo Coupon Codes and JFK, LaGuardia, Newark Fares",
    desc: "Carmel Limo offers running now, $36 in app credit, and the starting fares between New York City and JFK, LaGuardia and Newark.",
    answer: "The Carmel app comes with $36 in Car Cash: $6 off each of six trips. Starting fares to the airport are $49 for LaGuardia, $62 for Newark and $64 for JFK. A ride from the airport starts $5 higher, and tolls are extra.",
    none: "Carmel has not sent us a public code today. The $36 in Car Cash in its app needs no code.",
    open: "Open the door", alt: ["Black sedan at a wet New York curb at night, door closed", "The same sedan with the back door open and a suitcase on the curb"],
    tool: "fare", toolTitle: "What does the airport ride start at?", toolText: "Pick the airport and the direction. We take off the $6 of app credit.",
    save: [
      ["$36 in Car Cash", "Download the Carmel app", "$6 off each of 6 trips, not all at once"],
      ["Points for later rides", "Ride with Carmel", "50 points for a $50 ride, 200 for $100; points turn into Car Cash"],
      ["Airline miles", "Choose airline miles or points when you book", "You earn on each dollar you spend"],
      ["$3 to $5 off", "Give a friend’s email when you book", "Ask your friend first"],
    ],
    failTitle: "What is not in the starting price",
    fail: ["Tolls. Carmel says they are extra when the driver takes a toll road.", "Waiting time, when you ask the driver to wait.", "Extra stops, which cost more even if you add them on the way.", "The tip, unless you add it when you book."],
    rulesTitle: "Carmel starting fares",
    rules: [["To LaGuardia (LGA)", "from $49"], ["From LaGuardia", "from $54"], ["To Newark (EWR)", "from $62"], ["From Newark", "from $67"], ["To JFK", "from $64"], ["From JFK", "from $69"], ["In business", "Since 1978, according to Carmel."]],
    faqs: [
      ["How much is Carmel from Manhattan to JFK?", `Carmel listed JFK from $64 on ${DAY}, and from $69 for the ride back. The price depends on your address and the hour, and tolls are extra.`],
      ["How does Carmel Car Cash work?", "Car Cash is credit inside Carmel’s app. A new download comes with $36, used as $6 off each of six trips."],
      ["Are tolls included in the Carmel price?", "Not in the starting fares. Carmel’s site says tolls, if the driver takes a toll road, are not included."],
      ["Which airport ride is cheapest?", "LaGuardia, from $49 to the airport. Newark starts at $62 and JFK at $64."],
    ],
    sources: [["Carmel prices and app offer", "https://www.carmellimo.com/"], ["Carmel terms", "https://www.carmellimo.com/policies/terms.html"]],
  },
];

/**
 * CityPASS. `packs` are what it sells: label, places, adult and child price, and the places that are fixed in it.
 * `places` are name, adult and child: the highest published box office price, as CityPASS lists it. 0 = free.
 */
export type Pack = { label: string; n: number; adult: number; child: number; fixed: string[] };
export type City = { key: string; name: string; state: string; ages: string; days: number; pct: number; fee: number; tax: boolean; packs: Pack[]; places: Array<[string, number, number]>; note: string };
const c = (key: string, name: string, state: string, ages: string, pct: number, packs: string, places: string, note: string, more: Partial<City> = {}): City => ({
  key, name, state, ages, pct, note, days: 9, fee: 0, tax: false, ...more,
  packs: packs.split("; ").map((x) => { const [label, n, ad, ch, fixed] = x.split("|"); return { label, n: +n, adult: +ad, child: +ch, fixed: fixed ? fixed.split(" + ") : [] }; }),
  places: places.split("; ").map((x) => { const [name, ad, ch] = x.split("|"); return [name, +ad, +ch]; }),
});
export const CITIES: City[] = [
  c("tampa", "Tampa Bay", "florida-express", "3 to 11", 56, "5 places|5|149.95|139.95", "Busch Gardens Tampa Bay|158.02|158.02; The Florida Aquarium|50|43; ZooTampa|53.95|43.95; The Tropics Boat Tours|34.23|21.39; Clearwater Marine Aquarium|41.95|32.95; MOSI science museum|20|15; Glazer Children’s Museum|27.95|27.95", "Busch Gardens is often much cheaper on its own site than at the gate, so check it first."),
  c("atlanta", "Atlanta", "georgia-express", "3 to 12", 47, "5 places|5|106|86", "Georgia Aquarium|69.99|69.99; World of Coca-Cola|27.95|23.95; Zoo Atlanta|37.95|30.45; Fernbank Museum of Natural History|30.95|28.95; College Football Hall of Fame|34.89|24.79; National Center for Civil and Human Rights|26|20", "Georgia Aquarium, World of Coca-Cola, the Football Hall of Fame and the civil rights center stand around Centennial Olympic Park, so four of the five fit in one weekend on foot.", { tax: true }),
  c("boston", "Boston", "massachusetts-express", "3 to 11", 45, "4 places|4|84|72", "New England Aquarium|39.95|30.95; Museum of Science|33|28; Boston Harbor City Cruises|46|41; View Boston Observation Deck|34|15; Franklin Park Zoo|27.95|22.35; Harvard Museum of Natural History|20|15; Museum of Fine Arts, Boston|30|14", "The aquarium and the harbor cruises are both on the waterfront, a natural pair for one day. The Harvard museum is across the river in Cambridge."),
  c("chicago", "Chicago", "illinois-express", "3 to 11", 50, "5 places|5|144|114|Shedd Aquarium + Skydeck Chicago", "Shedd Aquarium|60.9|47.15; Skydeck Chicago|69|69; Architecture river tour|56|29; Field Museum|46|35; 360 CHICAGO|59|59; Griffin Museum of Science and Industry|37.95|23.95; Art Institute of Chicago|40|0; Adler Planetarium|40|28", "Shedd Aquarium and Skydeck are always in the pass, and you pick three more. Shedd, the Field Museum and the Adler Planetarium share one lakefront campus. For a child, skip the Art Institute, where the child ticket is free anyway. With less time, CityPASS also sells a 3-attraction C3 ticket, up to 32% off."),
  c("dallas", "Dallas", "texas-express", "3 to 12", 56, "4 places|4|64|46", "Perot Museum of Nature and Science|35|25; Reunion Tower GeO-Deck|28.15|18.4; Dallas Zoo|29|25; George W. Bush Presidential Museum|26|20; Dallas Holocaust and Human Rights Museum|19|12; AT&T Stadium Tours|52.31|46.5", "The stadium tour is the most expensive ticket on the list, so use the pass for it. AT&T Stadium is in Arlington, so plan it for a day with a car."),
  c("houston", "Houston", "texas-express", "3 to 11", 52, "5 places|5|82|72", "Space Center Houston|44.95|39.95; Houston Zoo|42.7|34.2; Downtown Aquarium|18.39|16.22; Houston Museum of Natural Science|25|16; Kemah Boardwalk|32.47|25.97; Children’s Museum Houston|23.95|23.95; Museum of Fine Arts, Houston|24|0", "Space Center Houston and Kemah Boardwalk are both southeast of the city, so visit them on the same trip. The zoo and the natural science museum share Hermann Park."),
  c("san-antonio", "San Antonio", "texas-express", "3 to 11", 38, "4 places|4|67|57", "Go Rio River Cruises|22.19|22.19; San Antonio Zoo|39.99|34.99; Tower of the Americas|21.11|16.24; Alamo Exhibit|15|11; San Antonio Botanical Garden|22|15; Witte Museum|17|11; The DoSeum|18|18; San Antonio Museum of Art|24|0", "The smallest discount in Texas, so count first. Pick the four cheapest places and an adult saves only about $4. The Alamo church itself is free."),
  c("denver", "Denver", "colorado-express", "3 to 11", 44, "3 places|3|54|44; 4 places|4|68|56; 5 places|5|76|64", "Downtown Aquarium|29.99|23.99; Denver Zoo|27|19; Denver Museum of Nature & Science|27.95|20.95; Denver Botanic Gardens|18.25|12; Children’s Museum of Denver|19.75|19.75; Wings Over the Rockies|19.95|12.95; Denver Art Museum|30|0; Colorado history museum|20|0", "The fourth place adds $14 for an adult and the fifth only $8. Children get into the art museum and the history museum free, so use the child’s pass elsewhere. The pass works for 7 days, two fewer than in most cities.", { days: 7 }),
  c("new-york", "New York City", "new-york-express", "6 to 17", 51, "5 places|5|149|129", "Empire State Building|75.12|75.12; American Museum of Natural History|43|35; Top of the Rock|71.86|71.86; 9/11 Memorial & Museum|36|30; Statue of Liberty and Ellis Island|26|26; Circle Line Cruises|55|55; Intrepid Museum|38|38; Guggenheim Museum|30|19; Edge|62.06|55.53; Whitney Museum|30|0", "The observation decks decide it: two of them bought one by one already come close to the price of the pass. Children pay the child price up to age 17 here. Buyers also get access to Broadway discounts. For a short stay, CityPASS sells a 3-attraction C3 ticket.", { fee: 2 }),
  c("philadelphia", "Philadelphia", "pennsylvania-express", "2 to 12", 55, "3 places|3|66|54; 4 places|4|84|66; 5 places|5|98|78", "The Franklin Institute|29|23; Adventure Aquarium|58.63|50.1; Philadelphia Zoo|26|21; Big Bus and trolley tour|54|40; Eastern State Penitentiary|23|19; Battleship New Jersey|35|30; Museum of the American Revolution|27|14; National Constitution Center|24.95|19.95; Barnes Foundation|30|0", "Adventure Aquarium and the battleship are across the river in Camden, New Jersey, so do both in one trip. The aquarium and the bus tour are the two most expensive tickets here, so put them in the pass first."),
  c("seattle", "Seattle", "washington-express", "5 to 12", 47, "5 places|5|139|119|Space Needle + Seattle Aquarium", "Space Needle|76.13|70.88; Seattle Aquarium|49.95|39.95; Chihuly Garden and Glass|45.05|39.75; Argosy harbor cruise|48.29|28.75; Museum of Pop Culture|44.95|33.7; Woodland Park Zoo|37.5|24.75; Pacific Science Center|38.45|28.7", "The Space Needle, with a day and a night visit within 24 hours, and the Seattle Aquarium are always in the pass. You pick three more. Chihuly, the pop culture museum and the science center are all next to the Space Needle. With less time, the 3-attraction C3 ticket is up to 28% off."),
  c("los-angeles", "Los Angeles", "california-express", "5 to 9", 49, "Warner Bros. + 3 places|4|109|96|Warner Bros. Studio Tour; Universal + 3 places|4|148|132|Universal Studios Hollywood; Both + 3 places|5|201|182|Universal Studios Hollywood + Warner Bros. Studio Tour", "Warner Bros. Studio Tour|79|68; Universal Studios Hollywood|154|148; Madame Tussauds Hollywood|29|29; Starline Tours|49|39; Los Angeles Zoo|29|24; SoFi Stadium Tours|56.65|56.65; GRAMMY Museum|22.5|0; Natural History Museum|18|7", "You start from a studio and add three more places. With Universal in it, the pass costs less than Universal’s own highest gate price, so the other three places come on top for nothing. Prices with Universal start at the number shown and change with the date.", { fee: 2 }),
  c("san-diego", "San Diego", "california-express", "3 to 12", 48, "SeaWorld + 3 places|4|169|149|SeaWorld San Diego; LEGOLAND + 3 places|4|186|166|LEGOLAND California; Both + 3 places|5|239|219|SeaWorld San Diego + LEGOLAND California", "SeaWorld San Diego|130.99|130.99; LEGOLAND California|139|139; San Diego Zoo or Safari Park|78|68; USS Midway Museum|41|31; City Cruises|46|33; Birch Aquarium|39.95|34.95; Old Town Trolley Tours|68|35; Maritime Museum|28|15", "The second theme park adds $70 to the SeaWorld package, about half of LEGOLAND’s gate price. The zoo or the Safari Park is the best of the three extra picks.", { fee: 2 }),
  c("san-francisco", "San Francisco", "california-express", "4 to 11", 45, "4 places|4|89.95|69.95", "California Academy of Sciences|55|45; Blue & Gold Fleet bay cruise|39|28; Exploratorium|39.95|29.95; Aquarium of the Bay|28.75|20.75; San Francisco Zoo|31|22; SFMOMA|30|0; Walt Disney Family Museum|30|15; de Young and Legion of Honor|25|0", "The Academy of Sciences and the de Young face each other in Golden Gate Park. For a child, skip SFMOMA and the de Young, where the child ticket is free anyway.", { fee: 2 }),
  c("southern-california", "Southern California", "california-express", "3 to 9", 51, "Universal + 2 places|3|229|224|Universal Studios Hollywood; Disneyland 2 days + 2 places|3|379|359|Disneyland Resort, 2 days; Both + 2 places|4|495|475|Universal Studios Hollywood + Disneyland Resort, 2 days", "Universal Studios Hollywood|194.95|170.95; Disneyland Resort, 2 days|335|315; LEGOLAND California|139|139; SeaWorld San Diego|130.99|130.99; San Diego Zoo|78|68; Safari Park|78|68", "This one is for theme parks. A second Universal day is free within 7 days, except December 26 to 31. Disneyland is two days, one park a day, and its price starts at the number shown.", { days: 14 }),
];
/** The fewest places that already cost more one by one than the pass, taking the most expensive first. */
export function breakEven(x: City, k: Pack = x.packs[0]) {
  const parks = x.packs.flatMap((q) => q.fixed), open = x.places.filter(([n]) => !parks.includes(n)).sort((a, b) => b[1] - a[1]), fixed = x.places.filter(([n]) => k.fixed.includes(n));
  const picks = [...fixed, ...open].slice(0, k.n).sort((a, b) => b[1] - a[1]); let sum = 0;
  for (let i = 0; i < picks.length; i++) { sum += picks[i][1]; if (sum > k.adult + x.fee) return { names: picks.slice(0, i + 1).map((p) => p[0]), sum: Math.round(sum * 100) / 100 }; }
  return null;
}
const and = (x: string[]) => (x.length < 2 ? x.join("") : `${x.slice(0, -1).join(", ")} and ${x[x.length - 1]}`);
const usd = (n: number) => `$${Number.isInteger(n) ? n : n.toFixed(2)}`;
const PASS_RULES: Array<[string, string]> = [["Days it works", "9 in most cities, 7 in Denver and 14 in Southern California, from the first visit."], ["Time to start", "One year from the day you buy."], ["Refund", "CityPASS advertises risk-free refunds for 365 days."], ["Tickets", "On your phone, in the My CityPASS app."], ["Reservations", "Many places need one. Book the hour as soon as you buy."]];

function cityPass(site: string, state: string): Partner | null {
  const nat = site === "florida-express", list = nat ? CITIES : CITIES.filter((x) => x.state === site);
  if (!list.length) return null;
  const names = and(list.map((x) => x.name)), one = list.length === 1, best = [...list].sort((a, b) => b.pct - a.pct)[0], first = list[0];
  const base = { slug: "citypass", name: "CityPASS", match: /city ?pass/i, papers: [site], checked: DAY, site: `https://www.citypass.com/${one ? first.key : ""}`, open: "Open the ticket booth", tool: "pass" as const, alt: ["Closed ticket booth on a city square in the evening", "The same booth open and lit, with golden tickets on the counter"] as [string, string], none: "CityPASS has not sent us a public code today. The discount is already in the price of the pass." };
  if (nat) return {
    ...base, h1: "CityPASS discounts, city by city", title: "CityPASS Coupon Codes and Prices in 15 U.S. Cities",
    desc: "CityPASS prices for 15 U.S. cities side by side, how much each one saves, what a family pays and whether a coupon code exists.",
    answer: "CityPASS rarely needs a coupon code, because the discount is in the price: up to 56% in Tampa Bay and Dallas, 55% in Philadelphia and 51% in New York. In most cities two or three of the expensive places already cost more than the pass.",
    toolTitle: "Pass or single tickets?", toolText: "Pick a city and tick only the places you would really visit. We add up the single tickets and tell you which way is cheaper.",
    save: [["Up to 56% off", "Tampa Bay and Dallas have the biggest discount", "Counted for the most expensive places on the list"], ["The child price", "Check the age: up to 17 in New York, only up to 9 in Los Angeles", "An older child pays as an adult"], ["The smaller C3 ticket", "Three places instead of five, in some cities", "The discount is smaller too"]],
    failTitle: "When CityPASS is not worth it",
    fail: ["You want only the cheaper places. Buy those on their own sites.", "One of them is free or cheap on the day you go.", "You have one day. Five places in a day is a race.", "You qualify for a resident, student or military price at the place itself."],
    rulesTitle: "CityPASS rules", rules: PASS_RULES,
    faqs: [
      ["Is there a CityPASS promo code?", "When CityPASS sends one to its partners, it shows at the top of this page. Most of the time the only discount is the price of the pass itself."],
      ["Which CityPASS saves the most?", "By percentage, Tampa Bay and Dallas, both up to 56%. In dollars, Tampa Bay: up to $188.20 for an adult."],
      ["What is the cheapest CityPASS?", "Denver, from $54 for three places. Dallas is $64 for four, which is $16 a place."],
      ["Can I get a refund on CityPASS?", "CityPASS advertises risk-free refunds for 365 days. Read its refund policy before you buy."],
      ["Is Orlando in the table?", "No. In Orlando, CityPASS sells separate theme park tickets, not one pass. Our Orlando guide lists them."],
    ],
    sources: CITIES.map((x) => [`${x.name} CityPASS`, `https://www.citypass.com/${x.key}`]),
  };
  const lo = (x: City) => x.packs[0], price = (x: City) => `${usd(lo(x).adult)} for an adult${x.packs.length > 1 ? ` (${lo(x).label})` : ""}`, all = (n: number) => (n === 3 ? "all three" : n === 4 ? "all four" : "all five");
  const pays = (x: City) => { const e = breakEven(x); return e ? (e.names.length === 1 ? `It pays from one place: ${e.names[0]} alone is ${usd(e.sum)} at the highest gate price.` : `It pays from ${e.names.length} places if you pick the expensive ones: ${and(e.names)} cost ${usd(e.sum)} one by one.`) : ""; };
  return {
    ...base, h1: `CityPASS discounts in ${names.length < 34 ? names : state}`, title: one ? `${first.name} CityPASS Discount, Price and Coupon Codes` : `${state} CityPASS Discounts: ${list.length} Cities Compared`,
    desc: `${one ? `${first.name} CityPASS` : `CityPASS in ${list.length > 3 ? `${list.length} ${state} areas` : names}`}: prices, what each place costs alone and when the pass pays off.`,
    answer: one ? `${first.name} CityPASS costs ${price(first)} and ${usd(lo(first).child)} for a child ${first.ages}. ${pays(first)} The discount is already in the price, so most visitors do not need a code.`
      : `${state} has ${list.length} CityPASS tickets. The biggest discount is in ${best.name}, up to ${best.pct}%, at ${price(best)}. The discount is already in the price, so most visitors do not need a code.`,
    toolTitle: "Pass or single tickets?", toolText: "Tick only the places you would really visit. We add up the single tickets and tell you which way is cheaper.",
    save: list.flatMap((x) => x.packs.map((k) => [`${x.packs.length > 1 ? "" : `Up to ${x.pct}% off`}${x.packs.length > 1 ? k.label : ""}`, `${x.name}: ${usd(k.adult)} adult, ${usd(k.child)} child`, `${usd(Math.round((k.adult / k.n) * 100) / 100)} a place for an adult who visits ${all(k.n)}`] as [string, string, string])),
    failTitle: `When to skip CityPASS in ${one ? first.name : state}`,
    fail: [`You would see only the cheap places. ${pays(first).replace("It pays", `${first.name} CityPASS pays`)}`, `You cannot fit the visits into ${first.days} days.`, `Someone in the group lives in ${state} or serves in the military. Ask each place about its own discount first.`],
    rulesTitle: "Rules before you buy",
    rules: [["Days it works", `${new Set(list.map((x) => x.days)).size === 1 ? `${first.days} days` : list.map((x) => `${x.name}: ${x.days}`).join("; ")}, counted from the first visit.`], ["Child price", list.map((x) => `${one ? "Ages" : `${x.name}:`} ${x.ages}`).join("; ") + "."], ...(list.some((x) => x.fee) ? [["Processing fee", `$2 a ticket in ${and(list.filter((x) => x.fee).map((x) => x.name))}.`] as [string, string]] : []), ...(first.tax ? [["Tax", "Added at checkout."] as [string, string]] : []), ["Refund", "CityPASS advertises risk-free refunds for 365 days."], ["Time to start", "One year from the day you buy."]],
    faqs: list.flatMap((x): Array<[string, string]> => [
      [`How much is ${x.name} CityPASS?`, `${x.packs.map((k) => `${x.packs.length > 1 ? `${k.label}: ` : ""}${usd(k.adult)} for an adult and ${usd(k.child)} for a child`).join("; ")}. The child price is for ages ${x.ages}. We read these prices on ${DAY}.${x.fee ? " A $2 processing fee is added to each ticket." : ""}${x.tax ? " Tax is added." : ""}`],
      [`Is ${x.name} CityPASS worth it?`, `${pays(x)} If you want only the cheaper places, buy single tickets.`],
    ]).slice(0, 8),
    sources: list.map((x) => [`${x.name} CityPASS`, `https://www.citypass.com/${x.key}`]),
  };
}

export const partnersOf = (site: string, state: string): Partner[] => {
  const pass = cityPass(site, state);
  return [...(pass ? [pass] : []), ...PARTNERS.filter((p) => p.papers.includes(site))];
};
export const citiesOf = (site: string) => (site === "florida-express" ? CITIES : CITIES.filter((x) => x.state === site));
