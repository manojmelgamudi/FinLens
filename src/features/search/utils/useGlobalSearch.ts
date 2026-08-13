import { useState, useMemo } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { db } from "@/src/features/core/db/db";

export function useGlobalSearch(initialQuery = "") {
  const [query, setQuery] = useState(initialQuery);
  
  const allTransactions = useLiveQuery(() => db.transactions.toArray()) || [];
  const allPeople = useLiveQuery(() => db.people.toArray()) || [];
  const allAccounts = useLiveQuery(() => db.accounts.toArray()) || [];
  const allCategories = useLiveQuery(() => db.categories.toArray()) || [];
  const allRecurring = useLiveQuery(() => db.recurringItems.toArray()) || [];
  const allLoans = useLiveQuery(() => db.loans.toArray()) || [];

  const results = useMemo(() => {
    if (!query.trim()) return null;
    const q = query.toLowerCase().trim();
    
    const transactions = allTransactions
      .filter((t) => !t.isDeleted && (
          t.category?.toLowerCase().includes(q) ||
          t.note?.toLowerCase().includes(q) ||
          t.amount.toString().includes(q)
      ))
      .sort((a, b) => b.createdAt - a.createdAt)
      .slice(0, 5);
      
    const people = allPeople
      .filter((p) => !p.isDeleted && p.name.toLowerCase().includes(q))
      .slice(0, 3);
      
    const accounts = allAccounts
      .filter((a) => !a.isDeleted && a.name.toLowerCase().includes(q))
      .slice(0, 3);
      
    const categories = allCategories
      .filter((c) => !c.isDeleted && c.name.toLowerCase().includes(q))
      .slice(0, 3);
      
    const recurring = allRecurring
      .filter((r) => !r.isDeleted && (
          r.type === "bill" || r.type === "subscription" ||
          r.type === "recurring_expense" || r.type === "recurring_income"
        ) && r.name.toLowerCase().includes(q))
      .slice(0, 4);
      
    const loans = allLoans
      .filter((l) => !l.isDeleted && l.name.toLowerCase().includes(q))
      .slice(0, 3);
      
    return { transactions, people, accounts, categories, recurring, loans };
  }, [query, allTransactions, allPeople, allAccounts, allCategories, allRecurring, allLoans]);

  const hasResults = useMemo(() => {
    if (!results) return false;
    return results.transactions.length > 0 || 
           results.people.length > 0 || 
           results.accounts.length > 0 || 
           results.categories.length > 0 || 
           results.recurring.length > 0 || 
           results.loans.length > 0;
  }, [results]);

  return {
    query,
    setQuery,
    results,
    hasResults,
    allPeople
  };
}
