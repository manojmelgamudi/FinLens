import React, { useState, useRef } from "react";
import { Download, Share2, CheckCircle2, Circle, ChevronRight } from "lucide-react";
import { createPortal } from "react-dom";
import { motion, AnimatePresence } from "motion/react";
import { SafeSheetLayout } from "@/src/features/core/components/SafeSheetLayout";
import { formatCurrency } from "@/src/features/core/utils/utils";
import { DateUtils } from "@/src/features/core/utils/dateUtils";
import { db } from "@/src/features/core/db/db";
import { useCurrencySettings } from "@/src/features/core/context/CurrencyContext";
import jsPDF from "jspdf";
import html2canvas from "html2canvas";
import { useLiveQuery } from "dexie-react-hooks";
import { StatementTransaction, StatementFilters } from "@/src/features/core/types/statement";
import { EntityMultiSelectSheet } from "./EntityMultiSelectSheet";
import { paginateStatementData, StatementPage } from "../utils/statementPaginationEngine";

interface GlobalStatementSheetProps {
  isOpen: boolean;
  onClose: () => void;
}

type ActiveSheetType = "accounts" | "people" | "debts" | "investments" | "savings" | "groups" | "archivedAccounts" | null;

interface StatementSummary {
  count: number;
  expenses?: { total: number };
  income?: { total: number };
  people?: { lent: number; borrowed: number; received: number; paid: number };
  debts?: { totalDebt: number; payments: number };
  accounts?: { moneyIn: number; moneyOut: number; netActivity: number };
  investments?: { invested: number; currentValue: number; gain: number };
  savings?: { contributed: number; withdrawn: number; netSaved: number; currentSaved: number; target: number };
  groups?: { expenses: number; settlementsPaid: number; settlementsReceived: number };
}

