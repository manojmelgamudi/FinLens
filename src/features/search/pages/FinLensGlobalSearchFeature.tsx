import React, { useState, useEffect, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import {
  Search,
  ChevronLeft,
  X,
  History,
  TrendingDown,
  TrendingUp,
  Users,
  Wallet,
  Landmark,
  PiggyBank,
  Folder,
  CalendarClock
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { GlobalSearchService } from "../services/globalSearchService";
import { GlobalSearchItem, SearchResultType } from "../types/search";
import { formatCurrency } from "@/src/features/core/utils/utils";
import { TransactionDetailSheet } from "@/src/features/timeline/components/TransactionDetailSheet";
import { useLiveQuery } from "dexie-react-hooks";
import { db } from "@/src/features/core/db/db";

export function FinLensGlobalSearchFeature() {
  const navigate = useNavigate();
  const [query, setQuery] = useState("");
  const [index, setIndex] = useState<GlobalSearchItem[]>([]);
  const [recentSearches, setRecentSearches] = useState<string[]>([]);
  const [filterType, setFilterType] = useState<SearchResultType | "all">("all");
  
  const [selectedTxId, setSelectedTxId] = useState<string | null>(null);
  
  // Live query for selected transaction if it's a transaction
  const selectedTx = useLiveQuery(
    () => selectedTxId ? db.transactions.get(selectedTxId) : undefined,
    [selectedTxId]
  );

  useEffect(() => {
    GlobalSearchService.buildIndex().then(data => setIndex(data));
    setRecentSearches(GlobalSearchService.getRecentSearches());
  }, []);

  const results = useMemo(() => {
    return GlobalSearchService.search(index, query, filterType);
  }, [index, query, filterType]);

  const groupedResults = useMemo(() => {
    const groups: Record<string, GlobalSearchItem[]> = {};
    results.forEach(r => {
      if (!groups[r.type]) groups[r.type] = [];
      groups[r.type].push(r);
    });
    return groups;
  }, [results]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (query.trim()) {
      GlobalSearchService.saveRecentSearch(query);
      setRecentSearches(GlobalSearchService.getRecentSearches());
    }
  };

  const handleClearRecent = () => {
    GlobalSearchService.clearRecentSearches();
    setRecentSearches([]);
  };
  
  const handleRemoveRecent = (e: React.MouseEvent, q: string) => {
    e.stopPropagation();
    GlobalSearchService.removeRecentSearch(q);
    setRecentSearches(GlobalSearchService.getRecentSearches());
  };

  const handleSelectRecent = (q: string) => {
    setQuery(q);
    GlobalSearchService.saveRecentSearch(q);
    setRecentSearches(GlobalSearchService.getRecentSearches());
  };

  const handleResultClick = (item: GlobalSearchItem) => {
    GlobalSearchService.saveRecentSearch(query);
    setRecentSearches(GlobalSearchService.getRecentSearches());

    if (item.type === "transaction" && item.entityId) {
      setSelectedTxId(item.entityId);
      return;
    }

    if (item.route) {
      if (item.type === "archived_account" && item.entityId) {
         navigate('/settings/archived-accounts');
         return;
      }
      
      // Navigate passing openEntityId for sheets if supported (like loans, savings)
      navigate(item.route, { state: { openEntityId: item.entityId } });
    }
  };

  const renderIcon = (type: SearchResultType) => {
    switch (type) {
      case "transaction": return <Wallet size={20} className="text-blue-500" />;
      case "person": return <Users size={20} className="text-purple-500" />;
      case "account": return <Landmark size={20} className="text-emerald-500" />;
      case "debt": return <TrendingDown size={20} className="text-red-500" />;
      case "investment": return <TrendingUp size={20} className="text-emerald-500" />;
      case "saving_goal": return <PiggyBank size={20} className="text-pink-500" />;
      case "budget": return <Folder size={20} className="text-amber-500" />;
      case "category": return <Folder size={20} className="text-indigo-500" />;
      case "recurring": return <CalendarClock size={20} className="text-orange-500" />;
      case "archived_account": return <Folder size={20} className="text-gray-500" />;
      default: return <Search size={20} />;
    }
  };
  
  const renderLabel = (type: string) => {
    if (type === "archived_account") return "ARCHIVED PEOPLE & DEBTS";
    return type.replace("_", " ").toUpperCase();
  };

  const quickSearches = [
    { label: "Transactions", type: "transaction" as const },
    { label: "People", type: "person" as const },
    { label: "Debts", type: "debt" as const },
    { label: "Investments", type: "investment" as const },
    { label: "Savings", type: "saving_goal" as const },
    { label: "Budgets", type: "budget" as const },
  ];

  return (
    <div className="flex flex-col absolute inset-0 w-full bg-background overflow-hidden">
      <header className="relative w-full z-20 shadow-sm pt-safe-top-16 pb-4 px-5 flex flex-col space-y-4 bg-gradient-to-br from-blue-600 via-cyan-500 to-emerald-500 rounded-b-[32px]">
        <div className="relative z-10 flex items-center space-x-3 text-white">
          <button onClick={() => navigate(-1)} className="p-2 -ml-2 rounded-full hover:bg-white/20 transition-colors">
            <ChevronLeft size={24} />
          </button>
          <div className="flex-1 font-bold text-[22px] tracking-wide">
            Search FinLens
          </div>
        </div>

        <form onSubmit={handleSearchSubmit} className="relative z-10">
          <div className="relative flex items-center">
            <Search size={20} className="absolute left-4 text-white/70 z-10 pointer-events-none" />
            <input
              type="text"
              placeholder="Search transactions, people, debts..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="w-full bg-white/20 dark:bg-black/20 backdrop-blur-md text-white placeholder:text-white/70 rounded-2xl py-3.5 pl-11 pr-11 focus:outline-none focus:ring-1 focus:ring-white transition-all text-[16px]"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery("")}
                className="absolute right-4 text-white/70 hover:text-white z-10"
              >
                <X size={20} />
              </button>
            )}
          </div>
        </form>

      </header>

      <main className="flex-1 overflow-y-auto px-4 py-6 bg-background">
        <AnimatePresence mode="popLayout">
          {!query.trim() ? (
            <motion.div
              key="idle-state"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="space-y-8 h-full flex flex-col"
            >
              {recentSearches.length > 0 ? (
                <div className="space-y-3">
                  <div className="flex items-center justify-between px-1">
                    <h3 className="text-[14px] font-semibold text-text-secondary uppercase tracking-wider">Recent Searches</h3>
                    <button onClick={handleClearRecent} className="text-[13px] text-brand-primary font-medium hover:opacity-80">
                      Clear All
                    </button>
                  </div>
                  <div className="space-y-1">
                    {recentSearches.map((q, i) => (
                      <div
                        key={i}
                        onClick={() => handleSelectRecent(q)}
                        className="flex items-center justify-between p-3 bg-surface hover:bg-surface/80 rounded-xl transition-colors cursor-pointer"
                      >
                        <div className="flex items-center text-text-primary">
                          <History size={18} className="mr-3 text-text-secondary/70" />
                          <span className="text-[15px] font-medium">{q}</span>
                        </div>
                        <button onClick={(e) => handleRemoveRecent(e, q)} className="p-2 text-text-secondary/50 hover:text-text-primary">
                          <X size={16} />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="flex flex-col items-center justify-start flex-1 text-center pt-16 px-4">
                  <div className="w-16 h-16 bg-surface rounded-full flex items-center justify-center mb-4 shadow-sm border border-border/50">
                    <Search size={28} className="text-text-secondary/50" />
                  </div>
                  <h3 className="text-[18px] font-bold text-text-primary mb-1">Type to search anything in FinLens</h3>
                  <p className="text-[15px] text-text-secondary max-w-[240px]">
                    Find your transactions, people, debts, investments, and more.
                  </p>
                </div>
              )}
            </motion.div>
          ) : results.length > 0 ? (
            <motion.div
              key="results"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="space-y-6"
            >
              {(Object.entries(groupedResults) as [string, GlobalSearchItem[]][]).map(([type, items]) => (
                <div key={type} className="space-y-3">
                  <h3 className="text-[13px] font-bold text-text-secondary uppercase tracking-wider px-2">
                    {renderLabel(type)}
                  </h3>
                  <div className="space-y-2">
                    {items.map((item, idx) => (
                      <div
                        key={`${item.type}-${item.id || "res"}-${idx}`}
                        onClick={() => handleResultClick(item)}
                        className="flex items-center p-4 bg-surface rounded-2xl border border-border/60 hover:shadow-sm transition-all active:scale-[0.98] cursor-pointer"
                      >
                        <div className="w-12 h-12 rounded-full bg-brand-primary/10 flex items-center justify-center mr-4 shrink-0">
                           {item.metadata?.avatarUrl ? (
                              <img src={item.metadata.avatarUrl} alt="" className="w-full h-full rounded-full object-cover" />
                           ) : renderIcon(item.type)}
                        </div>
                        <div className="flex-1 min-w-0 mr-3">
                          <h4 className="text-[16px] font-bold text-text-primary truncate">{item.title}</h4>
                          <p className="text-[13px] text-text-secondary truncate mt-0.5">{item.subtitle}</p>
                        </div>
                        {item.amount !== undefined && (
                          <div className="text-right">
                            <span className="text-[16px] font-bold text-text-primary">
                              {formatCurrency(item.amount)}
                            </span>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </motion.div>
          ) : (
            <motion.div
              key="empty"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="flex flex-col items-center justify-center py-20 text-center px-4"
            >
              <div className="w-16 h-16 bg-surface rounded-full flex items-center justify-center mb-4 shadow-sm border border-border/50">
                <Search size={28} className="text-text-secondary/50" />
              </div>
              <h3 className="text-[18px] font-bold text-text-primary mb-1">No results found</h3>
              <p className="text-[15px] text-text-secondary max-w-[240px]">
                Try searching by name, category, person, or amount.
              </p>
            </motion.div>
          )}
        </AnimatePresence>
      </main>
      
      {selectedTx && (
        <TransactionDetailSheet
          transaction={selectedTx}
          onClose={() => setSelectedTxId(null)}
          onEdit={() => {
            setSelectedTxId(null);
            navigate(`/edit/${selectedTx.id}`);
          }}
          onDelete={async () => {
             const { TransactionEngine } = await import("@/src/features/timeline/utils/transactions");
             if(selectedTx.id) await TransactionEngine.delete(selectedTx.id);
             setSelectedTxId(null);
             // Rebuild index after delete
             GlobalSearchService.buildIndex().then(data => setIndex(data));
          }}
        />
      )}
    </div>
  );
}
