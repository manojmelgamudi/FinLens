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
import html2canvas from "html2canvas-pro";
import { useLiveQuery } from "dexie-react-hooks";
import { StatementTransaction, StatementFilters } from "@/src/features/core/types/statement";
import { EntityMultiSelectSheet } from "./EntityMultiSelectSheet";
import { paginateStatementData, StatementPage } from "../utils/statementPaginationEngine";
import { StatementBuilder } from "../services/statement/StatementBuilder";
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
  const activeAccounts = allAccounts.filter(a => (a.type as string) !== "closed" && !a.name.toLowerCase().includes("archived")); 
  const archivedAccounts = allAccounts.filter(a => (a.type as string) === "closed" || a.name.toLowerCase().includes("archived"));
  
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
        if (type === "archivedAccounts" && prev.archivedAccountIds.length === 0) newFilters.archivedAccountIds = archivedAccounts.map(a => a.id!);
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

    const builder = new StatementBuilder(filters, start, end, currencyConfig.code);
    const result = await builder.build();
    
    setStatementSummary(result.summary);
    
    const normalized = result.transactions;

    // Paginate with dynamic Page 1 header height to accommodate long Activity Summaries
    const sectionsCount = Object.keys(result.summary).length - 1; // -1 for 'count'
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
    
    // Manual DOM manipulation for PDF rendering
    const originalStyle = container.getAttribute("style") || "";
    const originalClass = container.className;
    
    container.classList.remove("hidden");
    Object.assign(container.style, {
      position: "fixed",
      top: "0",
      left: "0",
      zIndex: "-9999",
      backgroundColor: "white",
      pointerEvents: "none"
    });

    await new Promise(resolve => setTimeout(resolve, 500));
    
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
        return null;
      }
      
      for (let i = 0; i < pageNodes.length; i++) {
        const pageNode = pageNodes[i];
        
        // Ensure each page node has a fixed layout before capture
        const nodeOriginalStyle = pageNode.getAttribute("style") || "";
        Object.assign(pageNode.style, {
          display: "block",
          visibility: "visible",
          opacity: "1",
        });
        
        const canvas = await html2canvas(pageNode, {
          scale: 2,
          useCORS: true,
          logging: false,
          backgroundColor: "#ffffff",
        });
        
        pageNode.setAttribute("style", nodeOriginalStyle);
        
        const imgData = canvas.toDataURL("image/png");
        const pdfHeight = (canvas.height * pdfWidth) / canvas.width;
        
        if (i > 0) pdf.addPage();
        pdf.addImage(imgData, "PNG", 0, 0, pdfWidth, pdfHeight);
      }
      
      return pdf.output("blob");
    } catch (e) {
      console.error("PDF Generation Error:", e);
      return null;
    } finally {
      container.className = originalClass;
      container.setAttribute("style", originalStyle);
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
    
    if (isPdf) {
      return (
        <div key={`page-${page.pageNumber}-pdf`} className="pdf-page-node print-only" style={{ width: "800px", height: "1131px", backgroundColor: "#ffffff", color: "#000000", padding: "40px", position: "relative", overflow: "hidden", boxSizing: "border-box", fontFamily: "sans-serif" }}>
          {page.pageNumber === 1 ? (
            <>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", borderBottom: "2px solid #e5e7eb", marginBottom: "32px", paddingBottom: "24px" }}>
                <div>
                  <h1 style={{ fontSize: "30px", color: "#111827", fontWeight: 900, letterSpacing: "-0.025em", margin: 0 }}>FinLens</h1>
                  <p style={{ fontSize: "14px", color: "#6b7280", marginTop: "4px", margin: 0 }}>Finance, Clearly.</p>
                </div>
                <div style={{ textAlign: "right" }}>
                  <h2 style={{ fontSize: "20px", color: "#111827", fontWeight: 700, margin: 0 }}>Financial Statement</h2>
                  <p style={{ fontSize: "14px", color: "#4b5563", fontWeight: 600, marginTop: "4px", margin: 0 }}>{getDateRangeLabel()}</p>
                </div>
              </div>

              <div style={{ marginBottom: "32px" }}>
                <h3 style={{ fontSize: "11px", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.05em", marginBottom: "8px", color: "#4b5563", margin: "0 0 8px 0" }}>Included</h3>
                <div style={{ display: "flex", flexWrap: "wrap", gap: "8px" }}>
                  {filters.includedTypes.map(t => (
                    <span key={t} style={{ padding: "4px 8px", fontSize: "11px", fontWeight: 700, borderRadius: "6px", textTransform: "capitalize", backgroundColor: "#f3f4f6", color: "#374151" }}>
                      {t.replace(/([A-Z])/g, ' $1').trim()}
                    </span>
                  ))}
                </div>
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "24px", marginBottom: "32px" }}>
                <div style={{ padding: "16px", borderRadius: "12px", border: "1px solid #e5e7eb", backgroundColor: "#f9fafb" }}>
                  <h3 style={{ fontSize: "12px", fontWeight: 900, textTransform: "uppercase", letterSpacing: "0.1em", borderBottom: "2px solid #e5e7eb", paddingBottom: "8px", color: "#1f2937", margin: "0 0 16px 0" }}>Activity Summary</h3>
                  
                  {statementSummary.expenses && (
                    <div style={{ marginBottom: "16px" }}>
                      <h4 style={{ fontSize: "11px", fontWeight: 700, color: "#6b7280", textTransform: "uppercase", letterSpacing: "0.05em", margin: "0 0 4px 0" }}>Expenses</h4>
                      <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "4px" }}><span style={{ fontSize: "12px", color: "#4b5563" }}>Total Expenses</span><span style={{ fontWeight: 700, color: "#dc2626", fontSize: "12px" }}>{formatCurrency(statementSummary.expenses.total)}</span></div>
                    </div>
                  )}
                  
                  {statementSummary.income && (
                    <div style={{ marginBottom: "16px" }}>
                      <h4 style={{ fontSize: "11px", fontWeight: 700, color: "#6b7280", textTransform: "uppercase", letterSpacing: "0.05em", margin: "0 0 4px 0" }}>Income</h4>
                      <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "4px" }}><span style={{ fontSize: "12px", color: "#4b5563" }}>Total Income</span><span style={{ fontWeight: 700, color: "#16a34a", fontSize: "12px" }}>{formatCurrency(statementSummary.income.total)}</span></div>
                    </div>
                  )}

                  {statementSummary.people && (
                    <div style={{ marginBottom: "16px" }}>
                      <h4 style={{ fontSize: "11px", fontWeight: 700, color: "#6b7280", textTransform: "uppercase", letterSpacing: "0.05em", margin: "0 0 4px 0" }}>People</h4>
                      <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "4px" }}><span style={{ fontSize: "12px", color: "#4b5563" }}>Lent</span><span style={{ fontWeight: 700, fontSize: "12px", color: "#1f2937" }}>{formatCurrency(statementSummary.people.lent)}</span></div>
                      <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "4px" }}><span style={{ fontSize: "12px", color: "#4b5563" }}>Borrowed</span><span style={{ fontWeight: 700, fontSize: "12px", color: "#1f2937" }}>{formatCurrency(statementSummary.people.borrowed)}</span></div>
                      <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "4px" }}><span style={{ fontSize: "12px", color: "#4b5563" }}>Received</span><span style={{ fontWeight: 700, color: "#16a34a", fontSize: "12px" }}>{formatCurrency(statementSummary.people.received)}</span></div>
                      <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "4px" }}><span style={{ fontSize: "12px", color: "#4b5563" }}>Paid</span><span style={{ fontWeight: 700, color: "#dc2626", fontSize: "12px" }}>{formatCurrency(statementSummary.people.paid)}</span></div>
                    </div>
                  )}

                  {statementSummary.debts && (
                    <div style={{ marginBottom: "16px" }}>
                      <h4 style={{ fontSize: "11px", fontWeight: 700, color: "#6b7280", textTransform: "uppercase", letterSpacing: "0.05em", margin: "0 0 4px 0" }}>Debts</h4>
                      <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "4px" }}><span style={{ fontSize: "12px", color: "#4b5563" }}>Total Debt</span><span style={{ fontWeight: 700, fontSize: "12px", color: "#1f2937" }}>{formatCurrency(statementSummary.debts.totalDebt)}</span></div>
                      <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "4px" }}><span style={{ fontSize: "12px", color: "#4b5563" }}>Payments (Period)</span><span style={{ fontWeight: 700, color: "#16a34a", fontSize: "12px" }}>{formatCurrency(statementSummary.debts.payments)}</span></div>
                    </div>
                  )}

                  {statementSummary.accounts && (
                    <div style={{ marginBottom: "16px" }}>
                      <h4 style={{ fontSize: "11px", fontWeight: 700, color: "#6b7280", textTransform: "uppercase", letterSpacing: "0.05em", margin: "0 0 4px 0" }}>Accounts</h4>
                      <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "4px" }}><span style={{ fontSize: "12px", color: "#4b5563" }}>Money In</span><span style={{ fontWeight: 700, color: "#16a34a", fontSize: "12px" }}>{formatCurrency(statementSummary.accounts.moneyIn)}</span></div>
                      <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "4px" }}><span style={{ fontSize: "12px", color: "#4b5563" }}>Money Out</span><span style={{ fontWeight: 700, color: "#dc2626", fontSize: "12px" }}>{formatCurrency(statementSummary.accounts.moneyOut)}</span></div>
                      <div style={{ display: "flex", justifyContent: "space-between", borderTop: "1px solid #e5e7eb", paddingTop: "4px", marginTop: "4px" }}><span style={{ fontWeight: 700, fontSize: "12px", color: "#1f2937" }}>Net Activity</span><span style={{ fontWeight: 700, fontSize: "12px", color: statementSummary.accounts.netActivity > 0 ? '#16a34a' : '#dc2626' }}>{statementSummary.accounts.netActivity > 0 ? "+" : ""}{formatCurrency(statementSummary.accounts.netActivity)}</span></div>
                    </div>
                  )}

                  {statementSummary.investments && (
                    <div style={{ marginBottom: "16px" }}>
                      <h4 style={{ fontSize: "11px", fontWeight: 700, color: "#6b7280", textTransform: "uppercase", letterSpacing: "0.05em", margin: "0 0 4px 0" }}>Investments</h4>
                      <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "4px" }}><span style={{ fontSize: "12px", color: "#4b5563" }}>Total Invested</span><span style={{ fontWeight: 700, fontSize: "12px", color: "#1f2937" }}>{formatCurrency(statementSummary.investments.invested)}</span></div>
                      <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "4px" }}><span style={{ fontSize: "12px", color: "#4b5563" }}>Current Value</span><span style={{ fontWeight: 700, fontSize: "12px", color: "#1f2937" }}>{formatCurrency(statementSummary.investments.currentValue)}</span></div>
                      <div style={{ display: "flex", justifyContent: "space-between", borderTop: "1px solid #e5e7eb", paddingTop: "4px", marginTop: "4px" }}><span style={{ fontWeight: 700, fontSize: "12px", color: "#1f2937" }}>Net Return</span><span style={{ fontWeight: 700, fontSize: "12px", color: statementSummary.investments.returns >= 0 ? '#16a34a' : '#dc2626' }}>{statementSummary.investments.returns >= 0 ? "+" : ""}{formatCurrency(statementSummary.investments.returns)}</span></div>
                    </div>
                  )}

                  {statementSummary.savings && (
                    <div style={{ marginBottom: "16px" }}>
                      <h4 style={{ fontSize: "11px", fontWeight: 700, color: "#6b7280", textTransform: "uppercase", letterSpacing: "0.05em", margin: "0 0 4px 0" }}>Savings Goals</h4>
                      <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "4px" }}><span style={{ fontSize: "12px", color: "#4b5563" }}>Total Saved</span><span style={{ fontWeight: 700, color: "#16a34a", fontSize: "12px" }}>{formatCurrency(statementSummary.savings.saved)}</span></div>
                      <div style={{ display: "flex", justifyContent: "space-between", borderTop: "1px solid #e5e7eb", paddingTop: "4px", marginTop: "4px" }}><span style={{ fontWeight: 700, fontSize: "12px", color: "#1f2937" }}>Target</span><span style={{ fontWeight: 700, fontSize: "12px", color: "#1f2937" }}>{formatCurrency(statementSummary.savings.target)}</span></div>
                    </div>
                  )}

                  {statementSummary.groups && (
                    <div>
                      <h4 style={{ fontSize: "11px", fontWeight: 700, color: "#6b7280", textTransform: "uppercase", letterSpacing: "0.05em", margin: "0 0 4px 0" }}>Groups</h4>
                      <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "4px" }}><span style={{ fontSize: "12px", color: "#4b5563" }}>Group Expenses</span><span style={{ fontWeight: 700, fontSize: "12px", color: "#1f2937" }}>{formatCurrency(statementSummary.groups.expenses)}</span></div>
                      <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "4px" }}><span style={{ fontSize: "12px", color: "#4b5563" }}>Settlements Paid</span><span style={{ fontWeight: 700, color: "#dc2626", fontSize: "12px" }}>{formatCurrency(statementSummary.groups.settlementsPaid)}</span></div>
                      <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "4px" }}><span style={{ fontSize: "12px", color: "#4b5563" }}>Settlements Received</span><span style={{ fontWeight: 700, color: "#16a34a", fontSize: "12px" }}>{formatCurrency(statementSummary.groups.settlementsReceived)}</span></div>
                    </div>
                  )}
                </div>
                
                <div style={{ padding: "16px", borderRadius: "12px", border: "1px solid #e5e7eb", backgroundColor: "#f9fafb", height: "fit-content" }}>
                  <h3 style={{ fontSize: "11px", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.05em", borderBottom: "1px solid #e5e7eb", paddingBottom: "8px", color: "#374151", margin: "0 0 12px 0" }}>Statement Details</h3>
                  <div>
                    <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "8px" }}>
                      <span style={{ fontSize: "12px", color: "#6b7280" }}>Total Records</span>
                      <span style={{ fontWeight: 700, fontSize: "12px", color: "#1f2937" }}>{statementSummary.count}</span>
                    </div>
                    <div style={{ display: "flex", justifyContent: "space-between" }}>
                      <span style={{ fontSize: "12px", color: "#6b7280" }}>Generated</span>
                      <span style={{ fontWeight: 700, fontSize: "12px", color: "#1f2937" }}>{DateUtils.formatDateOnly(DateUtils.todayCalendarDate())}</span>
                    </div>
                  </div>
                </div>
              </div>
            </>
          ) : (
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", borderBottom: "2px solid #e5e7eb", marginBottom: "32px", paddingBottom: "16px" }}>
              <h2 style={{ fontWeight: 700, fontSize: "20px", color: "#111827", margin: 0 }}>FinLens Statement <span style={{ fontWeight: 400, color: "#9ca3af", fontSize: "11px", marginLeft: "4px" }}>(Continued)</span></h2>
              <p style={{ fontWeight: 600, fontSize: "14px", color: "#4b5563", margin: 0 }}>{getDateRangeLabel()}</p>
            </div>
          )}

          <div style={{ flex: 1 }}>
            <table style={{ width: "100%", textAlign: "left", borderCollapse: "collapse", tableLayout: "fixed" }}>
              <thead>
                <tr style={{ borderBottom: "2px solid #e5e7eb" }}>
                  <th style={{ padding: "8px 4px", fontWeight: 700, textTransform: "uppercase", fontSize: "12px", width: "15%", color: "#6b7280" }}>Date</th>
                  <th style={{ padding: "8px 4px", fontWeight: 700, textTransform: "uppercase", fontSize: "12px", width: "45%", color: "#6b7280" }}>Description</th>
                  <th style={{ padding: "8px 4px", fontWeight: 700, textTransform: "uppercase", fontSize: "12px", width: "20%", color: "#6b7280" }}>Type</th>
                  <th style={{ padding: "8px 4px", fontWeight: 700, textTransform: "uppercase", fontSize: "12px", width: "20%", color: "#6b7280", textAlign: "right" }}>Amount</th>
                </tr>
              </thead>
              <tbody>
                {page.items.map((t) => (
                  <React.Fragment key={t.id}>
                    {t.monthHeading && (
                      <tr>
                        <td colSpan={4} style={{ padding: "16px 0 4px 0", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.1em", borderBottom: "1px solid #e5e7eb", fontSize: "12px", color: "#111827" }}>
                          {t.monthHeading}
                        </td>
                      </tr>
                    )}
                    <tr style={{ borderBottom: "1px solid #f3f4f6" }}>
                      <td style={{ padding: "10px 4px", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", fontSize: "14px", color: "#4b5563" }}>{DateUtils.formatDateOnly(t.date).substring(0, 6)}</td>
                      <td style={{ padding: "10px 4px", fontWeight: 500, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", paddingRight: "8px", fontSize: "14px", color: "#111827" }}>{t.title}</td>
                      <td style={{ padding: "10px 4px", textTransform: "capitalize", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", fontSize: "14px", color: "#6b7280" }}>{t.type}</td>
                      <td style={{ padding: "10px 4px", textAlign: "right", fontWeight: 700, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", fontSize: "14px", color: t.direction === 'in' ? '#16a34a' : t.direction === 'out' ? '#dc2626' : '#374151' }}>
                        {t.direction === 'in' ? "+" : t.direction === 'out' ? "-" : ""}{formatCurrency(t.amount)}
                      </td>
                    </tr>
                  </React.Fragment>
                ))}
              </tbody>
            </table>
            
            {statementPages.length === 1 && page.items.length === 0 && (
              <div style={{ textAlign: "center", padding: "48px 0", color: "#6b7280", fontStyle: "italic", fontSize: "14px" }}>
                No transactions match the selected filters.
              </div>
            )}
          </div>
          
          <div style={{ position: "absolute", bottom: "40px", left: "40px", right: "40px", paddingTop: "24px", borderTop: "2px solid #e5e7eb", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <div>
              <p style={{ fontSize: "14px", fontWeight: 700, color: "#1f2937", margin: 0 }}>Generated by FinLens</p>
              <p style={{ fontSize: "10px", color: "#9ca3af", marginTop: "4px", margin: 0 }}>© 2026 FinLens. All rights reserved.</p>
            </div>
            <div style={{ fontSize: "14px", fontWeight: 700, color: "#6b7280" }}>
              Page {page.pageNumber} of {totalPages}
            </div>
          </div>
        </div>
      );
    }

    return (
      <div 
        key={`page-${page.pageNumber}-ui`} 
        className="bg-surface w-full rounded-[24px] p-5 shadow-lg border border-border mb-6 flex flex-col relative"
        style={{ minHeight: '600px' }}
      >
        {/* Header Section */}
        {page.pageNumber === 1 ? (
          <>
            <div className="flex justify-between items-start border-b-2 border-border mb-6 pb-4">
              <div>
                <h1 className="text-2xl text-[#111827] dark:text-[#ffffff] font-black tracking-tight">FinLens</h1>
                <p className="text-[12px] text-[#6b7280] mt-1">Finance, Clearly.</p>
              </div>
              <div className="text-right">
                <h2 className="text-lg text-[#111827] dark:text-[#ffffff] font-bold">Financial Statement</h2>
                <p className="text-[12px] text-[#4b5563] dark:text-[#9ca3af] font-semibold mt-1">{getDateRangeLabel()}</p>
              </div>
            </div>

            <div className="mb-6">
              <h3 className="text-[11px] font-bold uppercase tracking-wider mb-2 text-[#4b5563] dark:text-[#9ca3af]">Included</h3>
              <div className="flex flex-wrap gap-2">
                {filters.includedTypes.map(t => (
                  <span key={t} className="px-2 py-1 text-[11px] font-bold rounded-md capitalize bg-[#f3f4f6] dark:bg-[#ffffff]/10 text-[#374151] dark:text-[#d1d5db]">
                    {t.replace(/([A-Z])/g, ' $1').trim()}
                  </span>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 mb-6">
              <div className="p-4 rounded-xl border space-y-4 bg-[#f9fafb] dark:bg-[#000000]/20 border-[#e5e7eb] dark:border-[#ffffff]/10">
                <h3 className="text-[12px] font-black uppercase tracking-widest border-b-2 pb-2 text-[#1f2937] dark:text-[#e5e7eb] border-[#e5e7eb] dark:border-[#ffffff]/10">Activity Summary</h3>
                
                {statementSummary.expenses && (
                  <div className="space-y-1">
                    <h4 className="text-[11px] font-bold text-[#6b7280] uppercase tracking-wider">Expenses</h4>
                    <div className="flex justify-between"><span className="text-[12px] text-[#4b5563] dark:text-[#9ca3af]">Total Expenses</span><span className="font-bold text-[#dc2626] text-[12px]">{formatCurrency(statementSummary.expenses.total)}</span></div>
                  </div>
                )}
                
                {statementSummary.income && (
                  <div className="space-y-1">
                    <h4 className="text-[11px] font-bold text-[#6b7280] uppercase tracking-wider">Income</h4>
                    <div className="flex justify-between"><span className="text-[12px] text-[#4b5563] dark:text-[#9ca3af]">Total Income</span><span className="font-bold text-[#16a34a] text-[12px]">{formatCurrency(statementSummary.income.total)}</span></div>
                  </div>
                )}

                {statementSummary.people && (
                  <div className="space-y-1">
                    <h4 className="text-[11px] font-bold text-[#6b7280] uppercase tracking-wider">People</h4>
                    <div className="flex justify-between"><span className="text-[12px] text-[#4b5563] dark:text-[#9ca3af]">Lent</span><span className="font-bold text-[12px] text-[#1f2937] dark:text-[#e5e7eb]">{formatCurrency(statementSummary.people.lent)}</span></div>
                    <div className="flex justify-between"><span className="text-[12px] text-[#4b5563] dark:text-[#9ca3af]">Borrowed</span><span className="font-bold text-[12px] text-[#1f2937] dark:text-[#e5e7eb]">{formatCurrency(statementSummary.people.borrowed)}</span></div>
                    <div className="flex justify-between"><span className="text-[12px] text-[#4b5563] dark:text-[#9ca3af]">Received</span><span className="font-bold text-[#16a34a] text-[12px]">{formatCurrency(statementSummary.people.received)}</span></div>
                    <div className="flex justify-between"><span className="text-[12px] text-[#4b5563] dark:text-[#9ca3af]">Paid</span><span className="font-bold text-[#dc2626] text-[12px]">{formatCurrency(statementSummary.people.paid)}</span></div>
                  </div>
                )}

                {statementSummary.debts && (
                  <div className="space-y-1">
                    <h4 className="text-[11px] font-bold text-[#6b7280] uppercase tracking-wider">Debts</h4>
                    <div className="flex justify-between"><span className="text-[12px] text-[#4b5563] dark:text-[#9ca3af]">Total Debt</span><span className="font-bold text-[12px] text-[#1f2937] dark:text-[#e5e7eb]">{formatCurrency(statementSummary.debts.totalDebt)}</span></div>
                    <div className="flex justify-between"><span className="text-[12px] text-[#4b5563] dark:text-[#9ca3af]">Payments (Period)</span><span className="font-bold text-[#16a34a] text-[12px]">{formatCurrency(statementSummary.debts.payments)}</span></div>
                  </div>
                )}

                {statementSummary.accounts && (
                  <div className="space-y-1">
                    <h4 className="text-[11px] font-bold text-[#6b7280] uppercase tracking-wider">Accounts</h4>
                    <div className="flex justify-between"><span className="text-[12px] text-[#4b5563] dark:text-[#9ca3af]">Money In</span><span className="font-bold text-[#16a34a] text-[12px]">{formatCurrency(statementSummary.accounts.moneyIn)}</span></div>
                    <div className="flex justify-between"><span className="text-[12px] text-[#4b5563] dark:text-[#9ca3af]">Money Out</span><span className="font-bold text-[#dc2626] text-[12px]">{formatCurrency(statementSummary.accounts.moneyOut)}</span></div>
                    <div className="flex justify-between border-t pt-1 mt-1 border-[#e5e7eb] dark:border-[#ffffff]/10"><span className="font-bold text-[12px] text-[#1f2937] dark:text-[#e5e7eb]">Net Activity</span><span className={`font-bold text-[12px] ${statementSummary.accounts.netActivity > 0 ? 'text-[#16a34a]' : 'text-[#dc2626]'}`}>{statementSummary.accounts.netActivity > 0 ? "+" : ""}{formatCurrency(statementSummary.accounts.netActivity)}</span></div>
                  </div>
                )}

                {statementSummary.investments && (
                  <div className="space-y-1">
                    <h4 className="text-[11px] font-bold text-[#6b7280] uppercase tracking-wider">Investments</h4>
                    <div className="flex justify-between"><span className="text-[12px] text-[#4b5563] dark:text-[#9ca3af]">Total Invested</span><span className="font-bold text-[12px] text-[#1f2937] dark:text-[#e5e7eb]">{formatCurrency(statementSummary.investments.invested)}</span></div>
                    <div className="flex justify-between"><span className="text-[12px] text-[#4b5563] dark:text-[#9ca3af]">Current Value</span><span className="font-bold text-[12px] text-[#1f2937] dark:text-[#e5e7eb]">{formatCurrency(statementSummary.investments.currentValue)}</span></div>
                    <div className="flex justify-between border-t pt-1 mt-1 border-[#e5e7eb] dark:border-[#ffffff]/10"><span className="font-bold text-[12px] text-[#1f2937] dark:text-[#e5e7eb]">Net Return</span><span className={`font-bold text-[12px] ${statementSummary.investments.returns >= 0 ? 'text-[#16a34a]' : 'text-[#dc2626]'}`}>{statementSummary.investments.returns >= 0 ? "+" : ""}{formatCurrency(statementSummary.investments.returns)}</span></div>
                  </div>
                )}

                {statementSummary.savings && (
                  <div className="space-y-1">
                    <h4 className="text-[11px] font-bold text-[#6b7280] uppercase tracking-wider">Savings Goals</h4>
                    <div className="flex justify-between"><span className="text-[12px] text-[#4b5563] dark:text-[#9ca3af]">Total Saved</span><span className="font-bold text-[#16a34a] text-[12px]">{formatCurrency(statementSummary.savings.saved)}</span></div>
                    <div className="flex justify-between border-t pt-1 mt-1 border-[#e5e7eb] dark:border-[#ffffff]/10"><span className="font-bold text-[12px] text-[#1f2937] dark:text-[#e5e7eb]">Target</span><span className="font-bold text-[12px] text-[#1f2937] dark:text-[#e5e7eb]">{formatCurrency(statementSummary.savings.target)}</span></div>
                  </div>
                )}

                {statementSummary.groups && (
                  <div className="space-y-1">
                    <h4 className="text-[11px] font-bold text-[#6b7280] uppercase tracking-wider">Groups</h4>
                    <div className="flex justify-between"><span className="text-[12px] text-[#4b5563] dark:text-[#9ca3af]">Group Expenses</span><span className="font-bold text-[12px] text-[#1f2937] dark:text-[#e5e7eb]">{formatCurrency(statementSummary.groups.expenses)}</span></div>
                    <div className="flex justify-between"><span className="text-[12px] text-[#4b5563] dark:text-[#9ca3af]">Settlements Paid</span><span className="font-bold text-[#dc2626] text-[12px]">{formatCurrency(statementSummary.groups.settlementsPaid)}</span></div>
                    <div className="flex justify-between"><span className="text-[12px] text-[#4b5563] dark:text-[#9ca3af]">Settlements Received</span><span className="font-bold text-[#16a34a] text-[12px]">{formatCurrency(statementSummary.groups.settlementsReceived)}</span></div>
                  </div>
                )}
              </div>
              
              <div className="p-4 rounded-xl border h-fit bg-[#f9fafb] dark:bg-[#000000]/20 border-[#e5e7eb] dark:border-[#ffffff]/10">
                <h3 className="text-[11px] font-bold uppercase tracking-wider mb-3 border-b pb-2 text-[#374151] dark:text-[#d1d5db] border-[#e5e7eb] dark:border-[#ffffff]/10">Statement Details</h3>
                <div className="space-y-2 text-[12px]">
                  <div className="flex justify-between">
                    <span className="text-[#6b7280] dark:text-[#9ca3af]">Total Records</span>
                    <span className="font-bold text-[#1f2937] dark:text-[#e5e7eb]">{statementSummary.count}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#6b7280] dark:text-[#9ca3af]">Generated</span>
                    <span className="font-bold text-[#1f2937] dark:text-[#e5e7eb]">{DateUtils.formatDateOnly(DateUtils.todayCalendarDate())}</span>
                  </div>
                </div>
              </div>
            </div>
          </>
        ) : (
          <div className="flex justify-between items-center border-b-2 mb-4 pb-3 border-[#e5e7eb]">
            <h2 className="font-bold text-[15px] text-[#111827] dark:text-[#ffffff]">FinLens Statement <span className="font-normal text-[#9ca3af] text-[11px] ml-1">(Continued)</span></h2>
            <p className="font-semibold text-[11px] text-[#4b5563] dark:text-[#9ca3af]">{getDateRangeLabel()}</p>
          </div>
        )}

        {/* Transactions Table */}
        <div className="flex-1">
          <table className="w-full text-left border-collapse table-fixed">
            <thead>
              <tr className="border-b-2 border-[#e5e7eb] dark:border-[#ffffff]/10">
                <th className="py-2 px-1 font-bold uppercase text-[10px] w-[18%] text-[#6b7280] dark:text-[#9ca3af]">Date</th>
                <th className="py-2 px-1 font-bold uppercase text-[10px] w-[42%] text-[#6b7280] dark:text-[#9ca3af]">Description</th>
                <th className="py-2 px-1 font-bold uppercase text-[10px] w-[18%] text-[#6b7280] dark:text-[#9ca3af]">Type</th>
                <th className="py-2 px-1 font-bold uppercase text-right text-[10px] w-[22%] text-[#6b7280] dark:text-[#9ca3af]">Amount</th>
              </tr>
            </thead>
            <tbody>
              {page.items.map((t) => (
                <React.Fragment key={t.id}>
                  {t.monthHeading && (
                    <tr>
                      <td colSpan={4} className="pt-4 pb-1 font-bold uppercase tracking-widest border-b text-[10px] text-[#111827] dark:text-[#ffffff] border-[#e5e7eb] dark:border-[#ffffff]/10">
                        {t.monthHeading}
                      </td>
                    </tr>
                  )}
                  <tr className="border-b border-[#f3f4f6] dark:border-[#ffffff]/5">
                    <td className="py-2.5 px-1 truncate text-[11px] text-[#4b5563] dark:text-[#d1d5db]">{DateUtils.formatDateOnly(t.date).substring(0, 6)}</td>
                    <td className="py-2.5 px-1 font-medium truncate pr-2 text-[12px] text-[#111827] dark:text-[#ffffff]">{t.title}</td>
                    <td className="py-2.5 px-1 capitalize truncate text-[11px] text-[#6b7280] dark:text-[#9ca3af]">{t.type}</td>
                    <td className={`py-2.5 px-1 text-right font-bold truncate text-[12px] ${t.direction === 'in' ? 'text-[#16a34a] dark:text-[#4ade80]' : t.direction === 'out' ? 'text-[#dc2626] dark:text-[#f87171]' : 'text-[#374151] dark:text-[#d1d5db]'}`}>
                      {t.direction === 'in' ? "+" : t.direction === 'out' ? "-" : ""}{formatCurrency(t.amount)}
                    </td>
                  </tr>
                </React.Fragment>
              ))}
            </tbody>
          </table>
          
          {statementPages.length === 1 && page.items.length === 0 && (
            <div className="text-center py-12 text-[#6b7280] italic text-[14px]">
              No transactions match the selected filters.
            </div>
          )}
        </div>
        
        {/* Footer */}
        <div className="mt-auto pt-6 border-t-2 border-[#e5e7eb] dark:border-[#ffffff]/10 flex justify-between items-center">
          <div>
            <p className="text-[12px] font-bold text-[#1f2937] dark:text-[#e5e7eb]">Generated by FinLens</p>
            <p className="text-[10px] text-[#9ca3af] mt-1">© 2026 FinLens. All rights reserved.</p>
          </div>
          <div className="text-[12px] font-bold text-[#6b7280]">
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
                        {rt === 'ytd' ? 'YTD' : rt.split('_').map(word => word.charAt(0).toUpperCase() + word.slice(1)).join(' ')}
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
                  {renderCategoryCard("accounts", "Accounts", "accounts", filters.accountIds.length, activeAccounts.length)}
                  {renderCategoryCard("recurring", "Recurring")}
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