export function GlobalStatementSheet({ isOpen, onClose }: GlobalStatementSheetProps) {
  const [rangeType, setRangeType] = useState<
    "this_month" | "last_month" | "ytd" | "all_time" | "custom"
  >("this_month");

  const [startDate, setStartDate] = useState(() => {
    const d = new Date();
    d.setDate(1);
    return DateUtils.todayCalendarDate().substring(0, 8) + "01";
  });
  const [endDate, setEndDate] = useState(() => DateUtils.todayCalendarDate());

  const [filters, setFilters] = useState<StatementFilters>({
    startDate: "",
    endDate: "",
    includedTypes: ["expenses", "income"],
    accountIds: [],
    archivedAccountIds: [],
    personIds: [],
    debtIds: [],
    investmentIds: [],
    savingsGoalIds: [],
    groupIds: [],
  });

  const [activeSheet, setActiveSheet] = useState<ActiveSheetType>(null);
  const [showPreview, setShowPreview] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  
  const pdfContainerRef = useRef<HTMLDivElement>(null);
  const { currencyConfig } = useCurrencySettings();

  // Load available entities for multi-select
  const allAccounts = useLiveQuery(() => db.accounts.filter(a => !a.isDeleted).toArray()) || [];
  const activeAccounts = allAccounts.filter(a => a.type !== "closed" && !a.name.toLowerCase().includes("archived")); 
  const archivedAccounts = allAccounts.filter(a => a.type === "closed" || a.name.toLowerCase().includes("archived"));
  
  const allPeople = useLiveQuery(() => db.people.filter(p => !p.isDeleted).toArray()) || [];
  const allDebts = useLiveQuery(() => db.loans.filter(l => !l.isDeleted).toArray()) || [];
  const allInvestments = useLiveQuery(() => db.investments.filter(i => !i.isDeleted).toArray()) || [];
  const allSavings = useLiveQuery(() => db.savingsGoals.filter(s => !s.isDeleted).toArray()) || [];
  const allGroups = useLiveQuery(() => db.groups?.filter(g => !g.isDeleted).toArray()) || [];

  // Data State
  const [statementPages, setStatementPages] = useState<StatementPage[]>([]);
  const [statementSummary, setStatementSummary] = useState<StatementSummary>({ count: 0 });
  const [isLoading, setIsLoading] = useState(false);

  const toggleIncludeType = (type: string) => {
    setFilters(prev => {
      const newTypes = prev.includedTypes.includes(type)
        ? prev.includedTypes.filter(t => t !== type)
        : [...prev.includedTypes, type];
      
      let newFilters = { ...prev, includedTypes: newTypes };
      if (newTypes.includes(type) && !prev.includedTypes.includes(type)) {
        if (type === "accounts" && prev.accountIds.length === 0) newFilters.accountIds = activeAccounts.map(a => a.id!);
        if (type === "people" && prev.personIds.length === 0) newFilters.personIds = allPeople.map(p => p.id!);
        if (type === "debts" && prev.debtIds.length === 0) newFilters.debtIds = allDebts.map(d => d.id!);
        if (type === "investments" && prev.investmentIds.length === 0) newFilters.investmentIds = allInvestments.map(i => i.id!);
        if (type === "savings" && prev.savingsGoalIds.length === 0) newFilters.savingsGoalIds = allSavings.map(s => s.id!);
        if (type === "groups" && prev.groupIds.length === 0) newFilters.groupIds = allGroups.map(g => g.id!);
      }
      return newFilters;
    });
  };

  const generatePreview = async () => {
    setIsLoading(true);
    let start = new Date(0).getTime();
    let end = new Date().getTime();

    if (rangeType === "this_month") {
      const d = new Date();
      start = new Date(d.getFullYear(), d.getMonth(), 1).getTime();
      end = new Date(d.getFullYear(), d.getMonth() + 1, 0, 23, 59, 59).getTime();
    } else if (rangeType === "last_month") {
      const d = new Date();
      start = new Date(d.getFullYear(), d.getMonth() - 1, 1).getTime();
      end = new Date(d.getFullYear(), d.getMonth(), 0, 23, 59, 59).getTime();
    } else if (rangeType === "ytd") {
      const d = new Date();
      start = new Date(d.getFullYear(), 0, 1).getTime();
      end = new Date(d.getFullYear(), 11, 31, 23, 59, 59).getTime();
    } else if (rangeType === "custom") {
      start = new Date(startDate).getTime();
      end = new Date(endDate).getTime() + 86399999;
    }

    const allTx = await db.transactions.filter(t => !t.isDeleted).toArray();
    
    const dateFiltered = allTx.filter(t => {
      const tTime = t.date.includes("T") ? new Date(t.date).getTime() : new Date(`${t.date}T00:00:00`).getTime();
      return tTime >= start && tTime <= end;
    });

    const normalized: StatementTransaction[] = [];
    const { includedTypes } = filters;

    for (const t of dateFiltered) {
      let include = false;
      let sType: StatementTransaction["type"] = "expense";
      let dir: StatementTransaction["direction"] = "out";

      if (t.type === "expense" && includedTypes.includes("expenses")) { include = true; sType = "expense"; dir = "out"; }
      if (t.type === "income" && includedTypes.includes("income")) { include = true; sType = "income"; dir = "in"; }

      if (includedTypes.includes("accounts") && (t.accountId || t.toAccountId)) {
        if (filters.accountIds.includes(t.accountId!) || filters.accountIds.includes(t.toAccountId!)) {
          include = true; sType = "account"; dir = t.type === "income" ? "in" : t.type === "expense" ? "out" : "neutral";
        }
      }

      if (includedTypes.includes("people") && t.type.startsWith("loan_")) {
        const loan = t.loanId ? allDebts.find(l => l.id === t.loanId) : null;
        const personId = (t as any).personId || (loan && (loan as any).personId);
        if (personId && filters.personIds.includes(personId)) {
          include = true; sType = "person"; dir = t.type === "loan_payment" || t.type === "loan_received" ? "in" : "out";
        }
      }

      if (includedTypes.includes("debts") && t.loanId) {
        if (filters.debtIds.includes(t.loanId)) {
          include = true; sType = "debt"; dir = t.type.includes("payment") ? "in" : "out";
        }
      }

      if (includedTypes.includes("investments") && t.type.startsWith("investment_")) {
        const invId = (t as any).investmentId;
        if (invId && filters.investmentIds.includes(invId)) {
          include = true; sType = "investment"; dir = t.type === "investment_sell" ? "in" : "out";
        } else if (!invId) {
          include = true; sType = "investment"; dir = t.type === "investment_sell" ? "in" : "out";
        }
      }

      if (includedTypes.includes("savings") && (t.type === "savings_deposit" || t.type === "savings_withdrawal")) {
        const goalId = (t as any).savingsGoalId;
        if (goalId && filters.savingsGoalIds.includes(goalId)) {
          include = true; sType = "savings"; dir = t.type === "savings_withdrawal" ? "in" : "out";
        } else if (!goalId) {
          include = true; sType = "savings"; dir = t.type === "savings_withdrawal" ? "in" : "out";
        }
      }

      if (includedTypes.includes("groups") && t.groupId) {
        if (filters.groupIds.includes(t.groupId)) {
          include = true; sType = "group"; dir = t.type === "income" ? "in" : "out";
        }
      }

      if (includedTypes.includes("recurring") && (t.type === "recurring" || (t as any).recurringRuleId)) {
        include = true; sType = "recurring"; dir = t.type === "income" ? "in" : "out";
      }

      if (includedTypes.includes("archivedAccounts") && (t.accountId || t.toAccountId)) {
        if (filters.archivedAccountIds.includes(t.accountId!) || filters.archivedAccountIds.includes(t.toAccountId!)) {
          include = true; sType = "account"; dir = t.type === "income" ? "in" : t.type === "expense" ? "out" : "neutral";
        }
      }

      if (include) {
        // Safe amount extraction respecting underlying schema overrides
        let rawAmount = t.amount;
        if (!rawAmount && typeof (t as any).principalAmount === "number") rawAmount = (t as any).principalAmount;
        if (!rawAmount && typeof (t as any).paidAmount === "number") rawAmount = (t as any).paidAmount;
        if (!rawAmount && typeof (t as any).value === "number") rawAmount = (t as any).value;
        let tAmount = Number(rawAmount);
        tAmount = Number.isFinite(tAmount) ? Math.abs(tAmount) : 0;

        // Deduplicate using ID constraint
        if (!normalized.find(n => n.id === t.id)) {
          normalized.push({
            id: t.id!,
            date: t.date,
            createdAt: t.createdAt,
            amount: tAmount,
            currency: currencyConfig.code,
            title: t.note || t.category || t.type.replace("_", " "),
            description: t.note,
            type: sType,
            subtype: t.type,
            direction: dir,
            accountId: t.accountId,
            debtId: t.loanId,
            groupId: t.groupId,
          });
        }
      }
    }

    // Sort strictly by Date -> Time (if any) -> CreatedAt -> ID
    normalized.sort((a, b) => {
      const aDate = a.date.includes("T") ? a.date : `${a.date}T00:00:00`;
      const bDate = b.date.includes("T") ? b.date : `${b.date}T00:00:00`;
      const timeDiff = new Date(bDate).getTime() - new Date(aDate).getTime();
      if (timeDiff !== 0) return timeDiff;
      if (b.createdAt !== a.createdAt) return b.createdAt - a.createdAt;
      return b.id.localeCompare(a.id);
    });

    // Adaptive Calculation Model
    const summary: StatementSummary = { count: normalized.length };

    if (includedTypes.includes("expenses")) {
      summary.expenses = { total: normalized.filter(t => t.type === "expense").reduce((acc, t) => acc + t.amount, 0) };
    }
    if (includedTypes.includes("income")) {
      summary.income = { total: normalized.filter(t => t.type === "income").reduce((acc, t) => acc + t.amount, 0) };
    }

    if (includedTypes.includes("people")) {
      let lent = 0, borrowed = 0, received = 0, paid = 0;
      normalized.filter(t => t.type === "person").forEach(t => {
        if (t.subtype === "loan_given") lent += t.amount;
        else if (t.subtype === "loan_received") borrowed += t.amount;
        else if (t.subtype === "loan_payment" && t.direction === "in") received += t.amount;
        else if (t.subtype === "loan_payment" && t.direction === "out") paid += t.amount;
        else if (t.subtype === "group_settlement_paid") paid += t.amount;
        else if (t.subtype === "group_settlement_received") received += t.amount;
      });
      summary.people = { lent, borrowed, received, paid };
    }

    if (includedTypes.includes("debts")) {
      let totalDebt = 0, payments = 0;
      allDebts.filter(d => filters.debtIds.includes(d.id!)).forEach(d => {
        totalDebt += (d.principalAmount || 0);
      });
      normalized.filter(t => t.type === "debt").forEach(t => {
        payments += t.amount; // Treat both inward and outward as generic debt activity payments for the period
      });
      summary.debts = { totalDebt, payments };
    }

    if (includedTypes.includes("accounts") || includedTypes.includes("archivedAccounts")) {
      let moneyIn = 0, moneyOut = 0;
      normalized.filter(t => t.type === "account").forEach(t => {
        if (t.direction === "in") moneyIn += t.amount;
        else if (t.direction === "out") moneyOut += t.amount;
      });
      summary.accounts = { moneyIn, moneyOut, netActivity: moneyIn - moneyOut };
    }

    if (includedTypes.includes("investments")) {
      let invested = 0, currentValue = 0;
      allInvestments.filter(i => filters.investmentIds.includes(i.id!)).forEach(i => {
        invested += (i.investedAmount || 0);
        currentValue += (i.currentValue || 0);
      });
      summary.investments = { invested, currentValue, gain: currentValue - invested };
    }

    if (includedTypes.includes("savings")) {
      let contributed = 0, withdrawn = 0, target = 0, currentSaved = 0;
      allSavings.filter(s => filters.savingsGoalIds.includes(s.id!)).forEach(s => {
        target += (s.targetAmount || 0);
        currentSaved += (s.currentAmount || 0);
      });
      normalized.filter(t => t.type === "savings").forEach(t => {
        if (t.subtype === "savings_deposit") contributed += t.amount;
        else if (t.subtype === "savings_withdrawal") withdrawn += t.amount;
      });
      summary.savings = { contributed, withdrawn, netSaved: contributed - withdrawn, currentSaved, target };
    }

    if (includedTypes.includes("groups")) {
      let groupExpenses = 0, settlementsPaid = 0, settlementsReceived = 0;
      normalized.filter(t => t.type === "group").forEach(t => {
        if (t.subtype === "group_expense") groupExpenses += t.amount;
        else if (t.subtype === "group_settlement_paid") settlementsPaid += t.amount;
        else if (t.subtype === "group_settlement_received" || t.subtype === "group_settlement") settlementsReceived += t.amount;
      });
      summary.groups = { expenses: groupExpenses, settlementsPaid, settlementsReceived };
    }

    setStatementSummary(summary);

    // Paginate with dynamic Page 1 header height to accommodate long Activity Summaries
    const sectionsCount = Object.keys(summary).length - 1; // -1 for 'count'
    const dynamicPage1HeaderHeight = 250 + (sectionsCount * 60);
    const pages = paginateStatementData(normalized, dynamicPage1HeaderHeight);
    
    setStatementPages(pages);
    setIsLoading(false);
    setShowPreview(true);
  };

  const getDateRangeLabel = () => {
    if (rangeType === "all_time") return "All Time";
    if (rangeType === "this_month") return "This Month";
    if (rangeType === "last_month") return "Last Month";
    if (rangeType === "ytd") return "Year to Date";
    return `${DateUtils.formatDateOnly(startDate)} - ${DateUtils.formatDateOnly(endDate)}`;
  };

  const generatePdfBlob = async () => {
    if (!pdfContainerRef.current) return null;
    const container = pdfContainerRef.current;
    
    const originalCssText = container.style.cssText;
    
    container.classList.remove("hidden");
    container.style.display = "block";
    container.style.position = "absolute";
    container.style.left = "-9999px";
    container.style.top = "0";
    
    // Wait for DOM to stabilize
    await new Promise(resolve => setTimeout(resolve, 300));
    
    try {
      const pdf = new jsPDF({
        orientation: "portrait",
        unit: "mm",
        format: "a4",
      });
      const pdfWidth = pdf.internal.pageSize.getWidth();

      const pageNodes = Array.from(container.querySelectorAll('.pdf-page-node')) as HTMLElement[];
      
      if (pageNodes.length === 0) {
        console.warn("No PDF pages found to render.");
        container.style.cssText = originalCssText;
        container.classList.add("hidden");
        return null;
      }
      
      for (let i = 0; i < pageNodes.length; i++) {
        const pageNode = pageNodes[i];
        const canvas = await html2canvas(pageNode, {
          scale: 2,
          useCORS: true,
          logging: false,
          allowTaint: true,
          backgroundColor: "#ffffff",
        });
        
        const imgData = canvas.toDataURL("image/png");
        const pdfHeight = (canvas.height * pdfWidth) / canvas.width;
        
        if (i > 0) pdf.addPage();
        pdf.addImage(imgData, "PNG", 0, 0, pdfWidth, pdfHeight);
      }
      
      container.classList.add("hidden");
      container.style.cssText = originalCssText;
      return pdf.output("blob");
    } catch (e) {
      console.error("PDF Generation Error:", e);
      container.classList.add("hidden");
      container.style.cssText = originalCssText;
      return null;
    }
  };

  const handleDownload = async () => {
    setIsGenerating(true);
    const blob = await generatePdfBlob();
    if (!blob) {
      alert("Failed to generate PDF. Please try again.");
      setIsGenerating(false);
      return;
    }

    try {
      const fileName = `Statement_${DateUtils.todayCalendarDate()}.pdf`;
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = fileName;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch (err) {
      console.error("Download error:", err);
      alert("Failed to download PDF on this device.");
    }
    
    setIsGenerating(false);
  };

  const handleShare = async () => {
    setIsGenerating(true);
    const blob = await generatePdfBlob();
    if (!blob) {
      alert("Failed to generate PDF. Please try again.");
      setIsGenerating(false);
      return;
    }

    try {
      const fileName = `Statement_${DateUtils.todayCalendarDate()}.pdf`;
      const file = new File([blob], fileName, { type: "application/pdf" });

      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({
          files: [file],
          title: "Financial Statement",
          text: "FinLens Financial Statement",
        });
      } else {
        // Fallback to standard download if native share fails
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = fileName;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
      }
    } catch (err) {
      console.error("Share error:", err);
    }
    setIsGenerating(false);
  };

  const renderCategoryCard = (
    type: string, 
    label: string, 
    sheetType?: ActiveSheetType,
    selectedCount?: number,
    totalCount?: number
  ) => {
    const isIncluded = filters.includedTypes.includes(type);
    
    return (
      <div className="flex items-center justify-between px-4 py-3 border-b border-border last:border-0 hover:bg-surface/50 transition-colors">
        <button 
          onClick={() => toggleIncludeType(type)}
          className="flex items-center flex-1 text-left"
        >
          {isIncluded ? (
            <CheckCircle2 size={20} className="text-primary mr-3 flex-shrink-0" />
          ) : (
            <Circle size={20} className="text-text-secondary mr-3 flex-shrink-0" />
          )}
          <span className={`text-[15px] font-bold ${isIncluded ? "text-text-primary" : "text-text-secondary"}`}>
            {label}
          </span>
        </button>
        
        {isIncluded && sheetType && (
          <button
            onClick={() => setActiveSheet(sheetType)}
            className="flex items-center text-text-secondary hover:text-primary transition-colors text-[13px] font-medium"
          >
            {selectedCount === totalCount ? "All selected" : `${selectedCount} selected`}
            <ChevronRight size={16} className="ml-1" />
          </button>
        )}
      </div>
    );
  };

  const renderDocumentPage = (page: StatementPage, isPdf: boolean = false) => {
    const totalPages = statementPages.length || 1;
    
    return (
      <div 
        key={`page-${page.pageNumber}-${isPdf ? 'pdf' : 'ui'}`} 
        className={`${isPdf ? 'pdf-page-node w-[800px] h-[1131px] bg-white text-black p-10 relative overflow-hidden box-border' : 'bg-surface w-full rounded-[24px] p-5 shadow-lg border border-border mb-6 flex flex-col relative'}`}
        style={!isPdf ? { minHeight: '600px' } : undefined}
      >
        {/* Header Section */}
        {page.pageNumber === 1 ? (
          <>
            <div className={`flex justify-between items-start border-b-2 border-gray-200 ${isPdf ? 'mb-8 pb-6' : 'mb-6 pb-4'}`}>
              <div>
                <h1 className={`${isPdf ? 'text-3xl' : 'text-2xl'} font-black tracking-tight text-gray-900 dark:text-white`}>FinLens</h1>
                <p className={`${isPdf ? 'text-sm' : 'text-[12px]'} text-gray-500 mt-1`}>Finance, Clearly.</p>
              </div>
              <div className="text-right">
                <h2 className={`${isPdf ? 'text-xl' : 'text-lg'} font-bold text-gray-900 dark:text-white`}>Financial Statement</h2>
                <p className={`${isPdf ? 'text-sm' : 'text-[12px]'} font-semibold mt-1 text-gray-600 dark:text-gray-400`}>{getDateRangeLabel()}</p>
              </div>
            </div>

            <div className={isPdf ? 'mb-8' : 'mb-6'}>
              <h3 className="text-[11px] font-bold text-gray-600 dark:text-gray-400 uppercase tracking-wider mb-2">Included</h3>
              <div className="flex flex-wrap gap-2">
                {filters.includedTypes.map(t => (
                  <span key={t} className="px-2 py-1 bg-gray-100 dark:bg-white/10 text-gray-700 dark:text-gray-300 text-[11px] font-bold rounded-md capitalize">
                    {t.replace(/([A-Z])/g, ' $1').trim()}
                  </span>
                ))}
              </div>
            </div>

            <div className={`grid ${isPdf ? 'grid-cols-2 gap-6 mb-8' : 'grid-cols-1 gap-4 mb-6'}`}>
              <div className="bg-gray-50 dark:bg-black/20 p-4 rounded-xl border border-gray-200 dark:border-white/10 space-y-4">
                <h3 className="text-[12px] font-black text-gray-800 dark:text-gray-200 uppercase tracking-widest border-b-2 border-gray-200 dark:border-white/10 pb-2">Activity Summary</h3>
                
                {statementSummary.expenses && (
                  <div className="space-y-1">
                    <h4 className="text-[11px] font-bold text-gray-500 uppercase tracking-wider">Expenses</h4>
                    <div className="flex justify-between"><span className="text-gray-600 dark:text-gray-400 text-[12px]">Total Expenses</span><span className="font-bold text-red-600 text-[12px]">{formatCurrency(statementSummary.expenses.total)}</span></div>
                  </div>
                )}
                
                {statementSummary.income && (
                  <div className="space-y-1">
                    <h4 className="text-[11px] font-bold text-gray-500 uppercase tracking-wider">Income</h4>
                    <div className="flex justify-between"><span className="text-gray-600 dark:text-gray-400 text-[12px]">Total Income</span><span className="font-bold text-green-600 text-[12px]">{formatCurrency(statementSummary.income.total)}</span></div>
                  </div>
                )}

                {statementSummary.people && (
                  <div className="space-y-1">
                    <h4 className="text-[11px] font-bold text-gray-500 uppercase tracking-wider">People</h4>
                    <div className="flex justify-between"><span className="text-gray-600 dark:text-gray-400 text-[12px]">Lent</span><span className="font-bold text-gray-800 dark:text-gray-200 text-[12px]">{formatCurrency(statementSummary.people.lent)}</span></div>
                    <div className="flex justify-between"><span className="text-gray-600 dark:text-gray-400 text-[12px]">Borrowed</span><span className="font-bold text-gray-800 dark:text-gray-200 text-[12px]">{formatCurrency(statementSummary.people.borrowed)}</span></div>
                    <div className="flex justify-between"><span className="text-gray-600 dark:text-gray-400 text-[12px]">Received</span><span className="font-bold text-green-600 text-[12px]">{formatCurrency(statementSummary.people.received)}</span></div>
                    <div className="flex justify-between"><span className="text-gray-600 dark:text-gray-400 text-[12px]">Paid</span><span className="font-bold text-red-600 text-[12px]">{formatCurrency(statementSummary.people.paid)}</span></div>
                  </div>
                )}

                {statementSummary.debts && (
                  <div className="space-y-1">
                    <h4 className="text-[11px] font-bold text-gray-500 uppercase tracking-wider">Debts</h4>
                    <div className="flex justify-between"><span className="text-gray-600 dark:text-gray-400 text-[12px]">Total Debt</span><span className="font-bold text-gray-800 dark:text-gray-200 text-[12px]">{formatCurrency(statementSummary.debts.totalDebt)}</span></div>
                    <div className="flex justify-between"><span className="text-gray-600 dark:text-gray-400 text-[12px]">Payments (Period)</span><span className="font-bold text-green-600 text-[12px]">{formatCurrency(statementSummary.debts.payments)}</span></div>
                  </div>
                )}

                {statementSummary.accounts && (
                  <div className="space-y-1">
                    <h4 className="text-[11px] font-bold text-gray-500 uppercase tracking-wider">Accounts</h4>
                    <div className="flex justify-between"><span className="text-gray-600 dark:text-gray-400 text-[12px]">Money In</span><span className="font-bold text-green-600 text-[12px]">{formatCurrency(statementSummary.accounts.moneyIn)}</span></div>
                    <div className="flex justify-between"><span className="text-gray-600 dark:text-gray-400 text-[12px]">Money Out</span><span className="font-bold text-red-600 text-[12px]">{formatCurrency(statementSummary.accounts.moneyOut)}</span></div>
                    <div className="flex justify-between border-t border-gray-200 dark:border-white/10 pt-1 mt-1"><span className="font-bold text-gray-800 dark:text-gray-200 text-[12px]">Net Activity</span><span className={`font-bold text-[12px] ${statementSummary.accounts.netActivity > 0 ? 'text-green-600' : 'text-red-600'}`}>{statementSummary.accounts.netActivity > 0 ? "+" : ""}{formatCurrency(statementSummary.accounts.netActivity)}</span></div>
                  </div>
                )}

                {statementSummary.investments && (
                  <div className="space-y-1">
                    <h4 className="text-[11px] font-bold text-gray-500 uppercase tracking-wider">Investments</h4>
                    <div className="flex justify-between"><span className="text-gray-600 dark:text-gray-400 text-[12px]">Total Invested</span><span className="font-bold text-gray-800 dark:text-gray-200 text-[12px]">{formatCurrency(statementSummary.investments.invested)}</span></div>
                    <div className="flex justify-between"><span className="text-gray-600 dark:text-gray-400 text-[12px]">Current Value</span><span className="font-bold text-gray-800 dark:text-gray-200 text-[12px]">{formatCurrency(statementSummary.investments.currentValue)}</span></div>
                    <div className="flex justify-between border-t border-gray-200 dark:border-white/10 pt-1 mt-1"><span className="font-bold text-gray-800 dark:text-gray-200 text-[12px]">Gain</span><span className={`font-bold text-[12px] ${statementSummary.investments.gain > 0 ? 'text-green-600' : 'text-red-600'}`}>{statementSummary.investments.gain > 0 ? "+" : ""}{formatCurrency(statementSummary.investments.gain)}</span></div>
                  </div>
                )}

                {statementSummary.savings && (
                  <div className="space-y-1">
                    <h4 className="text-[11px] font-bold text-gray-500 uppercase tracking-wider">Savings</h4>
                    <div className="flex justify-between"><span className="text-gray-600 dark:text-gray-400 text-[12px]">Contributed</span><span className="font-bold text-green-600 text-[12px]">{formatCurrency(statementSummary.savings.contributed)}</span></div>
                    <div className="flex justify-between"><span className="text-gray-600 dark:text-gray-400 text-[12px]">Withdrawn</span><span className="font-bold text-red-600 text-[12px]">{formatCurrency(statementSummary.savings.withdrawn)}</span></div>
                    <div className="flex justify-between"><span className="text-gray-600 dark:text-gray-400 text-[12px]">Current Saved</span><span className="font-bold text-gray-800 dark:text-gray-200 text-[12px]">{formatCurrency(statementSummary.savings.currentSaved)}</span></div>
                    <div className="flex justify-between border-t border-gray-200 dark:border-white/10 pt-1 mt-1"><span className="font-bold text-gray-800 dark:text-gray-200 text-[12px]">Target</span><span className="font-bold text-gray-800 dark:text-gray-200 text-[12px]">{formatCurrency(statementSummary.savings.target)}</span></div>
                  </div>
                )}

                {statementSummary.groups && (
                  <div className="space-y-1">
                    <h4 className="text-[11px] font-bold text-gray-500 uppercase tracking-wider">Groups</h4>
                    <div className="flex justify-between"><span className="text-gray-600 dark:text-gray-400 text-[12px]">Group Expenses</span><span className="font-bold text-gray-800 dark:text-gray-200 text-[12px]">{formatCurrency(statementSummary.groups.expenses)}</span></div>
                    <div className="flex justify-between"><span className="text-gray-600 dark:text-gray-400 text-[12px]">Settlements Paid</span><span className="font-bold text-red-600 text-[12px]">{formatCurrency(statementSummary.groups.settlementsPaid)}</span></div>
                    <div className="flex justify-between"><span className="text-gray-600 dark:text-gray-400 text-[12px]">Settlements Received</span><span className="font-bold text-green-600 text-[12px]">{formatCurrency(statementSummary.groups.settlementsReceived)}</span></div>
                  </div>
                )}
              </div>
              
              <div className="bg-gray-50 dark:bg-black/20 p-4 rounded-xl border border-gray-200 dark:border-white/10 h-fit">
                <h3 className="text-[11px] font-bold text-gray-700 dark:text-gray-300 uppercase tracking-wider mb-3 border-b border-gray-200 dark:border-white/10 pb-2">Statement Details</h3>
                <div className="space-y-2 text-[12px]">
                  <div className="flex justify-between">
                    <span className="text-gray-500 dark:text-gray-400">Total Records</span>
                    <span className="font-bold text-gray-800 dark:text-gray-200">{statementSummary.count}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-500 dark:text-gray-400">Generated</span>
                    <span className="font-bold text-gray-800 dark:text-gray-200">{DateUtils.formatDateOnly(DateUtils.todayCalendarDate())}</span>
                  </div>
                </div>
              </div>
            </div>
          </>
        ) : (
          <div className={`flex justify-between items-center border-b-2 border-gray-200 ${isPdf ? 'mb-8 pb-4' : 'mb-4 pb-3'}`}>
            <h2 className={`${isPdf ? 'text-xl' : 'text-[15px]'} font-bold text-gray-900 dark:text-white`}>FinLens Statement <span className="font-normal text-gray-400 text-[11px] ml-1">(Continued)</span></h2>
            <p className={`${isPdf ? 'text-sm' : 'text-[11px]'} font-semibold text-gray-600 dark:text-gray-400`}>{getDateRangeLabel()}</p>
          </div>
        )}

        {/* Transactions Table */}
        <div className="flex-1">
          <table className="w-full text-left border-collapse table-fixed">
            <thead>
              <tr className="border-b-2 border-gray-200 dark:border-white/10">
                <th className={`py-2 px-1 ${isPdf ? 'text-xs w-[15%]' : 'text-[10px] w-[18%]'} font-bold text-gray-500 dark:text-gray-400 uppercase`}>Date</th>
                <th className={`py-2 px-1 ${isPdf ? 'text-xs w-[45%]' : 'text-[10px] w-[42%]'} font-bold text-gray-500 dark:text-gray-400 uppercase`}>Description</th>
                <th className={`py-2 px-1 ${isPdf ? 'text-xs w-[20%]' : 'text-[10px] w-[18%]'} font-bold text-gray-500 dark:text-gray-400 uppercase`}>Type</th>
                <th className={`py-2 px-1 ${isPdf ? 'text-xs w-[20%]' : 'text-[10px] w-[22%]'} font-bold text-gray-500 dark:text-gray-400 uppercase text-right`}>Amount</th>
              </tr>
            </thead>
            <tbody>
              {page.items.map((t) => (
                <React.Fragment key={t.id}>
                  {t.monthHeading && (
                    <tr>
                      <td colSpan={4} className={`pt-4 pb-1 ${isPdf ? 'text-xs' : 'text-[10px]'} font-bold text-gray-900 dark:text-white uppercase tracking-widest border-b border-gray-200 dark:border-white/10`}>
                        {t.monthHeading}
                      </td>
                    </tr>
                  )}
                  <tr className="border-b border-gray-100 dark:border-white/5">
                    <td className={`py-2.5 px-1 ${isPdf ? 'text-sm' : 'text-[11px]'} text-gray-600 dark:text-gray-300 truncate`}>{DateUtils.formatDateOnly(t.date).substring(0, 6)}</td>
                    <td className={`py-2.5 px-1 ${isPdf ? 'text-sm' : 'text-[12px]'} text-gray-900 dark:text-white font-medium truncate pr-2`}>{t.title}</td>
                    <td className={`py-2.5 px-1 ${isPdf ? 'text-sm' : 'text-[11px]'} text-gray-500 dark:text-gray-400 capitalize truncate`}>{t.type}</td>
                    <td className={`py-2.5 px-1 ${isPdf ? 'text-sm' : 'text-[12px]'} text-right font-bold truncate ${t.direction === 'in' ? "text-green-600 dark:text-green-400" : t.direction === 'out' ? "text-red-600 dark:text-red-400" : "text-gray-700 dark:text-gray-300"}`}>
                      {t.direction === 'in' ? "+" : t.direction === 'out' ? "-" : ""}{formatCurrency(t.amount)}
                    </td>
                  </tr>
                </React.Fragment>
              ))}
            </tbody>
          </table>
          
          {statementPages.length === 1 && page.items.length === 0 && (
            <div className="text-center py-12 text-gray-500 italic text-[14px]">
              No transactions match the selected filters.
            </div>
          )}
        </div>
        
        {/* Footer */}
        <div className={`${isPdf ? 'absolute bottom-10 left-10 right-10' : 'mt-auto pt-6'} pt-6 border-t-2 border-gray-200 dark:border-white/10 flex justify-between items-center`}>
          <div>
            <p className={`${isPdf ? 'text-sm' : 'text-[12px]'} font-bold text-gray-800 dark:text-gray-200`}>Generated by FinLens</p>
            <p className="text-[10px] text-gray-400 mt-1">© 2026 FinLens. All rights reserved.</p>
          </div>
          <div className={`${isPdf ? 'text-sm' : 'text-[12px]'} font-bold text-gray-500`}>
            Page {page.pageNumber} of {totalPages}
          </div>
        </div>
      </div>
    );
  };

  if (!isOpen) return null;

  return createPortal(
    <>
      <SafeSheetLayout
        title={showPreview ? "Preview Statement" : "Generate Statement"}
        onClose={onClose}
        onBack={showPreview ? () => setShowPreview(false) : undefined}
        isDragEnabled={!showPreview}
        footer={
          <div className="w-full">
            {!showPreview ? (
              <button
                disabled={isLoading}
                onClick={generatePreview}
                className="w-full py-4 bg-brand-gradient text-black font-bold rounded-2xl active:scale-[0.98] transition-transform"
              >
                Preview Transactions
              </button>
            ) : (
              <div className="grid grid-cols-2 gap-3 w-full">
                <button
                  disabled={isGenerating || statementPages.length === 0}
                  onClick={handleDownload}
                  className="flex flex-col items-center justify-center p-3 bg-surface border border-border rounded-xl active:bg-background transition-colors disabled:opacity-50"
                >
                  <Download size={20} className="mb-2 text-text-primary" />
                  <span className="text-[12px] font-semibold text-text-primary">Download PDF</span>
                </button>
                <button
                  disabled={isGenerating || statementPages.length === 0}
                  onClick={handleShare}
                  className="flex flex-col items-center justify-center p-3 bg-brand-gradient text-black font-bold border-0 rounded-xl active:scale-95 transition-transform disabled:opacity-50"
                >
                  <Share2 size={20} className="mb-2" />
                  <span className="text-[12px] font-semibold">{isGenerating ? "Generating..." : "Share PDF"}</span>
                </button>
              </div>
            )}
          </div>
        }
      >
        <AnimatePresence mode="wait">
          {!showPreview ? (
            <motion.div 
              key="config"
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              className="space-y-6"
            >
              {/* Date Range Step */}
              <div>
                <h3 className="text-[13px] font-bold text-text-secondary uppercase tracking-widest mb-3">
                  Date Range
                </h3>
                <div className="grid grid-cols-2 gap-3">
                  {(["this_month", "last_month", "ytd", "all_time", "custom"] as const).map((rt) => {
                    const isSelected = rangeType === rt;
                    return (
                      <button
                        key={rt}
                        onClick={() => setRangeType(rt)}
                        className={`py-3 rounded-full font-bold text-[13px] transition-colors h-full flex items-center justify-center border ${
                          isSelected
                            ? "bg-text-primary text-surface border-transparent"
                            : "bg-background border-border text-text-secondary"
                        }`}
                      >
                        {rt.replace("_", " ")}
                      </button>
                    );
                  })}
                </div>
              </div>

              {rangeType === "custom" && (
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="text-[12px] font-medium text-text-secondary mb-1.5 block">Start Date</label>
                    <input
                      type="date"
                      value={startDate}
                      onChange={(e) => setStartDate(e.target.value)}
                      className="w-full bg-background border border-border rounded-xl px-3 py-2.5 text-text-primary text-[15px] focus:ring-2 focus:ring-primary/20 outline-none"
                    />
                  </div>
                  <div>
                    <label className="text-[12px] font-medium text-text-secondary mb-1.5 block">End Date</label>
                    <input
                      type="date"
                      value={endDate}
                      onChange={(e) => setEndDate(e.target.value)}
                      className="w-full bg-background border border-border rounded-xl px-3 py-2.5 text-text-primary text-[15px] focus:ring-2 focus:ring-primary/20 outline-none"
                    />
                  </div>
                </div>
              )}

              {/* Include Step */}
              <div>
                <h3 className="text-[13px] font-bold text-text-secondary uppercase tracking-widest mb-3">
                  Include in Statement
                </h3>
                <div className="bg-background rounded-2xl border border-border overflow-hidden flex flex-col">
                  {renderCategoryCard("expenses", "Expenses")}
                  {renderCategoryCard("income", "Income")}
                  {renderCategoryCard("people", "People", "people", filters.personIds.length, allPeople.length)}
                  {renderCategoryCard("debts", "Debts", "debts", filters.debtIds.length, allDebts.length)}
                  {renderCategoryCard("accounts", "Accounts", "accounts", filters.accountIds.length, activeAccounts.length)}
                  {renderCategoryCard("investments", "Investments", "investments", filters.investmentIds.length, allInvestments.length)}
                  {renderCategoryCard("savings", "Savings Goals", "savings", filters.savingsGoalIds.length, allSavings.length)}
                  {renderCategoryCard("groups", "Groups", "groups", filters.groupIds.length, allGroups.length)}
                  {renderCategoryCard("recurring", "Recurring")}
                  {renderCategoryCard("archivedAccounts", "Archived Accounts", "archivedAccounts", filters.archivedAccountIds.length, archivedAccounts.length)}
                </div>
              </div>
            </motion.div>
          ) : (
            <motion.div
              key="preview"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 20 }}
              className="space-y-6 pb-6"
            >
              {statementPages.map(page => renderDocumentPage(page, false))}
            </motion.div>
          )}
        </AnimatePresence>
      </SafeSheetLayout>

      {/* Sub-sheets for entity selection */}
      <EntityMultiSelectSheet isOpen={activeSheet === "accounts"} onClose={() => setActiveSheet(null)} title="Select Accounts" items={activeAccounts.map(a => ({ id: a.id!, name: a.name, subtitle: a.type }))} selectedIds={filters.accountIds} onApply={(ids) => setFilters({ ...filters, accountIds: ids })} />
      <EntityMultiSelectSheet isOpen={activeSheet === "archivedAccounts"} onClose={() => setActiveSheet(null)} title="Select Archived Accounts" items={archivedAccounts.map(a => ({ id: a.id!, name: a.name, subtitle: "Archived" }))} selectedIds={filters.archivedAccountIds} onApply={(ids) => setFilters({ ...filters, archivedAccountIds: ids })} />
      <EntityMultiSelectSheet isOpen={activeSheet === "people"} onClose={() => setActiveSheet(null)} title="Select People" items={allPeople.map(p => ({ id: p.id!, name: p.name }))} selectedIds={filters.personIds} onApply={(ids) => setFilters({ ...filters, personIds: ids })} />
      <EntityMultiSelectSheet isOpen={activeSheet === "debts"} onClose={() => setActiveSheet(null)} title="Select Debts" items={allDebts.map(d => ({ id: d.id!, name: d.name, subtitle: d.status }))} selectedIds={filters.debtIds} onApply={(ids) => setFilters({ ...filters, debtIds: ids })} />
      <EntityMultiSelectSheet isOpen={activeSheet === "investments"} onClose={() => setActiveSheet(null)} title="Select Investments" items={allInvestments.map(i => ({ id: i.id!, name: i.name, subtitle: i.type }))} selectedIds={filters.investmentIds} onApply={(ids) => setFilters({ ...filters, investmentIds: ids })} />
      <EntityMultiSelectSheet isOpen={activeSheet === "savings"} onClose={() => setActiveSheet(null)} title="Select Savings Goals" items={allSavings.map(s => ({ id: s.id!, name: s.name, subtitle: s.status }))} selectedIds={filters.savingsGoalIds} onApply={(ids) => setFilters({ ...filters, savingsGoalIds: ids })} />
      <EntityMultiSelectSheet isOpen={activeSheet === "groups"} onClose={() => setActiveSheet(null)} title="Select Groups" items={allGroups.map(g => ({ id: g.id!, name: g.name }))} selectedIds={filters.groupIds} onApply={(ids) => setFilters({ ...filters, groupIds: ids })} />

      {/* Hidden Statement Render Area (PDF Generation) */}
      <div 
        ref={pdfContainerRef} 
        id="print-global-statement"
        className="print-only hidden"
      >
        {statementPages.map(page => renderDocumentPage(page, true))}
      </div>
    </>,
    document.body
  );
}
