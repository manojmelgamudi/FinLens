/**
 * Map of standard NPCI / ISO 18245 Merchant Category Codes (MCC) to FinLens categories.
 */
const MCC_MAP: Record<string, string> = {
  // Food & Dining
  "5811": "Food & Dining", // Caterers
  "5812": "Food & Dining", // Eating Places, Restaurants
  "5813": "Food & Dining", // Drinking Places, Bars
  "5814": "Food & Dining", // Fast Food Restaurants
  "5462": "Food & Dining", // Bakeries
  "5499": "Food & Dining", // Misc Food Stores - Convenience Stores

  // Groceries
  "5411": "Groceries", // Grocery Stores, Supermarkets
  "5422": "Groceries", // Freezer and Meat Provisioners
  "5441": "Groceries", // Candy, Nut, and Confectionery Stores
  "5451": "Groceries", // Dairy Products Stores

  // Transportation & Fuel
  "5541": "Transportation", // Service Stations (Fuel)
  "5542": "Transportation", // Automated Fuel Dispensers
  "4111": "Transportation", // Local Commuter Transport, Ferries
  "4121": "Transportation", // Taxicabs and Limousines (Uber, Ola)
  "4131": "Transportation", // Bus Lines
  "4789": "Transportation", // Transportation Services

  // Shopping & Retail
  "5311": "Shopping", // Department Stores
  "5331": "Shopping", // Variety Stores
  "5399": "Shopping", // Misc General Merchandise
  "5611": "Shopping", // Men's Clothing
  "5621": "Shopping", // Women's Ready-to-Wear
  "5651": "Shopping", // Family Clothing
  "5661": "Shopping", // Shoe Stores
  "5732": "Shopping", // Electronic Sales
  "5942": "Shopping", // Book Stores
  "5944": "Shopping", // Jewelry Stores
  "5977": "Shopping", // Cosmetic Stores

  // Bills & Utilities
  "4814": "Bills & Utilities", // Telecommunication Services
  "4899": "Bills & Utilities", // Cable, Satellite and Pay Television
  "4900": "Bills & Utilities", // Utilities - Electric, Gas, Water, Sanitary

  // Health & Medical
  "5912": "Health & Medical", // Drug Stores and Pharmacies
  "8011": "Health & Medical", // Doctors
  "8021": "Health & Medical", // Dentists
  "8062": "Health & Medical", // Hospitals
  "8071": "Health & Medical", // Medical and Dental Laboratories

  // Entertainment
  "7832": "Entertainment", // Motion Picture Theaters
  "7922": "Entertainment", // Theatrical Producers
  "7996": "Entertainment", // Amusement Parks, Carnivals
  "7999": "Entertainment", // Recreation Services
};

/**
 * Keyword-based pattern matching for Indian merchant names.
 * Specific domain categories (Medical, Utilities, Transport, Food) are evaluated
 * before broader categories (Groceries, Shopping) to prevent generic words
 * like "store" from masking "pharmacy store".
 */
const KEYWORD_RULES: { keywords: string[]; category: string }[] = [
  {
    keywords: [
      "pharmacy",
      "chemist",
      "apollo",
      "medplus",
      "1mg",
      "netmeds",
      "hospital",
      "clinic",
      "doctor",
      "dental",
      "lab",
      "diagnostic",
      "medicals",
    ],
    category: "Health & Medical",
  },
  {
    keywords: [
      "swiggy",
      "zomato",
      "mcdonald",
      "kfc",
      "domino",
      "pizza",
      "burger",
      "cafe",
      "coffee",
      "starbucks",
      "chai",
      "bakery",
      "restaurant",
      "hotel",
      "dhaba",
      "canteen",
      "eatery",
      "biryani",
      "subway",
      "food",
    ],
    category: "Food & Dining",
  },
  {
    keywords: [
      "uber",
      "ola",
      "rapido",
      "petrol",
      "fuel",
      "hpcl",
      "bpcl",
      "iocl",
      "shell",
      "metro",
      "rail",
      "irctc",
      "parking",
      "fastag",
      "toll",
      "auto",
    ],
    category: "Transportation",
  },
  {
    keywords: [
      "airtel",
      "jio",
      "vodafone",
      "vi",
      "electricity",
      "bescom",
      "bill",
      "broadband",
      "wifi",
      "gas",
      "water",
      "recharge",
    ],
    category: "Bills & Utilities",
  },
  {
    keywords: [
      "pvr",
      "inox",
      "cinepolis",
      "bookmyshow",
      "netflix",
      "spotify",
      "prime",
      "hotstar",
      "gaming",
      "movie",
      "cinema",
    ],
    category: "Entertainment",
  },
  {
    keywords: [
      "dmart",
      "blinkit",
      "zepto",
      "instamart",
      "bigbasket",
      "supermarket",
      "grocery",
      "kirana",
      "provision",
      "vegetable",
      "fruit",
      "dairy",
      "milk",
    ],
    category: "Groceries",
  },
  {
    keywords: [
      "amazon",
      "flipkart",
      "myntra",
      "ajio",
      "nykaa",
      "tata cliq",
      "zara",
      "h&m",
      "clothing",
      "retail",
      "fashion",
      "optics",
      "lenskart",
      "store",
      "mart",
    ],
    category: "Shopping",
  },
];

/**
 * Suggests an expense category based on merchant information (MCC and name/VPA).
 */
export function suggestCategory(params: {
  mc?: string;
  pn?: string;
  pa?: string;
  availableCategories?: { name: string }[];
}): string {
  const { mc, pn, pa, availableCategories } = params;

  let suggested = "";

  // 1. Check MCC if available
  if (mc && MCC_MAP[mc]) {
    suggested = MCC_MAP[mc];
  }

  // 2. Check keyword matching against Payee Name or VPA
  if (!suggested) {
    const searchText = `${pn || ""} ${pa || ""}`.toLowerCase();
    for (const rule of KEYWORD_RULES) {
      if (rule.keywords.some((kw) => searchText.includes(kw))) {
        suggested = rule.category;
        break;
      }
    }
  }

  // Fallback to "General" or first available category
  if (!suggested) {
    suggested = "General";
  }

  // If availableCategories is provided, ensure suggested category matches an existing one or fallback
  if (availableCategories && availableCategories.length > 0) {
    const matched = availableCategories.find(
      (c) => c.name.toLowerCase() === suggested.toLowerCase()
    );
    if (matched) return matched.name;

    // Try finding Food or Shopping or General
    const fallback = availableCategories.find((c) =>
      ["General", "Food & Dining", "Shopping", "Misc"].includes(c.name)
    );
    if (fallback) return fallback.name;
    return availableCategories[0].name;
  }

  return suggested;
}
