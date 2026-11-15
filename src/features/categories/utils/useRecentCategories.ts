import { useMemo } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { db } from "@/src/features/core/db/db";
import { Category, Transaction } from "@/src/features/core/types/types";

export interface GetRecentlyUsedCategoriesOptions {
  categories: Category[];
  transactions: Transaction[];
  type?: string;
  limit?: number;
}

export function getRecentlyUsedCategories({
  categories,
  transactions,
  type,
  limit = 5,
}: GetRecentlyUsedCategoriesOptions): Category[] {
  const isIncomeLike = [
    "income",
    "loan_received",
    "refund",
    "adjustment",
    "investment_sell",
  ].includes(type || "");

  const isExpenseLike = [
    "expense",
    "loan_given",
    "loan_payment",
    "bill_payment",
    "subscription",
    "investment_buy",
    "group_expense"
  ].includes(type || "");

  // Filter transactions by type if requested
  const relevantTransactions = transactions.filter((t) => {
    if (!type) return true;
    if (isIncomeLike) {
      return ["income", "loan_received", "refund", "adjustment", "investment_sell"].includes(t.type);
    }
    if (isExpenseLike) {
      return ["expense", "loan_given", "loan_payment", "bill_payment", "subscription", "investment_buy", "group_expense"].includes(t.type);
    }
    return t.type === type;
  });

  // Sort by date (newest first)
  const sortedTransactions = [...relevantTransactions].sort((a, b) => {
    const dateDiff = new Date(b.date).getTime() - new Date(a.date).getTime();
    if (dateDiff === 0) {
      return (b.createdAt || 0) - (a.createdAt || 0);
    }
    return dateDiff;
  });

  const recentCategories: Category[] = [];
  const seenNames = new Set<string>();

  for (const t of sortedTransactions) {
    if (recentCategories.length >= limit) break;
    
    if (!t.category) continue;

    const matchingCategory = categories.find(
      (c) =>
        (t.categoryId && c.id === t.categoryId) ||
        (t.category && c.name.toLowerCase() === t.category.toLowerCase())
    );

    if (matchingCategory) {
      const canonicalName = matchingCategory.name.toLowerCase();
      if (!seenNames.has(canonicalName)) {
        seenNames.add(canonicalName);
        recentCategories.push(matchingCategory);
      }
    }
  }

  return recentCategories;
}

export function useRecentCategories(
  categories: Category[],
  type?: string,
  limit: number = 5
) {
  const transactions = useLiveQuery(() => db.transactions.toArray()) || [];

  return useMemo(() => {
    return getRecentlyUsedCategories({
      categories,
      transactions,
      type,
      limit,
    });
  }, [categories, transactions, type, limit]);
}
