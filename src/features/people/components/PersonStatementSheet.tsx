import React, { useState, useRef, useMemo } from "react";
import { Download, Share2 } from "lucide-react";
import { createPortal, flushSync } from "react-dom";
import { SafeSheetLayout } from "@/src/features/core/components/SafeSheetLayout";
import { formatCurrency } from "@/src/features/core/utils/utils";
import {
  Person,
  PersonAgreement,
  PersonRepayment,
} from "@/src/features/core/types/types";
import { DateUtils } from "@/src/features/core/utils/dateUtils";
import { exportBlobNatively } from "@/src/native/pdfExport";
import { round2 } from "@/src/features/core/utils/FinancialEngine";

interface PersonStatementSheetProps {
  isOpen: boolean;
  onClose: () => void;
  person: Person;
  agreements: PersonAgreement[];
  repayments: PersonRepayment[];
}

interface StatementEntry {
  id: string;
  date: string;
  description: string;
  debit: number;
  credit: number;
  runningBalance: number;
}

export function PersonStatementSheet({
  isOpen,
  onClose,
  person,
  agreements,
  repayments,
}: PersonStatementSheetProps) {
  const [rangeType, setRangeType] = useState<
    "all_time" | "this_month" | "last_month" | "custom"
  >("all_time");

  const [startDate, setStartDate] = useState(() => {
    return DateUtils.todayCalendarDate().substring(0, 8) + "01";
  });
  const [endDate, setEndDate] = useState(() => DateUtils.todayCalendarDate());

  const [isGenerating, setIsGenerating] = useState(false);
  const statementRef = useRef<HTMLDivElement>(null);

  const {
    filteredEntries,
    totalLent,
    totalBorrowed,
    totalRepaid,
    closingBalance,
  } = useMemo(() => {
    let startYmd = "0000-01-01";
    let endYmd = "9999-12-31";

    const getMonthEndYmd = (ym: string) => {
      const [y, m] = ym.split("-").map(Number);
      const lastDay = new Date(y, m, 0).getDate();
      return `${ym}-${String(lastDay).padStart(2, "0")}`;
    };

    if (rangeType === "this_month") {
      const today = DateUtils.todayCalendarDate();
      const ym = today.slice(0, 7);
      startYmd = `${ym}-01`;
      endYmd = getMonthEndYmd(ym);
    } else if (rangeType === "last_month") {
      const d = new Date();
      d.setMonth(d.getMonth() - 1);
      const ym = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
      startYmd = `${ym}-01`;
      endYmd = getMonthEndYmd(ym);
    } else if (rangeType === "custom") {
      startYmd = startDate;
      endYmd = endDate;
    }

    const rawEvents: {
      id: string;
      date: string;
      createdAt: number;
      description: string;
      debit: number;
      credit: number;
      delta: number;
      kind: "lent" | "borrowed" | "repay";
    }[] = [];

    for (const ag of agreements) {
      if (ag.isDeleted || ag.status === "cancelled") continue;
      const d = DateUtils.getCalendarDate(ag.startDate);
      if (ag.direction === "lent") {
        rawEvents.push({
          id: `ag_${ag.id}`,
          date: d,
          createdAt: ag.createdAt,
          description: ag.title ? `Lent - ${ag.title}` : `Lent (${ag.repaymentType})`,
          debit: ag.principalAmount,
          credit: 0,
          delta: ag.principalAmount,
          kind: "lent",
        });
      } else {
        rawEvents.push({
          id: `ag_${ag.id}`,
          date: d,
          createdAt: ag.createdAt,
          description: ag.title ? `Borrowed - ${ag.title}` : `Borrowed (${ag.repaymentType})`,
          debit: 0,
          credit: ag.principalAmount,
          delta: -ag.principalAmount,
          kind: "borrowed",
        });
      }
    }

    for (const rep of repayments) {
      if (rep.isDeleted) continue;
      const d = DateUtils.getCalendarDate(rep.date);
      const principalEffect = rep.paymentKind === "interest_only" ? 0 : rep.principalAmount ?? rep.amount;
      if (rep.direction === "lent") {
        rawEvents.push({
          id: `rep_${rep.id}`,
          date: d,
          createdAt: rep.createdAt,
          description: rep.notes || `Repayment Received (${rep.paymentKind.replace(/_/g, " ")})`,
          debit: 0,
          credit: rep.amount,
          delta: -principalEffect,
          kind: "repay",
        });
      } else {
        rawEvents.push({
          id: `rep_${rep.id}`,
          date: d,
          createdAt: rep.createdAt,
          description: rep.notes || `Repayment Paid (${rep.paymentKind.replace(/_/g, " ")})`,
          debit: rep.amount,
          credit: 0,
          delta: principalEffect,
          kind: "repay",
        });
      }
    }

    rawEvents.sort((a, b) => {
      if (a.date !== b.date) return a.date.localeCompare(b.date);
      return a.createdAt - b.createdAt;
    });

    let currentBal = 0;
    let tLent = 0;
    let tBorrowed = 0;
    let tRepaid = 0;
    const entries: StatementEntry[] = [];

    for (const ev of rawEvents) {
      currentBal = round2(currentBal + ev.delta);
      if (ev.date >= startYmd && ev.date <= endYmd) {
        entries.push({
          id: ev.id,
          date: ev.date,
          description: ev.description,
          debit: ev.debit,
          credit: ev.credit,
          runningBalance: currentBal,
        });
        if (ev.kind === "lent") tLent = round2(tLent + ev.debit);
        if (ev.kind === "borrowed") tBorrowed = round2(tBorrowed + ev.credit);
        if (ev.kind === "repay") tRepaid = round2(tRepaid + Math.max(ev.debit, ev.credit));
      }
    }

    return {
      filteredEntries: entries,
      totalLent: tLent,
      totalBorrowed: tBorrowed,
      totalRepaid: tRepaid,
      closingBalance: currentBal,
    };
  }, [agreements, repayments, rangeType, startDate, endDate]);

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

    el.className = "print-only p-8 w-[800px]";
    el.style.position = "fixed";
    el.style.top = "0";
    el.style.left = "0";
    el.style.zIndex = "50";
    el.style.display = "block";
    el.style.backgroundColor = "#ffffff";
    el.style.color = "#111827";
    el.style.colorScheme = "light";

    await new Promise((resolve) => setTimeout(resolve, 150));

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
    flushSync(() => setIsGenerating(true));
    const blob = await generatePdfBlob();
    if (blob) {
      await exportBlobNatively(blob, `Statement_${person.name.replace(/\s+/g, "_")}.pdf`, false);
    }
    setIsGenerating(false);
    onClose();
  };

  const handleShare = async () => {
    flushSync(() => setIsGenerating(true));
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
                      className={`w-full py-3 rounded-full font-bold text-[14px] transition-colors h-full flex items-center justify-center capitalize ${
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
                  max={DateUtils.todayCalendarDate()}
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="w-full bg-background border border-border rounded-xl px-3 py-2.5 text-text-primary text-[15px] outline-none"
                />
              </div>
              <div>
                <label className="text-[12px] font-medium text-text-secondary mb-1.5 block">
                  End Date
                </label>
                <input
                  type="date"
                  max={DateUtils.todayCalendarDate()}
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="w-full bg-background border border-border rounded-xl px-3 py-2.5 text-text-primary text-[15px] outline-none"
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
              <span className="text-[13px] text-text-secondary">Total Repaid / Settled</span>
              <span className="text-[13px] font-bold text-[#3b82f6]">{formatCurrency(totalRepaid)}</span>
            </div>
            <div className="flex justify-between pt-2 border-t border-border/50">
              <span className="text-[14px] font-bold text-text-primary">Closing Balance</span>
              <span
                className={`text-[14px] font-bold ${
                  closingBalance > 0 ? "text-success" : closingBalance < 0 ? "text-danger" : "text-text-primary"
                }`}
              >
                {formatCurrency(Math.abs(closingBalance))}{" "}
                {closingBalance > 0 ? "(Owes You)" : closingBalance < 0 ? "(You Owe)" : ""}
              </span>
            </div>
          </div>
        </div>
      </SafeSheetLayout>

      {isGenerating && (
        <div className="fixed inset-0 z-[100] bg-background/80 backdrop-blur-sm flex flex-col items-center justify-center">
          <div className="w-10 h-10 border-4 border-primary border-t-transparent rounded-full animate-spin" />
          <p className="mt-4 font-bold text-text-primary">Generating PDF...</p>
        </div>
      )}

      <div
        ref={statementRef}
        id="print-statement-area"
        className="print-only hidden"
        style={{
          padding: "32px",
          width: "800px",
          boxSizing: "border-box",
          backgroundColor: "#ffffff",
          color: "#111827",
          fontFamily: "sans-serif",
        }}
      >
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "flex-start",
            marginBottom: "32px",
            borderBottom: "2px solid #e5e7eb",
            paddingBottom: "24px",
          }}
        >
          <div>
            <h1 style={{ fontSize: "30px", fontWeight: 900, color: "#111827", margin: 0 }}>FinLens</h1>
            <p style={{ color: "#6b7280", fontSize: "14px", margin: 0 }}>People Account Statement</p>
          </div>
          <div style={{ textAlign: "right" }}>
            <h2 style={{ fontSize: "20px", fontWeight: 700, margin: 0 }}>{person.name}</h2>
            {person.phone && <p style={{ fontSize: "14px", color: "#4b5563", margin: "4px 0 0 0" }}>{person.phone}</p>}
            {person.email && <p style={{ fontSize: "14px", color: "#4b5563", margin: "4px 0 0 0" }}>{person.email}</p>}
          </div>
        </div>

        <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "32px" }}>
          <div>
            <p style={{ fontSize: "12px", fontWeight: 700, color: "#9ca3af", textTransform: "uppercase", margin: "0 0 4px 0" }}>
              Period
            </p>
            <p style={{ fontSize: "14px", fontWeight: 600, margin: 0 }}>{getDateRangeLabel()}</p>
          </div>
          <div style={{ textAlign: "right" }}>
            <p style={{ fontSize: "12px", fontWeight: 700, color: "#9ca3af", textTransform: "uppercase", margin: "0 0 4px 0" }}>
              Generated On
            </p>
            <p style={{ fontSize: "12px", color: "#4b5563", margin: 0 }}>
              {DateUtils.formatDateOnly(DateUtils.todayCalendarDate())}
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
            {filteredEntries.map((row, idx) => (
              <tr key={`${row.id || "row"}-${idx}`} style={{ borderBottom: "1px solid #f3f4f6" }}>
                <td style={{ padding: "12px 8px", color: "#4b5563" }}>{DateUtils.formatDateOnly(row.date)}</td>
                <td style={{ padding: "12px 8px" }}>{row.description}</td>
                <td style={{ padding: "12px 8px", textAlign: "right", color: "#16a34a", fontWeight: 500 }}>
                  {row.debit > 0 ? formatCurrency(row.debit) : ""}
                </td>
                <td style={{ padding: "12px 8px", textAlign: "right", color: "#dc2626", fontWeight: 500 }}>
                  {row.credit > 0 ? formatCurrency(row.credit) : ""}
                </td>
                <td style={{ padding: "12px 8px", textAlign: "right", fontWeight: 700 }}>
                  {formatCurrency(row.runningBalance)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        {filteredEntries.length === 0 && (
          <div style={{ textAlign: "center", padding: "32px 0", color: "#6b7280", fontStyle: "italic" }}>
            No entries in this period.
          </div>
        )}
      </div>
    </>,
    document.body,
  );
}

