import React, { useState, useMemo, useEffect } from "react";

import { useLiveQuery } from "dexie-react-hooks";
import { Link, useNavigate } from "react-router-dom";
import {
  Bell,
  Info,
  Plus,
  ArrowRightLeft,
  Clock,
  Settings,
  ChevronDown,
  PieChart,
  Search,
  FileScan,
  Sparkles,
  ArrowUpRight,
  ArrowDownLeft,
  UserRound,
  Repeat,
  X,
  TrendingUp,
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";

const AskFinLensIcon = ({ size = 24, className = "" }) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2.5"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
  >
    {/* Circle with a gap perfectly framing the sparkle */}
    <path d="M16 12 A 7 7 0 1 1 9 5" />
    {/* Handle */}
    <line x1="14" y1="17" x2="19" y2="22" />
    {/* 4-pointed sparkle star perfectly centered in the gap */}
    <path
      d="M14 3 C 14 5.5 15.5 7 18 7 C 15.5 7 14 8.5 14 11 C 14 8.5 12.5 7 10 7 C 12.5 7 14 5.5 14 3 Z"
      fill="currentColor"
      stroke="none"
    />
  </svg>
);

import { db } from "@/src/features/core/db/db";
import { Transaction } from "@/src/features/core/types/types";
import { DateUtils } from "@/src/features/core/utils/dateUtils";
import { formatCurrency } from "@/src/features/core/utils/utils";
import { calculateTotalBalance } from "@/src/features/accounts/utils/balances";
import { FinancialEngine } from "@/src/features/core/utils/FinancialEngine";
import { AppLayout } from "@/src/features/core/components/AppLayout";
import { useDynamicNotifications } from "@/src/features/notifications/hooks/useDynamicNotifications";
import { UpcomingItem } from "@/src/features/notifications/reminderEngine/UpcomingPaymentService";
import { RecurringOccurrenceService } from "@/src/features/recurring/services/RecurringOccurrenceService";
import { InvestmentEngine } from "@/src/features/investments/utils/investments";
import { generatePersonLoanSchedule } from "@/src/features/people/utils/loanSchedule";

import { resolveTransactionDisplay } from "@/src/features/timeline/utils/transactionDisplay";
import { useTransactionDisplayContext } from "@/src/features/timeline/utils/useTransactionDisplayContext";
import { TransactionDisplayIcon } from "@/src/features/timeline/components/TransactionDisplayIcon";
import { TransactionDetailSheet } from "@/src/features/timeline/components/TransactionDetailSheet";
import { PaymentActionSheet } from "@/src/features/recurring/components/PaymentActionSheet";
import { APP_LOGO } from "@/src/features/core/constants/branding";
import { useNotificationStore } from "@/src/features/notifications/store/NotificationStore";
import { useAuth } from "@/src/features/auth/context/AuthContext";
import { useSheet } from "@/src/features/timeline/context/SheetContext";

