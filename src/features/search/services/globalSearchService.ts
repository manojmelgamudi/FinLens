import { db } from "@/src/features/core/db/db";
import { GlobalSearchItem, SearchResultType } from "../types/search";

const RECENT_SEARCHES_KEY = "finlens_recent_searches";

export class GlobalSearchService {
  /**
   * Fetch and normalize all data into a unified array of GlobalSearchItem.
   * This is cached or rebuilt periodically/on-demand.
   */
  static async buildIndex(): Promise<GlobalSearchItem[]> {
    const items: GlobalSearchItem[] = [];

    // Transactions
    const transactions = await db.transactions.filter(t => !t.isDeleted).toArray();
    transactions.forEach(t => {
      items.push({
        id: `tx_${t.id}`,
        type: "transaction",
        title: t.title || t.category || "Transaction",
        subtitle: t.category,
        searchableText: `${t.title || ""} ${t.note || ""} ${t.category} ${t.amount}`.toLowerCase(),
        amount: t.amount,
        date: t.date,
        entityId: t.id,
        route: `/transactions`,
        metadata: { type: t.type }
      });
    });

    // People
    const people = await db.people.filter(p => !p.isDeleted && !p.isGroupOnly).toArray();
    people.forEach(p => {
      items.push({
        id: `person_${p.id}`,
        type: p.isArchived ? "archived_account" : "person",
        title: p.name,
        subtitle: p.isArchived ? "Archived Person" : "Person",
        searchableText: p.name.toLowerCase(),
        entityId: p.id,
        route: `/person/${p.id}`,
        metadata: { avatarUrl: p.avatarUrl }
      });
    });

    // People Agreements
    const agreements = await db.peopleAgreements.filter(a => !a.isDeleted).toArray();
    agreements.forEach(ag => {
      const person = people.find(p => p.id === ag.personId);
      items.push({
        id: `pag_${ag.id}`,
        type: "person",
        title: ag.title || (person ? `${ag.direction === "lent" ? "Lent to" : "Borrowed from"} ${person.name}` : "Agreement"),
        subtitle: person ? person.name : "People Agreement",
        searchableText: `${ag.title || ""} ${person?.name || ""} ${ag.notes || ""}`.toLowerCase(),
        amount: ag.principalAmount,
        date: ag.startDate,
        entityId: ag.personId,
        route: `/person/${ag.personId}`,
      });
    });

    // Debts (Loans)
    const loans = await db.loans.filter(l => !l.isDeleted).toArray();
    loans.forEach(l => {
      items.push({
        id: `loan_${l.id}`,
        type: l.isArchived ? "archived_account" : "debt",
        title: l.name,
        subtitle: l.isArchived ? "Archived Debt" : (l.type === "given" ? "Given Debt" : "Received Debt"),
        searchableText: `${l.name} ${l.creditorName || ""} ${l.notes || ""}`.toLowerCase(),
        amount: l.principalAmount,
        date: l.startDate,
        entityId: l.id,
        route: `/loans`
      });
    });

    // Investments (Simple Register)
    const investments = await db.investments.filter(i => !i.isDeleted).toArray();
    investments.forEach(i => {
      items.push({
        id: `inv_${i.id}`,
        type: "investment",
        title: i.name,
        subtitle: i.investmentType || i.category || i.type,
        searchableText: `${i.name} ${i.investmentType || ""} ${i.category || ""} ${i.type}`.toLowerCase(),
        amount: i.amountInvested ?? i.investedAmount ?? 0,
        entityId: i.id,
        route: `/investments`
      });
    });

    // Savings Goals
    const savings = await db.savingsGoals.filter(s => !s.isDeleted).toArray();
    savings.forEach(s => {
      items.push({
        id: `save_${s.id}`,
        type: "saving_goal",
        title: s.name,
        subtitle: "Savings Goal",
        searchableText: `${s.name} ${s.notes || ""}`.toLowerCase(),
        amount: s.targetAmount,
        entityId: s.id,
        route: `/savings`
      });
    });

    // Budgets
    const budgets = await db.budgets.filter(b => !b.isDeleted).toArray();
    budgets.forEach(b => {
      items.push({
        id: `budget_${b.id}`,
        type: "budget",
        title: b.name,
        subtitle: `${b.period} Budget - ${b.category}`,
        searchableText: `${b.name} ${b.category}`.toLowerCase(),
        amount: b.amount,
        entityId: b.id,
        route: `/budgets`
      });
    });

    // Categories
    const categories = await db.categories.filter(c => !c.isDeleted && !c.isArchived).toArray();
    categories.forEach(c => {
      items.push({
        id: `cat_${c.id}`,
        type: "category",
        title: c.name,
        subtitle: "Category",
        searchableText: c.name.toLowerCase(),
        entityId: c.id,
        route: `/categories`
      });
    });

    // Recurring
    const recurring = await db.recurringItems.filter(r => !r.isDeleted).toArray();
    recurring.forEach(r => {
      items.push({
        id: `rec_${r.id}`,
        type: "recurring",
        title: r.name,
        subtitle: `${r.frequency} - ${r.category}`,
        searchableText: `${r.name} ${r.category} ${r.notes || ""}`.toLowerCase(),
        amount: r.amount,
        date: r.nextDueDate,
        entityId: r.id,
        route: `/recurring`
      });
    });

    return items;
  }

