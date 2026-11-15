import React, { useState, useRef, useMemo } from "react";
import { X, Download, Share2, Calendar } from "lucide-react";
import { createPortal, flushSync } from "react-dom";
import { motion } from "motion/react";
import { SafeSheetLayout } from "@/src/features/core/components/SafeSheetLayout";
import { formatCurrency } from "@/src/features/core/utils/utils";
import { Transaction, Person } from "@/src/features/core/types/types";
import { resolveTransactionDisplay } from "@/src/features/timeline/utils/transactionDisplay";
import { useTransactionDisplayContext } from "@/src/features/timeline/utils/useTransactionDisplayContext";
import { DateUtils } from "@/src/features/core/utils/dateUtils";
import { jsPDF } from "jspdf";
import html2canvas from "html2canvas-pro";
import { exportBlobNatively } from "@/src/native/pdfExport";

interface PersonStatementSheetProps {
  isOpen: boolean;
  onClose: () => void;
  person: Person;
  transactions: Transaction[];
}

export function PersonStatementSheet({
  isOpen,
  onClose,
  person,
  transactions,
}: PersonStatementSheetProps) {
  const [rangeType, setRangeType] = useState<
    "all_time" | "this_month" | "last_month" | "custom"
  >("all_time");

  const displayContext = useTransactionDisplayContext();

  const [startDate, setStartDate] = useState(() => {
    const d = new Date();
    d.setDate(1);
    return DateUtils.todayCalendarDate().substring(0, 8) + "01"; // first day of month
  });
  const [endDate, setEndDate] = useState(() => DateUtils.todayCalendarDate());
  
  const [isGenerating, setIsGenerating] = useState(false);
  const statementRef = useRef<HTMLDivElement>(null);

  const {
    filteredTransactions,
    openingBalance,
    totalLent,
    totalBorrowed,
    totalRepaid,
    closingBalance,
  } = useMemo(() => {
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
    } else if (rangeType === "custom") {
      start = new Date(startDate).getTime();
      end = new Date(endDate).getTime() + 86399999; // end of day
    }

    let openBal = 0;
    let tLent = 0;
    let tBorrowed = 0;
    let tRepaid = 0;
    
    // Sort transactions by date ascending
    const sortedTx = [...transactions].sort(
      (a, b) => {
        const aDate = a.date.includes("T") ? a.date : `${a.date}T00:00:00`;
        const bDate = b.date.includes("T") ? b.date : `${b.date}T00:00:00`;
        return new Date(aDate).getTime() - new Date(bDate).getTime();
      }
    );

    const fTx = [];
    
    let currentBal = 0;

    for (const t of sortedTx) {
      if (t.isDeleted) continue;
      
      const tTime = t.date.includes("T") ? new Date(t.date).getTime() : new Date(`${t.date}T00:00:00`).getTime();
      let amtChange = 0;
      
      if (t.type === "loan_given") {
        amtChange = t.amount;
      } else if (t.type === "loan_received") {
        amtChange = -t.amount;
      } else if (t.type === "loan_payment") {
        amtChange = t.amount;
      } else if (
        t.type === "refund" ||
        t.type === "adjustment" ||
        t.type === "income"
      ) {
        amtChange = -t.amount;
      }

      if (tTime < start) {
        openBal += amtChange;
      }
      currentBal += amtChange;

      if (tTime >= start && tTime <= end) {
        fTx.push({ ...t, runningBalance: currentBal });
        
        if (t.type === "loan_given") tLent += t.amount;
        if (t.type === "loan_received") tBorrowed += t.amount;
        if (t.type === "loan_payment" || t.type === "refund" || t.type === "adjustment" || t.type === "income") tRepaid += t.amount;
      }
    }

    return {
      filteredTransactions: fTx,
      openingBalance: openBal,
      totalLent: tLent,
      totalBorrowed: tBorrowed,
      totalRepaid: tRepaid,
      closingBalance: currentBal,
    };
  }, [transactions, rangeType, startDate, endDate]);

  const getDateRangeLabel = () => {
    if (rangeType === "all_time") return "All Time";
    if (rangeType === "this_month") return "This Month";
    if (rangeType === "last_month") return "Last Month";
    return `${DateUtils.formatDateOnly(startDate)} - ${DateUtils.formatDateOnly(endDate)}`;
  };

  const generatePdfBlob = async () => {
    if (!statementRef.current) return null;
    
    const el = statementRef.current;
    const originalCssText = el.style.cssText;
    const originalClassName = el.className;
    
    // Force light mode and show element synchronously
    el.className = "print-only p-8 w-[800px]"; // Strip tailwind arbitrary bg classes
    el.style.position = "fixed";
    el.style.top = "0";
    el.style.left = "0";
    el.style.zIndex = "50";
    el.style.display = "block";
    el.style.backgroundColor = "#ffffff";
    el.style.color = "#111827";
    el.style.colorScheme = "light";
    
    // Wait for a tick to allow the browser to paint and layout
    await new Promise(resolve => setTimeout(resolve, 150));

    try {
      const canvas = await html2canvas(el, {
        scale: 2, // Higher resolution
        useCORS: true,
        logging: false,
        backgroundColor: "#ffffff",
      });
      
      const imgData = canvas.toDataURL("image/png");
      const pdf = new jsPDF({
        orientation: "portrait",
        unit: "mm",
        format: "a4",
      });
      
      const pdfWidth = pdf.internal.pageSize.getWidth();
      const pdfHeight = (canvas.height * pdfWidth) / canvas.width;
      
      pdf.addImage(imgData, "PNG", 0, 0, pdfWidth, pdfHeight);
      
      const blob = pdf.output("blob");
      
      // Cleanup
      el.className = originalClassName;
      el.style.cssText = originalCssText;
      
      return blob;
    } catch (e) {
      console.error(e);
      el.className = originalClassName;
      el.style.cssText = originalCssText;
      return null;
    }
  };

  const handleDownload = async () => {
    flushSync(() => {
      setIsGenerating(true);
    });
    const blob = await generatePdfBlob();
    if (blob) {
      await exportBlobNatively(blob, `Statement_${person.name.replace(/\s+/g, "_")}.pdf`, false);
    }
    setIsGenerating(false);
    onClose();
  };

  const handleShare = async () => {
    flushSync(() => {
      setIsGenerating(true);
    });
    const blob = await generatePdfBlob();
    if (!blob) {
      setIsGenerating(false);
      return;
    }
    await exportBlobNatively(blob, `Statement_${person.name.replace(/\s+/g, "_")}.pdf`, true);
    setIsGenerating(false);
    onClose();
  };

  if (!isOpen) return null;

  return createPortal(
    <>
      <SafeSheetLayout
        title="Statement Options"
        onClose={onClose}
        isDragEnabled={true}
        footer={
          <div className="grid grid-cols-2 gap-3 w-full">
            <button
              disabled={isGenerating}
              onClick={handleDownload}
              className="flex flex-col items-center justify-center p-3 bg-surface border border-border rounded-xl active:bg-background transition-colors"
            >
              <Download size={20} className="mb-2 text-text-primary" />
              <span className="text-[12px] font-semibold text-text-primary">Download</span>
            </button>
            <button
              disabled={isGenerating}
              onClick={handleShare}
              className="flex flex-col items-center justify-center p-3 bg-brand-gradient text-[#000000] font-bold border-0 rounded-xl active:scale-95 transition-transform"
            >
              <Share2 size={20} className="mb-2" />
              <span className="text-[12px] font-semibold">Share PDF</span>
            </button>
          </div>
        }
      >
        <div className="space-y-6">
          <div>
            <h3 className="text-[13px] font-bold text-text-secondary uppercase tracking-widest mb-3">
              Period
            </h3>
            <div className="grid grid-cols-2 gap-3">
              {(["all_time", "this_month", "last_month", "custom"] as const).map((rt) => {
                const isSelected = rangeType === rt;
                return (
                  <div
                    key={rt}
                    className={`rounded-full transition-all ${
                      isSelected ? "p-[2px] bg-brand-gradient" : "p-0 bg-transparent"
                    }`}
                  >
                    <button
                      onClick={() => setRangeType(rt)}
                      className={`w-full py-3 rounded-full font-bold text-[14px] transition-colors h-full flex items-center justify-center ${
                        isSelected
                          ? "bg-surface text-primary"
                          : "bg-background border border-border text-text-secondary"
                      }`}
                    >
                      {rt.replace("_", " ")}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>

          {rangeType === "custom" && (
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="text-[12px] font-medium text-text-secondary mb-1.5 block">
                  Start Date
                </label>
                <input
                  type="date"
                  max={new Date(new Date().getTime() - new Date().getTimezoneOffset() * 60000).toISOString().split('T')[0]}
                  value={startDate}
                  onChange={(e) => {
                    const val = e.target.value;
                    const today = new Date(new Date().getTime() - new Date().getTimezoneOffset() * 60000).toISOString().split('T')[0];
                    if (val && val > today) return;
                    setStartDate(val);
                  }}
                  className="w-full bg-background border border-border rounded-xl px-3 py-2.5 text-text-primary text-[15px] focus:ring-2 focus:ring-primary/20 outline-none"
                />
              </div>
              <div>
                <label className="text-[12px] font-medium text-text-secondary mb-1.5 block">
                  End Date
                </label>
                <input
                  type="date"
                  max={new Date(new Date().getTime() - new Date().getTimezoneOffset() * 60000).toISOString().split('T')[0]}
                  value={endDate}
                  onChange={(e) => {
                    const val = e.target.value;
                    const today = new Date(new Date().getTime() - new Date().getTimezoneOffset() * 60000).toISOString().split('T')[0];
                    if (val && val > today) return;
                    setEndDate(val);
                  }}
                  className="w-full bg-background border border-border rounded-xl px-3 py-2.5 text-text-primary text-[15px] focus:ring-2 focus:ring-primary/20 outline-none"
                />
              </div>
            </div>
          )}

          <div className="bg-background rounded-2xl p-4 border border-border space-y-3">
            <h4 className="text-[14px] font-bold text-text-primary mb-2">Statement Summary</h4>
            
            <div className="flex justify-between">
              <span className="text-[13px] text-text-secondary">Total Lent</span>
              <span className="text-[13px] font-bold text-success">{formatCurrency(totalLent)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[13px] text-text-secondary">Total Borrowed</span>
              <span className="text-[13px] font-bold text-danger">{formatCurrency(totalBorrowed)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[13px] text-text-secondary">Total Repaid</span>
              <span className="text-[13px] font-bold text-[#3b82f6]">{formatCurrency(totalRepaid)}</span>
            </div>
            <div className="flex justify-between pt-2 border-t border-border/50">
              <span className="text-[14px] font-bold text-text-primary">Closing Balance</span>
              <span className={`text-[14px] font-bold ${closingBalance > 0 ? "text-success" : closingBalance < 0 ? "text-danger" : "text-text-primary"}`}>
                {formatCurrency(Math.abs(closingBalance))} {closingBalance > 0 ? "(Owe You)" : closingBalance < 0 ? "(You Owe)" : ""}
              </span>
            </div>
          </div>
        </div>
      </SafeSheetLayout>

      {/* Hidden Statement Render Area */}
      {isGenerating && (
        <div className="fixed inset-0 z-[100] bg-background/80 backdrop-blur-sm flex flex-col items-center justify-center">
          <div className="w-10 h-10 border-4 border-primary border-t-transparent rounded-full animate-spin"></div>
          <p className="mt-4 font-bold text-text-primary">Generating PDF...</p>
        </div>
      )}
      
      <div 
        ref={statementRef} 
        id="print-statement-area"
        className="print-only hidden"
        style={{ padding: "32px", width: "800px", boxSizing: "border-box", backgroundColor: "#ffffff", color: "#111827", fontFamily: "sans-serif" }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: "32px", borderBottom: "2px solid #e5e7eb", paddingBottom: "24px" }}>
          <div>
            <h1 style={{ fontSize: "30px", fontWeight: 900, color: "#111827", margin: 0, letterSpacing: "-0.025em" }}>FinLens</h1>
            <p style={{ color: "#6b7280", fontSize: "14px", marginTop: "4px", margin: 0 }}>Account Statement</p>
          </div>
          <div style={{ textAlign: "right" }}>
            <h2 style={{ fontSize: "20px", fontWeight: 700, margin: 0 }}>{person.name}</h2>
            {person.phone && <p style={{ fontSize: "14px", color: "#4b5563", margin: "4px 0 0 0" }}>{person.phone}</p>}
            {person.email && <p style={{ fontSize: "14px", color: "#4b5563", margin: "4px 0 0 0" }}>{person.email}</p>}
          </div>
        </div>

        <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "32px" }}>
          <div>
            <p style={{ fontSize: "12px", fontWeight: 700, color: "#9ca3af", textTransform: "uppercase", letterSpacing: "0.05em", margin: "0 0 4px 0" }}>Period</p>
            <p style={{ fontSize: "14px", fontWeight: 600, margin: 0 }}>{getDateRangeLabel()}</p>
          </div>
          <div style={{ textAlign: "right" }}>
            <p style={{ fontSize: "12px", fontWeight: 700, color: "#9ca3af", textTransform: "uppercase", letterSpacing: "0.05em", margin: "0 0 4px 0" }}>Generated On</p>
            <p style={{ fontSize: "12px", color: "#4b5563", margin: 0 }}>Generated on {DateUtils.formatDateOnly(DateUtils.todayCalendarDate())}</p>
          </div>
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: "16px", marginBottom: "32px", backgroundColor: "#f9fafb", padding: "16px", borderRadius: "12px", border: "1px solid #e5e7eb" }}>
          <div>
            <p style={{ fontSize: "12px", fontWeight: 700, color: "#6b7280", textTransform: "uppercase", margin: "0 0 4px 0" }}>Lent</p>
            <p style={{ fontSize: "18px", fontWeight: 700, color: "#16a34a", margin: 0 }}>{formatCurrency(totalLent)}</p>
          </div>
          <div>
            <p style={{ fontSize: "12px", fontWeight: 700, color: "#6b7280", textTransform: "uppercase", margin: "0 0 4px 0" }}>Borrowed</p>
            <p style={{ fontSize: "18px", fontWeight: 700, color: "#dc2626", margin: 0 }}>{formatCurrency(totalBorrowed)}</p>
          </div>
          <div>
            <p style={{ fontSize: "12px", fontWeight: 700, color: "#6b7280", textTransform: "uppercase", margin: "0 0 4px 0" }}>Closing Bal</p>
            <p style={{ fontSize: "18px", fontWeight: 700, color: closingBalance > 0 ? "#16a34a" : closingBalance < 0 ? "#dc2626" : "#111827", margin: 0 }}>
              {formatCurrency(closingBalance)}
            </p>
          </div>
        </div>

        <table style={{ width: "100%", textAlign: "left", borderCollapse: "collapse" }}>
          <thead>
            <tr style={{ borderBottom: "2px solid #e5e7eb" }}>
              <th style={{ padding: "12px 8px", fontSize: "12px", fontWeight: 700, color: "#6b7280", textTransform: "uppercase" }}>Date</th>
              <th style={{ padding: "12px 8px", fontSize: "12px", fontWeight: 700, color: "#6b7280", textTransform: "uppercase" }}>Description</th>
              <th style={{ padding: "12px 8px", fontSize: "12px", fontWeight: 700, color: "#6b7280", textTransform: "uppercase", textAlign: "right" }}>Debit</th>
              <th style={{ padding: "12px 8px", fontSize: "12px", fontWeight: 700, color: "#6b7280", textTransform: "uppercase", textAlign: "right" }}>Credit</th>
              <th style={{ padding: "12px 8px", fontSize: "12px", fontWeight: 700, color: "#6b7280", textTransform: "uppercase", textAlign: "right" }}>Balance</th>
            </tr>
          </thead>
          <tbody style={{ fontSize: "14px" }}>
            {filteredTransactions.map((t) => {
              const date = DateUtils.formatDateOnly(t.date);
              const { primaryLabel, secondaryLabel } = resolveTransactionDisplay(t, displayContext);
              let desc = primaryLabel;
              if (secondaryLabel) desc += ` - ${secondaryLabel}`;
              
              let debit = "";
              let credit = "";
              
              if (t.type === "loan_given" || t.type === "loan_payment") {
                debit = formatCurrency(t.amount);
              } else {
                credit = formatCurrency(t.amount);
              }
              
              return (
                <tr key={t.id} style={{ borderBottom: "1px solid #f3f4f6" }}>
                  <td style={{ padding: "12px 8px", color: "#4b5563" }}>{date}</td>
                  <td style={{ padding: "12px 8px", textTransform: "capitalize" }}>{desc}</td>
                  <td style={{ padding: "12px 8px", textAlign: "right", color: "#16a34a", fontWeight: 500 }}>{debit}</td>
                  <td style={{ padding: "12px 8px", textAlign: "right", color: "#dc2626", fontWeight: 500 }}>{credit}</td>
                  <td style={{ padding: "12px 8px", textAlign: "right", fontWeight: 700 }}>{formatCurrency(t.runningBalance)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
        
        {filteredTransactions.length === 0 && (
          <div style={{ textAlign: "center", padding: "32px 0", color: "#6b7280", fontStyle: "italic" }}>
            No transactions in this period.
          </div>
        )}
        <div style={{ marginTop: "48px", paddingTop: "32px", borderTop: "2px solid #e5e7eb", textAlign: "left" }}>
          <p style={{ fontSize: "14px", fontWeight: 700, color: "#374151", margin: 0 }}>Generated by FinLens</p>
          <p style={{ fontSize: "12px", color: "#6b7280", marginTop: "4px", letterSpacing: "0.1em", textTransform: "uppercase", margin: 0 }}>Finance, Clearly.</p>
          <p style={{ fontSize: "10px", color: "#9ca3af", marginTop: "16px", margin: 0 }}>© 2026 FinLens. All rights reserved.</p>
        </div>
      </div>
    </>,
    document.body
  );
}
