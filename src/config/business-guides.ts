/**
 * State guides to the business license. Every figure and rule here was read on the
 * official page linked beside it, on the date in `checked`. A state without an entry has no page.
 */
export type Setup = "self" | "llc" | "corp";
export type When = { setup?: Setup[]; sells?: boolean; staff?: number; tradeName?: boolean; licensed?: boolean; home?: boolean };
export type Step = { id: string; name: string; why: string; cost?: number; costNote?: string; when?: When; link: string; linkName: string; yearly?: boolean };
/** A local tax that can be worked out: flat fee + base + a rate per $1,000 of yearly sales over `free` + a fee for each worker after `freeStaff`. */
export type Place = { id: string; name: string; fee: number; base?: number; free?: number; rate: [number, number]; perStaff?: number; freeStaff?: number; note: string; link: string };
export type Office = { name: string; phone?: string; note?: string; link?: string };
export type BusinessGuide = {
  checked: string; title: string; description: string; h1: string; answer: string;
  licenseName: string; steps: Step[]; places: Place[]; offices: Office[]; officesSource: string;
  compare: { head: string[]; rows: string[][] }; dates: string[][]; mistakes: Array<[string, string]>;
  faqs: Array<[string, string]>; sources: Array<[string, string]>;
};

const SOS = "https://sos.ga.gov/how-to-guide/how-guide-register-domestic-entity";
const DOR = "https://dor.georgia.gov/taxes/register-new-business-georgia";