export function Home() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const localName = localStorage.getItem("preferredLocalName");
  const rawName = (localName || user?.displayName || user?.email?.split("@")[0] || "User").trim();
  const userName = rawName ? rawName.split(" ")[0] : "";
  const { setIsCenterOpen } = useNotificationStore();
  const { openAddSheet, openPeopleAddMenu } = useSheet();

  // Dynamic Time-Based Greeting
  const [greetingText, setGreetingText] = useState<string>("");
  const [isBalanceInfoOpen, setIsBalanceInfoOpen] = useState(false);

  useEffect(() => {
    const updateGreeting = () => {
      const date = new Date();
      const hour = date.getHours();
      let prefix = "Good Evening";
      if (hour >= 5 && hour < 12) {
        prefix = "Good Morning";
      } else if (hour >= 12 && hour < 18) {
        prefix = "Good Afternoon";
      }

      const sanitizeName = (raw?: string | null): string | null => {
        if (!raw) return null;
        const trimmed = raw.trim();
        if (!trimmed) return null;
        const lower = trimmed.toLowerCase();
        const placeholders = ["undefined", "null", "user", "guest", "none"];
        if (placeholders.includes(lower)) return null;
        const first = trimmed.split(/\s+/)[0];
        if (!first || placeholders.includes(first.toLowerCase())) return null;
        return first;
      };

      const localPrefName = localStorage.getItem("preferredLocalName");
      const authDisplayName = user?.displayName;
      const finalName = sanitizeName(localPrefName) || sanitizeName(authDisplayName);

      if (finalName) {
        setGreetingText(`${prefix}, ${finalName} 👋`);
      } else {
        setGreetingText(`${prefix} 👋`);
      }
    };

    updateGreeting();

    // Re-check time boundary every 30 seconds
    const interval = setInterval(updateGreeting, 30000);

    // Listen for localStorage changes (e.g. user editing profile in Settings)
    const handleStorageChange = () => updateGreeting();
    window.addEventListener("storage", handleStorageChange);

    return () => {
      clearInterval(interval);
      window.removeEventListener("storage", handleStorageChange);
    };
  }, [user?.displayName]);

  // Data fetching
  const transactions = useLiveQuery(() => db.transactions.toArray()) || [];
  const accounts = useLiveQuery(() => db.accounts.toArray()) || [];
  const people = useLiveQuery(() => db.people.filter(p => !p.isDeleted && !p.isGroupOnly && !p.isArchived).toArray()) || [];
  const investments = useLiveQuery(() => db.investments.filter(i => !i.isDeleted).toArray()) || [];
  const activeTransactions = transactions.filter(t => !t.isDeleted && !t.isPending && t.category !== "Person Ledger");
  const balance = calculateTotalBalance(accounts, transactions);

  // People Receivables summary (matches People & Groups page calculation)
  const { totalReceivable, receivablePeopleCount, activeEmiPlansCount } = useMemo(() => {
    const nonDeletedTxs = transactions.filter((t) => !t.isDeleted);
    let recTotal = 0;
    let recPeopleCount = 0;
    let emiPlansCount = 0;

    for (const p of people) {
      const personTx = nonDeletedTxs.filter((d) => d.personId === p.id);
      const pBalance = personTx.reduce((acc, t) => {
        if (t.type === "loan_given") return acc + t.amount;
        if (t.type === "loan_received") return acc - t.amount;
        if (t.type === "loan_payment") return acc + t.amount;
        if (
          t.type === "refund" ||
          t.type === "adjustment" ||
          t.type === "income"
        ) {
          return acc - t.amount;
        }
        return acc;
      }, 0);

      if (pBalance > 0) {
        recTotal += pBalance;
        recPeopleCount += 1;
      }

      const emiLoans = personTx.filter(
        (t) =>
          t.type === "loan_given" &&
          (t.repaymentPlan?.type === "standard-emi" || t.repaymentPlan?.type === "installments")
      );
      for (const loan of emiLoans) {
        const payments = personTx.filter((pt) => pt.loanId === loan.id);
        const { schedule } = generatePersonLoanSchedule(loan, payments);
        if (schedule.some((item) => item.status !== "Paid")) {
          emiPlansCount += 1;
        }
      }
    }

    return {
      totalReceivable: recTotal,
      receivablePeopleCount: recPeopleCount,
      activeEmiPlansCount: emiPlansCount,
    };
  }, [people, transactions]);

  // Investments portfolio summary (matches Investments page portfolio value calculation)
  const { totalPortfolioValue, portfolioPL, holdingsCount } = useMemo(() => {
    const investmentTxs = transactions.filter((t) =>
      ["investment", "investment_buy", "investment_sell"].includes(t.type)
    );
    let totalInvested = 0;
    let totalCurrent = 0;

    for (const inv of investments) {
      const stats = InvestmentEngine.calculateStats(inv, investmentTxs);
      totalInvested += stats.netInvested;
      totalCurrent += stats.currentValue;
    }

    return {
      totalPortfolioValue: totalCurrent,
      portfolioPL: totalCurrent - totalInvested,
      holdingsCount: investments.length,
    };
  }, [investments, transactions]);

  // Monthly calculations
  const { monthlyIncome, monthlyExpense } = useMemo(() => {
    const now = new Date();
    const currentMonth = now.getMonth();
    const currentYear = now.getFullYear();
    
    let inc = 0;
    let exp = 0;
    
    activeTransactions.forEach(tx => {
      const calendarDate = DateUtils.getCalendarDate(tx.date);
      const [yearStr, monthStr] = calendarDate.split("-");
      if (Number(monthStr) - 1 === currentMonth && Number(yearStr) === currentYear) {
        inc += FinancialEngine.getRecognizedIncome(tx);
        exp += FinancialEngine.getRecognizedExpense(tx);
      }
    });
    
    return { monthlyIncome: inc, monthlyExpense: exp };
  }, [activeTransactions]);

  // Recent transactions
  const recentTransactions = [...activeTransactions]
    .filter(t => t.type === "expense" || t.type === "income" || !!t.recurringItemId)
    .sort((a, b) => {
      const aTime = a.date.endsWith("Z") ? new Date(a.date).getTime() : new Date(a.date.includes("T") ? a.date : `${a.date}T00:00:00`).getTime();
      const bTime = b.date.endsWith("Z") ? new Date(b.date).getTime() : new Date(b.date.includes("T") ? b.date : `${b.date}T00:00:00`).getTime();
      return bTime - aTime || b.createdAt - a.createdAt;
    })
    .slice(0, 7);

  // Auto-repair any investment transactions with 0 amount
  useEffect(() => {
    const repairZeroAmountTxs = async () => {
      const zeroInvestmentTxs = transactions.filter(
        t => (!t.amount || t.amount === 0) && t.investmentId && !t.isDeleted
      );
      if (zeroInvestmentTxs.length === 0) return;
      const allInvestments = await db.investments.toArray();
      for (const tx of zeroInvestmentTxs) {
        const inv = allInvestments.find(i => i.id === tx.investmentId);
        if (inv) {
          const repairedAmount =
            inv.investedAmount ||
            inv.currentValue ||
            (inv.units && inv.currentPrice ? inv.units * inv.currentPrice : 0) ||
            0;
          if (repairedAmount > 0) {
            await db.transactions.update(tx.id, {
              amount: repairedAmount,
              updatedAt: Date.now()
            });
          }
        }
      }
    };
    if (transactions.length > 0) {
      repairZeroAmountTxs();
    }
  }, [transactions]);

  // Upcoming items
  const { upcomingItems: allUpcomingItems } = useDynamicNotifications();
  const [selectedItem, setSelectedItem] = useState<UpcomingItem | null>(null);
  const [selectedTx, setSelectedTx] = useState<Transaction | null>(null);
  
  const displayContext = useTransactionDisplayContext();

  useEffect(() => {
    RecurringOccurrenceService.generateOccurrences();
  }, []);


  const upcomingItems = useMemo(() => {
    return allUpcomingItems.filter(item => item.daysRemaining <= 7);
  }, [allUpcomingItems]);

  const displayedUpcoming = upcomingItems.slice(0, 5);

  const localAvatar = localStorage.getItem("preferredLocalAvatar");
  
  return (
    <AppLayout className="bg-background !px-0 overscroll-y-none" hideBottomNav={false}>
      {/* Top Header Section with Dynamic Gradient Background */}
      <div className="relative w-full z-0 mb-4 bg-gradient-to-br from-blue-600 via-cyan-500 to-emerald-500 dark:from-[#146BC5] dark:via-[#1499B6] dark:to-[#13B78A] rounded-b-[40px] shadow-sm dark:shadow-[0_12px_32px_rgba(0,0,0,0.18)]">
         <div className="relative z-10 w-full pt-safe-top-8 pb-8">
          {/* Top Bar */}
          <div className="flex items-start justify-between px-6 mb-8 gap-4">
            <div className="flex flex-col flex-1 min-w-0">
              <span className="text-white font-bold text-lg tracking-tight break-words">
                {greetingText}
              </span>
            </div>
            <div className="flex items-center space-x-3 sm:space-x-4 shrink-0 h-[38px]">
              <button onClick={() => navigate('/search')} className="flex items-center shrink-0 bg-gradient-to-br from-white/20 to-white/5 rounded-full px-3.5 py-1.5 backdrop-blur-md border border-white/30 shadow-[0_4px_15px_rgba(0,0,0,0.1),inset_0_1px_0_rgba(255,255,255,0.5)] hover:shadow-[0_6px_20px_rgba(0,0,0,0.15),inset_0_1px_0_rgba(255,255,255,0.6)] hover:from-white/30 hover:to-white/10 transition-all duration-300 group whitespace-nowrap">
                <AskFinLensIcon size={18} className="text-white drop-shadow-md mr-1.5 shrink-0 group-hover:scale-105 transition-transform" />
                <span className="text-white text-[12px] font-bold tracking-wide drop-shadow-md whitespace-nowrap">Search FinLens</span>
              </button>
              <div className="flex items-center shrink-0">
                <button onClick={() => setIsCenterOpen(true)} className="text-white relative p-1 opacity-90 hover:opacity-100 transition-opacity shrink-0">
                  <Bell size={22} />
                  <div className="absolute top-1 right-1 w-2.5 h-2.5 bg-red-500 rounded-full border-2 border-transparent"></div>
                </button>
              </div>
            </div>
          </div>

          {/* Balance Section */}
          <div className="px-6 mb-8 text-white">
            <div className="flex items-center space-x-1.5 mb-1 opacity-90">
              <span className="text-sm font-semibold tracking-wide">Available Balance</span>
              <button 
                onClick={() => setIsBalanceInfoOpen(true)}
                className="p-1 -m-1 hover:bg-surface/10 rounded-full transition-colors"
                aria-label="Balance Information"
              >
                <Info size={14} className="opacity-80" />
              </button>
            </div>
            <div className="flex items-center space-x-2.5 mb-2">
              <span className="text-[40px] leading-none font-bold tracking-tight">
                {formatCurrency(balance)}
              </span>
            </div>
          </div>

          {/* Floating Action Card */}
          <div className="px-6">
            <div className="bg-surface dark:bg-[#0f1728]/72 dark:backdrop-blur-[20px] rounded-[28px] py-4 shadow-sm dark:shadow-[0_10px_30px_rgba(0,0,0,0.16)] border border-black/[0.03] dark:border-white/10">
              <div className="flex items-center justify-between px-2">
                <button onClick={() => navigate('/add?type=expense')} className="flex flex-col items-center space-y-2 group shrink-0 w-1/5">
                  <div className="w-11 h-11 rounded-full bg-financial-expense/10 dark:bg-financial-expense/15 flex items-center justify-center text-financial-expense transition-colors">
                    <ArrowUpRight size={20} />
                  </div>
                  <span className="text-[11px] font-bold text-text-primary">Expense</span>
                </button>
                <button onClick={() => navigate('/add?type=income')} className="flex flex-col items-center space-y-2 group shrink-0 w-1/5">
                  <div className="w-11 h-11 rounded-full bg-financial-income/10 dark:bg-financial-income/15 flex items-center justify-center text-financial-income transition-colors">
                    <ArrowDownLeft size={20} />
                  </div>
                  <span className="text-[11px] font-bold text-text-primary">Income</span>
                </button>
                <button onClick={() => navigate('/recurring/add')} className="flex flex-col items-center space-y-2 group shrink-0 w-1/5">
                  <div className="w-11 h-11 rounded-full bg-financial-savings/10 dark:bg-financial-savings/15 flex items-center justify-center text-financial-savings transition-colors">
                    <Repeat size={18} />
                  </div>
                  <span className="text-[11px] font-bold text-text-primary">Recurring</span>
                </button>
                <button onClick={() => openPeopleAddMenu()} className="flex flex-col items-center space-y-2 group shrink-0 w-1/5">
                  <div className="w-11 h-11 rounded-full bg-financial-transfer/10 dark:bg-financial-transfer/15 flex items-center justify-center text-financial-transfer transition-colors">
                    <UserRound size={18} />
                  </div>
                  <span className="text-[11px] font-bold text-text-primary">People</span>
                </button>
                <button onClick={() => navigate('/import')} className="flex flex-col items-center space-y-2 group shrink-0 w-1/5">
                  <div className="w-11 h-11 rounded-full bg-financial-pending/10 dark:bg-financial-pending/15 flex items-center justify-center text-financial-pending transition-colors">
                    <FileScan size={18} />
                  </div>
                  <span className="text-[11px] font-bold text-text-primary">Import</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Upcoming Section */}
      <div className="mt-4 mb-3">
          <div className="px-6 mb-3">
            <h2 className="text-[18px] font-bold text-text-primary tracking-tight">Upcoming</h2>
            <p className="text-[13px] text-text-muted font-medium mt-0.5">You have {upcomingItems.length} upcoming payments</p>
          </div>
          
          <div className="flex overflow-x-auto hide-scrollbar px-6 pb-2 space-x-4">
            {displayedUpcoming.length === 0 ? (
              <div className="bg-surface dark:bg-[#161E30]/72 rounded-[24px] p-5 w-[160px] shadow-sm dark:shadow-[0_8px_24px_rgba(0,0,0,0.14)] border border-black/[0.03] dark:border-white/10 opacity-60 flex items-center justify-center shrink-0">
                <p className="text-xs font-semibold text-text-muted">All caught up</p>
              </div>
            ) : (
              displayedUpcoming.map((item, idx) => {
                const isTomorrow = item.daysRemaining === 1;
                const isToday = item.daysRemaining === 0;
                let dayText = `${item.daysRemaining} days remain`;
                if (isToday) dayText = "Today";
                if (isTomorrow) dayText = "Tomorrow";
                if (item.isOverdue) dayText = "Overdue";

                return (
                  <motion.button 
                    whileTap={{ scale: 0.96 }}
                    key={item.id} 
                    onClick={() => setSelectedItem(item)}
                    className="bg-surface dark:bg-[#161E30]/72 dark:backdrop-blur-[14px] rounded-[16px] p-3 w-[125px] shadow-sm dark:shadow-[0_8px_24px_rgba(0,0,0,0.14)] border border-black/[0.03] dark:border-white/10 flex flex-col items-start text-left shrink-0"
                  >
                    <div className="flex items-center space-x-1.5 mb-1.5 w-full">
                      <TransactionDisplayIcon 
                        category={item.category} 
                        transactionType={item.type}
                        overrideEmoji={item.entityType === 'recurring' ? 'Repeat' : undefined}
                        size={16}
                        containerSize={20}
                        noBackground={true}
                        className="-ml-1"
                      />
                      <h3 className="text-[12px] font-bold text-text-primary truncate flex-1">{item.title}</h3>
                    </div>
                    <p className="text-[10px] text-text-muted font-medium mb-1.5">{dayText}</p>
                    <p className="text-[13px] font-bold text-text-primary">{formatCurrency(item.amount)}</p>
                  </motion.button>
                )
              })
            )}
          </div>
        </div>

        {/* Total Receivables & Investments Summary Cards */}
        <div className="px-6 mb-4 space-y-3">
          <motion.button
            type="button"
            whileTap={{ scale: 0.98 }}
            onClick={() => navigate("/people")}
            data-testid="home-total-receivables-card"
            className="w-full text-left bg-surface bg-gradient-to-br from-blue-500/[0.04] via-cyan-500/[0.06] to-emerald-500/[0.08] dark:bg-[#182136]/75 dark:from-[#146BC5]/10 dark:via-[#1499B6]/10 dark:to-[#13B78A]/12 dark:backdrop-blur-[18px] rounded-[24px] p-5 shadow-sm border border-cyan-500/15 dark:border-white/10"
          >
            <p className="text-[13px] font-semibold text-text-secondary">
              Total Receivables
            </p>
            <p className="text-[28px] leading-tight font-bold text-text-primary tracking-tight mt-1">
              {formatCurrency(totalReceivable)}
            </p>
            <p className="text-[13px] font-medium text-text-muted mt-1.5">
              {receivablePeopleCount} {receivablePeopleCount === 1 ? "person" : "people"} · {activeEmiPlansCount} {activeEmiPlansCount === 1 ? "active EMI plan" : "active EMI plans"}
            </p>
          </motion.button>

          <motion.button
            type="button"
            whileTap={{ scale: 0.98 }}
            onClick={() => navigate("/investments")}
            data-testid="home-investments-card"
            className="w-full text-left bg-surface bg-gradient-to-br from-surface via-emerald-500/[0.02] to-emerald-500/[0.06] dark:bg-[#182136]/75 dark:from-[#182136]/75 dark:via-[#1499B6]/5 dark:to-[#13B78A]/12 dark:backdrop-blur-[18px] rounded-[24px] p-5 shadow-sm border border-black/[0.04] dark:border-white/10"
          >
            <div className="flex items-center justify-between">
              <p className="text-[13px] font-semibold text-text-secondary">
                Investments
              </p>
              <TrendingUp size={20} className="text-financial-income shrink-0" />
            </div>
            <p className="text-[26px] leading-tight font-bold text-text-primary tracking-tight mt-1.5">
              {formatCurrency(totalPortfolioValue)}
            </p>
            <p className="text-[13px] font-medium text-text-muted mt-1.5">
              {holdingsCount} {holdingsCount === 1 ? "holding" : "holdings"} · P/L{" "}
              <span className={portfolioPL >= 0 ? "text-financial-income font-semibold" : "text-financial-expense font-semibold"}>
                {portfolioPL < 0 ? "-" : ""}{formatCurrency(Math.abs(portfolioPL))}
              </span>
            </p>
          </motion.button>
        </div>

        {/* This Month (Recent Transactions) */}
        <div className="px-6 pb-2">
          <h2 className="text-[18px] font-bold text-text-primary tracking-tight mb-3">This Month</h2>
          
          {/* Monthly Summary */}
          <div className="bg-surface dark:bg-[#182136]/75 dark:backdrop-blur-[18px] rounded-[24px] p-5 shadow-sm border border-black/[0.03] dark:border-white/10 flex items-center justify-between mb-4">
            <div className="flex flex-col items-start w-1/2 pr-4 border-r border-border">
              <span className="text-[12px] font-bold text-text-muted mb-1">Spent this month</span>
              <span className="text-[16px] font-bold text-financial-expense tracking-tight">
                {formatCurrency(monthlyExpense)}
              </span>
            </div>
            <div className="flex flex-col items-start w-1/2 pl-4">
              <span className="text-[12px] font-bold text-text-muted mb-1">Earned this month</span>
              <span className="text-[16px] font-bold text-financial-income tracking-tight">
                {formatCurrency(monthlyIncome)}
              </span>
            </div>
          </div>

          <p className="text-[13px] text-text-muted font-medium mb-3">Your recent transactions</p>
          
          <div className="bg-surface dark:bg-white/[0.015] rounded-[28px] p-5 shadow-sm border border-black/[0.03] dark:border-white/10 space-y-1">
            {recentTransactions.length === 0 ? (
              <p className="text-[13px] text-text-muted font-medium text-center py-6">No recent transactions</p>
            ) : (
              recentTransactions.map((tx, idx) => {
                const display = resolveTransactionDisplay(tx, displayContext);
                const isIncome = FinancialEngine.getRecognizedIncome(tx) > 0 || tx.type === "income" || tx.type === "investment_sell" || tx.type === "loan_received" || tx.type === "refund";
                
                let amount = tx.type === "group_expense" ? (tx.personalShare || tx.amount || 0) : (tx.amount || 0);

                if (!amount && tx.investmentId && displayContext?.investments) {
                  const inv = displayContext.investments.find(i => i.id === tx.investmentId);
                  if (inv) {
                    amount = inv.investedAmount || inv.currentValue || (inv.units && inv.currentPrice ? inv.units * inv.currentPrice : 0) || 0;
                  }
                }

                if (!amount) {
                  const recInc = FinancialEngine.getRecognizedIncome(tx);
                  const recExp = FinancialEngine.getRecognizedExpense(tx);
                  amount = recInc || recExp || 0;
                }
                
                // Formatted date (e.g. "Today")
                const formattedDate = DateUtils.formatRelativeDate(tx.date).split(' · ')[0];

                return (
                  <div key={tx.id}>
                    <button 
                      onClick={() => setSelectedTx(tx)}
                      className="w-full flex items-center justify-between py-3 text-left active:bg-background dark:hover:bg-white/[0.05] transition-colors rounded-xl px-2 -mx-2"
                    >
                      <div className="flex items-center space-x-3.5 overflow-hidden">
                        <TransactionDisplayIcon category={tx.category} transactionType={tx.type} size={20} />
                        <div className="truncate">
                          <h3 className="text-[15px] font-bold text-text-primary truncate">{display.primaryLabel}</h3>
                          <p className="text-[13px] text-text-muted font-medium truncate">{display.secondaryLabel}</p>
                        </div>
                      </div>
                      <div className="text-right shrink-0 pl-3">
                        <p className={`text-[15px] font-bold tracking-tight ${isIncome ? 'text-financial-income' : 'text-text-primary'}`}>
                          {isIncome ? "+" : ""}{formatCurrency(amount)}
                        </p>
                        <p className="text-[12px] text-text-muted font-medium mt-0.5">{formattedDate}</p>
                      </div>
                    </button>
                    {idx < recentTransactions.length - 1 && (
                      <div className="h-px bg-surface ml-[52px]" />
                    )}
                  </div>
                )
              })
            )}
          </div>
        </div>

      {selectedTx && (
        <TransactionDetailSheet 
          transaction={selectedTx} 
          onClose={() => setSelectedTx(null)}
          onDelete={() => {}} // or implement delete
        />
      )}

      {selectedItem && selectedItem.occurrenceId && (
        <PaymentActionSheet
          occurrenceId={selectedItem.occurrenceId}
          defaultAmount={selectedItem.amount}
          defaultDate={selectedItem.dueDate.toISOString()}
          defaultTitle={selectedItem.title}
          defaultSubtitle={selectedItem.secondaryTitle}
          onClose={() => setSelectedItem(null)}
          onViewDetails={() => navigate("/recurring")}
        />
      )}
      {selectedItem && !selectedItem.occurrenceId && (
        <PaymentActionSheet
          transactionId={selectedItem.id.replace('tx_', '')}
          defaultAmount={selectedItem.amount}
          defaultDate={selectedItem.dueDate.toISOString()}
          defaultTitle={selectedItem.title}
          defaultSubtitle={selectedItem.secondaryTitle}
          onClose={() => setSelectedItem(null)}
          onEditTransaction={(id) => {
            navigate(`/edit/${id}`);
          }}
        />
      )}

      <AnimatePresence>
        {isBalanceInfoOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 bg-black/40 backdrop-blur-sm z-50"
              onClick={() => setIsBalanceInfoOpen(false)}
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              transition={{ type: "spring", duration: 0.5, bounce: 0.3 }}
              className="fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[90%] max-w-sm bg-surface rounded-[24px] shadow-2xl z-50 overflow-hidden border border-black/5"
            >
              <div className="p-6 relative">

                <div className="w-12 h-12 bg-blue-50 rounded-2xl flex items-center justify-center text-blue-600 mb-5">
                  <Info size={24} />
                </div>
                <h3 className="text-xl font-bold text-text-primary mb-3 tracking-tight">Available Balance</h3>
                <p className="text-[15px] text-text-secondary leading-relaxed mb-6">
                  Available Balance shows the actual money currently available in your eligible cash and bank accounts.
                  <br/><br/>
                  It only includes Daily and Monthly Transactions.
                </p>
                <button
                  onClick={() => setIsBalanceInfoOpen(false)}
                  className="w-full py-3.5 bg-primary text-primary-foreground rounded-[16px] font-semibold tracking-wide hover:opacity-90 transition-colors active:scale-[0.98]"
                >
                  Got it
                </button>
              </div>
            </motion.div>
          </>
        )}

      </AnimatePresence>
    </AppLayout>
  );
}
