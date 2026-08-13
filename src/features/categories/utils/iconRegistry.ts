import * as LucideIcons from "lucide-react";
import React from "react";

export type IconDef = {
  id: string; // The exact string name in lucide-react (e.g. "Utensils")
  name: string; // The user-friendly label (e.g. "Food")
  group: string; // Group header
  keywords: string[]; // Search aliases
};

export const FINANCE_ICON_GROUPS = [
  "Food & Dining",
  "Home & Housing",
  "Utilities",
  "Transportation",
  "Shopping",
  "Health & Medical",
  "Entertainment",
  "Travel",
  "Education",
  "Family & Children",
  "Pets",
  "Personal Care",
  "Work & Business",
  "Income",
  "Banking",
  "Payments & Cards",
  "Debt & Loans",
  "Savings",
  "Investments",
  "Gold & Precious Metals",
  "Real Estate",
  "Insurance",
  "Taxes & Fees",
  "People & Groups",
  "Bills & Recurring",
  "Transfers",
  "General Finance"
];

export const FINANCE_ICONS: IconDef[] = [
  // Food & Dining
  { id: "Utensils", name: "Restaurant", group: "Food & Dining", keywords: ["food", "dining", "meal", "eat", "dinner", "lunch", "breakfast"] },
  { id: "Coffee", name: "Cafe & Coffee", group: "Food & Dining", keywords: ["tea", "drink", "cafe", "beverage", "starbucks", "snacks"] },
  { id: "Pizza", name: "Fast Food", group: "Food & Dining", keywords: ["pizza", "burger", "junk", "takeout", "delivery", "swiggy", "zomato"] },
  { id: "Croissant", name: "Bakery", group: "Food & Dining", keywords: ["bread", "cake", "dessert", "sweet", "pastry"] },
  { id: "Carrot", name: "Vegetables", group: "Food & Dining", keywords: ["veg", "healthy", "vegan", "greens", "grocery"] },
  { id: "Apple", name: "Fruits", group: "Food & Dining", keywords: ["fruit", "healthy", "snack", "grocery"] },
  { id: "Wine", name: "Drinks & Alcohol", group: "Food & Dining", keywords: ["wine", "beer", "alcohol", "bar", "pub", "party", "beverage"] },
  { id: "Soup", name: "Street Food", group: "Food & Dining", keywords: ["soup", "bowl", "snack", "noodle"] },
  
  // Home & Housing
  { id: "Home", name: "Home", group: "Home & Housing", keywords: ["house", "rent", "mortgage", "housing", "property"] },
  { id: "Hammer", name: "Repairs", group: "Home & Housing", keywords: ["fix", "maintenance", "tool", "hardware", "plumbing"] },
  { id: "Paintbrush", name: "Decor", group: "Home & Housing", keywords: ["paint", "art", "renovation", "improvement"] },
  { id: "Sofa", name: "Furniture", group: "Home & Housing", keywords: ["chair", "living", "interior", "appliance"] },
  { id: "Wrench", name: "Maintenance", group: "Home & Housing", keywords: ["tool", "fix", "repair", "service"] },

  // Utilities
  { id: "Zap", name: "Electricity", group: "Utilities", keywords: ["power", "energy", "bill", "current", "light"] },
  { id: "Droplet", name: "Water", group: "Utilities", keywords: ["utility", "bill", "liquid", "plumbing"] },
  { id: "Flame", name: "Gas", group: "Utilities", keywords: ["lpg", "cooking", "heating", "stove"] },
  { id: "Wifi", name: "Internet", group: "Utilities", keywords: ["broadband", "network", "web", "connection"] },
  { id: "Phone", name: "Mobile", group: "Utilities", keywords: ["cell", "recharge", "plan", "call", "telephone"] },
  { id: "Tv", name: "Cable & DTH", group: "Utilities", keywords: ["television", "dish", "cable", "broadcast"] },
  { id: "Trash2", name: "Waste", group: "Utilities", keywords: ["garbage", "sewer", "collection"] },

  // Transportation
  { id: "Car", name: "Car", group: "Transportation", keywords: ["auto", "vehicle", "drive", "uber", "ola", "taxi"] },
  { id: "Bus", name: "Bus", group: "Transportation", keywords: ["public", "transit", "coach", "travel"] },
  { id: "TrainFront", name: "Train / Metro", group: "Transportation", keywords: ["subway", "railway", "rail", "commute", "transit"] },
  { id: "Bike", name: "Bicycle", group: "Transportation", keywords: ["cycle", "ride", "pedal"] },
  { id: "Fuel", name: "Fuel", group: "Transportation", keywords: ["gas", "petrol", "diesel", "station", "pump", "ev"] },
  { id: "ParkingCircle", name: "Parking", group: "Transportation", keywords: ["toll", "garage", "fee"] },
  
  // Shopping
  { id: "ShoppingBag", name: "Shopping", group: "Shopping", keywords: ["buy", "purchase", "store", "mall", "clothes", "fashion"] },
  { id: "ShoppingCart", name: "Groceries", group: "Shopping", keywords: ["supermarket", "mart", "items", "food", "dmart"] },
  { id: "Gift", name: "Gifts", group: "Shopping", keywords: ["present", "surprise", "box", "luxury", "birthday"] },
  { id: "Shirt", name: "Clothing", group: "Shopping", keywords: ["apparel", "wear", "fashion", "shoes", "accessories"] },
  { id: "Laptop", name: "Electronics", group: "Shopping", keywords: ["computer", "gadget", "device", "tech", "mobile"] },
  { id: "Package", name: "Online Orders", group: "Shopping", keywords: ["amazon", "flipkart", "delivery", "box", "shipping"] },
  { id: "Watch", name: "Accessories", group: "Shopping", keywords: ["jewelry", "luxury", "time"] },

  // Health & Medical
  { id: "HeartPulse", name: "Health", group: "Health & Medical", keywords: ["medical", "doctor", "hospital", "clinic", "care"] },
  { id: "Stethoscope", name: "Doctor", group: "Health & Medical", keywords: ["physician", "checkup", "consultation"] },
  { id: "Pill", name: "Pharmacy", group: "Health & Medical", keywords: ["medicine", "drugs", "prescription", "vitamins"] },
  { id: "Syringe", name: "Lab Tests", group: "Health & Medical", keywords: ["blood", "test", "vaccine", "injection"] },
  { id: "Dumbbell", name: "Fitness", group: "Health & Medical", keywords: ["gym", "workout", "exercise", "sports", "yoga"] },

  // Entertainment
  { id: "Film", name: "Movies", group: "Entertainment", keywords: ["cinema", "theatre", "ticket", "show", "video"] },
  { id: "Music", name: "Music", group: "Entertainment", keywords: ["song", "concert", "audio", "spotify"] },
  { id: "Gamepad2", name: "Gaming", group: "Entertainment", keywords: ["video games", "console", "play", "hobby"] },
  { id: "Ticket", name: "Events", group: "Entertainment", keywords: ["show", "concert", "entry", "amusement"] },
  { id: "BookOpen", name: "Books", group: "Entertainment", keywords: ["read", "magazine", "hobby", "library"] },

  // Travel
  { id: "Plane", name: "Flights", group: "Travel", keywords: ["airplane", "travel", "holiday", "vacation", "trip"] },
  { id: "Map", name: "Tours", group: "Travel", keywords: ["attraction", "sightseeing", "guide", "trip"] },
  { id: "Luggage", name: "Travel Gear", group: "Travel", keywords: ["baggage", "suitcase", "pack"] },
  { id: "Hotel", name: "Hotel", group: "Travel", keywords: ["accommodation", "resort", "stay", "room"] },
  { id: "Compass", name: "Exploration", group: "Travel", keywords: ["adventure", "trip", "direction"] },

  // Education
  { id: "GraduationCap", name: "Education", group: "Education", keywords: ["school", "college", "university", "degree", "course", "tuition"] },
  { id: "Book", name: "Study Material", group: "Education", keywords: ["books", "supplies", "stationery", "notebook"] },
  { id: "PenTool", name: "Exams", group: "Education", keywords: ["test", "certification", "training"] },

  // Family & Children
  { id: "Baby", name: "Childcare", group: "Family & Children", keywords: ["kids", "children", "baby", "toys", "supplies"] },
  { id: "Users", name: "Family", group: "Family & Children", keywords: ["relatives", "support", "parents", "allowance"] },
  { id: "Flower2", name: "Events", group: "Family & Children", keywords: ["wedding", "marriage", "anniversary", "celebration"] },

  // Pets
  { id: "Dog", name: "Pet Dog", group: "Pets", keywords: ["animal", "pet", "puppy", "food", "vet"] },
  { id: "Cat", name: "Pet Cat", group: "Pets", keywords: ["animal", "pet", "kitten", "food", "vet"] },
  { id: "Bone", name: "Pet Supplies", group: "Pets", keywords: ["food", "treat", "toy", "accessory"] },

  // Personal Care
  { id: "Scissors", name: "Haircut & Salon", group: "Personal Care", keywords: ["barber", "grooming", "style", "beauty"] },
  { id: "Sparkles", name: "Cosmetics", group: "Personal Care", keywords: ["makeup", "skincare", "beauty", "spa", "massage"] },

  // Work & Business
  { id: "Briefcase", name: "Business", group: "Work & Business", keywords: ["work", "office", "professional", "career"] },
  { id: "Monitor", name: "Office Equipment", group: "Work & Business", keywords: ["computer", "software", "hardware", "desk"] },
  { id: "FileText", name: "Legal & Accounting", group: "Work & Business", keywords: ["document", "license", "registration", "contract"] },

  // Income
  { id: "IndianRupee", name: "Salary", group: "Income", keywords: ["wages", "paycheck", "income", "job", "bonus"] },
  { id: "Banknote", name: "Freelance", group: "Income", keywords: ["commission", "project", "side hustle", "income"] },
  { id: "TrendingUp", name: "Gains", group: "Income", keywords: ["profit", "dividends", "interest", "capital", "growth"] },
  
  // Banking
  { id: "Landmark", name: "Bank", group: "Banking", keywords: ["account", "branch", "banking", "finance", "institution"] },
  { id: "Safe", name: "Vault", group: "Banking", keywords: ["locker", "security", "deposit", "secure"] },

  // Payments & Cards
  { id: "CreditCard", name: "Credit Card", group: "Payments & Cards", keywords: ["debit", "card", "plastic", "visa", "mastercard"] },
  { id: "Nfc", name: "Digital Payment", group: "Payments & Cards", keywords: ["contactless", "tap", "upi", "qr", "scan"] },
  { id: "Banknote", name: "Cash", group: "Payments & Cards", keywords: ["money", "currency", "paper", "rupee", "dollar"] },
  
  // Debt & Loans
  { id: "CalendarClock", name: "EMI / Loan", group: "Debt & Loans", keywords: ["debt", "mortgage", "payment", "due", "installment"] },
  { id: "HandCoins", name: "Borrowing", group: "Debt & Loans", keywords: ["loan", "borrow", "debt", "owe"] },
  
  // Savings
  { id: "PiggyBank", name: "Savings", group: "Savings", keywords: ["fund", "save", "goal", "emergency", "reserve"] },
  { id: "Wallet", name: "Wallet", group: "Savings", keywords: ["pocket", "purse", "cash", "balance"] },
  
  // Investments
  { id: "BarChart3", name: "Stocks", group: "Investments", keywords: ["shares", "market", "trading", "equity"] },
  { id: "PieChart", name: "Mutual Funds", group: "Investments", keywords: ["portfolio", "diversification", "index", "etf"] },
  
  // Gold & Precious Metals
  { id: "Gem", name: "Precious Metals", group: "Gold & Precious Metals", keywords: ["gold", "silver", "diamond", "jewelry", "investment"] },
  { id: "Coins", name: "Coins", group: "Gold & Precious Metals", keywords: ["gold", "silver", "physical", "bullion"] },
  
  // Real Estate
  { id: "Building", name: "Real Estate", group: "Real Estate", keywords: ["apartment", "commercial", "property", "building", "flat"] },
  { id: "Signpost", name: "Land / Plot", group: "Real Estate", keywords: ["real estate", "plot", "area", "property"] },
  
  // Insurance
  { id: "Shield", name: "Insurance", group: "Insurance", keywords: ["policy", "cover", "protection", "premium", "health", "life"] },
  { id: "Umbrella", name: "Protection", group: "Insurance", keywords: ["term", "cover", "safety", "risk"] },
  
  // Taxes & Fees
  { id: "ReceiptIndianRupee", name: "Taxes", group: "Taxes & Fees", keywords: ["gst", "tax", "income tax", "filing", "government", "fee"] },
  { id: "Percent", name: "Fees", group: "Taxes & Fees", keywords: ["interest", "charge", "processing", "platform", "convenience"] },

  // People & Groups
  { id: "User", name: "Person", group: "People & Groups", keywords: ["individual", "friend", "contact", "someone"] },
  { id: "Users2", name: "Group", group: "People & Groups", keywords: ["split", "shared", "team", "friends"] },
  { id: "Handshake", name: "Settlement", group: "People & Groups", keywords: ["deal", "paid", "repayment", "agree"] },

  // Bills & Recurring
  { id: "Repeat", name: "Subscription", group: "Bills & Recurring", keywords: ["recurring", "monthly", "annual", "netflix", "prime"] },
  { id: "RefreshCw", name: "Auto-Pay", group: "Bills & Recurring", keywords: ["automatic", "deduction", "mandate", "recurring"] },

  // Transfers
  { id: "ArrowLeftRight", name: "Transfer", group: "Transfers", keywords: ["send", "receive", "exchange", "internal", "bank transfer"] },
  { id: "Send", name: "Send Money", group: "Transfers", keywords: ["pay", "upi", "wire", "remit"] },

  // General Finance
  { id: "IndianRupee", name: "Rupee", group: "General Finance", keywords: ["money", "currency", "india", "inr"] },
  { id: "Coins", name: "Coins", group: "General Finance", keywords: ["money", "currency", "cash"] },
  { id: "Calculator", name: "Budget", group: "General Finance", keywords: ["calculate", "math", "plan", "finance"] },
  { id: "Folder", name: "Other", group: "Other", keywords: ["misc", "category", "general", "file"] },
];

/**
 * Gets a Lucide component safely by string ID.
 * Resolves to Folder if not found, to preserve rendering for deprecated icons.
 */
export const getIconComponent = (id: string) => {
  const IconCmp = (LucideIcons as any)[id];
  return IconCmp || LucideIcons.Folder;
};
