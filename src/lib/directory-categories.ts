/**
 * Business directory categories, written the way people search ("plumbers in
 * Billings", "pizza in Austin"). Each maps to the OpenStreetMap tags it is
 * imported from and to the schema.org LocalBusiness type search engines use.
 * Client-safe (no database imports).
 */
export type DirCategory = {
  slug: string;          // URL: /directory/{city}/{slug}
  name: string;          // "Plumbers"
  one: string;           // "plumber" (singular, for copy)
  group: "Food & Drink" | "Home Services" | "Health" | "Auto" | "Beauty & Fitness" | "Professional Services" | "Shopping" | "Travel & Fun" | "Pets";
  schema: string;        // schema.org type
  osm: string[];         // OSM tag filters, key=value
  icon: string;
};

export const DIR_CATEGORIES: DirCategory[] = [
  // Food & Drink
  { slug: "restaurants", name: "Restaurants", one: "restaurant", group: "Food & Drink", schema: "Restaurant", osm: ["amenity=restaurant"], icon: "🍽️" },
  { slug: "pizza", name: "Pizza Places", one: "pizza place", group: "Food & Drink", schema: "Restaurant", osm: ["cuisine=pizza"], icon: "🍕" },
  { slug: "mexican-restaurants", name: "Mexican Restaurants", one: "Mexican restaurant", group: "Food & Drink", schema: "Restaurant", osm: ["cuisine=mexican"], icon: "🌮" },
  { slug: "bbq", name: "BBQ Restaurants", one: "BBQ restaurant", group: "Food & Drink", schema: "Restaurant", osm: ["cuisine=barbecue", "cuisine=bbq"], icon: "🍖" },
  { slug: "coffee-shops", name: "Coffee Shops", one: "coffee shop", group: "Food & Drink", schema: "CafeOrCoffeeShop", osm: ["amenity=cafe"], icon: "☕" },
  { slug: "bakeries", name: "Bakeries", one: "bakery", group: "Food & Drink", schema: "Bakery", osm: ["shop=bakery"], icon: "🥐" },
  { slug: "bars", name: "Bars & Pubs", one: "bar", group: "Food & Drink", schema: "BarOrPub", osm: ["amenity=bar", "amenity=pub"], icon: "🍺" },
  { slug: "breweries", name: "Breweries", one: "brewery", group: "Food & Drink", schema: "Brewery", osm: ["craft=brewery", "microbrewery=yes"], icon: "🍻" },
  { slug: "fast-food", name: "Fast Food", one: "fast food restaurant", group: "Food & Drink", schema: "FastFoodRestaurant", osm: ["amenity=fast_food"], icon: "🍔" },
  { slug: "ice-cream", name: "Ice Cream Shops", one: "ice cream shop", group: "Food & Drink", schema: "IceCreamShop", osm: ["amenity=ice_cream"], icon: "🍦" },
  // Home Services
  { slug: "plumbers", name: "Plumbers", one: "plumber", group: "Home Services", schema: "Plumber", osm: ["craft=plumber"], icon: "🔧" },
  { slug: "electricians", name: "Electricians", one: "electrician", group: "Home Services", schema: "Electrician", osm: ["craft=electrician"], icon: "💡" },
  { slug: "hvac", name: "HVAC & Heating", one: "HVAC company", group: "Home Services", schema: "HVACBusiness", osm: ["craft=hvac", "craft=heating_engineer"], icon: "❄️" },
  { slug: "roofers", name: "Roofers", one: "roofer", group: "Home Services", schema: "RoofingContractor", osm: ["craft=roofer"], icon: "🏠" },
  { slug: "gutter-services", name: "Gutter Services", one: "gutter company", group: "Home Services", schema: "HomeAndConstructionBusiness", osm: [], icon: "🌧️" },
  { slug: "contractors", name: "General Contractors", one: "contractor", group: "Home Services", schema: "GeneralContractor", osm: ["office=construction_company", "craft=builder"], icon: "🏗️" },
  { slug: "handyman", name: "Handyman Services", one: "handyman service", group: "Home Services", schema: "HomeAndConstructionBusiness", osm: [], icon: "🔨" },
  { slug: "home-inspectors", name: "Home Inspectors", one: "home inspector", group: "Home Services", schema: "ProfessionalService", osm: ["office=home_inspector"], icon: "🔍" },
  { slug: "landscapers", name: "Landscaping", one: "landscaper", group: "Home Services", schema: "HomeAndConstructionBusiness", osm: ["craft=gardener"], icon: "🌳" },
  { slug: "locksmiths", name: "Locksmiths", one: "locksmith", group: "Home Services", schema: "Locksmith", osm: ["shop=locksmith", "craft=locksmith"], icon: "🔑" },
  { slug: "pest-control", name: "Pest Control", one: "pest control company", group: "Home Services", schema: "HomeAndConstructionBusiness", osm: ["craft=pest_control", "shop=pest_control"], icon: "🐜" },
  { slug: "cleaning-services", name: "Cleaning Services", one: "cleaning service", group: "Home Services", schema: "HomeAndConstructionBusiness", osm: ["craft=cleaning", "shop=cleaning"], icon: "🧽" },
  { slug: "painters", name: "Painters", one: "painter", group: "Home Services", schema: "HousePainter", osm: ["craft=painter"], icon: "🎨" },
  { slug: "movers", name: "Movers", one: "moving company", group: "Home Services", schema: "MovingCompany", osm: ["office=moving_company", "shop=moving"], icon: "📦" },
  { slug: "junk-removal", name: "Junk Removal", one: "junk removal company", group: "Home Services", schema: "HomeAndConstructionBusiness", osm: [], icon: "🚛" },
  { slug: "self-storage", name: "Self Storage", one: "storage facility", group: "Home Services", schema: "SelfStorage", osm: ["shop=storage_rental", "amenity=storage_rental"], icon: "🔐" },
  { slug: "metal-buildings", name: "Metal Buildings & Sheds", one: "metal building dealer", group: "Home Services", schema: "HomeAndConstructionBusiness", osm: ["shop=sheds", "shop=garden_buildings"], icon: "🏚️" },
  { slug: "solar-installers", name: "Solar Installers", one: "solar installer", group: "Home Services", schema: "HomeAndConstructionBusiness", osm: ["craft=photovoltaic", "shop=solar"], icon: "☀️" },
  { slug: "fence-companies", name: "Fence Companies", one: "fence company", group: "Home Services", schema: "HomeAndConstructionBusiness", osm: ["craft=fence_maker"], icon: "🚧" },
  { slug: "pool-services", name: "Pools & Spas", one: "pool company", group: "Home Services", schema: "HomeAndConstructionBusiness", osm: ["shop=swimming_pool", "craft=swimming_pool_builder"], icon: "🏊" },
  { slug: "appliance-repair", name: "Appliance Repair", one: "appliance repair company", group: "Home Services", schema: "HomeAndConstructionBusiness", osm: ["craft=appliance_repair", "shop=appliance_repair"], icon: "🧺" },
  { slug: "garage-doors", name: "Garage Doors", one: "garage door company", group: "Home Services", schema: "HomeAndConstructionBusiness", osm: ["shop=garage_door", "craft=garage_door"], icon: "🚪" },
  { slug: "flooring-stores", name: "Flooring", one: "flooring company", group: "Home Services", schema: "HomeAndConstructionBusiness", osm: ["shop=flooring", "craft=floorer"], icon: "🪵" },
  { slug: "tree-services", name: "Tree Services", one: "tree service", group: "Home Services", schema: "HomeAndConstructionBusiness", osm: ["craft=arborist"], icon: "🪓" },
  { slug: "glass-windows", name: "Windows & Glass", one: "window and glass company", group: "Home Services", schema: "HomeAndConstructionBusiness", osm: ["craft=glaziery", "shop=glaziery", "shop=window_blind"], icon: "🪟" },
  { slug: "hardware-stores", name: "Hardware Stores", one: "hardware store", group: "Home Services", schema: "HardwareStore", osm: ["shop=hardware", "shop=doityourself"], icon: "🔨" },
  // Health
  { slug: "dentists", name: "Dentists", one: "dentist", group: "Health", schema: "Dentist", osm: ["amenity=dentist", "healthcare=dentist"], icon: "🦷" },
  { slug: "doctors", name: "Doctors & Clinics", one: "doctor", group: "Health", schema: "MedicalClinic", osm: ["amenity=doctors", "amenity=clinic"], icon: "🩺" },
  { slug: "chiropractors", name: "Chiropractors", one: "chiropractor", group: "Health", schema: "MedicalBusiness", osm: ["healthcare=chiropractor"], icon: "🦴" },
  { slug: "optometrists", name: "Eye Doctors & Optometrists", one: "eye doctor", group: "Health", schema: "Optician", osm: ["shop=optician", "healthcare=optometrist"], icon: "👓" },
  { slug: "physical-therapy", name: "Physical Therapy", one: "physical therapist", group: "Health", schema: "MedicalBusiness", osm: ["healthcare=physiotherapist"], icon: "💪" },
  { slug: "pharmacies", name: "Pharmacies", one: "pharmacy", group: "Health", schema: "Pharmacy", osm: ["amenity=pharmacy", "healthcare=pharmacy"], icon: "💊" },
  { slug: "urgent-care", name: "Urgent Care & Clinics", one: "clinic", group: "Health", schema: "MedicalClinic", osm: ["healthcare=clinic", "healthcare=centre"], icon: "🏥" },
  { slug: "therapists", name: "Counselors & Therapists", one: "counselor", group: "Health", schema: "MedicalBusiness", osm: ["healthcare=psychotherapist", "healthcare=counselling"], icon: "🧠" },
  { slug: "massage", name: "Massage", one: "massage therapist", group: "Health", schema: "HealthAndBeautyBusiness", osm: ["shop=massage", "healthcare=massage"], icon: "💆" },
  // Auto
  { slug: "auto-repair", name: "Auto Repair Shops", one: "auto repair shop", group: "Auto", schema: "AutoRepair", osm: ["shop=car_repair"], icon: "🚗" },
  { slug: "car-dealers", name: "Car Dealers", one: "car dealer", group: "Auto", schema: "AutoDealer", osm: ["shop=car"], icon: "🚙" },
  { slug: "tire-shops", name: "Tire Shops", one: "tire shop", group: "Auto", schema: "TireShop", osm: ["shop=tyres"], icon: "🛞" },
  { slug: "car-washes", name: "Car Washes", one: "car wash", group: "Auto", schema: "AutoWash", osm: ["amenity=car_wash"], icon: "🧽" },
  { slug: "auto-body", name: "Auto Body Shops", one: "body shop", group: "Auto", schema: "AutoBodyShop", osm: ["craft=car_painter", "shop=car_repair_body"], icon: "🚗" },
  { slug: "auto-detailing", name: "Auto Detailing, Tint & Wraps", one: "auto detailing and tint shop", group: "Auto", schema: "AutomotiveBusiness", osm: [], icon: "✨" },
  { slug: "towing", name: "Towing", one: "towing company", group: "Auto", schema: "AutomotiveBusiness", osm: ["service=towing", "office=towing"], icon: "🛻" },
  { slug: "car-rental", name: "Car Rental", one: "car rental", group: "Auto", schema: "AutoRental", osm: ["amenity=car_rental"], icon: "🔑" },
  { slug: "bike-shops", name: "Bike & E-Scooter Shops", one: "bike shop", group: "Auto", schema: "BicycleStore", osm: ["shop=bicycle"], icon: "🚲" },
  // Beauty & Fitness
  { slug: "hair-salons", name: "Hair Salons", one: "hair salon", group: "Beauty & Fitness", schema: "HairSalon", osm: ["shop=hairdresser"], icon: "💇" },
  { slug: "barbers", name: "Barbershops", one: "barbershop", group: "Beauty & Fitness", schema: "HairSalon", osm: ["hairdresser=barber", "shop=barber"], icon: "💈" },
  { slug: "nail-salons", name: "Nail Salons", one: "nail salon", group: "Beauty & Fitness", schema: "NailSalon", osm: ["beauty=nails"], icon: "💅" },
  { slug: "beauty-spas", name: "Beauty & Day Spas", one: "spa", group: "Beauty & Fitness", schema: "DaySpa", osm: ["shop=beauty", "leisure=spa"], icon: "🧖" },
  { slug: "gyms", name: "Gyms & Fitness Centers", one: "gym", group: "Beauty & Fitness", schema: "ExerciseGym", osm: ["leisure=fitness_centre"], icon: "🏋️" },
  { slug: "tattoo", name: "Tattoo Shops", one: "tattoo shop", group: "Beauty & Fitness", schema: "TattooParlor", osm: ["shop=tattoo"], icon: "🖋️" },
  { slug: "yoga", name: "Yoga & Pilates", one: "yoga studio", group: "Beauty & Fitness", schema: "SportsActivityLocation", osm: ["sport=yoga", "sport=pilates"], icon: "🧘" },
  { slug: "martial-arts", name: "Martial Arts", one: "martial arts school", group: "Beauty & Fitness", schema: "SportsActivityLocation", osm: ["sport=martial_arts", "sport=karate", "sport=taekwondo"], icon: "🥋" },
  // Professional Services
  { slug: "lawyers", name: "Lawyers & Attorneys", one: "lawyer", group: "Professional Services", schema: "LegalService", osm: ["office=lawyer"], icon: "⚖️" },
  { slug: "accountants", name: "Accountants & Tax Preparers", one: "accountant", group: "Professional Services", schema: "AccountingService", osm: ["office=accountant", "office=tax_advisor"], icon: "🧾" },
  { slug: "real-estate-agents", name: "Real Estate Agents", one: "real estate agent", group: "Professional Services", schema: "RealEstateAgent", osm: ["office=estate_agent"], icon: "🏡" },
  { slug: "insurance-agents", name: "Insurance Agents", one: "insurance agent", group: "Professional Services", schema: "InsuranceAgency", osm: ["office=insurance"], icon: "🛡️" },
  { slug: "bail-bonds", name: "Bail Bonds", one: "bail bond agency", group: "Professional Services", schema: "ProfessionalService", osm: [], icon: "🔑" },
  { slug: "funeral-homes", name: "Funeral Homes", one: "funeral home", group: "Professional Services", schema: "FuneralHome", osm: ["shop=funeral_directors", "amenity=funeral_hall"], icon: "🕊️" },
  { slug: "financial-advisors", name: "Financial Advisors", one: "financial advisor", group: "Professional Services", schema: "FinancialService", osm: ["office=financial_advisor", "office=financial"], icon: "📈" },
  { slug: "marketing-agencies", name: "Marketing & Web Agencies", one: "agency", group: "Professional Services", schema: "ProfessionalService", osm: ["office=advertising_agency"], icon: "📣" },
  { slug: "photographers", name: "Photographers", one: "photographer", group: "Professional Services", schema: "ProfessionalService", osm: ["craft=photographer", "shop=photo"], icon: "📷" },
  { slug: "child-care", name: "Child Care", one: "child care center", group: "Professional Services", schema: "ChildCare", osm: ["amenity=childcare", "amenity=kindergarten"], icon: "🧸" },
  { slug: "dry-cleaners", name: "Dry Cleaners & Laundromats", one: "dry cleaner", group: "Professional Services", schema: "DryCleaningOrLaundry", osm: ["shop=dry_cleaning", "shop=laundry"], icon: "👔" },
  { slug: "it-services", name: "IT Services & Networking", one: "IT company", group: "Professional Services", schema: "ProfessionalService", osm: ["office=it", "office=telecommunication"], icon: "💻" },
  { slug: "phone-repair", name: "Phone & Computer Repair", one: "repair shop", group: "Professional Services", schema: "ElectronicsStore", osm: ["craft=electronics_repair", "shop=mobile_phone", "shop=computer"], icon: "📱" },
  { slug: "banks", name: "Banks & Credit Unions", one: "bank", group: "Professional Services", schema: "BankOrCreditUnion", osm: ["amenity=bank"], icon: "🏦" },
  // Shopping
  { slug: "florists", name: "Florists", one: "florist", group: "Shopping", schema: "Florist", osm: ["shop=florist"], icon: "💐" },
  { slug: "auctions-estate-sales", name: "Auctions & Estate Sales", one: "auction company", group: "Shopping", schema: "Store", osm: ["shop=auction", "amenity=auction"], icon: "🔨" },
  { slug: "gun-shops", name: "Gun Shops", one: "gun shop", group: "Shopping", schema: "Store", osm: ["shop=weapons"], icon: "🎯" },
  { slug: "printing-signs", name: "Printing & Signs", one: "print and sign shop", group: "Shopping", schema: "Store", osm: ["shop=copyshop", "craft=signmaker", "shop=printing"], icon: "🖨️" },
  { slug: "cpr-first-aid-training", name: "CPR & First Aid Training", one: "CPR and first aid training provider", group: "Professional Services", schema: "EducationalOrganization", osm: ["training=first_aid", "training=cpr"], icon: "❤️" },
  { slug: "process-servers", name: "Process Servers & Legal Support", one: "process server", group: "Professional Services", schema: "ProfessionalService", osm: [], icon: "📄" },
  { slug: "notaries", name: "Notaries & Signing Services", one: "notary", group: "Professional Services", schema: "Notary", osm: ["office=notary"], icon: "🖋️" },
  { slug: "driving-schools", name: "Driving Schools", one: "driving school", group: "Professional Services", schema: "EducationalOrganization", osm: ["amenity=driving_school"], icon: "🚗" },
  { slug: "furniture-stores", name: "Furniture Stores", one: "furniture store", group: "Shopping", schema: "FurnitureStore", osm: ["shop=furniture"], icon: "🛋️" },
  { slug: "beauty-supply", name: "Beauty Supply & Wigs", one: "beauty supply store", group: "Shopping", schema: "Store", osm: [], icon: "💇" },
  { slug: "clothing-stores", name: "Clothing Stores", one: "clothing store", group: "Shopping", schema: "ClothingStore", osm: ["shop=clothes"], icon: "👗" },
  { slug: "jewelers", name: "Jewelers", one: "jeweler", group: "Shopping", schema: "JewelryStore", osm: ["shop=jewelry"], icon: "💍" },
  { slug: "bookstores", name: "Bookstores", one: "bookstore", group: "Shopping", schema: "BookStore", osm: ["shop=books"], icon: "📚" },
  { slug: "grocery-stores", name: "Grocery Stores", one: "grocery store", group: "Shopping", schema: "GroceryStore", osm: ["shop=supermarket", "shop=greengrocer"], icon: "🛒" },
  // Travel & Fun
  { slug: "hotels", name: "Hotels & Motels", one: "hotel", group: "Travel & Fun", schema: "Hotel", osm: ["tourism=hotel", "tourism=motel"], icon: "🏨" },
  { slug: "travel-transportation", name: "Travel & Transportation", one: "travel or transportation company", group: "Travel & Fun", schema: "TravelAgency", osm: ["shop=travel_agency", "office=travel_agent"], icon: "✈️" },
  { slug: "bed-and-breakfasts", name: "Bed & Breakfasts", one: "B&B", group: "Travel & Fun", schema: "BedAndBreakfast", osm: ["tourism=guest_house"], icon: "🛏️" },
  { slug: "event-venues", name: "Event Venues", one: "event venue", group: "Travel & Fun", schema: "EventVenue", osm: ["amenity=events_venue"], icon: "🎉" },
  { slug: "party-rentals", name: "Event & Party Rentals", one: "event and party rental company", group: "Travel & Fun", schema: "LocalBusiness", osm: ["shop=party", "shop=rental"], icon: "🎪" },
  // Pets
  { slug: "veterinarians", name: "Veterinarians", one: "veterinarian", group: "Pets", schema: "VeterinaryCare", osm: ["amenity=veterinary"], icon: "🐾" },
  { slug: "pet-stores", name: "Pet Stores & Groomers", one: "pet store", group: "Pets", schema: "PetStore", osm: ["shop=pet", "shop=pet_grooming"], icon: "🐶" },
];

