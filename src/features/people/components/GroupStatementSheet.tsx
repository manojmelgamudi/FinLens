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
import { exportBlobNatively } from "@/src/native/pdfExport";
import { flushSync } from "react-dom";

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
      const [{ default: html2canvas }, { jsPDF }] = await Promise.all([
        import("html2canvas-pro"),
        import("jspdf"),
      ]);
      const canvas = await html2canvas(el, {
        scale: 2,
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
    } catch (error) {
      console.error("Error generating PDF:", error);
      el.className = originalClassName;
      el.style.cssText = originalCssText;
      return null;
    }
  };

  const handleDownload = async () => {
    flushSync(() => {
      setIsGenerating(true);
    });
    try {
      const blob = await generatePdfBlob();
      if (!blob) throw new Error("Failed to generate PDF");
      await exportBlobNatively(blob, `Statement_${group.name.replace(/\s+/g, "_")}.pdf`, false);
    } catch (error) {
      console.error(error);
      alert("There was an error generating the statement.");
    } finally {
      setIsGenerating(false);
    }
  };

  const handleShare = async () => {
    flushSync(() => {
      setIsGenerating(true);
    });
    try {
      const blob = await generatePdfBlob();
      if (!blob) throw new Error("Failed to generate PDF");
      await exportBlobNatively(blob, `Statement_${group.name.replace(/\s+/g, "_")}.pdf`, true);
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
            <p style={{ color: "#6b7280", fontSize: "14px", marginTop: "4px", margin: 0 }}>Group Statement</p>
          </div>
          <div style={{ textAlign: "right" }}>
            <h2 style={{ fontSize: "20px", fontWeight: 700, margin: 0 }}>{group.name}</h2>
            <p style={{ fontSize: "14px", color: "#4b5563", maxWidth: "300px", margin: "4px 0 0 0" }}>
              {group.memberIds.map((id) => getPersonName(id)).join(", ")}
            </p>
          </div>
        </div>

        <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "32px" }}>
          <div>
            <p style={{ fontSize: "12px", fontWeight: 700, color: "#9ca3af", textTransform: "uppercase", letterSpacing: "0.05em", margin: "0 0 4px 0" }}>Period</p>
            <p style={{ fontSize: "14px", fontWeight: 600, margin: 0 }}>All Time</p>
          </div>
          <div style={{ textAlign: "right" }}>
            <p style={{ fontSize: "12px", fontWeight: 700, color: "#9ca3af", textTransform: "uppercase", letterSpacing: "0.05em", margin: "0 0 4px 0" }}>Generated On</p>
            <p style={{ fontSize: "14px", fontWeight: 600, margin: 0 }}>{new Date().toLocaleString()}</p>
          </div>
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: "16px", marginBottom: "32px", backgroundColor: "#f9fafb", padding: "16px", borderRadius: "12px", border: "1px solid #e5e7eb" }}>
          <div>
            <p style={{ fontSize: "12px", fontWeight: 700, color: "#6b7280", textTransform: "uppercase", margin: "0 0 4px 0" }}>Total Group Spend</p>
            <p style={{ fontSize: "18px", fontWeight: 700, color: "#111827", margin: 0 }}>{formatCurrency(totalGroupSpend)}</p>
          </div>
          <div>
            <p style={{ fontSize: "12px", fontWeight: 700, color: "#6b7280", textTransform: "uppercase", margin: "0 0 4px 0" }}>Total Settled</p>
            <p style={{ fontSize: "18px", fontWeight: 700, color: "#6b7280", margin: 0 }}>{formatCurrency(totalSettled)}</p>
          </div>
        </div>

        {allDebts.length > 0 && (
          <div style={{ marginBottom: "32px" }}>
            <h3 style={{ fontSize: "16px", fontWeight: 700, color: "#111827", marginBottom: "12px", margin: "0 0 12px 0" }}>Current Balances</h3>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", columnGap: "16px", rowGap: "8px" }}>
              {allDebts.map((d, i) => {
                const fromName = getPersonName(d.from);
                const toName = getPersonName(d.to);
                return (
                  <div key={i} style={{ display: "flex", justifyContent: "space-between", borderBottom: "1px solid #f3f4f6", padding: "8px 0" }}>
                    <span style={{ fontSize: "14px", color: "#4b5563" }}>{fromName} owes {toName}</span>
                    <span style={{ fontSize: "14px", fontWeight: 700 }}>{formatCurrency(d.amount)}</span>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        <table style={{ width: "100%", textAlign: "left", borderCollapse: "collapse" }}>
          <thead>
            <tr style={{ borderBottom: "2px solid #e5e7eb" }}>
              <th style={{ padding: "12px 8px", fontSize: "12px", fontWeight: 700, color: "#6b7280", textTransform: "uppercase" }}>Date</th>
              <th style={{ padding: "12px 8px", fontSize: "12px", fontWeight: 700, color: "#6b7280", textTransform: "uppercase" }}>Description</th>
              <th style={{ padding: "12px 8px", fontSize: "12px", fontWeight: 700, color: "#6b7280", textTransform: "uppercase" }}>Paid By</th>
              <th style={{ padding: "12px 8px", fontSize: "12px", fontWeight: 700, color: "#6b7280", textTransform: "uppercase", textAlign: "right" }}>Amount</th>
            </tr>
          </thead>
          <tbody style={{ fontSize: "14px" }}>
            {filteredTransactions.map((t, idx) => {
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
                <tr key={`${t.id || "stmt-tx"}-${idx}`} style={{ borderBottom: "1px solid #f3f4f6" }}>
                  <td style={{ padding: "12px 8px", color: "#4b5563" }}>{date}</td>
                  <td style={{ padding: "12px 8px", textTransform: "capitalize" }}>{desc}</td>
                  <td style={{ padding: "12px 8px", color: "#4b5563" }}>{paidBy}</td>
                  <td style={{ padding: "12px 8px", textAlign: "right", fontWeight: 700, color: "#111827" }}>{formatCurrency(amount)}</td>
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
