export interface ResolveEmojiParams {
  category?: string;
  subcategory?: string;
  transactionType?: string;
  eventType?: string;
}

export const CATEGORY_EMOJI: Record<string, string> = {
  // Food & Dining
  "food": "🍔",
  "dining": "🍽️",
  "restaurant": "🍽️",
  "groceries": "🛒",
  "grocery": "🛒",
  "coffee": "☕",
  "cafe": "☕",

  // Transport
  "transport": "🚕",
  "transportation": "🚕",
  "cab": "🚕",
  "uber": "🚕",
  "ola": "🚕",
  "fuel": "⛽",
  "gas": "⛽",
  "petrol": "⛽",
  "auto": "🚗",
  "car": "🚗",

  // Shopping
  "shopping": "🛍️",
  "amazon": "🛍️",
  "flipkart": "🛍️",

  // Housing
  "housing": "🏠",
  "rent": "🏠",
  "home": "🏠",

  // Utilities & Bills
  "utilities": "💡",
  "electricity": "⚡",
  "water": "💧",
  "internet": "🌐",
  "broadband": "🌐",
  "mobile": "📱",
  "phone": "📱",
  "recharge": "📱",
  "bill": "🧾",
  "receipt": "🧾",

  // Entertainment & Subscription
  "entertainment": "🎬",
  "movie": "🎬",
  "music": "🎵",
  "subscription": "📺",
  "netflix": "📺",
  "spotify": "🎵",
  "prime": "📺",
  "cloud": "☁️",

  // Health & Fitness
  "health": "💊",
  "medical": "💊",
  "pharmacy": "💊",
  "fitness": "🏋️",
  "gym": "🏋️",

  // Travel
  "travel": "✈️",
  "flight": "✈️",
  "hotel": "🏨",

  // Education
  "education": "🎓",
  "school": "🎓",
  "college": "🎓",
  "tuition": "🎓",

  // Income & Finance
  "salary": "💼",
  "paycheck": "💼",
  "income": "💰",
  "investment": "📈",
  "stocks": "📈",
  "mutual funds": "📊",
  "gold": "🪙",
  "real estate": "🏠",
  "fixed deposit": "🏦",
  "bank": "🏦",
  "retirement": "🏦",

  // Miscellaneous
  "insurance": "🛡️",
  "gift": "🎁",
  "saving": "🐷",
  "cash": "💵",
  "withdrawal": "🏧",
  "deposit": "💰",
  "refund": "↩️",
  "lend": "💸",
  "borrow": "🤝",
  "person": "👤",
  "group": "👥",
};

export const TRANSACTION_TYPE_EMOJI: Record<string, string> = {
  expense: "💸",
  income: "💰",
  transfer: "🔄",
  bill: "🧾",
  bill_payment: "🧾",
  subscription: "📺",
  investment: "📈",
  investment_buy: "📈",
  investment_sell: "📈",
  refund: "↩️",
  loan_given: "💸",
  lend: "💸",
  loan_received: "🤝",
  borrow: "🤝",
  loan_payment: "💵",
  repayment: "💵",
  settlement: "🤝",
  group_expense: "👥",
  recurring: "🔁",
  saving: "🐷",
  interest: "🏦",
  adjustment: "⚖️"
};

const GENERIC_FALLBACK = "💳";

export const resolveFinancialEmoji = ({
  category,
  subcategory,
  transactionType,
  eventType
}: ResolveEmojiParams): string => {
  // 1. Try exact matches on lowercased subcategory / category
  const subLower = subcategory?.trim().toLowerCase() || "";
  const catLower = category?.trim().toLowerCase() || "";

  const typeLower = transactionType?.trim().toLowerCase() || "";

  // 1. Special case for Person transactions to use minimal directional arrows
  if (catLower.includes("person") || subLower.includes("person") || ["loan_given", "loan_received", "loan_payment", "refund", "group_settlement_paid", "group_settlement_received"].includes(typeLower)) {
    if (typeLower === "loan_given") return "↗️_GREEN";
    if (typeLower === "loan_received") return "↙️_RED";
    if (typeLower === "loan_payment" || typeLower === "refund") return "✅";
    if (["income", "group_settlement_received"].includes(typeLower)) return "↙️";
    if (["expense", "group_settlement_paid"].includes(typeLower)) return "↗️";
    // Fallback if transaction type is missing but it's still a person transaction
    if (catLower.includes("person") || subLower.includes("person")) return "👤";
  }

  // 2. Try exact matches on lowercased subcategory / category
  if (subLower && CATEGORY_EMOJI[subLower]) return CATEGORY_EMOJI[subLower];
  if (catLower && CATEGORY_EMOJI[catLower]) return CATEGORY_EMOJI[catLower];

  // 2. Try partial/keyword matching on subcategory
  if (subLower) {
    for (const [key, emoji] of Object.entries(CATEGORY_EMOJI)) {
      if (subLower.includes(key)) return emoji;
    }
  }

  // 3. Try partial/keyword matching on category
  if (catLower) {
    for (const [key, emoji] of Object.entries(CATEGORY_EMOJI)) {
      if (catLower.includes(key)) return emoji;
    }
  }

  // 5. Fallback to eventType / transactionType
  const evtLower = eventType?.trim().toLowerCase() || "";

  if (evtLower && TRANSACTION_TYPE_EMOJI[evtLower]) return TRANSACTION_TYPE_EMOJI[evtLower];
  if (typeLower && TRANSACTION_TYPE_EMOJI[typeLower]) return TRANSACTION_TYPE_EMOJI[typeLower];

  // 5. Ultimate fallback
  return GENERIC_FALLBACK;
};
