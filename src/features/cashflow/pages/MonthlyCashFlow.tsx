import React, { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { useLiveQuery } from "dexie-react-hooks";
import { useNavigate } from "react-router-dom";
import { AnimatePresence, motion } from "motion/react";
import {
  ChevronLeft,
  ChevronRight,
  Repeat,
  Trash2,
  Undo2,
  Wallet,
} from "lucide-react";
import { db } from "@/src/features/core/db/db";
import { RecurringItem, RecurringOccurrence, Transaction } from "@/src/features/core/types/types";
import { DateUtils } from "@/src/features/core/utils/dateUtils";
import { formatCurrency } from "@/src/features/core/utils/utils";
import { FinancialEngine, round2 } from "@/src/features/core/utils/FinancialEngine";
import { RecurringOccurrenceService } from "@/src/features/recurring/services/RecurringOccurrenceService";
import { PaymentActionSheet } from "@/src/features/recurring/components/PaymentActionSheet";
import { TransactionListItem } from "@/src/features/timeline/components/TransactionListItem";
import { TransactionDetailSheet } from "@/src/features/timeline/components/TransactionDetailSheet";
import { TransactionDisplayIcon } from "@/src/features/timeline/components/TransactionDisplayIcon";
import { TransactionEngine } from "@/src/features/timeline/utils/transactions";
import { resolveTransactionDisplay } from "@/src/features/timeline/utils/transactionDisplay";
import { useTransactionDisplayContext } from "@/src/features/timeline/utils/useTransactionDisplayContext";
import { isNativeApp } from "@/src/native/platform";

type FilterTab = "All" | "Expenses" | "Income" | "Recurring";
const FILTER_TABS: FilterTab[] = ["All", "Expenses", "Income", "Recurring"];

interface MonthlyTimelineItem extends Transaction {
  __isPaidRecurring?: boolean;
}

interface MonthlyRecurringRow {
  occ: RecurringOccurrence;
  item: RecurringItem;
  liveStatus: "paid" | "partial" | "upcoming" | "pending" | "overdue";
  effectiveDate: string;
  amount: number;
  paidAmount?: number;
  isIncome: boolean;
}

export function MonthlyCashFlow() {
  const navigate = useNavigate();
  const displayContext = useTransactionDisplayContext();

  const todayYmd = DateUtils.todayCalendarDate();
  const [selectedMonth, setSelectedMonth] = useState<{ year: number; month: number }>(() => {
    const [y, m] = todayYmd.split("-").map(Number);
    return { year: y, month: (m || 1) - 1 };
  });
  const [activeFilter, setActiveFilter] = useState<FilterTab>("All");
  const [selectedTx, setSelectedTx] = useState<Transaction | null>(null);
  const [selectedRecurringRow, setSelectedRecurringRow] = useState<MonthlyRecurringRow | null>(null);
  const [lastDeletedId, setLastDeletedId] = useState<string | null>(null);

  useEffect(() => {
    RecurringOccurrenceService.generateOccurrences();
  }, []);

  const allTransactions = useLiveQuery(() => db.transactions.toArray(), []) || [];
  const allOccurrences = useLiveQuery(() => db.recurringOccurrences.toArray(), []) || [];
  const allRecurringItems = useLiveQuery(() => db.recurringItems.toArray(), []) || [];

  const monthRange = useMemo(() => {
    const { year, month } = selectedMonth;
    const mStr = String(month + 1).padStart(2, "0");
    const lastDay = new Date(year, month + 1, 0).getDate();
    return {
      startDate: `${year}-${mStr}-01`,
      endDate: `${year}-${mStr}-${String(lastDay).padStart(2, "0")}`,
    };
  }, [selectedMonth]);

  const monthLabel = useMemo(() => {
    return new Date(selectedMonth.year, selectedMonth.month, 1).toLocaleDateString(undefined, {
      month: "long",
      year: "numeric",
    });
  }, [selectedMonth]);

  const shiftMonth = (delta: number) => {
    setSelectedMonth((prev) => {
      const next = new Date(prev.year, prev.month + delta, 1);
      return { year: next.getFullYear(), month: next.getMonth() };
    });
  };

  // Canonical Cash Flow Summary strictly for the selected month (Income, Expense, Paid Recurring)
  const summary = useMemo(
    () =>
      FinancialEngine.calculateCashFlowSummary(
        allTransactions,
        allOccurrences,
        allRecurringItems,
        monthRange,
      ),
    [allTransactions, allOccurrences, allRecurringItems, monthRange],
  );

  // Monthly Recurring Payments (Paid/Partial in month + Scheduled/Pending/Overdue due in month)
  const monthRecurringRows = useMemo<MonthlyRecurringRow[]>(() => {
    const itemMap = new Map(allRecurringItems.map((i) => [i.id, i]));
    const dedup = new Map<string, MonthlyRecurringRow>();

    for (const occ of allOccurrences) {
      if (
        occ.isDeleted ||
        occ.isArchived ||
        occ.status === "skipped" ||
        occ.status === "cancelled"
      ) {
        continue;
      }
      const parent = itemMap.get(occ.recurringId);
      if (!parent || parent.isDeleted) continue;

      const isPaid = occ.status === "paid";
      const isPartial = occ.status === "partial";
      if (!isPaid && !isPartial && (parent.isArchived || parent.status === "cancelled" || parent.status === "stopped")) {
        continue;
      }

      const effectiveDate = isPaid || isPartial
        ? FinancialEngine.getOccurrenceEffectiveDate(occ)
        : DateUtils.getCalendarDate(occ.occurrenceDate);

      if (!FinancialEngine.isDateInRange(effectiveDate, monthRange)) continue;

      const key = occ.id || occ.identity || `${occ.recurringId}-${occ.occurrenceDate}`;
      if (dedup.has(key)) continue;

      const computedStatus = isPaid
        ? "paid"
        : isPartial
          ? "partial"
          : RecurringOccurrenceService.computeStatus(occ, todayYmd, parent);

      const liveStatus: MonthlyRecurringRow["liveStatus"] =
        computedStatus === "paid" ||
        computedStatus === "partial" ||
        computedStatus === "upcoming" ||
        computedStatus === "pending" ||
        computedStatus === "overdue"
          ? computedStatus
          : "pending";

      const amt = round2(
        Math.abs(
          isPaid
            ? (occ.actualAmount ?? occ.paidAmount ?? occ.amount ?? parent.amount ?? 0)
            : isPartial
              ? (occ.remainingAmount ?? Math.max(0, (occ.amount ?? parent.amount ?? 0) - (occ.paidAmount || 0)))
              : (occ.amount ?? parent.amount ?? 0),
        ),
      );

      dedup.set(key, {
        occ,
        item: parent,
        liveStatus,
        effectiveDate,
        amount: amt,
        paidAmount: occ.paidAmount,
        isIncome: parent.type === "recurring_income",
      });
    }

    return Array.from(dedup.values()).sort((a, b) => {
      // Unpaid/partial items first, then paid, ordered chronologically by effective date
      if ((a.liveStatus === "paid") !== (b.liveStatus === "paid")) {
        return a.liveStatus === "paid" ? 1 : -1;
      }
      return a.effectiveDate.localeCompare(b.effectiveDate);
    });
  }, [allOccurrences, allRecurringItems, monthRange, todayYmd]);

  const recurringMonthTotals = useMemo(() => {
    let paidExpense = 0;
    let paidIncome = 0;
    let scheduledExpense = 0;
    let scheduledIncome = 0;
    let paidCount = 0;
    let scheduledCount = 0;

    for (const row of monthRecurringRows) {
      if (row.liveStatus === "paid") {
        paidCount += 1;
        if (row.isIncome) paidIncome += row.amount;
        else paidExpense += row.amount;
      } else if (row.liveStatus === "partial") {
        const paidPart = round2(row.paidAmount || 0);
        if (row.isIncome) {
          paidIncome += paidPart;
          scheduledIncome += row.amount;
        } else {
          paidExpense += paidPart;
          scheduledExpense += row.amount;
        }
        scheduledCount += 1;
      } else {
        scheduledCount += 1;
        if (row.isIncome) scheduledIncome += row.amount;
        else scheduledExpense += row.amount;
      }
    }

    return {
      paidExpense: round2(paidExpense),
      paidIncome: round2(paidIncome),
      scheduledExpense: round2(scheduledExpense),
      scheduledIncome: round2(scheduledIncome),
      paidCount,
      scheduledCount,
    };
  }, [monthRecurringRows]);

  // Monthly Transactions (daily Expense & Income transactions + Paid/Partial Recurring items in the month)
  const monthTransactions = useMemo<MonthlyTimelineItem[]>(() => {
    const itemMap = new Map(allRecurringItems.map((i) => [i.id, i]));

    const txRows: MonthlyTimelineItem[] = allTransactions.filter((t) => {
      if (!FinancialEngine.isDateInRange(t.date, monthRange)) return false;
      const hasExpense = FinancialEngine.getRecognizedExpense(t) !== 0;
      const hasIncome = FinancialEngine.getRecognizedIncome(t) > 0;
      return hasExpense || hasIncome;
    });

    const paidRecurringRows: MonthlyTimelineItem[] = allOccurrences
      .filter((o) => !o.isDeleted && !o.isArchived && (o.status === "paid" || o.status === "partial"))
      .reduce<MonthlyTimelineItem[]>((acc, occ) => {
        const parent = itemMap.get(occ.recurringId);
        if (!parent || parent.isDeleted) return acc;
        const effDate = FinancialEngine.getOccurrenceEffectiveDate(occ);
        if (!FinancialEngine.isDateInRange(effDate, monthRange)) return acc;

        const amt =
          occ.status === "paid"
            ? round2(Math.abs(occ.actualAmount ?? occ.paidAmount ?? occ.amount ?? parent.amount ?? 0))
            : round2(Math.abs(occ.paidAmount ?? 0));
        if (amt <= 0) return acc;
        const isInc = parent.type === "recurring_income";
        acc.push({
          id: `occ_${occ.id}`,
          title: occ.status === "partial" ? `${parent.name || "Recurring"} (Partial)` : parent.name || "Recurring Payment",
          amount: amt,
          type: isInc ? "income" : "expense",
          category: parent.category || "Bills & Utilities",
          date: effDate,
          note: occ.notes || parent.name || "Paid recurring payment",
          receiptUrl: occ.receiptUrl || parent.receiptUrl,
          recurringItemId: occ.recurringId,
          occurrenceId: occ.id,
          createdAt: occ.paidAt || occ.createdAt,
          updatedAt: occ.updatedAt,
          __isPaidRecurring: true,
        });
        return acc;
      }, []);

    return [...txRows, ...paidRecurringRows].sort((a, b) => {
      const da = DateUtils.getCalendarDate(a.date);
      const dbStr = DateUtils.getCalendarDate(b.date);
      if (da !== dbStr) return dbStr.localeCompare(da);
      return (b.createdAt || 0) - (a.createdAt || 0);
    });
  }, [allTransactions, allOccurrences, allRecurringItems, monthRange]);

  const filteredTransactions = useMemo(() => {
    if (activeFilter === "Expenses") {
      return monthTransactions.filter((t) => t.type !== "income");
    }
    if (activeFilter === "Income") {
      return monthTransactions.filter((t) => t.type === "income");
    }
    if (activeFilter === "Recurring") {
      return [];
    }
    return monthTransactions;
  }, [monthTransactions, activeFilter]);

  const groupedTransactions = useMemo(() => {
    const yesterdayYmd = DateUtils.addCalendarDays(todayYmd, -1);
    const groups: Record<string, MonthlyTimelineItem[]> = {};

    for (const t of filteredTransactions) {
      const tYmd = DateUtils.getCalendarDate(t.date);
      let key: string;
      if (tYmd === todayYmd) key = "Today";
      else if (tYmd === yesterdayYmd) key = "Yesterday";
      else {
        key = DateUtils.formatDateOnly(tYmd, {
          month: "short",
          day: "numeric",
          year: "numeric",
        });
      }
      if (!groups[key]) groups[key] = [];
      groups[key].push(t);
    }

    return groups;
  }, [filteredTransactions, todayYmd]);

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

  const handleTransactionClick = (t: MonthlyTimelineItem) => {
    if (t.__isPaidRecurring && t.recurringItemId) {
      navigate("/recurring", { state: { openEntityId: t.recurringItemId } });
      return;
    }
    setSelectedTx(t);
  };

  const handleRecurringRowClick = (row: MonthlyRecurringRow) => {
    if (row.liveStatus === "paid") {
      navigate("/recurring", { state: { openEntityId: row.item.id } });
    } else {
      setSelectedRecurringRow(row);
    }
  };

  const totalVolume = summary.actualIncome + summary.actualExpense;
  const incomeRatio = totalVolume > 0 ? (summary.actualIncome / totalVolume) * 100 : 0;
  const expenseRatio = totalVolume > 0 ? (summary.actualExpense / totalVolume) * 100 : 0;

  const totalIncomeCount = summary.transactionIncomeCount + summary.paidRecurringIncomeCount;
  const totalExpenseCount = summary.transactionExpenseCount + summary.paidRecurringExpenseCount;

  const isMinimalList = !isNativeApp();

  return (
    <div className="flex flex-col absolute inset-0 w-full h-full bg-background overflow-hidden">
      {/* Header */}
      <header className="shrink-0 relative z-30 bg-gradient-to-br from-blue-600 via-cyan-500 to-emerald-400 dark:from-[#146BC5] dark:via-[#1499B6] dark:to-[#13B78A] rounded-b-[32px] shadow-sm dark:shadow-[0_12px_32px_rgba(0,0,0,0.18)]">
        <div className="px-5 pt-safe-top-24 pb-6 flex flex-col gap-5">
          {/* Top Navigation Row */}
          <div className="flex items-center text-white">
            <button
              type="button"
              onClick={() => navigate(-1)}
              aria-label="Go back"
              className="min-h-[44px] min-w-[44px] -ml-2 mr-1 flex items-center justify-center rounded-full hover:bg-white/15 transition-colors shrink-0"
            >
              <ChevronLeft size={24} />
            </button>
            <h1 className="text-[22px] font-bold tracking-tight">
              Monthly Cash Flow
            </h1>
          </div>

          {/* Net Cash Flow Hero */}
          <div className="text-white px-1">
            <div className="flex items-center gap-1.5 flex-nowrap">
              <p className="text-[15px] font-semibold tracking-tight leading-none text-white/95 whitespace-nowrap">
                Net Cash Flow For
              </p>

              {/* Month Switcher */}
              <div className="inline-flex items-center h-[24px] bg-white/15 dark:bg-black/20 backdrop-blur-md rounded-full border border-white/20 dark:border-white/10 shrink-0">
                <button
                  type="button"
                  onClick={() => shiftMonth(-1)}
                  aria-label="Previous month"
                  className="h-full px-1.5 flex items-center justify-center rounded-l-full hover:bg-white/15 transition-colors"
                >
                  <ChevronLeft size={14} />
                </button>
                <span className="px-1 text-[12px] font-semibold leading-none whitespace-nowrap">
                  {monthLabel}
                </span>
                <button
                  type="button"
                  onClick={() => shiftMonth(1)}
                  aria-label="Next month"
                  className="h-full px-1.5 flex items-center justify-center rounded-r-full hover:bg-white/15 transition-colors"
                >
                  <ChevronRight size={14} />
                </button>
              </div>
            </div>
            <p className="text-[36px] leading-tight font-bold tracking-tight tabular-nums mt-1.5">
              {summary.actualNet > 0 ? "+" : ""}
              {formatCurrency(summary.actualNet)}
            </p>
            <p className="text-[12.5px] text-white/80 mt-1">
              Income minus expenses &amp; paid recurring payments
            </p>
          </div>
        </div>
      </header>

      {/* Main Scrollable Content */}
      <main className="flex-1 min-h-0 overflow-y-auto no-scrollbar px-5 pt-5 pb-[calc(env(safe-area-inset-bottom,0px)+2rem)] space-y-6">
        {/* Monthly Income & Expense Summary */}
        <section className="bg-surface rounded-[24px] p-5 border border-black/[0.06] dark:border-white/10 shadow-sm space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div className="pr-3 border-r border-border/60 min-w-0">
              <p className="text-[12.5px] font-semibold text-text-secondary">
                Income
              </p>
              <p className="text-[20px] font-bold text-financial-income tabular-nums tracking-tight mt-1 truncate">
                +{formatCurrency(summary.actualIncome)}
              </p>
              <p className="text-[12px] text-text-muted mt-1">
                {totalIncomeCount} {totalIncomeCount === 1 ? "entry" : "entries"}
              </p>
            </div>

            <div className="pl-1 min-w-0">
              <p className="text-[12.5px] font-semibold text-text-secondary">
                Expenses
              </p>
              <p className="text-[20px] font-bold text-financial-expense tabular-nums tracking-tight mt-1 truncate">
                -{formatCurrency(summary.actualExpense)}
              </p>
              <p className="text-[12px] text-text-muted mt-1">
                {totalExpenseCount} {totalExpenseCount === 1 ? "entry" : "entries"}
              </p>
            </div>
          </div>

          {/* Inflow vs Outflow Ratio Bar */}
          <div className="space-y-2 pt-1">
            <div className="flex w-full h-2 rounded-full overflow-hidden bg-black/[0.05] dark:bg-white/[0.08]">
              {totalVolume > 0 && (
                <>
                  <div
                    className="h-full bg-financial-income transition-all duration-300"
                    style={{ width: `${incomeRatio}%` }}
                  />
                  <div
                    className="h-full bg-financial-expense transition-all duration-300"
                    style={{ width: `${expenseRatio}%` }}
                  />
                </>
              )}
            </div>
            <div className="flex items-center justify-between text-[12px] text-text-muted tabular-nums">
              <span>
                Recurring paid: {formatCurrency(recurringMonthTotals.paidExpense)}
              </span>
              <span>
                Scheduled: {formatCurrency(recurringMonthTotals.scheduledExpense)}
              </span>
            </div>
          </div>
        </section>

        {/* Interactive Filter Tabs */}
        <div
          role="tablist"
          aria-label="Filter monthly cash flow"
          className="flex items-center gap-1 p-1 bg-surface rounded-2xl border border-black/[0.06] dark:border-white/10"
        >
          {FILTER_TABS.map((tab) => {
            const isActive = activeFilter === tab;
            return (
              <button
                key={tab}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => setActiveFilter(tab)}
                className={`flex-1 min-h-[40px] px-2 rounded-xl text-[13px] font-semibold transition-colors whitespace-nowrap ${
                  isActive
                    ? "bg-text-primary text-background shadow-sm"
                    : "text-text-secondary hover:text-text-primary"
                }`}
              >
                {tab}
              </button>
            );
          })}
        </div>

        {/* Recurring Payments in Month (shown on All and Recurring tabs) */}
        {(activeFilter === "All" || activeFilter === "Recurring") && (
          <section className="space-y-2.5">
            <div className="flex items-center justify-between px-1">
              <h2 className="text-[13px] font-semibold text-text-secondary tracking-tight">
                Recurring Payments · {monthLabel}
              </h2>
              <span className="text-[12px] text-text-muted tabular-nums">
                {recurringMonthTotals.paidCount} paid · {recurringMonthTotals.scheduledCount} due
              </span>
            </div>

            {monthRecurringRows.length === 0 ? (
              <div className="bg-surface rounded-[24px] p-6 border border-black/[0.06] dark:border-white/10 text-center">
                <Repeat size={22} className="mx-auto text-text-muted mb-2 opacity-60" />
                <p className="text-[14px] font-medium text-text-secondary">
                  No recurring payments in {monthLabel}
                </p>
              </div>
            ) : (
              <div className="bg-surface dark:bg-white/[0.02] rounded-[24px] border border-black/[0.06] dark:border-white/[0.08] py-1 shadow-[0_1px_3px_rgba(0,0,0,0.02)] overflow-hidden">
                {monthRecurringRows.map((row, idx) => {
                  const statusText =
                    row.liveStatus === "paid"
                      ? `Paid · ${DateUtils.formatDateOnly(row.effectiveDate, { month: "short", day: "numeric" })}`
                      : row.liveStatus === "partial"
                        ? `Partial (Paid ${formatCurrency(row.paidAmount || 0)})`
                        : row.liveStatus === "overdue"
                          ? `Overdue · Due ${DateUtils.formatDateOnly(row.effectiveDate, { month: "short", day: "numeric" })}`
                          : row.liveStatus === "pending"
                            ? `Due · ${DateUtils.formatDateOnly(row.effectiveDate, { month: "short", day: "numeric" })}`
                            : `Upcoming · ${DateUtils.formatDateOnly(row.effectiveDate, { month: "short", day: "numeric" })}`;

                  const statusColor =
                    row.liveStatus === "paid"
                      ? "text-financial-income"
                      : row.liveStatus === "partial"
                        ? "text-primary"
                        : row.liveStatus === "overdue"
                          ? "text-financial-expense"
                          : "text-text-muted";

                  return (
                    <React.Fragment key={`${row.occ.id || row.item.id || "occ"}-${idx}`}>
                      <button
                        type="button"
                        onClick={() => handleRecurringRowClick(row)}
                        className="w-full flex items-center justify-between px-4 py-3.5 text-left hover:bg-black/[0.02] dark:hover:bg-white/[0.03] active:bg-black/[0.04] transition-colors"
                      >
                        <div className="flex items-center space-x-3.5 min-w-0 pr-3">
                          <TransactionDisplayIcon
                            category={row.item.category}
                            transactionType={row.isIncome ? "income" : "expense"}
                            overrideEmoji="Repeat"
                            size={18}
                            containerSize={38}
                            className="!bg-black/[0.04] dark:!bg-white/[0.06] shrink-0"
                          />
                          <div className="min-w-0">
                            <p className="text-[14.5px] font-semibold text-text-primary truncate leading-snug">
                              {row.item.name}
                            </p>
                            <p className={`text-[12.5px] font-medium truncate leading-snug mt-0.5 ${statusColor}`}>
                              {row.item.category} · {statusText}
                            </p>
                          </div>
                        </div>
                        <span
                          className={`text-[14.5px] font-semibold tabular-nums shrink-0 ${
                            row.isIncome ? "text-financial-income" : "text-text-primary"
                          }`}
                        >
                          {row.isIncome ? "+" : "-"}
                          {formatCurrency(row.amount)}
                        </span>
                      </button>
                      {idx < monthRecurringRows.length - 1 && (
                        <div className="ml-[68px] mr-4 h-px bg-black/[0.045] dark:bg-white/[0.06]" />
                      )}
                    </React.Fragment>
                  );
                })}
              </div>
            )}
          </section>
        )}

        {/* Transactions Made in the Month (All / Expenses / Income) */}
        {activeFilter !== "Recurring" && (
          <section className="space-y-4">
            <div className="flex items-center justify-between px-1">
              <h2 className="text-[13px] font-semibold text-text-secondary tracking-tight">
                {activeFilter === "All"
                  ? `Transactions · ${monthLabel}`
                  : `${activeFilter} · ${monthLabel}`}
              </h2>
              <span className="text-[12px] text-text-muted tabular-nums">
                {filteredTransactions.length}{" "}
                {filteredTransactions.length === 1 ? "item" : "items"}
              </span>
            </div>

            {filteredTransactions.length === 0 ? (
              <div className="bg-surface rounded-[24px] p-8 border border-black/[0.06] dark:border-white/10 text-center">
                <div className="w-12 h-12 mx-auto rounded-full bg-background border border-border flex items-center justify-center text-text-muted mb-3">
                  <Wallet size={22} strokeWidth={1.6} />
                </div>
                <p className="text-[15px] font-semibold text-text-primary">
                  No {activeFilter === "All" ? "transactions" : activeFilter.toLowerCase()} in {monthLabel}
                </p>
                <p className="text-[13px] text-text-muted mt-1">
                  Only expenses, income, and paid recurring bills from this month appear here.
                </p>
              </div>
            ) : (
              <div className="space-y-5">
                {(Object.entries(groupedTransactions) as [string, MonthlyTimelineItem[]][]).map(([dateLabel, groupTxs]) => (
                  <div key={dateLabel}>
                    <div className="px-1 pb-2 text-[12.5px] font-semibold tracking-tight text-text-muted">
                      {dateLabel}
                    </div>
                    <div className="flex flex-col bg-surface dark:bg-white/[0.02] rounded-[24px] border border-black/[0.06] dark:border-white/[0.08] py-1 shadow-[0_1px_3px_rgba(0,0,0,0.02)] overflow-hidden">
                      {groupTxs.map((t, index) => {
                        const { primaryLabel, secondaryLabel } = resolveTransactionDisplay(
                          t,
                          displayContext,
                        );
                        const labelMain = t.title || primaryLabel;
                        const displaySecondary = t.__isPaidRecurring
                          ? "Recurring"
                          : secondaryLabel;

                        return (
                          <TransactionListItem
                            key={`${t.id}-${index}`}
                            id={t.id!}
                            type={t.type}
                            primaryLabel={labelMain}
                            secondaryLabel={displaySecondary}
                            amount={t.amount}
                            category={t.category}
                            subcategory={t.note}
                            onClick={() => handleTransactionClick(t)}
                            hideDivider={index === groupTxs.length - 1}
                            variant={isMinimalList ? "minimal" : "default"}
                          />
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}
      </main>

      {/* Undo Delete Toast */}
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
                <span className="text-[15px] font-medium">Transaction deleted</span>
              </div>
              <button
                type="button"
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

      {/* Transaction Detail Sheet */}
      <AnimatePresence>
        {selectedTx && (
          <TransactionDetailSheet
            transaction={selectedTx}
            onClose={() => setSelectedTx(null)}
            onDelete={handleDelete}
          />
        )}
      </AnimatePresence>

      {/* Unpaid Recurring Action Sheet */}
      {selectedRecurringRow && (
        <PaymentActionSheet
          occurrenceId={selectedRecurringRow.occ.id}
          defaultAmount={selectedRecurringRow.amount}
          defaultDate={selectedRecurringRow.effectiveDate}
          defaultTitle={selectedRecurringRow.item.name}
          defaultSubtitle={selectedRecurringRow.item.category}
          onClose={() => setSelectedRecurringRow(null)}
          onViewDetails={() => navigate("/recurring", { state: { openEntityId: selectedRecurringRow.item.id } })}
        />
      )}
    </div>
  );
}
