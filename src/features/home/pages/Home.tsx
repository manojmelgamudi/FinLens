import React, { useState, useMemo, useEffect } from "react";

import { useLiveQuery } from "dexie-react-hooks";
import { Link, useNavigate } from "react-router-dom";
import {
  Bell,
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
  ChevronRight,
  HandCoins,
  Check,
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
import { FinancialEngine } from "@/src/features/core/utils/FinancialEngine";
import { calculatePeopleBalances } from "@/src/features/core/utils/RepaymentEngine";
import { PeopleEngine } from "@/src/features/people/utils/peopleEngine";
import { AppLayout } from "@/src/features/core/components/AppLayout";
import { useDynamicNotifications } from "@/src/features/notifications/hooks/useDynamicNotifications";
import { UpcomingItem } from "@/src/features/notifications/reminderEngine/UpcomingPaymentService";
import { RecurringOccurrenceService } from "@/src/features/recurring/services/RecurringOccurrenceService";
import { InvestmentEngine } from "@/src/features/investments/utils/investments";
import { LoanEngine } from "@/src/features/loans/utils/loans";

import { resolveTransactionDisplay } from "@/src/features/timeline/utils/transactionDisplay";
import { TransactionEngine } from "@/src/features/timeline/utils/transactions";
import { useTransactionDisplayContext } from "@/src/features/timeline/utils/useTransactionDisplayContext";
import { TransactionDisplayIcon } from "@/src/features/timeline/components/TransactionDisplayIcon";
import { TransactionDetailSheet } from "@/src/features/timeline/components/TransactionDetailSheet";
import { PaymentActionSheet } from "@/src/features/recurring/components/PaymentActionSheet";
import { APP_LOGO } from "@/src/features/core/constants/branding";
import { useNotificationStore } from "@/src/features/notifications/store/NotificationStore";
import { useAuth } from "@/src/features/auth/context/AuthContext";
import { useSheet } from "@/src/features/timeline/context/SheetContext";
import { isNativeApp } from "@/src/native/platform";

type HeroMetricOption = "cash_flow" | "people" | "debts" | "investments";

const HERO_METRIC_STORAGE_KEY = "finlens_home_hero_metric";

const HERO_METRIC_OPTIONS: { id: HeroMetricOption; label: string }[] = [
  { id: "cash_flow", label: "This Month Cash Flow" },
  { id: "people", label: "People Balance" },
  { id: "debts", label: "Debts" },
  { id: "investments", label: "Investments" },
];

export function Home() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const localName = localStorage.getItem("preferredLocalName");
  const rawName = (localName || user?.displayName || user?.email?.split("@")[0] || "User").trim();
  const userName = rawName ? rawName.split(" ")[0] : "";
  const { setIsCenterOpen, setFilterCategory } = useNotificationStore();
  const { openAddSheet, openPeopleAddMenu } = useSheet();

  // Dynamic Time-Based Greeting
  const [greetingText, setGreetingText] = useState<string>("");
  const [isHeroMenuOpen, setIsHeroMenuOpen] = useState(false);
  const [heroMetric, setHeroMetric] = useState<HeroMetricOption>(() => {
    const saved = localStorage.getItem(HERO_METRIC_STORAGE_KEY);
    if (
      saved === "cash_flow" ||
      saved === "people" ||
      saved === "debts" ||
      saved === "investments"
    ) {
      return saved;
    }
    return "cash_flow";
  });

  const handleSelectHeroMetric = (option: HeroMetricOption) => {
    setHeroMetric(option);
    localStorage.setItem(HERO_METRIC_STORAGE_KEY, option);
    setIsHeroMenuOpen(false);
  };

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
  const transactions = useLiveQuery(() => db.transactions.filter(t => !t.isDeleted).toArray()) || [];
  const recurringItems = useLiveQuery(() => db.recurringItems.filter(r => !r.isDeleted).toArray()) || [];
  const recurringOccurrences = useLiveQuery(() => db.recurringOccurrences.filter(o => !o.isDeleted).toArray()) || [];
  const people = useLiveQuery(() => db.people.filter(p => !p.isDeleted && !p.isGroupOnly && !p.isArchived).toArray()) || [];
  const peopleAgreements = useLiveQuery(() => db.peopleAgreements.filter(a => !a.isDeleted && !a.isArchived).toArray()) || [];
  const peopleRepayments = useLiveQuery(() => db.peopleRepayments.filter(r => !r.isDeleted).toArray()) || [];
  const loans = useLiveQuery(() => db.loans.filter(l => !l.isDeleted && !l.isArchived).toArray()) || [];
  const debtRepayments = useLiveQuery(() => db.debtRepayments.filter(r => !r.isDeleted).toArray()) || [];
  const investments = useLiveQuery(() => db.investments.filter(i => !i.isDeleted && !i.isArchived).toArray()) || [];

  const activeTransactions = useMemo(
    () =>
      transactions.filter(
        (t) =>
          !t.isDeleted &&
          !t.isArchived &&
          t.status !== "cancelled" &&
          t.status !== "skipped" &&
          !t.isPending &&
          !t.migratedTo &&
          !t.groupId &&
          t.category !== "Person Ledger",
      ),
    [transactions],
  );

  // Current month Cash Flow (Income + Paid Recurring Income - Expense - Paid Recurring Expense)
  const monthRange = useMemo(() => {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, "0");
    const lastDay = new Date(y, now.getMonth() + 1, 0).getDate();
    return {
      startDate: `${y}-${m}-01`,
      endDate: `${y}-${m}-${String(lastDay).padStart(2, "0")}`,
    };
  }, []);

  const cashFlowSummary = useMemo(
    () =>
      FinancialEngine.calculateCashFlowSummary(
        transactions,
        recurringOccurrences,
        recurringItems,
        monthRange,
      ),
    [transactions, recurringOccurrences, recurringItems, monthRange],
  );

  const cashFlowNet = cashFlowSummary.actualNet;
  const monthlyIncome = cashFlowSummary.actualIncome;
  const monthlyExpense = cashFlowSummary.actualExpense;

  // People Receivables & Payables summary (independent module, matches People & Groups calculation)
  const {
    totalReceivable,
    peopleNetPosition,
    receivablePeopleCount,
    activeEmiPlansCount,
  } = useMemo(() => {
    const activePersonIds = new Set(people.map((p) => p.id));
    const activeAgreements = peopleAgreements.filter((a) =>
      activePersonIds.has(a.personId),
    );
    const {
      byPerson,
      totalReceivable: recTotal,
      totalPayable: payTotal,
      netPosition,
    } = calculatePeopleBalances(activeAgreements, peopleRepayments);

    let recPeopleCount = 0;
    for (const p of people) {
      if ((byPerson.get(p.id)?.lentOutstanding ?? 0) > 0) {
        recPeopleCount += 1;
      }
    }

    let emiPlansCount = 0;
    for (const ag of activeAgreements) {
      if (
        ag.status === "active" &&
        ag.direction === "lent" &&
        ag.repaymentType === "emi"
      ) {
        const analysis = PeopleEngine.analyzeAgreement(ag, peopleRepayments);
        if (analysis.outstandingPrincipal > 0.01) {
          emiPlansCount += 1;
        }
      }
    }

    return {
      totalReceivable: recTotal,
      peopleNetPosition: netPosition,
      receivablePeopleCount: recPeopleCount,
      activeEmiPlansCount: emiPlansCount,
    };
  }, [people, peopleAgreements, peopleRepayments]);

  // Debts summary (independent module, matches Debts page calculation)
  const totalOutstandingDebt = useMemo(
    () =>
      loans.reduce(
        (acc, loan) => acc + LoanEngine.calculateOutstanding(loan, debtRepayments),
        0,
      ),
    [loans, debtRepayments],
  );

  // Simple Investments summary (record keeping only, no P/L or valuations)
  const { totalInvested, holdingsCount } = useMemo(() => {
    const active = investments.filter(
      (i) => !i.isDeleted && !i.isArchived && i.status !== "closed" && i.status !== "cancelled",
    );
    return {
      totalInvested: InvestmentEngine.calculateTotalInvested(active),
      holdingsCount: active.length,
    };
  }, [investments]);

  const activeHeroConfig = useMemo(() => {
    switch (heroMetric) {
      case "people":
        return {
          label: "People Balance",
          amountText: formatCurrency(Math.abs(peopleNetPosition)),
        };
      case "debts":
        return {
          label: "Debts",
          amountText: formatCurrency(totalOutstandingDebt),
        };
      case "investments":
        return {
          label: "Investments",
          amountText: formatCurrency(totalInvested),
        };
      case "cash_flow":
      default:
        return {
          label: "This Month Cash Flow",
          amountText: formatCurrency(cashFlowNet),
        };
    }
  }, [
    heroMetric,
    peopleNetPosition,
    totalOutstandingDebt,
    totalInvested,
    cashFlowNet,
  ]);

  // Recent transactions (daily Expense/Income only)
  const recentTransactions = [...activeTransactions]
    .filter((t) => (t.type === "expense" || t.type === "income") && !t.occurrenceId)
    .sort((a, b) => {
      const aTime = a.date.endsWith("Z") ? new Date(a.date).getTime() : new Date(a.date.includes("T") ? a.date : `${a.date}T00:00:00`).getTime();
      const bTime = b.date.endsWith("Z") ? new Date(b.date).getTime() : new Date(b.date.includes("T") ? b.date : `${b.date}T00:00:00`).getTime();
      return bTime - aTime || b.createdAt - a.createdAt;
    })
    .slice(0, 7);

  // Upcoming items
  const { upcomingItems: allUpcomingItems, unreadCount } = useDynamicNotifications();
  const [selectedItem, setSelectedItem] = useState<UpcomingItem | null>(null);
  const [selectedTx, setSelectedTx] = useState<Transaction | null>(null);
  
  const displayContext = useTransactionDisplayContext();

  useEffect(() => {
    RecurringOccurrenceService.generateOccurrences();
  }, []);


  const upcomingItems = useMemo(() => {
    return allUpcomingItems.filter(item => item.daysRemaining <= 7);
  }, [allUpcomingItems]);

  const totalUpcomingAmount = useMemo(() => {
    return upcomingItems.reduce((sum, item) => sum + (item.amount || 0), 0);
  }, [upcomingItems]);

  const displayedUpcoming = upcomingItems.slice(0, 5);

  const localAvatar = localStorage.getItem("preferredLocalAvatar");
  
  return (
    <AppLayout className="bg-background !px-0 overscroll-y-none" hideBottomNav={false}>
      {/* Top Header Section with Dynamic Gradient Background */}
      <div className={`relative w-full ${isHeroMenuOpen ? "z-30" : "z-0"} mb-4 bg-gradient-to-br from-blue-600 via-cyan-500 to-emerald-500 dark:from-[#146BC5] dark:via-[#1499B6] dark:to-[#13B78A] rounded-b-[40px] shadow-sm dark:shadow-[0_12px_32px_rgba(0,0,0,0.18)]`}>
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
                  {unreadCount > 0 && (
                    <div className="absolute top-1 right-1 w-2.5 h-2.5 bg-red-500 rounded-full border-2 border-transparent"></div>
                  )}
                </button>
              </div>
            </div>
          </div>

          {/* Customizable Hero Section */}
          <div className="px-6 mb-8 text-white relative">
            <div className="flex items-center space-x-1.5 mb-1.5">
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setIsHeroMenuOpen((prev) => !prev)}
                  aria-haspopup="listbox"
                  aria-expanded={isHeroMenuOpen}
                  className="inline-flex items-center gap-1 py-0.5 text-white/90 hover:text-white active:opacity-75 transition-opacity"
                >
                  <span className="text-[13.5px] font-semibold tracking-wide">
                    {activeHeroConfig.label}
                  </span>
                  <ChevronDown
                    size={13}
                    strokeWidth={2.5}
                    className={`opacity-85 transition-transform duration-200 ${
                      isHeroMenuOpen ? "rotate-180" : ""
                    }`}
                  />
                </button>

                <AnimatePresence>
                  {isHeroMenuOpen && [
                    <div
                      key="hero-menu-backdrop"
                      className="fixed inset-0 z-40"
                      onClick={() => setIsHeroMenuOpen(false)}
                    />,
                    <motion.div
                      key="hero-menu-listbox"
                      role="listbox"
                      aria-label="Choose home display"
                      initial={{ opacity: 0, y: -6, scale: 0.96 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: -6, scale: 0.96 }}
                      transition={{ duration: 0.15 }}
                      className="absolute left-0 top-full mt-2 w-56 bg-surface text-text-primary rounded-2xl shadow-xl border border-black/[0.08] dark:border-white/10 p-1.5 z-50"
                    >
                      {HERO_METRIC_OPTIONS.map((opt) => {
                        const isSelected = heroMetric === opt.id;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            role="option"
                            aria-selected={isSelected}
                            onClick={() => handleSelectHeroMetric(opt.id)}
                            className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-left text-[13.5px] font-semibold transition-colors ${
                              isSelected
                                ? "bg-primary/10 text-primary"
                                : "text-text-primary hover:bg-black/[0.04] dark:hover:bg-white/[0.06]"
                            }`}
                          >
                            <span>{opt.label}</span>
                            {isSelected && <Check size={15} className="shrink-0" />}
                          </button>
                        );
                      })}
                    </motion.div>,
                  ]}
                </AnimatePresence>
              </div>
            </div>

            <div className="flex items-center space-x-2.5">
              <span className="text-[40px] leading-none font-bold tracking-tight tabular-nums">
                {activeHeroConfig.amountText}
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

      {/* Native Upcoming Section (Android/iOS untouched) */}
      {isNativeApp() && (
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
                    key={`${item.id || "upcoming"}-${idx}`} 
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
      )}

        {/* Upcoming, Total Receivables & Investments Summary Cards */}
        <div className={`px-6 mb-4 space-y-3 ${!isNativeApp() ? "mt-4" : ""}`}>
          {!isNativeApp() && (
            <div
              data-testid="home-upcoming-card"
              className="w-full text-left bg-background rounded-[24px] p-5 shadow-sm border border-cyan-500/15 dark:border-white/10"
            >
              <div className="flex items-center justify-between">
                <p className="text-[13px] font-semibold text-text-secondary">
                  Upcoming
                </p>
                {upcomingItems.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setFilterCategory("Upcoming Payments");
                      setIsCenterOpen(true);
                    }}
                    className="text-[12px] font-semibold text-text-secondary hover:text-text-primary transition-colors flex items-center gap-0.5"
                  >
                    <span>View all</span>
                    <ChevronRight size={14} />
                  </button>
                )}
              </div>
              <p
                className={
                  upcomingItems.length > 0
                    ? "text-[18px] leading-tight font-bold text-text-primary tracking-tight mt-1"
                    : "text-[15px] leading-snug font-semibold text-text-primary mt-1"
                }
              >
                {upcomingItems.length > 0 ? formatCurrency(totalUpcomingAmount) : "All caught up"}
              </p>
              <p className="text-[13px] font-medium text-text-muted mt-1">
                {upcomingItems.length === 0
                  ? "No upcoming payments in the next 7 days"
                  : `You have ${upcomingItems.length} upcoming ${upcomingItems.length === 1 ? "payment" : "payments"}`}
              </p>

              {displayedUpcoming.length > 0 && (
                <div className="mt-4 pt-3 border-t border-cyan-500/10 dark:border-white/10 space-y-1">
                  {displayedUpcoming.map((item, idx) => {
                    const isTomorrow = item.daysRemaining === 1;
                    const isToday = item.daysRemaining === 0;
                    let dayText = `${item.daysRemaining} days remain`;
                    if (isToday) dayText = "Today";
                    if (isTomorrow) dayText = "Tomorrow";
                    if (item.isOverdue) dayText = "Overdue";

                    return (
                      <motion.button
                        type="button"
                        whileTap={{ scale: 0.98 }}
                        key={`${item.id}-${idx}`}
                        onClick={() => setSelectedItem(item)}
                        className="w-full flex items-center justify-between py-2 px-2 -mx-2 rounded-xl text-left hover:bg-black/[0.03] dark:hover:bg-white/[0.04] active:bg-black/[0.05] dark:active:bg-white/[0.06] transition-colors"
                      >
                        <div className="flex items-center space-x-3 min-w-0">
                          <TransactionDisplayIcon
                            category={item.category}
                            transactionType={item.type}
                            overrideEmoji={item.entityType === 'recurring' ? 'Repeat' : undefined}
                            size={18}
                            containerSize={32}
                          />
                          <div className="min-w-0">
                            <p className="text-[14px] font-semibold text-text-primary truncate">
                              {item.title}
                            </p>
                            <p className={`text-[12px] font-medium ${item.isOverdue ? "text-financial-expense" : "text-text-muted"}`}>
                              {item.status === "partial" ? `${dayText} · Partial` : dayText}
                            </p>
                          </div>
                        </div>
                        <p className="text-[14px] font-bold text-text-primary tracking-tight shrink-0 pl-3">
                          {formatCurrency(item.amount)}
                        </p>
                      </motion.button>
                    );
                  })}
                </div>
              )}
            </div>
          )}
          <motion.button
            type="button"
            whileTap={{ scale: 0.98 }}
            onClick={() => navigate("/people")}
            data-testid="home-total-receivables-card"
            className={`w-full text-left rounded-[24px] p-5 shadow-sm ${
              !isNativeApp()
                ? "bg-background border border-cyan-500/15 dark:border-white/10"
                : "bg-surface bg-gradient-to-br from-blue-500/[0.04] via-cyan-500/[0.06] to-emerald-500/[0.08] dark:bg-[#182136]/75 dark:from-[#146BC5]/10 dark:via-[#1499B6]/10 dark:to-[#13B78A]/12 dark:backdrop-blur-[18px] border border-cyan-500/15 dark:border-white/10"
            }`}
          >
            {!isNativeApp() ? (
              <div className="flex items-center justify-between">
                <p className="text-[13px] font-semibold text-text-secondary">
                  Total Receivables
                </p>
                <HandCoins size={20} strokeWidth={1.75} className="text-cyan-600 dark:text-cyan-400 shrink-0" />
              </div>
            ) : (
              <p className="text-[13px] font-semibold text-text-secondary">
                Total Receivables
              </p>
            )}
            <p className={`${!isNativeApp() ? "text-[18px]" : "text-[28px]"} leading-tight font-bold text-text-primary tracking-tight mt-1`}>
              {formatCurrency(totalReceivable)}
            </p>
            <p className={`text-[13px] font-medium text-text-muted ${!isNativeApp() ? "mt-1" : "mt-1.5"}`}>
              {receivablePeopleCount} {receivablePeopleCount === 1 ? "person" : "people"} · {activeEmiPlansCount} {activeEmiPlansCount === 1 ? "active EMI plan" : "active EMI plans"}
            </p>
          </motion.button>

          <motion.button
            type="button"
            whileTap={{ scale: 0.98 }}
            onClick={() => navigate("/investments")}
            data-testid="home-investments-card"
            className={`w-full text-left rounded-[24px] p-5 shadow-sm ${
              !isNativeApp()
                ? "bg-background border border-black/[0.06] dark:border-white/10"
                : "bg-surface bg-gradient-to-br from-surface via-emerald-500/[0.02] to-emerald-500/[0.06] dark:bg-[#182136]/75 dark:from-[#182136]/75 dark:via-[#1499B6]/5 dark:to-[#13B78A]/12 dark:backdrop-blur-[18px] border border-black/[0.04] dark:border-white/10"
            }`}
          >
            <div className="flex items-center justify-between">
              <p className="text-[13px] font-semibold text-text-secondary">
                Investments
              </p>
              <TrendingUp size={20} className="text-financial-income shrink-0" />
            </div>
            <p className={`${!isNativeApp() ? "text-[18px] mt-1" : "text-[26px] mt-1.5"} leading-tight font-bold text-text-primary tracking-tight`}>
              {formatCurrency(totalInvested)}
            </p>
            <p className={`text-[13px] font-medium text-text-muted ${!isNativeApp() ? "mt-1" : "mt-1.5"}`}>
              {holdingsCount} {holdingsCount === 1 ? "investment" : "investments"} recorded
            </p>
          </motion.button>
        </div>

        {/* This Month (Recent Transactions) */}
        <div className="px-6 pb-2">
          <h2 className={`${!isNativeApp() ? "text-[15px]" : "text-[18px]"} font-bold text-text-primary tracking-tight mb-3`}>
            {!isNativeApp() ? "Expenses This Month" : "This Month"}
          </h2>
          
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
                const isIncome = FinancialEngine.getRecognizedIncome(tx) > 0 || tx.type === "income";
                const amount = Math.abs(tx.amount || 0);
                
                // Formatted date (e.g. "Today")
                const formattedDate = DateUtils.formatRelativeDate(tx.date).split(' · ')[0];

                return (
                  <div key={tx.id ? `${tx.id}-${idx}` : `tx-${idx}`}>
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
          onDelete={async (id) => {
            await TransactionEngine.delete(id);
            setSelectedTx(null);
          }}
        />
      )}

      {selectedItem && (
        <PaymentActionSheet
          occurrenceId={selectedItem.occurrenceId}
          agreementId={selectedItem.agreementId}
          loanId={selectedItem.loanId}
          monthIndex={selectedItem.monthIndex}
          transactionId={
            !selectedItem.occurrenceId &&
            !selectedItem.agreementId &&
            !selectedItem.loanId
              ? selectedItem.id.replace("tx_", "")
              : undefined
          }
          defaultAmount={selectedItem.amount}
          defaultDate={selectedItem.dueDate.toISOString()}
          defaultTitle={selectedItem.title}
          defaultSubtitle={selectedItem.secondaryTitle}
          onClose={() => setSelectedItem(null)}
          onViewDetails={(id) => {
            if (selectedItem.entityType === "recurring") {
              navigate("/recurring");
            } else if (selectedItem.entityType === "people") {
              navigate(selectedItem.route || `/person/${id}`);
            } else if (selectedItem.entityType === "debt") {
              navigate(selectedItem.route || "/loans");
            }
          }}
          onEditTransaction={
            !selectedItem.occurrenceId &&
            !selectedItem.agreementId &&
            !selectedItem.loanId
              ? (id) => navigate(`/edit/${id}`)
              : undefined
          }
        />
      )}

    </AppLayout>
  );
}
