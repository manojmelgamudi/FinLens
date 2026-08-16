import React, { useState, useRef, useMemo } from "react";
import { X, Download, Share2, Calendar } from "lucide-react";
import { createPortal } from "react-dom";
import { motion } from "motion/react";
import { SafeSheetLayout } from "@/src/features/core/components/SafeSheetLayout";
import { formatCurrency } from "@/src/features/core/utils/utils";
import { Transaction, Person, Group } from "@/src/features/core/types/types";
import { Debt } from "@/src/features/people/utils/groupBalances";
import { resolveTransactionDisplay } from "@/src/features/timeline/utils/transactionDisplay";
import { useTransactionDisplayContext } from "@/src/features/timeline/utils/useTransactionDisplayContext";
import jsPDF from "jspdf";
import html2canvas from "html2canvas";

interface GroupStatementSheetProps {
  isOpen: boolean;
  onClose: () => void;
  group: Group;
  transactions: Transaction[];
  people: Person[];
  allDebts: Debt[];
}

export function GroupStatementSheet({
  isOpen,
  onClose,
  group,
  transactions,
  people,
  allDebts,
}: GroupStatementSheetProps) {
  const [isGenerating, setIsGenerating] = useState(false);
  const statementRef = useRef<HTMLDivElement>(null);
  const displayContext = useTransactionDisplayContext();

  const {
    filteredTransactions,
    totalGroupSpend,
    totalSettled,
  } = useMemo(() => {
    let tSpend = 0;
    let tSettled = 0;
    
    const sortedTx = [...transactions].sort(
      (a, b) => new Date(a.date).getTime() - new Date(b.date).getTime()
    );

    const fTx = [];

    for (const t of sortedTx) {
      if (t.isDeleted) continue;
      
      fTx.push(t);
      
      if (t.type === "group_expense") {
        tSpend += (t.splitDetails?.totalAmount || t.amount);
      } else if (t.type.startsWith("group_settlement") || t.type === "group_settlement") {
        tSettled += t.amount;
      }
    }
    return {
      filteredTransactions: fTx,
      totalGroupSpend: tSpend,
      totalSettled: tSettled,
    };
  }, [transactions]);

  const getPersonName = (id: string) => {
    if (id === "you") return "You";
    return people.find(p => p.id === id)?.name || "Unknown";
  };

  const generatePdfBlob = async () => {
    if (!statementRef.current) return null;
    
    const originalCssText = statementRef.current.style.cssText;
    
    statementRef.current.classList.remove("hidden");
    statementRef.current.style.position = "fixed";
    statementRef.current.style.top = "0";
    statementRef.current.style.left = "0";
    statementRef.current.style.zIndex = "-9999";
    statementRef.current.style.display = "block";
    statementRef.current.style.backgroundColor = "white";
    
    await new Promise(resolve => setTimeout(resolve, 50));
    
    try {
      const canvas = await html2canvas(statementRef.current, {
        scale: 2,
        useCORS: true,
        logging: false,
        backgroundColor: "#ffffff",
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
    } catch (error) {
      console.error("Error generating PDF:", error);
      statementRef.current.style.display = "none";
      return null;
    }
  };

  const handleDownload = async () => {
    setIsGenerating(true);
    try {
      const blob = await generatePdfBlob();
      if (!blob) throw new Error("Failed to generate PDF");
      
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `Statement_${group.name.replace(/\s+/g, "_")}.pdf`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch (error) {
      console.error(error);
      alert("There was an error generating the statement.");
    } finally {
      setIsGenerating(false);
    }
  };

  const handleShare = async () => {
    setIsGenerating(true);
    try {
      const blob = await generatePdfBlob();
      if (!blob) throw new Error("Failed to generate PDF");
      
      const file = new File([blob], `Statement_${group.name.replace(/\s+/g, "_")}.pdf`, {
        type: "application/pdf",
      });
      
      if (navigator.share && navigator.canShare({ files: [file] })) {
        await navigator.share({
          files: [file],
          title: "Group Statement",
          text: `Group Statement for ${group.name}`,
        });
      } else {
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `Statement_${group.name.replace(/\s+/g, "_")}.pdf`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
      }
    } catch (error) {
      console.error(error);
    } finally {
      setIsGenerating(false);
    }
  };

  if (!isOpen) return null;

  return createPortal(
    <>
      <SafeSheetLayout
        onClose={onClose}
        title="Group Statement"
      >
        <div className="px-5 pb-[max(0px,1.5rem)] space-y-6 mt-4">
          <div className="bg-background rounded-2xl p-4 border border-border space-y-3">
            <h4 className="text-[14px] font-bold text-text-primary mb-2">Statement Summary</h4>
            
            <div className="flex justify-between">
              <span className="text-[13px] text-text-secondary">Total Group Spend</span>
              <span className="text-[13px] font-bold text-text-primary">{formatCurrency(totalGroupSpend)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[13px] text-text-secondary">Total Settled</span>
              <span className="text-[13px] font-bold text-text-secondary">{formatCurrency(totalSettled)}</span>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4 mt-6">
            <button
              onClick={handleDownload}
              disabled={isGenerating}
              className="flex flex-col items-center justify-center p-4 bg-surface border border-border rounded-2xl active:bg-surface/70 transition-colors disabled:opacity-50"
            >
              <Download size={24} className="text-text-primary mb-2" />
              <span className="text-[14px] font-bold text-text-primary">Download</span>
            </button>
            <button
              onClick={handleShare}
              disabled={isGenerating}
              className="flex flex-col items-center justify-center p-4 bg-primary/10 border border-primary/20 rounded-2xl active:bg-primary/20 transition-colors disabled:opacity-50"
            >
              <Share2 size={24} className="text-primary mb-2" />
              <span className="text-[14px] font-bold text-primary">Share</span>
            </button>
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
            <p className="text-[#6b7280] text-sm mt-1">Group Statement</p>
          </div>
          <div className="text-right">
            <h2 className="text-xl font-bold">{group.name}</h2>
            <p className="text-sm text-[#4b5563] max-w-[300px]">
              {group.memberIds.map((id) => getPersonName(id)).join(", ")}
            </p>
          </div>
        </div>

        <div className="flex justify-between mb-8">
          <div>
            <p className="text-xs font-bold text-[#9ca3af] uppercase tracking-wider mb-1">Period</p>
            <p className="text-sm font-semibold">All Time</p>
          </div>
          <div>
            <p className="text-xs font-bold text-[#9ca3af] uppercase tracking-wider mb-1">Generated On</p>
            <p className="text-sm font-semibold">{new Date().toLocaleString()}</p>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4 mb-8 bg-background p-4 rounded-xl border border-[#e5e7eb]">
          <div>
            <p className="text-xs font-bold text-[#6b7280] uppercase">Total Group Spend</p>
            <p className="text-lg font-bold text-[#111827]">{formatCurrency(totalGroupSpend)}</p>
          </div>
          <div>
            <p className="text-xs font-bold text-[#6b7280] uppercase">Total Settled</p>
            <p className="text-lg font-bold text-[#6b7280]">{formatCurrency(totalSettled)}</p>
          </div>
        </div>

        {allDebts.length > 0 && (
          <div className="mb-8">
            <h3 className="text-md font-bold text-[#111827] mb-3">Current Balances</h3>
            <div className="grid grid-cols-2 gap-x-4 gap-y-2">
              {allDebts.map((d, i) => {
                const fromName = getPersonName(d.from);
                const toName = getPersonName(d.to);
                return (
                  <div key={i} className="flex justify-between border-b border-[#f3f4f6] py-2">
                    <span className="text-sm text-[#4b5563]">{fromName} owes {toName}</span>
                    <span className="text-sm font-bold">{formatCurrency(d.amount)}</span>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b-2 border-[#e5e7eb]">
              <th className="py-3 px-2 text-xs font-bold text-[#6b7280] uppercase">Date</th>
              <th className="py-3 px-2 text-xs font-bold text-[#6b7280] uppercase">Description</th>
              <th className="py-3 px-2 text-xs font-bold text-[#6b7280] uppercase">Paid By</th>
              <th className="py-3 px-2 text-xs font-bold text-[#6b7280] uppercase text-right">Amount</th>
            </tr>
          </thead>
          <tbody className="text-sm">
            {filteredTransactions.map((t) => {
              const date = new Date(t.date).toLocaleDateString();
              const { primaryLabel, secondaryLabel } = resolveTransactionDisplay(t, displayContext);
              let desc = primaryLabel;
              if (secondaryLabel) desc += ` - ${secondaryLabel}`;
              
              let paidBy = "Unknown";
              if (t.type === "group_expense") {
                paidBy = getPersonName(t.splitDetails?.payerId || "you");
              } else if (t.type.startsWith("group_settlement") || t.type === "group_settlement") {
                const pId = t.splitDetails?.payerId || (t.type === "group_settlement_paid" ? "you" : t.personId || "you");
                const rId = t.splitDetails?.payeeId || (t.type === "group_settlement_paid" ? t.personId || "you" : "you");
                paidBy = getPersonName(pId);
                const payeeName = getPersonName(rId);
                desc = `Settlement: ${paidBy} paid ${payeeName}`;
              }
              
              const amount = t.type === "group_expense" ? (t.splitDetails?.totalAmount || t.amount) : t.amount;
              
              return (
                <tr key={t.id} className="border-b border-[#f3f4f6]">
                  <td className="py-3 px-2 text-[#4b5563]">{date}</td>
                  <td className="py-3 px-2 capitalize">{desc}</td>
                  <td className="py-3 px-2 text-[#4b5563]">{paidBy}</td>
                  <td className="py-3 px-2 text-right font-bold text-[#111827]">{formatCurrency(amount)}</td>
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
