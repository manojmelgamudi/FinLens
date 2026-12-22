import { db } from "../db/db";
import { Category } from "../types/types";

export const DEFAULT_CATEGORIES: Partial<Category>[] = [
  {
    id: "cat_food",
    name: "Food & Dining",
    icon: "Utensils",
    color: "#ff9500",
    type: "expense",
  },
  {
    id: "cat_groceries",
    name: "Groceries",
    icon: "ShoppingCart",
    color: "#34c759",
    type: "expense",
  },
  {
    id: "cat_transport",
    name: "Transportation",
    icon: "Car",
    color: "#5ac8fa",
    type: "expense",
  },
  {
    id: "cat_shopping",
    name: "Shopping",
    icon: "ShoppingBag",
    color: "#ff2d55",
    type: "expense",
  },
  {
    id: "cat_housing",
    name: "Housing",
    icon: "Home",
    color: "#5856d6",
    type: "expense",
  },
  {
    id: "cat_salary",
    name: "Salary",
    icon: "Briefcase",
    color: "#34c759",
    type: "income",
  },
  {
    id: "cat_investments",
    name: "Investments",
    icon: "TrendingUp",
    color: "#007aff",
    type: "both",
  },
  {
    id: "cat_income",
    name: "Income",
    icon: "Wallet",
    color: "#34c759",
    type: "income",
  },
  {
    id: "cat_utilities",
    name: "Utilities",
    icon: "Zap",
    color: "#ffcc00",
    type: "expense",
  },
  {
    id: "cat_travel",
    name: "Travel",
    icon: "Plane",
    color: "#5ac8fa",
    type: "expense",
  },
  {
    id: "cat_clothing",
    name: "Clothing & Fashion",
    icon: "Shirt",
    color: "#ff2d55",
    type: "expense",
  },
  {
    id: "cat_electronics",
    name: "Electronics",
    icon: "Smartphone",
    color: "#8e8e93",
    type: "expense",
  },
  {
    id: "cat_health",
    name: "Health & Medical",
    icon: "HeartPulse",
    color: "#ff3b30",
    type: "expense",
  },
  {
    id: "cat_fitness",
    name: "Fitness & Wellness",
    icon: "Activity",
    color: "#4cd964",
    type: "expense",
  },
  {
    id: "cat_personal_care",
    name: "Personal Care",
    icon: "Smile",
    color: "#ff9500",
    type: "expense",
  },
  {
    id: "cat_family",
    name: "Family & Children",
    icon: "Users",
    color: "#5856d6",
    type: "expense",
  },
  {
    id: "cat_education",
    name: "Education",
    icon: "GraduationCap",
    color: "#007aff",
    type: "expense",
  },
  {
    id: "cat_pets",
    name: "Pets",
    icon: "PawPrint",
    color: "#ff9500",
    type: "expense",
  },
  {
    id: "cat_entertainment",
    name: "Entertainment",
    icon: "Film",
    color: "#af52de",
    type: "expense",
  },
  {
    id: "cat_hobbies",
    name: "Hobbies",
    icon: "Palette",
    color: "#ff3b30",
    type: "expense",
  },
  {
    id: "cat_sports",
    name: "Sports & Recreation",
    icon: "Trophy",
    color: "#4cd964",
    type: "expense",
  },
  {
    id: "cat_subscriptions",
    name: "Subscriptions",
    icon: "Repeat",
    color: "#5ac8fa",
    type: "expense",
  },
  {
    id: "cat_bills",
    name: "Bills & Payments",
    icon: "FileText",
    color: "#ffcc00",
    type: "expense",
  },
  {
    id: "cat_insurance",
    name: "Insurance",
    icon: "Shield",
    color: "#5856d6",
    type: "expense",
  },
  {
    id: "cat_taxes",
    name: "Taxes",
    icon: "Building",
    color: "#8e8e93",
    type: "expense",
  },
  {
    id: "cat_banking",
    name: "Banking & Fees",
    icon: "Landmark",
    color: "#8e8e93",
    type: "expense",
  },
  {
    id: "cat_debt",
    name: "Debt & Loans",
    icon: "CreditCard",
    color: "#ff3b30",
    type: "both",
  },
  {
    id: "cat_savings",
    name: "Savings",
    icon: "PiggyBank",
    color: "#34c759",
    type: "both",
  },
  {
    id: "cat_gifts",
    name: "Gifts & Donations",
    icon: "Gift",
    color: "#ff2d55",
    type: "expense",
  },
  {
    id: "cat_business",
    name: "Business",
    icon: "BriefcaseBusiness",
    color: "#5856d6",
    type: "both",
  },
  {
    id: "cat_work",
    name: "Work & Professional",
    icon: "Laptop",
    color: "#007aff",
    type: "expense",
  },
  {
    id: "cat_government",
    name: "Government & Legal",
    icon: "Scale",
    color: "#8e8e93",
    type: "expense",
  },
  {
    id: "cat_charity",
    name: "Charity",
    icon: "Heart",
    color: "#ff2d55",
    type: "expense",
  },
  {
    id: "cat_cash",
    name: "Cash & ATM",
    icon: "Banknote",
    color: "#34c759",
    type: "both",
  },
  {
    id: "cat_transfers",
    name: "Transfers",
    icon: "ArrowRightLeft",
    color: "#5ac8fa",
    type: "both",
  },
  {
    id: "cat_people",
    name: "People & Friends",
    icon: "User",
    color: "#5856d6",
    type: "both",
  },
  {
    id: "cat_groups",
    name: "Groups & Splits",
    icon: "UsersRound",
    color: "#007aff",
    type: "both",
  },
  {
    id: "cat_misc",
    name: "Miscellaneous",
    icon: "Archive",
    color: "#8e8e93",
    type: "expense",
  },
  {
    id: "cat_other",
    name: "Other",
    icon: "HelpCircle",
    color: "#8e8e93",
    type: "expense",
  },
];

export const loadDefaultCategories = async () => {
  const existingCats = await db.categories.toArray();
  const existingIds = new Set(existingCats.map(c => c.id));
  const existingNames = new Set(existingCats.map(c => c.name.trim().toLowerCase()));
  
  const now = Date.now();
  const catsToAdd = DEFAULT_CATEGORIES.filter(
    c => (!c.id || !existingIds.has(c.id)) && (!c.name || !existingNames.has(c.name.trim().toLowerCase()))
  )
    .map((c) => ({
      ...c,
      createdAt: now,
      updatedAt: now,
    })) as Category[];
    
  if (catsToAdd.length > 0) {
    await db.categories.bulkAdd(catsToAdd);
  }
};
