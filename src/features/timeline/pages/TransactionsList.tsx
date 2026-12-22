import React, { useState, useEffect, useMemo } from "react";
import { createPortal } from "react-dom";
import { useLiveQuery } from "dexie-react-hooks";
import { Search, Trash2, Wallet, Undo2, X } from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { useNavigate, useLocation } from "react-router-dom";
import { db } from "@/src/features/core/db/db";
import { DateUtils } from "@/src/features/core/utils/dateUtils";
import { FilterChip } from "@/src/features/core/components/FilterChip";
import { Transaction } from "@/src/features/core/types/types";
import { TransactionDetailSheet } from "@/src/features/timeline/components/TransactionDetailSheet";
import { TransactionEngine } from "@/src/features/timeline/utils/transactions";
import { resolveTransactionDisplay } from "@/src/features/timeline/utils/transactionDisplay";
import { useTransactionDisplayContext } from "@/src/features/timeline/utils/useTransactionDisplayContext";
import { TransactionListItem } from "@/src/features/timeline/components/TransactionListItem";
import { FinancialEngine } from "@/src/features/core/utils/FinancialEngine";
import { usePageState } from "@/src/features/core/hooks/usePageState";
import { useScrollRestoration } from "@/src/features/core/hooks/useScrollRestoration";
import { isNativeApp } from "@/src/native/platform";

const TYPES = ["All", "Expense", "Income", "Recurring"];

interface TimelineItem extends Transaction {
  __isPaidRecurring?: boolean;
}