export const BUSINESS_GUIDES: Record<string, BusinessGuide> = {
  GA: {
    checked: "December 31, 2026",
    title: "Georgia Business License 2027: Cost, Steps, Who Issues It",
    description: "Georgia has no single state business license: your city or county issues it. See your own steps, the total cost, office phone numbers and the 2027 deadlines.",
    h1: "Georgia business license: cost, steps and offices",
    answer: "Georgia does not issue one general state business license. You get it from the city where your business is located, or from the county if you are outside city limits. It is called an occupational tax certificate. An LLC also pays the state $110 to form and $60 a year. If you work under your own legal name, there is no state formation fee.",
    licenseName: "occupational tax certificate",
    steps: [
      { id: "form-llc", name: "Form the LLC with the Secretary of State", why: "Online filings take about 7 business days. You need a registered agent with a street address in Georgia. Two-day service costs $120 more, same-day service $275 more.", cost: 110, when: { setup: ["llc"] }, link: SOS, linkName: "Secretary of State" },
      { id: "form-corp", name: "Form the corporation with the Secretary of State", why: "Online filings take about 7 business days. Have the number of shares and a Georgia registered agent ready.", cost: 110, when: { setup: ["corp"] }, link: SOS, linkName: "Secretary of State" },
      { id: "notice", name: "Publish the notice of incorporation", why: "Corporations must publish a notice in the newspaper that carries the county's legal ads. Send it with the $40 fee by the next business day after you file. LLCs do not have this step.", cost: 40, when: { setup: ["corp"] }, link: "https://sos.ga.gov/sites/default/files/forms/Filing%20Procedure%20-%20Corporation.pdf", linkName: "State filing procedure" },
      { id: "first-ar", name: "File the corporation's first annual registration", why: "It is due within 90 days of incorporation. If you form between October 2 and December 31, file it between January 1 and April 1 instead.", cost: 60, when: { setup: ["corp"] }, link: SOS, linkName: "Secretary of State" },
      { id: "dba", name: "Register the trade name (DBA) in your county", why: "File with the Clerk of the Superior Court, then publish the notice in the local legal newspaper once a week for two weeks. It does not need to be renewed.", costNote: "Fee set by each county", when: { tradeName: true }, link: "https://georgia.gov/file-dba-doing-business", linkName: "Georgia.gov" },
      { id: "ein", name: "Get a federal tax number (EIN)", why: "The IRS gives it free, online, in minutes. Form the LLC or corporation first. Any website that charges for an EIN is selling you something free.", cost: 0, when: { setup: ["llc", "corp"] }, link: "https://www.irs.gov/businesses/small-businesses-self-employed/get-an-employer-identification-number", linkName: "IRS" },
      { id: "ein-self", name: "Get a federal tax number (EIN) before you hire", why: "You need one to hire people. The IRS gives it free, online, in minutes.", cost: 0, when: { setup: ["self"], staff: 1 }, link: "https://www.irs.gov/businesses/small-businesses-self-employed/get-an-employer-identification-number", linkName: "IRS" },
      { id: "sales", name: "Register for sales tax", why: "Use the Georgia Tax Center. The account number usually arrives by email within 15 minutes, and the registration does not expire. The state rate is 4%, and local taxes are added on top.", cost: 0, when: { sells: true }, link: "https://dor.georgia.gov/how-register-sales-and-use-tax-account", linkName: "Department of Revenue" },
      { id: "state-license", name: "Get your state professional license first", why: "Barbers, cosmetologists, electricians, plumbers, general contractors and many others need one. Cities ask for a copy before they give you the local license.", costNote: "Fee set by each board", when: { licensed: true }, link: "https://sos.ga.gov/licensing", linkName: "State licensing boards" },
      { id: "home", name: "Ask about the home business rules", why: "The city or county checks that your address allows it. Gwinnett asks for a driver's license with the same address and a signed home business agreement. Augusta asks for a special use permit.", costNote: "Depends on the city", when: { home: true }, link: "https://www.gwinnettcounty.gov/government/departments/planning-development/services/business-license", linkName: "Gwinnett County example" },
      { id: "co", name: "Get a certificate of occupancy for your location", why: "You need it for a store, office or shop before the local license. In Gwinnett a typical one costs $180. Ask before you sign the lease.", costNote: "Depends on the city", when: { home: false }, link: "https://www.gwinnettcounty.gov/government/departments/planning-development/services/business-license", linkName: "Gwinnett County example" },
      { id: "local", name: "Apply for the local business license", why: "This is the occupational tax certificate. Bring an ID, your state papers and an estimate of your first year's sales. Most offices also ask you to sign an E-Verify statement.", costNote: "See the local tax below", link: "https://fultoncountyga.gov/inside-fulton-county/fulton-county-departments/finance/business-licenses", linkName: "Who issues it" },
      { id: "withholding", name: "Set up payroll tax accounts", why: "Register for state withholding with the Department of Revenue and for unemployment insurance with the Department of Labor. The employer pays all of the unemployment tax.", cost: 0, when: { staff: 1 }, link: DOR, linkName: "Department of Revenue" },
      { id: "comp", name: "Buy workers' compensation insurance", why: "It is required once you regularly have three or more workers, part-time included. LLC members and officers count toward the three. Going without it can bring a penalty of $500 to $5,000.", costNote: "Price from your insurer", when: { staff: 3 }, link: "https://sbwc.georgia.gov/employer-information", linkName: "Workers' Compensation Board" },
      { id: "annual", name: "File the annual registration every year", why: "The first one is due the year after you form the LLC, between January 1 and April 1. Filing late costs $25 more, and skipping it can get the LLC dissolved.", cost: 60, yearly: true, when: { setup: ["llc"] }, link: "https://sos.ga.gov/how-to-guide/how-file-annual-registration", linkName: "Secretary of State" },
      { id: "annual-corp", name: "File the annual registration every year", why: "After the first one, it is due between January 1 and April 1. Filing late costs $25 more.", cost: 60, yearly: true, when: { setup: ["corp"] }, link: "https://sos.ga.gov/how-to-guide/how-file-annual-registration", linkName: "Secretary of State" },
    ],
    places: [
      { id: "atlanta", name: "City of Atlanta", fee: 191, base: 50, free: 10000, rate: [0.81, 2.88], perStaff: 25, freeStaff: 1, note: "The application fee rose from $75 to $191 on January 1, 2026. The rate depends on your type of business, in 8 classes. A zoning review can cost extra.", link: "https://atlantaga.gov/home/showpublisheddocument/66924/638979314134400000" },
      { id: "gwinnett", name: "Gwinnett County, outside city limits", fee: 80, rate: [0.65, 1.3], note: "The $80 fee is not refunded. The rate depends on your type of business, in 6 classes.", link: "https://www.gwinnettcounty.gov/government/departments/planning-development/services/business-license" },
    ],
    offices: [
      { name: "Atlanta", phone: "404-330-6270" }, { name: "Alpharetta", phone: "678-297-6086" }, { name: "Chattahoochee Hills", phone: "770-463-8881" }, { name: "College Park", phone: "404-669-3766" }, { name: "East Point", phone: "404-270-7185" }, { name: "Fairburn", phone: "770-964-2244" },
      { name: "Hapeville", phone: "404-669-2100" }, { name: "Johns Creek", phone: "678-512-3200" }, { name: "Milton", phone: "678-242-2500" }, { name: "Mountain Park", phone: "770-993-4231" }, { name: "Palmetto", phone: "770-463-3377" }, { name: "Roswell", phone: "770-594-6235" }, { name: "Sandy Springs", phone: "770-730-5600" }, { name: "South Fulton", phone: "470-552-4311" }, { name: "Union City", phone: "770-964-2288" },
      { name: "Fulton Industrial District", phone: "404-612-7722", note: "The only part of Fulton where the county issues the license" },
      { name: "Gwinnett County", phone: "678-377-4100", note: "Outside city limits only", link: "https://www.gwinnettcounty.gov/government/departments/planning-development/services/business-license" },
      { name: "Cobb County", note: "Outside city limits only", link: "https://www.cobbcounty.gov/community-development/business-license/obtain-business-license" },
      { name: "Savannah", phone: "912-651-6450", note: "Called a business tax certificate", link: "https://www.savannahga.gov/1587/Business-License" },
      { name: "Augusta", note: "Called a business tax certificate", link: "https://augustaga.gov/203/Business-Tax-Certificate" },
      { name: "Columbus", note: "Occupation tax section", link: "https://columbusga.gov/finance/Divisions/Revenue/Business-Alcohol-Licenses" },
    ],
    officesSource: "https://fultoncountyga.gov/inside-fulton-county/fulton-county-departments/finance/business-licenses",
    compare: {
      head: ["", "In your own name", "LLC", "Corporation"],
      rows: [
        ["State fee to start", "$0", "$110", "$110, plus $40 for the notice"],
        ["State fee each year", "$0", "$60", "$60, the first within 90 days"],
        ["Protects your personal property", "No", "Generally yes", "Generally yes"],
        ["Local business license", "Yes", "Yes", "Yes"],
        ["Trade name filing", "If the business name is not your own name", "If you use another name than the LLC's", "If you use another name than the company's"],
      ],
    },
    dates: [
      ["January 1", "Annual registration opens for LLCs and corporations. Atlanta's renewal season starts."],
      ["February 15", "Last day to renew the license in Atlanta ($500 fee for filing late) and in Gwinnett County ($25 late fee)."],
      ["March 31", "Renewal deadline in the Fulton Industrial District. Gwinnett adds 10% after this date."],
      ["April 1", "Annual registration due with the state. Atlanta's license payment is due. Business equipment must be reported to the county."],
    ],
    mistakes: [
      ["Thinking the LLC is the license", "The LLC creates the company. You still need the local license to operate."],
      ["Applying to the county when you are inside a city", "The city issues it. A mailing address that says Atlanta can be outside the city, so check the address first."],
      ["Paying for an EIN", "The IRS gives it free. The same goes for the sales tax number."],
      ["Paying for a federal ownership report", "Since August 14, 2026, a final federal rule exempts companies formed in the United States from the BOI report. Letters asking you to pay for it are a known scam."],
      ["Signing a lease before asking about zoning", "If the address is not zoned for your business, you cannot get the license there."],
    ],
    faqs: [
      ["How much does a business license cost in Georgia?", "Each city and county sets its own price. In Atlanta, a new business pays a $191 application fee, a $50 flat tax, then $0.81 to $2.88 for each $1,000 of yearly sales above $10,000, plus $25 for each employee after the first. In Gwinnett County, outside city limits, it is an $80 fee plus $0.65 to $1.30 for each $1,000 of sales."],
      ["Does Georgia have a state business license?", "There is no single general state license. Your city or county issues the business license. The state issues separate licenses for certain professions, such as cosmetologists and electrical contractors, and a sales tax number if you sell goods."],
      ["Is an LLC the same as a business license in Georgia?", "No. The LLC is formed with the Secretary of State for $110. The business license is issued by your city or county. Most LLCs need both."],
      ["Do I need a business license to work from home in Georgia?", "Usually yes. Gwinnett County, for example, licenses home businesses and asks for an ID that shows the same address. Call your city or county, because the home business rules differ."],
      ["How long does it take to start an LLC in Georgia?", "Online filings are generally processed in about 7 business days. Two-business-day service costs $120 more and same-day service costs $275 more, if you file before noon."],
      ["When is the Georgia annual registration due?", "Between January 1 and April 1 each year. It costs $60 for an LLC. The first one is due the year after the LLC is formed. The late penalty is $25."],
      ["What is the Georgia income tax rate for businesses?", "Georgia's income tax rate is 4.99% for 2026, for both individuals and corporations. In most small LLCs the profit is taxed on the owner's own return. Ask an accountant about your case."],
    ],
    sources: [
      ["Georgia Secretary of State: forming an LLC or corporation", SOS],
      ["Georgia Secretary of State: annual registration", "https://sos.ga.gov/how-to-guide/how-file-annual-registration"],
      ["Georgia Department of Revenue: register a new business", DOR],
      ["Georgia Department of Revenue: 2026 tax rate", "https://dor.georgia.gov/taxes/important-tax-updates"],
      ["Georgia.gov: trade names", "https://georgia.gov/file-dba-doing-business"],
      ["State Board of Workers' Compensation", "https://sbwc.georgia.gov/employer-information"],
      ["Fulton County: who issues the license, by city", "https://fultoncountyga.gov/inside-fulton-county/fulton-county-departments/finance/business-licenses"],
      ["City of Atlanta: 2026 fees", "https://atlantaga.gov/home/showpublisheddocument/66924/638979314134400000"],
      ["Gwinnett County: business license", "https://www.gwinnettcounty.gov/government/departments/planning-development/services/business-license"],
      ["FinCEN: ownership reports", "https://www.fincen.gov/boi"],
    ],
  },
};
