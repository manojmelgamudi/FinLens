import React, { useState, useRef, useMemo } from "react";
import { X, Download, Share2, Calendar } from "lucide-react";
import { createPortal } from "react-dom";
import { motion } from "motion/react";
import { SafeSheetLayout } from "@/src/features/core/components/SafeSheetLayout";
import { formatCurrency } from "@/src/features/core/utils/utils";
import { Transaction, Person } from "@/src/features/core/types/types";
import { resolveTransactionDisplay } from "@/src/features/timeline/utils/transactionDisplay";
import { useTransactionDisplayContext } from "@/src/features/timeline/utils/useTransactionDisplayContext";
import { DateUtils } from "@/src/features/core/utils/dateUtils";
import jsPDF from "jspdf";
import html2canvas from "html2canvas";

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
    
    const originalCssText = statementRef.current.style.cssText;
    
    // Temporarily show the element for rendering
    statementRef.current.classList.remove("hidden");
    statementRef.current.style.position = "fixed";
    statementRef.current.style.top = "0";
    statementRef.current.style.left = "0";
    statementRef.current.style.zIndex = "-9999";
    statementRef.current.style.display = "block";
    statementRef.current.style.backgroundColor = "white";
    
    // Wait for a tick to allow the browser to paint and layout
    await new Promise(resolve => setTimeout(resolve, 50));
    
    try {
      const canvas = await html2canvas(statementRef.current, {
        scale: 2, // Higher resolution
        useCORS: true,
        logging: false,
      });
      
      statementRef.current.classList.add("hidden");
      statementRef.current.style.cssText = originalCssText;
      
      const imgData = canvas.toDataURL("image/png");
      const pdf = new jsPDF({
        orientation: "portrait",
        unit: "mm",
        format: "a4",
      });
      
      const pdfWidth = pdf.internal.pageSize.getWidth();
      const pdfHeight = (canvas.height * pdfWidth) / canvas.width;
      
      pdf.addImage(imgData, "PNG", 0, 0, pdfWidth, pdfHeight);
      return pdf.output("blob");
    } catch (e) {
      console.error(e);
      statementRef.current.style.display = "none";
      return null;
    }
  };

  const handleDownload = async () => {
    setIsGenerating(true);
    const blob = await generatePdfBlob();
    if (blob) {
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `Statement_${person.name.replace(/\s+/g, "_")}.pdf`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    }
    setIsGenerating(false);
    onClose();
  };

  const handleShare = async () => {
    setIsGenerating(true);
    const blob = await generatePdfBlob();
    if (!blob) {
      setIsGenerating(false);
      return;
    }
    if (navigator.share) {
      const file = new File([blob], `Statement_${person.name.replace(/\s+/g, "_")}.pdf`, {
        type: "application/pdf",
      });
      try {
        if (navigator.canShare && navigator.canShare({ files: [file] })) {
          await navigator.share({
            files: [file],
            title: "Account Statement",
            text: `Account Statement for ${person.name}`,
          });
        } else {
          // Fallback if file sharing is not supported
          const url = URL.createObjectURL(blob);
          const a = document.createElement("a");
          a.href = url;
          a.download = `Statement_${person.name.replace(/\s+/g, "_")}.pdf`;
          document.body.appendChild(a);
          a.click();
          document.body.removeChild(a);
          URL.revokeObjectURL(url);
        }
      } catch (err) {
        console.error("Error sharing:", err);
      }
    } else {
      // Fallback
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `Statement_${person.name.replace(/\s+/g, "_")}.pdf`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    }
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
              className="flex flex-col items-center justify-center p-3 bg-brand-gradient text-text-primary font-bold border-0 rounded-xl active:scale-95 transition-transform"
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
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="w-full bg-background border border-border rounded-xl px-3 py-2.5 text-text-primary text-[15px] focus:ring-2 focus:ring-primary/20 outline-none"
                />
              </div>
              <div>
                <label className="text-[12px] font-medium text-text-secondary mb-1.5 block">
                  End Date
                </label>
                <input
                  type="date"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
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
              <span className="text-[13px] font-bold text-blue-500">{formatCurrency(totalRepaid)}</span>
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
      <div 
        ref={statementRef} 
        id="print-statement-area"
        className="print-only bg-surface text-text-primary p-8 w-[800px] hidden"
      >
        <div className="flex justify-between items-start mb-8 border-b-2 border-[#e5e7eb] pb-6">
          <div>
            <h1 className="text-3xl font-black text-text-primary tracking-tight">FinLens</h1>
            <p className="text-[#6b7280] text-sm mt-1">Account Statement</p>
          </div>
          <div className="text-right">
            <h2 className="text-xl font-bold">{person.name}</h2>
            {person.phone && <p className="text-sm text-[#4b5563]">{person.phone}</p>}
            {person.email && <p className="text-sm text-[#4b5563]">{person.email}</p>}
          </div>
        </div>

        <div className="flex justify-between mb-8">
          <div>
            <p className="text-xs font-bold text-[#9ca3af] uppercase tracking-wider mb-1">Period</p>
            <p className="text-sm font-semibold">{getDateRangeLabel()}</p>
          </div>
          <div>
            <p className="text-xs font-bold text-[#9ca3af] uppercase tracking-wider mb-1">Generated On</p>
            <p className="text-[12px] text-text-secondary mt-1">Generated on {DateUtils.formatDateOnly(DateUtils.todayCalendarDate())}</p>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-4 mb-8 bg-background p-4 rounded-xl border border-[#e5e7eb]">
          <div>
            <p className="text-xs font-bold text-[#6b7280] uppercase">Lent</p>
            <p className="text-lg font-bold text-[#16a34a]">{formatCurrency(totalLent)}</p>
          </div>
          <div>
            <p className="text-xs font-bold text-[#6b7280] uppercase">Borrowed</p>
            <p className="text-lg font-bold text-[#dc2626]">{formatCurrency(totalBorrowed)}</p>
          </div>
          <div>
            <p className="text-xs font-bold text-[#6b7280] uppercase">Closing Bal</p>
            <p className={`text-lg font-bold ${closingBalance > 0 ? "text-[#16a34a]" : closingBalance < 0 ? "text-[#dc2626]" : ""}`}>
              {formatCurrency(closingBalance)}
            </p>
          </div>
        </div>

        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b-2 border-[#e5e7eb]">
              <th className="py-3 px-2 text-xs font-bold text-[#6b7280] uppercase">Date</th>
              <th className="py-3 px-2 text-xs font-bold text-[#6b7280] uppercase">Description</th>
              <th className="py-3 px-2 text-xs font-bold text-[#6b7280] uppercase text-right">Debit</th>
              <th className="py-3 px-2 text-xs font-bold text-[#6b7280] uppercase text-right">Credit</th>
              <th className="py-3 px-2 text-xs font-bold text-[#6b7280] uppercase text-right">Balance</th>
            </tr>
          </thead>
          <tbody className="text-sm">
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
                <tr key={t.id} className="border-b border-[#f3f4f6]">
                  <td className="py-3 px-2 text-[#4b5563]">{date}</td>
                  <td className="py-3 px-2 capitalize">{desc}</td>
                  <td className="py-3 px-2 text-right text-[#16a34a] font-medium">{debit}</td>
                  <td className="py-3 px-2 text-right text-[#dc2626] font-medium">{credit}</td>
                  <td className="py-3 px-2 text-right font-bold">{formatCurrency(t.runningBalance)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
        
        {filteredTransactions.length === 0 && (
          <div className="text-center py-8 text-[#6b7280] italic">
            No transactions in this period.
          </div>
        )}
        <div className="mt-12 pt-8 border-t-2 border-[#e5e7eb] text-left">
          <p className="text-sm font-bold text-[#374151]">Generated by FinLens</p>
          <p className="text-xs text-[#6b7280] mt-1 tracking-widest uppercase">Finance, Clearly.</p>
          <p className="text-[10px] text-[#9ca3af] mt-4">© 2026 FinLens. All rights reserved.</p>
        </div>
      </div>
    </>,
    document.body
  );
}
