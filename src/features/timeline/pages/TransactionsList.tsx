import React, { useState, useEffect } from "react";
import { createPortal } from "react-dom";
import { useLiveQuery } from "dexie-react-hooks";
import {
  ArrowDown,
  ArrowUp,
  Search,
  Trash2,
  Edit2,
  Wallet,
  Repeat,
  Undo2,
  X
} from "lucide-react";
import {
  motion,
  useMotionValue,
  useTransform,
  AnimatePresence,
} from "motion/react";
import { useNavigate, useLocation } from "react-router-dom";
import { db } from "@/src/features/core/db/db";
import { useToast } from "@/src/features/core/context/ToastContext";
import { DateUtils } from "@/src/features/core/utils/dateUtils";
import { FilterChip } from "@/src/features/core/components/FilterChip";
import { formatCurrency } from "@/src/features/core/utils/utils";
import { Transaction } from "@/src/features/core/types/types";
import { TransactionDetailSheet } from "@/src/features/timeline/components/TransactionDetailSheet";
import { TransactionEngine } from "@/src/features/timeline/utils/transactions";
const TYPES = [
  "All",
  "Expense",
  "Income",
  "Lent",
  "Borrowed",
  "Loan Repayments",
  "Transfer",
  "Interest",
  "Bill Payment",
  "Subscription",
  "Investment Buy",
  "Investment Sell",
  "Saving",
  "Adjustment",
];
import { getTransactionStyling } from "@/src/features/timeline/utils/iconMapping";
import { TransactionDisplayIcon } from "@/src/features/timeline/components/TransactionDisplayIcon";
import { resolveTransactionDisplay } from "@/src/features/timeline/utils/transactionDisplay";
import { useTransactionDisplayContext } from "@/src/features/timeline/utils/useTransactionDisplayContext";
import { TransactionListItem } from "@/src/features/timeline/components/TransactionListItem";

import { usePageState } from "@/src/features/core/hooks/usePageState";
import { useScrollRestoration } from "@/src/features/core/hooks/useScrollRestoration";