  /**
   * Search the index with text and filter.
   */
  static search(index: GlobalSearchItem[], query: string, filterType?: SearchResultType | "all"): GlobalSearchItem[] {
    const q = query.toLowerCase().trim();
    if (!q) return [];

    const isNumericQuery = !isNaN(Number(q)) && q.length > 0;
    const numQ = Number(q);

    let results = index.filter(item => {
      if (filterType && filterType !== "all" && item.type !== filterType) {
        return false;
      }
      
      const textMatch = item.searchableText.includes(q);
      const amountMatch = isNumericQuery && item.amount !== undefined && item.amount === numQ;
      
      return textMatch || amountMatch;
    });

    // Ranking
    results = results.map(item => {
      let score = 0;
      const titleLower = item.title.toLowerCase();
      
      if (titleLower === q) score += 100; // Exact match
      else if (titleLower.startsWith(q)) score += 50; // Starts with
      else if (titleLower.includes(q)) score += 25; // Contains in title
      
      if (item.subtitle && item.subtitle.toLowerCase().includes(q)) score += 10;
      if (isNumericQuery && item.amount === numQ) score += 50;
      
      return { ...item, matchScore: score };
    });

    results.sort((a, b) => {
      if (a.matchScore !== b.matchScore) {
        return (b.matchScore || 0) - (a.matchScore || 0); // Descending score
      }
      // Fallback to alphabetical
      return a.title.localeCompare(b.title);
    });

    return results;
  }

  static getRecentSearches(): string[] {
    try {
      const data = localStorage.getItem(RECENT_SEARCHES_KEY);
      return data ? JSON.parse(data) : [];
    } catch {
      return [];
    }
  }

  static saveRecentSearch(query: string) {
    const q = query.trim();
    if (!q) return;
    
    try {
      const recent = this.getRecentSearches();
      const newRecent = [q, ...recent.filter(item => item.toLowerCase() !== q.toLowerCase())].slice(0, 10);
      localStorage.setItem(RECENT_SEARCHES_KEY, JSON.stringify(newRecent));
    } catch (e) {
      console.error("Failed to save recent search", e);
    }
  }

  static removeRecentSearch(query: string) {
    try {
      const recent = this.getRecentSearches();
      const newRecent = recent.filter(item => item.toLowerCase() !== query.toLowerCase());
      localStorage.setItem(RECENT_SEARCHES_KEY, JSON.stringify(newRecent));
    } catch (e) {
      console.error("Failed to remove recent search", e);
    }
  }

  static clearRecentSearches() {
    localStorage.removeItem(RECENT_SEARCHES_KEY);
  }
}