export function TransactionsList() {
  const allTransactions =
    useLiveQuery(() => db.transactions.orderBy("date").reverse().toArray(), []) || [];
  const allOccurrences =
    useLiveQuery(() => db.recurringOccurrences.toArray(), []) || [];
  const allRecurringItems =
    useLiveQuery(() => db.recurringItems.toArray(), []) || [];
  const displayContext = useTransactionDisplayContext();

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

  // Build unified Timeline items: active Expense/Income/Group transactions + Paid Recurring Occurrences (zero double counting)
  const timelineItems = useMemo<TimelineItem[]>(() => {
    const itemMap = new Map(allRecurringItems.map((i) => [i.id, i]));

    const txRows: TimelineItem[] = allTransactions.filter((t) => {
      if (
        t.isDeleted ||
        t.isArchived ||
        t.migratedTo ||
        t.isPending ||
        t.status === "cancelled" ||
        t.status === "skipped"
      )
        return false;
      if (t.groupId) return true; // preserve Splitwise group activity visibility
      return (
        t.type === "expense" ||
        t.type === "income" ||
        t.type === "refund" ||
        t.type === "bill_payment" ||
        t.type === "subscription"
      );
    });

    const paidOccRows: TimelineItem[] = allOccurrences
      .filter(
        (o) =>
          !o.isDeleted &&
          !o.isArchived &&
          (o.status === "paid" ||
            (o.status === "partial" && (o.paidAmount || 0) > 0)),
      )
      .map((occ) => {
        const parent = itemMap.get(occ.recurringId);
        const effDate = FinancialEngine.getOccurrenceEffectiveDate(occ);
        const amt =
          occ.status === "partial"
            ? occ.paidAmount || 0
            : occ.actualAmount ?? occ.paidAmount ?? occ.amount ?? parent?.amount ?? 0;
        const isInc = parent?.type === "recurring_income";
        return {
          id: `occ_${occ.id}`,
          title: parent?.name || "Recurring Payment",
          amount: amt,
          type: isInc ? "income" : "expense",
          category: parent?.category || "Bills & Utilities",
          date: effDate,
          note: occ.notes || parent?.name || "Paid recurring item",
          receiptUrl: occ.receiptUrl || parent?.receiptUrl,
          recurringItemId: occ.recurringId,
          occurrenceId: occ.id,
          status: occ.status === "partial" ? "partial" : "completed",
          customFields: occ.customFields,
          createdAt: occ.paidAt || occ.createdAt,
          updatedAt: occ.updatedAt,
          __isPaidRecurring: true,
        };
      });

    return [...txRows, ...paidOccRows].sort((a, b) => {
      const da = DateUtils.getCalendarDate(a.date);
      const dbStr = DateUtils.getCalendarDate(b.date);
      if (da !== dbStr) return dbStr.localeCompare(da);
      return (b.createdAt || 0) - (a.createdAt || 0);
    });
  }, [allTransactions, allOccurrences, allRecurringItems]);

  useEffect(() => {
    if (
      location.state?.openEntityId &&
      timelineItems.length > 0 &&
      !hasOpenedRef.current
    ) {
      const tx = timelineItems.find((t) => t.id === location.state.openEntityId);
      if (tx) {
        hasOpenedRef.current = true;
        setSelectedTx(tx);
      }
    }
  }, [location.state, timelineItems]);

  const state = location.state as {
    filterCategory?: string;
    filterMerchant?: string;
    filterPeriod?: string;
    filterDateRange?: { start: Date | string; end: Date | string };
    filterType?: string;
  } | null;

  const hasAdvancedFilters = !!(
    state?.filterCategory ||
    state?.filterMerchant ||
    state?.filterPeriod ||
    state?.filterDateRange ||
    (state?.filterType && state.filterType !== "All")
  );

  const clearAdvancedFilters = () => {
    navigate("/transactions", { replace: true, state: {} });
    setFilterType("All");
    setSearchTerm("");
  };

  useEffect(() => {
    if (state?.filterType && state.filterType !== filterType) {
      const validTypes = ["All", "Income", "Expense", "Recurring"];
      const match = validTypes.find(
        (t) => t.toLowerCase() === state.filterType?.toLowerCase(),
      );
      if (match) setFilterType(match);
    }
  }, [state?.filterType]);

  const filteredTransactions = timelineItems.filter((t) => {
    const { primaryLabel, secondaryLabel } = resolveTransactionDisplay(
      t,
      displayContext,
    );
    const matchesSearch =
      primaryLabel.toLowerCase().includes(searchTerm.toLowerCase()) ||
      secondaryLabel.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (t.title && t.title.toLowerCase().includes(searchTerm.toLowerCase())) ||
      (t.note && t.note.toLowerCase().includes(searchTerm.toLowerCase()));

    let matchesType = true;
    if (filterType === "Expense") {
      matchesType =
        t.type === "expense" ||
        t.type === "bill_payment" ||
        t.type === "subscription" ||
        t.type === "group_expense";
    } else if (filterType === "Income") {
      matchesType = t.type === "income";
    } else if (filterType === "Recurring") {
      matchesType = Boolean(t.__isPaidRecurring || t.recurringItemId);
    }

    let matchesCategory = true;
    if (state?.filterCategory) {
      matchesCategory =
        t.category.toLowerCase() === state.filterCategory.toLowerCase();
    }

    let matchesMerchant = true;
    if (state?.filterMerchant) {
      const merchant = (t.title || (t as any).merchantName || "").split(" ")[0].trim();
      matchesMerchant =
        merchant.toLowerCase() === state.filterMerchant.toLowerCase();
    }

    let matchesDate = true;
    if (state?.filterDateRange) {
      const tDate = t.date.includes("T") ? t.date : `${t.date}T00:00:00`;
      const tTime = new Date(tDate).getTime();
      const start = new Date(state.filterDateRange.start).getTime();
      const end = new Date(state.filterDateRange.end).getTime();
      matchesDate = tTime >= start && tTime <= end;
    }

    return (
      matchesSearch &&
      matchesType &&
      matchesCategory &&
      matchesMerchant &&
      matchesDate
    );
  });

  const groupTransactions = () => {
    const todayYMD = DateUtils.todayCalendarDate();
    const yesterdayYMD = DateUtils.addCalendarDays(todayYMD, -1);

    const groups: { [key: string]: TimelineItem[] } = {};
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
      if (!groups[key]) groups[key] = [];
      groups[key].push(t);
    });
    return groups;
  };

  const grouped = groupTransactions();

  const handleDelete = async (id: string) => {
    if (id.startsWith("occ_")) {
      navigate("/recurring");
      return;
    }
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

  const handleItemClick = (t: TimelineItem) => {
    if (t.__isPaidRecurring && t.recurringItemId) {
      navigate("/recurring", { state: { openEntityId: t.recurringItemId } });
      return;
    }
    setSelectedTx(t);
  };

  return (
    <div className="flex flex-col absolute inset-0 w-full bg-surface overflow-hidden">
      <header className="sticky top-0 z-30 flex flex-col pb-8 pt-safe-top-8 relative">
        <div className="absolute top-0 left-0 right-0 bottom-0 bg-gradient-to-br from-blue-600 via-cyan-500 to-emerald-500 dark:from-[#146BC5] dark:via-[#1499B6] dark:to-[#13B78A] rounded-b-[40px] shadow-sm dark:shadow-[0_12px_32px_rgba(0,0,0,0.18)] -z-10 pointer-events-none" />
        <div className="px-6 pb-2 flex items-center justify-between">
          <h1 className="text-[28px] font-bold text-white tracking-wide">
            Timeline
          </h1>
        </div>
        <div className="space-y-4 z-10 px-6">
          <div className="relative">
            <Search
              size={20}
              className="absolute left-4 top-1/2 -translate-y-1/2 text-white/70 z-10 pointer-events-none"
            />
            <input
              type="text"
              placeholder="Search transactions..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-11 pr-4 py-3 bg-white/20 dark:bg-black/20 backdrop-blur-md border border-transparent dark:border-white/10 rounded-full text-[16px] focus:outline-none focus:ring-1 focus:ring-white transition-all text-white placeholder:text-white/70 shadow-sm"
            />
          </div>
          <div className="overflow-x-auto no-scrollbar w-full rounded-full">
            <div className="flex space-x-2">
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
                        navigate("/transactions", {
                          replace: true,
                          state: {
                            ...state,
                            filterType: type === "All" ? undefined : type,
                          },
                        });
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
                      <button
                        onClick={() =>
                          navigate("/transactions", {
                            replace: true,
                            state: { ...state, filterCategory: undefined },
                          })
                        }
                        className="p-0.5 hover:bg-white/30 text-white/80 hover:text-white rounded-full ml-1"
                      >
                        <X size={12} />
                      </button>
                    </div>
                  )}
                  {state?.filterMerchant && (
                    <div className="flex items-center space-x-1 px-3 py-1.5 bg-white/20 backdrop-blur-md rounded-full text-[13px] font-medium text-white whitespace-nowrap">
                      <span>{state.filterMerchant}</span>
                      <button
                        onClick={() =>
                          navigate("/transactions", {
                            replace: true,
                            state: { ...state, filterMerchant: undefined },
                          })
                        }
                        className="p-0.5 hover:bg-white/30 text-white/80 hover:text-white rounded-full ml-1"
                      >
                        <X size={12} />
                      </button>
                    </div>
                  )}
                  {state?.filterPeriod && (
                    <div className="flex items-center space-x-1 px-3 py-1.5 bg-white/20 backdrop-blur-md rounded-full text-[13px] font-medium text-white whitespace-nowrap">
                      <span>{state.filterPeriod}</span>
                      <button
                        onClick={() =>
                          navigate("/transactions", {
                            replace: true,
                            state: {
                              ...state,
                              filterPeriod: undefined,
                              filterDateRange: undefined,
                            },
                          })
                        }
                        className="p-0.5 hover:bg-white/30 text-white/80 hover:text-white rounded-full ml-1"
                      >
                        <X size={12} />
                      </button>
                    </div>
                  )}
                  <button
                    onClick={clearAdvancedFilters}
                    className="text-[13px] font-medium text-white/80 hover:text-white px-2 whitespace-nowrap"
                  >
                    Clear All
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      </header>

      <main
        ref={mainRef}
        className={`flex-1 min-h-0 overflow-y-auto no-scrollbar relative z-40 ${!isNativeApp() ? "bg-background" : "bg-surface"}`}
        style={{
          paddingBottom: "calc(72px + env(safe-area-inset-bottom, 0px) / 2)",
        }}
      >
        {filteredTransactions.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 text-center bg-background rounded-[32px] mx-4 mt-4 border border-border">
            <div className="w-16 h-16 bg-surface rounded-full flex items-center justify-center mb-4 text-text-secondary border border-border shadow-sm">
              <Wallet size={28} strokeWidth={1.5} />
            </div>
            <h3 className="text-[17px] font-bold text-text-primary mb-1">
              No transactions found
            </h3>
            <p className="text-[14px] text-text-secondary max-w-[220px] leading-relaxed">
              {searchTerm || filterType !== "All"
                ? "Try adjusting your filters."
                : "Add your first expense or income."}
            </p>
          </div>
        ) : (
          <div
            className={
              !isNativeApp()
                ? "px-5 pt-5 pb-4 space-y-6"
                : "bg-surface overflow-hidden"
            }
          >
            <AnimatePresence initial={false}>
              {Object.entries(grouped).map(([date, groupTxs], groupIndex) => (
                <motion.div
                  key={date}
                  layout="position"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0, height: 0, overflow: "hidden" }}
                  transition={{
                    type: "spring",
                    stiffness: 450,
                    damping: 35,
                    mass: 0.8,
                  }}
                  className={!isNativeApp() ? "" : "mb-2 last:mb-0"}
                >
                  <div
                    className={
                      !isNativeApp()
                        ? "px-1 pb-2.5 pt-1 bg-background/90 backdrop-blur-md text-[12.5px] font-semibold tracking-tight text-text-muted sticky top-0 z-20 text-left"
                        : `px-4 pb-2 bg-background/50 border-b border-border text-[14px] font-bold text-text-primary sticky top-[0px] z-20 backdrop-blur-md text-left ${groupIndex === 0 ? "pt-6" : "pt-2"}`
                    }
                  >
                    {date}
                  </div>
                  <motion.div
                    layout="position"
                    className={
                      !isNativeApp()
                        ? "flex flex-col bg-background dark:bg-white/[0.02] rounded-[24px] border border-black/[0.06] dark:border-white/[0.08] py-1 shadow-[0_1px_3px_rgba(0,0,0,0.02)] overflow-hidden"
                        : "flex flex-col"
                    }
                  >
                    <AnimatePresence initial={false}>
                      {groupTxs.map((t, index) => {
                        const { primaryLabel, secondaryLabel } =
                          resolveTransactionDisplay(t, displayContext);
                        const isLast = index === groupTxs.length - 1;
                        const labelMain = t.title || primaryLabel;
                        const secondaryParts = [
                          t.__isPaidRecurring
                            ? t.status === "partial"
                              ? "Recurring · Partial"
                              : "Recurring"
                            : secondaryLabel,
                        ].filter(Boolean);
                        const displaySecondary = secondaryParts.join(" · ");

                        return (
                          <motion.div
                            key={`${t.id}-${index}`}
                            layout="position"
                            initial={{ opacity: 0, y: 16 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, height: 0, overflow: "hidden" }}
                            transition={{
                              type: "spring",
                              stiffness: 450,
                              damping: 35,
                              mass: 0.8,
                            }}
                          >
                            <TransactionListItem
                              id={t.id!}
                              type={t.type}
                              primaryLabel={labelMain}
                              secondaryLabel={displaySecondary}
                              amount={
                                t.type === "group_expense"
                                  ? t.personalShare || 0
                                  : t.amount
                              }
                              category={t.category}
                              subcategory={t.title || (t as any).merchantName}
                              onClick={() => handleItemClick(t)}
                              hideDivider={isLast}
                              variant={!isNativeApp() ? "minimal" : "default"}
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
        )}
      </main>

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
        document.body,
      )}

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
