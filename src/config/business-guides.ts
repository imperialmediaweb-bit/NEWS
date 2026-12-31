/**
 * State guides to the business license. Every figure and rule here was read on the
 * official page linked beside it, on the date in `checked`. A state without an entry has no page.
 */
export type Setup = "self" | "llc" | "corp";
export type When = { setup?: Setup[]; sells?: boolean; staff?: number; tradeName?: boolean; licensed?: boolean; home?: boolean };
export type Step = { id: string; name: string; why: string; cost?: number; costNote?: string; when?: When; link: string; linkName: string; yearly?: boolean };
/** A local tax that can be worked out: flat fee + base + a rate per $1,000 of yearly sales over `free` + a fee for each worker after `freeStaff`. */
export type Place = { id: string; name: string; fee: number; base?: number; free?: number; rate: [number, number]; perStaff?: number; freeStaff?: number; note: string; link: string };
/** A local tax set by type of business: `tiers` are [up to this many people or seats, fee]; `each` is a fee per person. */
export type FlatPlace = { id: string; name: string; classes: Array<{ id: string; name: string; ask: "people" | "seats"; tiers?: Array<[number, number]>; each?: number }>; note: string; link: string };
export type Office = { name: string; phone?: string; note?: string; link?: string };
export type BusinessGuide = {
  checked: string; title: string; description: string; h1: string; answer: string;
  licenseName: string; steps: Step[]; places?: Place[]; flat?: FlatPlace[]; offices: Office[];
  /** the state's own words above each section */
  lead: { cost: string; offices: string; compare: string; dates: string }; officesNote?: [string, string, string]; officeHint: string;
  /** a table only this state needs */
  extra?: { id: string; nav: string; h2: string; lead: string; head: string[]; rows: string[][] };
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
    lead: {
      cost: "Every city and county sets its own price. These two publish theirs, so you can work out yours.",
      offices: "Inside city limits, ask the city. Outside them, ask the county. In Fulton County, for example, almost every business is licensed by its city.",
      compare: "Working in your own name is cheaper. An LLC costs more and limits your personal liability. A lawyer or accountant can tell you which fits your case.",
      dates: "The first four months of the year decide most of the late fees.",
    },
    officesNote: ["Fulton County phone numbers come from the ", "county's own list", "https://fultoncountyga.gov/inside-fulton-county/fulton-county-departments/finance/business-licenses"],
    officeHint: "Roswell",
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
  FL: {
    checked: "December 31, 2026",
    title: "Florida Business License 2027: State, County and City Costs",
    description: "Florida has no general state business license. You need a local business tax receipt from your county, your city or both. Work out your steps, fees and deadlines.",
    h1: "Florida business license: what you need and what it costs",
    answer: "Florida has no general state business license. What most people call one is the local business tax receipt, issued by your county, your city or both. In Hillsborough County a service business with up to five workers pays $22 a year. An LLC also pays the state $125 to form and $138.75 a year. Regulated trades need a separate state license.",
    licenseName: "local business tax receipt",
    steps: [
      { id: "form-llc", name: "Form the LLC on Sunbiz", why: "The state fee is $100 for the filing plus $25 for the registered agent. Sunbiz is the state's own site, so you do not need a filing company.", cost: 125, when: { setup: ["llc"] }, link: "https://dos.fl.gov/sunbiz/start-business/efile/fl-llc/", linkName: "Division of Corporations" },
      { id: "form-corp", name: "Form the corporation on Sunbiz", why: "The state fee is $35 for the filing plus $35 for the registered agent. A certified copy is optional and costs $8.75.", cost: 70, when: { setup: ["corp"] }, link: "https://dos.fl.gov/sunbiz/start-business/efile/fl-profit-corporation/", linkName: "Division of Corporations" },
      { id: "dba", name: "Register the fictitious name (DBA)", why: "First advertise the name once in a newspaper in your county. Then file on Sunbiz. It lasts five years and ends on December 31 of the last one. It does not stop someone else from using the same name.", cost: 50, when: { tradeName: true }, link: "https://dos.fl.gov/sunbiz/start-business/efile/fl-fictitious-name-registration/", linkName: "Division of Corporations" },
      { id: "ein", name: "Get a federal tax number (EIN)", why: "Do this after the state approves the LLC or corporation. The IRS gives the number free, online.", cost: 0, when: { setup: ["llc", "corp"] }, link: "https://www.irs.gov/businesses/small-businesses-self-employed/get-an-employer-identification-number", linkName: "IRS" },
      { id: "ein-self", name: "Get a federal tax number (EIN) before you hire", why: "Without employees, you can apply for the local receipt with your Social Security number. To hire, you need an EIN, and the IRS gives it free.", cost: 0, when: { setup: ["self"], staff: 1 }, link: "https://www.irs.gov/businesses/small-businesses-self-employed/get-an-employer-identification-number", linkName: "IRS" },
      { id: "state-license", name: "Get your state license first", why: "Contractors, restaurants, salons, vacation rentals and many other trades are licensed by the state. The tax collector must see an active license before giving you the local receipt.", costNote: "Fee set by each board", when: { licensed: true }, link: "https://www2.myfloridalicense.com/", linkName: "Department of Business and Professional Regulation" },
      { id: "sales", name: "Register for sales tax", why: "Every location must be registered before you sell. The state rate is 6%, and many counties add a surtax. You also register if you repair goods or rent out a home for short stays.", costNote: "Apply online", when: { sells: true }, link: "https://floridarevenue.com/taxes/taxesfees/Pages/sales_tax.aspx", linkName: "Department of Revenue" },
      { id: "home", name: "Check the home business conditions", why: "State law lets you work from a home in a residential zone. Up to two workers who do not live there may work at the house, and customer parking must stay normal for the street. You still pay the local business tax.", costNote: "No special permit", when: { home: true }, link: "https://www.flsenate.gov/Laws/Statutes/2026/559.955", linkName: "Florida Statute 559.955" },
      { id: "cu", name: "Ask for a certificate of use", why: "Cities use it to confirm that the address is zoned for your business. Orlando issues it with the city receipt. Jacksonville asks for it from new and expanding commercial businesses. Ask before you sign the lease.", costNote: "Depends on the city", when: { home: false }, link: "https://orlando.gov/Building-Development/Permits-Inspections/Other/Get-a-Permit-for-Your-Business/Get-a-Business-Tax-Receipt", linkName: "Orlando example" },
      { id: "local", name: "Pay the local business tax", why: "This is the receipt people call a business license. If you are inside a city, start with the city. Then go to the county tax collector. Bring an ID, your state license and the fictitious name papers if you have them.", costNote: "See the local tax below", link: "#who", linkName: "City, county or both?" },
      { id: "reemployment", name: "Register for reemployment tax", why: "This is Florida's unemployment tax. You owe it once you pay $1,500 in wages in a quarter, or have a worker in 20 different weeks of the year. New employers pay 2.7% on the first $7,000 of each worker's yearly pay.", costNote: "Up to $189 per worker a year", when: { staff: 1 }, link: "https://floridarevenue.com/taxes/taxesfees/Pages/reemployment.aspx", linkName: "Department of Revenue" },
      { id: "comp", name: "Check workers' compensation insurance", why: "It is required from four workers, or from the first one in construction. Officers and LLC members count. Owners who qualify can file for an exemption.", costNote: "Price from your insurer", when: { staff: 1 }, link: "https://myfloridacfo.com/division/wc/employer/coverage-requirements", linkName: "Division of Workers' Compensation" },
      { id: "annual", name: "File the annual report by May 1", why: "It confirms who runs the company. It is not a financial statement. The first one is due the year after you form the LLC. After May 1 the price becomes $538.75.", cost: 138.75, yearly: true, when: { setup: ["llc"] }, link: "https://dos.fl.gov/sunbiz/manage-business/efile/annual-report/", linkName: "Division of Corporations" },
      { id: "annual-corp", name: "File the annual report by May 1", why: "It confirms who runs the company. It is not a financial statement. After May 1 the price becomes $550.", cost: 150, yearly: true, when: { setup: ["corp"] }, link: "https://dos.fl.gov/sunbiz/manage-business/efile/annual-report/", linkName: "Division of Corporations" },
    ],
    flat: [
      { id: "hillsborough", name: "Hillsborough County (Tampa area)", classes: [
        { id: "service", name: "Service business", ask: "people", tiers: [[5, 22], [10, 54], [15, 80], [20, 112], [9999, 150]] },
        { id: "shop", name: "Shop", ask: "people", tiers: [[9999, 30]] },
        { id: "food", name: "Restaurant or cafe", ask: "seats", tiers: [[30, 30], [74, 60], [149, 90], [9999, 120]] },
        { id: "contractor", name: "Contractor", ask: "people", tiers: [[10, 18], [20, 36], [30, 54], [40, 72], [50, 90], [100, 225]] },
        { id: "pro", name: "Licensed professional", ask: "people", each: 30 },
      ], note: "Owners count as workers. Professionals pay for each person who practices. Inside Tampa, Plant City or Temple Terrace, the city charges its own tax on top.", link: "https://www.hillstaxfl.gov/taxes/business-tax-services/renewal-information/" },
      { id: "stpete", name: "City of St. Petersburg", classes: [
        { id: "staff", name: "Business taxed by staff", ask: "people", tiers: [[30, 65]] },
        { id: "ic", name: "Independent contractor, not in construction", ask: "people", tiers: [[9999, 65]] },
      ], note: "This is the whole local tax, because Pinellas County has none of its own. Most services are taxed by staff, and $65 covers up to 30 employees. Shops are taxed on inventory instead: $70 for the first $20,000, then $3.75 for each extra $1,000.", link: "https://www.stpete.org/business/business_assistance/business_tax_certificates.php" },
    ],
    lead: {
      cost: "Each place sets its own price by type of business. Try yours in two places that publish the full list.",
      offices: "The county tax collector issues the county receipt. The city receipt comes from city hall.",
      compare: "The yearly report is the real difference in Florida: a business in your own name does not file one. An LLC or corporation limits your personal liability. A lawyer or accountant can tell you which fits your case.",
      dates: "Two dates matter most: May 1 for the state and September 30 for the local receipt.",
    },
    officeHint: "Orlando",
    offices: [
      { name: "Hillsborough County", note: "Tax collector", link: "https://www.hillstaxfl.gov/taxes/business-tax-services/" },
      { name: "Tampa", phone: "813-274-8751", note: "By appointment", link: "https://www.tampa.gov/business-tax" },
      { name: "Miami-Dade County", note: "Apply online with BTExpress", link: "https://www.mdctaxcollector.gov/services/local-business-tax-receipt" },
      { name: "Miami", phone: "305-416-2087", note: "City receipt", link: "https://www.miami.gov/Business-Licenses/Business-Licensing/Get-a-Business-Tax-Receipt-BTR" },
      { name: "Broward County", phone: "954-357-4829", note: "Tax collector, Fort Lauderdale area", link: "https://browardtax.org/faqs/local-business-tax" },
      { name: "Palm Beach County", phone: "561-355-2264", note: "Tax collector", link: "https://pbctax.gov/taxes/business-tax" },
      { name: "Orange County", phone: "407-434-0312", note: "Tax collector, after the city receipt", link: "https://www.octaxcol.com/taxes/business-tax/" },
      { name: "Orlando", phone: "407-246-2204", note: "City receipt", link: "https://www.orlando.gov/Building-Development/Permits-Inspections/Get-a-Permit/Permitting-Checklists/Business-Tax-Receipt-Information" },
      { name: "Winter Park, Winter Garden, Apopka, Ocoee, Maitland, Windermere", note: "City receipt first, then Orange County", link: "https://www.octaxcol.com/taxes/business-tax/" },
      { name: "Jacksonville and Duval County", note: "One receipt, Yates Branch, 231 E. Forsyth St.", link: "https://taxcollector.coj.net/taxes/local-business-tax" },
      { name: "Jacksonville Beach, Atlantic Beach, Neptune Beach, Baldwin", note: "City receipt plus Duval County", link: "https://taxcollector.coj.net/taxes/local-business-tax" },
      { name: "St. Petersburg", phone: "727-893-7241", note: "City receipt only", link: "https://www.stpete.org/business/business_assistance/business_tax_certificates.php" },
      { name: "Pinellas County", note: "No county tax since 1995. Ask your city.", link: "https://pinellas.gov/occupational-licenses/" },
      { name: "State professional licenses", phone: "850-487-1395", note: "Department of Business and Professional Regulation", link: "https://www2.myfloridalicense.com/" },
      { name: "Sunbiz", phone: "850-245-6052", note: "LLCs, corporations and annual reports", link: "https://dos.fl.gov/sunbiz/" },
    ],
    extra: {
      id: "who", nav: "City or county", h2: "Do I need a city receipt, a county receipt or both?",
      lead: "Most Florida cities and counties each charge their own tax, so a business inside a city often needs two receipts. These are the rules in the largest areas.",
      head: ["Where you work", "City receipt", "County receipt"],
      rows: [
        ["Miami, or another city in Miami-Dade", "Yes", "Yes"],
        ["Tampa, Plant City, Temple Terrace", "Yes", "Yes, Hillsborough"],
        ["Orlando and the other Orange County cities", "Yes, get it first", "Yes, Orange"],
        ["Jacksonville", "No separate one", "Yes, Duval"],
        ["Jacksonville Beach, Atlantic Beach, Neptune Beach, Baldwin", "Yes", "Yes, Duval"],
        ["St. Petersburg", "Yes", "No, Pinellas has none"],
        ["Outside any city in Hillsborough, Orange, Miami-Dade or Palm Beach", "No", "Yes"],
      ],
    },
    compare: {
      head: ["", "In your own name", "LLC", "Corporation"],
      rows: [
        ["State fee to start", "$0", "$125", "$70"],
        ["State fee each year", "$0", "$138.75", "$150"],
        ["If you file after May 1", "Nothing to file", "$538.75", "$550"],
        ["Protects your personal property", "No", "Generally yes", "Generally yes"],
        ["State income tax return", "No company return", "Only if taxed as a corporation", "5.5%, after a $50,000 exemption"],
        ["Local business tax receipt", "Yes", "Yes", "Yes"],
      ],
    },
    dates: [
      ["January 1", "Annual reports open on Sunbiz. Orlando starts to reduce the city fee for businesses that open now, 10% in January and more each month."],
      ["April 1", "Orange County charges new businesses half a year from this date."],
      ["May 1", "Last day for the annual report. From the next day it costs $400 more."],
      ["July 1", "Local receipts for the next year go on sale."],
      ["Third Friday of September", "Last day for a late annual report, before the state dissolves the company."],
      ["September 30", "Every local receipt expires. The penalty is 10% in October, then 5% more each month, up to 25%."],
    ],
    mistakes: [
      ["Missing May 1", "The $400 late fee is larger than the report itself. Put the date in your calendar the day you form the company."],
      ["Forming the LLC in late fall without a start date", "If you file between October and December but will open next year, list January 1 as the effective date. The first annual report then moves a full year later, which saves $138.75."],
      ["Stopping at the city receipt", "In Tampa, Miami and Orlando the county wants its own receipt too."],
      ["Believing the tax was abolished", "A 2026 bill to end local business taxes passed the House and died in the Senate on March 13, 2026. The receipts are still required."],
      ["Opening without the receipt", "State law adds a penalty of 25% of the tax. If it stays unpaid for 150 days after the first notice, the penalty can grow by up to $250 plus court costs."],
      ["Skipping the exemptions", "Honorably discharged veterans, their spouses, spouses of relocated service members and people with low income can be exempt from the local tax. Ask for the form before you pay."],
    ],
    faqs: [
      ["Does Florida require a business license?", "There is no general state license. Most businesses need a local business tax receipt from the county, the city or both. Certain trades, such as contractors, restaurants and cosmetologists, also need a state license."],
      ["How much does a Florida business license cost?", "Each county and city sets its own yearly price. Hillsborough County charges $22 for a service business with one to five workers and $30 for a shop. St. Petersburg charges $65 for up to 30 employees. State licenses for regulated trades cost extra."],
      ["How do I get a business license in Florida?", "Form the company on Sunbiz if you want one, get any state license your trade needs, and check that the address is zoned for your work. Then apply to the city if you are inside one, and to the county tax collector."],
      ["How do I look up a Florida business license?", "For a licensed trade, search the person or company on the Department of Business and Professional Regulation site, MyFloridaLicense.com. To check that a company exists and is active, search its name on Sunbiz. For a local receipt, use the county tax collector's search."],
      ["Do I need a business license to work from home in Florida?", "You need the local business tax receipt, like any other business. State law does not let a city or county ban a home business in a residential area if it meets the conditions on workers, parking and appearance."],
      ["Is a Florida LLC a business license?", "No. The LLC is a company registered with the state for $125. The local receipt is what allows you to operate in your city or county."],
      ["Do veterans pay for a business license in Florida?", "An honorably discharged veteran can be exempt from the local business tax, and so can the spouse. You need to send the county or city the exemption form with proof, such as the DD-214."],
      ["When does a Florida business license expire?", "Local receipts expire every September 30, whatever month you bought them. Renewal opens on July 1. State professional licenses have their own dates."],
    ],
    sources: [
      ["Division of Corporations: LLC fees", "https://dos.fl.gov/sunbiz/forms/fees/llc-fees/"],
      ["Division of Corporations: corporation fees", "https://dos.fl.gov/sunbiz/forms/fees/corporate-fees"],
      ["Division of Corporations: annual report", "https://dos.fl.gov/sunbiz/manage-business/efile/annual-report/"],
      ["Division of Corporations: fictitious names", "https://dos.fl.gov/sunbiz/start-business/efile/fl-fictitious-name-registration/"],
      ["Florida Statutes, Chapter 205: local business taxes", "http://www.leg.state.fl.us/statutes/index.cfm?App_mode=Display_Statute&URL=0200-0299/0205/0205.html"],
      ["Florida Statute 559.955: home businesses", "https://www.flsenate.gov/Laws/Statutes/2026/559.955"],
      ["Florida Senate: bill to end the tax, 2026", "https://www.flsenate.gov/Session/Bill/2026/103"],
      ["Department of Revenue: sales tax", "https://floridarevenue.com/taxes/taxesfees/Pages/sales_tax.aspx"],
      ["Department of Revenue: corporate income tax", "https://floridarevenue.com/taxes/taxesfees/Pages/corporate.aspx"],
      ["Department of Revenue: reemployment tax", "https://floridarevenue.com/taxes/taxesfees/Pages/reemployment.aspx"],
      ["Workers' compensation coverage", "https://myfloridacfo.com/division/wc/employer/coverage-requirements"],
      ["Hillsborough County: full fee list", "https://www.hillstaxfl.gov/taxes/business-tax-services/renewal-information/"],
      ["Orange County: business tax", "https://www.octaxcol.com/taxes/business-tax/"],
      ["Duval County: business tax", "https://taxcollector.coj.net/taxes/local-business-tax"],
      ["Miami-Dade County: business tax", "https://www.mdctaxcollector.gov/services/local-business-tax-receipt"],
    ],
  },
};
