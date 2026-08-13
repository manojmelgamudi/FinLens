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
];

export const loadDefaultCategories = async () => {
  const count = await db.categories.count();
  if (count === 0) {
    const now = Date.now();
    const cats = DEFAULT_CATEGORIES.map((c) => ({
      ...c,
      createdAt: now,
      updatedAt: now,
    })) as Category[];
    await db.categories.bulkAdd(cats);
  }
};