export function TransactionsList() {
  const allTransactions = useLiveQuery(() => db.transactions.orderBy("date").reverse().toArray(), []) || [];
  const displayContext = useTransactionDisplayContext();
  const transactions = allTransactions.filter((t) => !t.isDeleted);
  const [{ searchTerm, filterType }, setPageState] = usePageState({
    searchTerm: "",
    filterType: "All",
  });
  const setSearchTerm = (term: string) => setPageState({ searchTerm: term });
  const setFilterType = (type: string) => setPageState({ filterType: type });
  const navigate = useNavigate();
  const location = useLocation();
  const hasOpenedRef = React.useRef(false);
  const [lastDeletedId, setLastDeletedId] = useState<string | null>(null);
  const [selectedTx, setSelectedTx] = useState<Transaction | null>(null);
  const mainRef = React.useRef<HTMLElement>(null);

  useScrollRestoration("transactions-list", mainRef);

  useEffect(() => {
    if (location.state?.openEntityId && transactions.length > 0 && !hasOpenedRef.current) {
      const tx = transactions.find((t) => t.id === location.state.openEntityId);
      if (tx) {
        hasOpenedRef.current = true;
        setSelectedTx(tx);
      }
    }
  }, [location.state, transactions]);

  // Derived filters from location.state
  const state = location.state as {
    filterCategory?: string;
    filterMerchant?: string;
    filterPeriod?: string;
    filterDateRange?: { start: Date | string; end: Date | string };
    filterType?: string;
  } | null;

  const hasAdvancedFilters = !!(state?.filterCategory || state?.filterMerchant || state?.filterPeriod || state?.filterDateRange || (state?.filterType && state.filterType !== "All"));

  const clearAdvancedFilters = () => {
    navigate("/transactions", { replace: true, state: {} });
    setFilterType("All");
    setSearchTerm("");
  };

  useEffect(() => {
    if (state?.filterType && state.filterType !== filterType) {
      // Find a matching chip if it exists, otherwise we'll just use it in the filter logic silently
      const validTypes = ["All", "Income", "Expense", "Transfer", "Lent", "Borrowed", "Loan Repayments"];
      const match = validTypes.find(t => t.toLowerCase().replace(/ /g, "_") === state.filterType?.toLowerCase() || t.toLowerCase() === state.filterType?.toLowerCase());
      if (match) {
        setFilterType(match);
      }
    }
  }, [state?.filterType]);

  const filteredTransactions = transactions.filter((t) => {
    const { primaryLabel, secondaryLabel } = resolveTransactionDisplay(t, displayContext);
    const matchesSearch =
      primaryLabel.toLowerCase().includes(searchTerm.toLowerCase()) ||
      secondaryLabel.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (t.note && t.note.toLowerCase().includes(searchTerm.toLowerCase()));
    let matchesType = false;
    if (filterType === "All") {
      matchesType = true;
    } else if (filterType === "Lent") {
      matchesType = t.type === "loan_given";
    } else if (filterType === "Borrowed") {
      matchesType = t.type === "loan_received";
    } else if (filterType === "Loan Repayments") {
      matchesType = t.type === "loan_payment" || t.type === "refund";
    } else {
      matchesType = t.type === filterType.toLowerCase().replace(/ /g, "_");
    }
    
    // Advanced filters
    let matchesCategory = true;
    if (state?.filterCategory) {
      matchesCategory = t.category.toLowerCase() === state.filterCategory.toLowerCase();
    }
    
    let matchesMerchant = true;
    if (state?.filterMerchant) {
      const merchant = t.note ? t.note.split(" ")[0].trim() : "";
      matchesMerchant = merchant.toLowerCase() === state.filterMerchant.toLowerCase();
    }
    
    let matchesDate = true;
    if (state?.filterDateRange) {
      const tDate = t.date.includes("T") ? t.date : `${t.date}T00:00:00`;
      const tTime = new Date(tDate).getTime();
      const start = new Date(state.filterDateRange.start).getTime();
      const end = new Date(state.filterDateRange.end).getTime();
      matchesDate = tTime >= start && tTime <= end;
    }
    
    let matchesAdvancedType = true;
    if (state?.filterType && filterType === "All") {
       matchesAdvancedType = t.type === state.filterType;
    }

    return matchesSearch && matchesType && matchesCategory && matchesMerchant && matchesDate && matchesAdvancedType;
  });
  const groupTransactions = () => {
    const todayYMD = DateUtils.todayCalendarDate();
    const yesterdayYMD = DateUtils.addCalendarDays(todayYMD, -1);
    
    const groups: { [key: string]: Transaction[] } = {};
    filteredTransactions.forEach((t) => {
      const tYMD = DateUtils.getCalendarDate(t.date);
      
      let key = "";
      if (tYMD === todayYMD) {
        key = "Today";
      } else if (tYMD === yesterdayYMD) {
        key = "Yesterday";
      } else {
        key = DateUtils.formatDateOnly(tYMD, {
          month: "long",
          day: "numeric",
          year: "numeric",
        });
      }
      if (!groups[key]) {
        groups[key] = [];
      }
      groups[key].push(t);
    });
    return groups;
  };
  const grouped = groupTransactions();
  const handleDelete = async (id: string) => {
    await TransactionEngine.delete(id);
    setLastDeletedId(id);
    setTimeout(() => {
      setLastDeletedId((current) => (current === id ? null : current));
    }, 5000);
  };
  const handleUndo = async () => {
    if (lastDeletedId) {
      await TransactionEngine.undoDelete(lastDeletedId);
      setLastDeletedId(null);
    }
  };
  const handleRowClick = (t: Transaction) => {
    if (t.personId) {
      navigate(`/person/${t.personId}`);
    } else {
      setSelectedTx(t);
    }
  };
  return (
    <div className="flex flex-col absolute inset-0 w-full bg-background overflow-hidden">
      {" "}
      <header className="sticky top-0 z-30 flex flex-col pb-16 pt-safe-top-56 relative">
        <div className="absolute top-0 left-0 right-0 bottom-0 bg-gradient-to-br from-blue-600 via-cyan-500 to-emerald-400 dark:from-[#146BC5] dark:via-[#1499B6] dark:to-[#13B78A] -z-10 pointer-events-none" />
        <div className="px-6 pb-2 flex items-center justify-between">
          <h1 className="text-[28px] font-bold text-white tracking-wide">
            Timeline
          </h1>
        </div>
        {" "}
        <div className="space-y-4 z-10 px-6">
          <div className="relative">
            <Search
              size={20}
              className="absolute left-4 top-1/2 -translate-y-1/2 text-white/70 z-10 pointer-events-none"
            />
            <input
              type="text"
              placeholder="Search activities..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-11 pr-4 py-3 bg-white/20 dark:bg-black/20 backdrop-blur-md border border-transparent dark:border-white/10 rounded-full text-[16px] focus:outline-none focus:ring-1 focus:ring-white transition-all text-white placeholder:text-white/70 shadow-sm"
            />
          </div>
        <div 
          className="overflow-x-auto no-scrollbar w-full rounded-full"
        >
          {" "}
          <div className="flex space-x-2">
            {" "}
            {TYPES.map((type) => (
              <React.Fragment key={type}>
                <FilterChip
                  label={type}
                  isActive={filterType === type && !state?.filterType}
                  activeClassName="bg-white/30 dark:bg-white/20 text-black dark:text-white font-bold shadow-sm border-none"
                  inactiveClassName="bg-white/20 dark:bg-black/20 backdrop-blur-md text-white/90 hover:text-white hover:bg-white/30 dark:hover:bg-white/10 border border-transparent dark:border-white/10"
                  onClick={() => {
                     setFilterType(type);
                     if (hasAdvancedFilters) {
                        navigate("/transactions", { replace: true, state: { ...state, filterType: type === "All" ? undefined : type } });
                     }
                  }}
                />
              </React.Fragment>
            ))} 
            
            {hasAdvancedFilters && (
               <>
                 <div className="w-px h-6 bg-white/20 mx-1 self-center" />
                 {state?.filterCategory && (
                   <div className="flex items-center space-x-1 px-3 py-1.5 bg-white/20 backdrop-blur-md rounded-full text-[13px] font-medium text-white whitespace-nowrap">
                     <span>{state.filterCategory}</span>
                     <button onClick={() => navigate("/transactions", { replace: true, state: { ...state, filterCategory: undefined } })} className="p-0.5 hover:bg-white/30 text-white/80 hover:text-white rounded-full ml-1">
                       <X size={12} />
                     </button>
                   </div>
                 )}
                 {state?.filterMerchant && (
                   <div className="flex items-center space-x-1 px-3 py-1.5 bg-white/20 backdrop-blur-md rounded-full text-[13px] font-medium text-white whitespace-nowrap">
                     <span>{state.filterMerchant}</span>
                     <button onClick={() => navigate("/transactions", { replace: true, state: { ...state, filterMerchant: undefined } })} className="p-0.5 hover:bg-white/30 text-white/80 hover:text-white rounded-full ml-1">
                       <X size={12} />
                     </button>
                   </div>
                 )}
                 {state?.filterPeriod && (
                   <div className="flex items-center space-x-1 px-3 py-1.5 bg-white/20 backdrop-blur-md rounded-full text-[13px] font-medium text-white whitespace-nowrap">
                     <span>{state.filterPeriod}</span>
                     <button onClick={() => navigate("/transactions", { replace: true, state: { ...state, filterPeriod: undefined, filterDateRange: undefined } })} className="p-0.5 hover:bg-white/30 text-white/80 hover:text-white rounded-full ml-1">
                       <X size={12} />
                     </button>
                   </div>
                 )}
                 <button onClick={clearAdvancedFilters} className="text-[13px] font-medium text-white/80 hover:text-white px-2 whitespace-nowrap">
                   Clear All
                 </button>
               </>
            )}
          </div>{" "}
          </div>
        </div>
      </header>
      <main 
        ref={mainRef}
        className="flex-1 min-h-0 overflow-y-auto no-scrollbar bg-surface z-40 relative rounded-t-[40px] -mt-12 shadow-[0_-8px_30px_rgba(0,0,0,0.08)]"
        style={{ paddingBottom: "calc(72px + env(safe-area-inset-bottom, 0px) / 2)" }}
      >
        {" "}
        {filteredTransactions.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 text-center bg-background rounded-[32px] mx-4 mt-4 border border-border">
            {" "}
            <div className="w-16 h-16 bg-surface rounded-full flex items-center justify-center mb-4 text-text-secondary border border-border shadow-sm">
              {" "}
              <Wallet size={28} strokeWidth={1.5} />{" "}
            </div>{" "}
            <h3 className="text-[17px] font-bold text-text-primary mb-1">
              No activities found
            </h3>{" "}
            <p className="text-[14px] text-text-secondary max-w-[200px] leading-relaxed">
              {" "}
              {searchTerm || filterType !== "All"
                ? "Try adjusting your filters."
                : "Add your first transaction."}{" "}
            </p>{" "}
          </div>
        ) : (
          <div>
              <div className="bg-surface overflow-hidden">
                <AnimatePresence initial={false}>
                  {Object.entries(grouped).map(([date, groupTxs], groupIndex) => (
                    <motion.div 
                      key={date} 
                      layout="position"
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0, height: 0, overflow: 'hidden' }}
                      transition={{ type: "spring", stiffness: 450, damping: 35, mass: 0.8 }}
                      className="mb-2 last:mb-0"
                    >
                      <div className={`px-4 pb-2 bg-background/50 border-b border-border text-[14px] font-bold text-text-primary sticky top-[0px] z-20 backdrop-blur-md ${groupIndex === 0 ? 'pt-6 text-center' : 'pt-2 text-left'}`}>
                        {date}
                      </div>
                      <motion.div layout="position" className="flex flex-col">
                        <AnimatePresence initial={false}>
                          {groupTxs.map((t, index) => {
                            const { primaryLabel, secondaryLabel } = resolveTransactionDisplay(t, displayContext);
                            const isLast = index === groupTxs.length - 1;
                            const timeStr = t.date.includes("T") ? DateUtils.formatLocalTimestamp(t.date, { hour: "numeric", minute: "2-digit" }) : "";
                            const displaySecondary = [secondaryLabel, timeStr].filter(Boolean).join(" · ");
                            
                            return (
                              <motion.div
                                key={t.id || index}
                                layout="position"
                                initial={{ opacity: 0, y: 20, filter: "blur(4px)", scale: 0.95 }}
                                animate={{ opacity: 1, y: 0, filter: "blur(0px)", scale: 1 }}
                                exit={{ opacity: 0, height: 0, overflow: 'hidden', filter: "blur(4px)", scale: 0.95, marginTop: 0, marginBottom: 0 }}
                                transition={{ type: "spring", stiffness: 450, damping: 35, mass: 0.8 }}
                              >
                                <TransactionListItem
                                  id={t.id!}
                                  type={t.type}
                                  primaryLabel={primaryLabel}
                                  secondaryLabel={displaySecondary}
                                  amount={t.type === "group_expense" ? (t.personalShare || 0) : t.amount}
                                  category={t.category}
                                  subcategory={t.note}
                                  onClick={() => setSelectedTx(t)}
                                  hideDivider={isLast}
                                />
                              </motion.div>
                            );
                          })}
                        </AnimatePresence>
                      </motion.div>
                    </motion.div>
                  ))}
                </AnimatePresence>
              </div>
          </div>
        )}{" "}
      </main>{" "}
      {/* Undo Toast */}
      {createPortal(
        <AnimatePresence>
          {lastDeletedId && (
            <motion.div
              initial={{ opacity: 0, y: 50, scale: 0.9 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 20, scale: 0.9 }}
              className="fixed bottom-6 left-4 right-4 z-[100] flex items-center justify-between bg-surface border border-border shadow-2xl p-4 rounded-2xl"
            >
              <div className="flex items-center text-text-primary">
                <Trash2 size={20} className="mr-3 text-text-secondary" />
                <span className="text-[15px] font-medium">
                  Transaction deleted
                </span>
              </div>
              <button
                onClick={handleUndo}
                className="flex items-center font-bold px-4 py-2 rounded-full bg-primary text-primary-foreground shadow-sm active:scale-95 transition-all"
              >
                <Undo2 size={16} className="mr-1.5" /> Undo
              </button>
            </motion.div>
          )}
        </AnimatePresence>,
        document.body
      )}{" "}
      <AnimatePresence>
        {selectedTx && (
          <TransactionDetailSheet
            transaction={selectedTx}
            onClose={() => setSelectedTx(null)}
            onDelete={handleDelete}
          />
        )}
      </AnimatePresence>
    </div>
  );
}
