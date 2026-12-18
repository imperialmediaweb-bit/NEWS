import { DIR_CATEGORIES } from "@/lib/directory-categories";

/** Theme hubs of the directory (/directory/topic/{slug}): one per category group. */
export const TOPICS: Array<{ slug: string; group: string; title: string; who: string; blurb: string }> = [
  { slug: "health", group: "Health", title: "Health & Medical", who: "doctors, dentists, clinics and therapists", blurb: "Doctors, dentists, urgent care, pharmacies, eye doctors, chiropractors, physical therapy and counseling" },
  { slug: "home-services", group: "Home Services", title: "Home Services", who: "contractors and home pros", blurb: "Plumbers, electricians, roofers, HVAC, cleaners, landscapers and every home pro" },
  { slug: "beauty-fitness", group: "Beauty & Fitness", title: "Beauty & Fitness", who: "salons, spas and gyms", blurb: "Hair and nail salons, barbers, spas, gyms and fitness studios" },
  { slug: "auto", group: "Auto", title: "Auto", who: "auto shops and dealers", blurb: "Auto repair, body shops, tires, dealers, car washes and towing" },
  { slug: "food-drink", group: "Food & Drink", title: "Food & Drink", who: "restaurants, cafes and bakeries", blurb: "Restaurants, cafes, bakeries, bars, food trucks and caterers" },
  { slug: "professional-services", group: "Professional Services", title: "Professional Services", who: "lawyers, accountants and agents", blurb: "Lawyers, accountants, insurance, real estate, notaries and more" },
  { slug: "shopping", group: "Shopping", title: "Shopping", who: "local shops", blurb: "Local stores, boutiques, florists, hardware and gift shops" },
  { slug: "pets", group: "Pets", title: "Pets", who: "vets, groomers and pet shops", blurb: "Veterinarians, groomers, boarding and pet supplies" },
  { slug: "travel-fun", group: "Travel & Fun", title: "Travel & Fun", who: "hotels and things to do", blurb: "Hotels, attractions, event venues and things to do" },
];
export const topicBySlug = (s: string) => TOPICS.find((t) => t.slug === s);
export const topicOfGroup = (g: string) => TOPICS.find((t) => t.group === g);
export const topicCats = (group: string) => DIR_CATEGORIES.filter((c) => c.group === group).map((c) => c.slug);