export const DIR_GROUPS = Array.from(new Set(DIR_CATEGORIES.map((c) => c.group)));
export const catBySlug = (s: string) => DIR_CATEGORIES.find((c) => c.slug === s) || null;

/** Never imported or listed: adult, cannabis, vape, weapons, gambling (the paper's ad rules). */
export const DIR_EXCLUDE = ["shop=erotic", "shop=cannabis", "shop=e-cigarette", "shop=tobacco", "shop=weapons", "amenity=casino", "amenity=gambling", "shop=adult", "amenity=stripclub", "amenity=brothel"];

/** Pick the most specific category for an OSM element's tags (cuisine and barber beat the generic ones). */
export function categorize(tags: Record<string, string>): DirCategory | null {
  for (const x of DIR_EXCLUDE) { const [k, v] = x.split("="); if (tags[k] === v) return null; }
  const cuisines = (tags.cuisine || "").split(";").map((s) => s.trim());
  const hit = (f: string) => { const [k, v] = f.split("="); return k === "cuisine" ? cuisines.includes(v) : tags[k] === v; };
  const specificFirst = [...DIR_CATEGORIES].sort((a, b) => Number(b.osm.some((o) => o.startsWith("cuisine=") || o.startsWith("hairdresser=") || o.startsWith("beauty=") || o.startsWith("microbrewery="))) - Number(a.osm.some((o) => o.startsWith("cuisine=") || o.startsWith("hairdresser=") || o.startsWith("beauty=") || o.startsWith("microbrewery="))));
  for (const c of specificFirst) if (c.osm.some(hit)) {
    // a pizza/mexican/bbq cuisine tag only counts on a food place
    if (c.osm.every((o) => o.startsWith("cuisine=")) && !/restaurant|fast_food|cafe/.test(tags.amenity || "")) continue;
    return c;
  }
  return null;
}
