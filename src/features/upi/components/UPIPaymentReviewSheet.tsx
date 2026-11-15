import React, { useState } from "react";
import {
  X,
  ChevronLeft,
  Copy,
  Check,
  Lock,
  Tag,
  FileText,
  ShieldCheck,
  Store,
  ChevronRight,
  ArrowRight,
  Info,
} from "lucide-react";
import { motion } from "motion/react";
import { UPIQRData } from "../types/upi";
import { suggestCategory } from "../utils/categorySuggest";
import { CategorySelect } from "@/src/features/categories/components/CategorySelect";
import { useLiveQuery } from "dexie-react-hooks";
import { db } from "@/src/features/core/db/db";

interface UPIPaymentReviewSheetProps {
  qrData: UPIQRData;
  onCancel: () => void;
  onBack?: () => void;
  onConfirm: (reviewData: {
    amount: number;
    category: string;
    note: string;
    accountId?: string;
  }) => void;
}

export function UPIPaymentReviewSheet({
  qrData,
  onCancel,
  onBack,
  onConfirm,
}: UPIPaymentReviewSheetProps) {
  const categories = useLiveQuery(() => db.categories.toArray()) || [];
  const accounts = useLiveQuery(() => db.accounts.filter((a) => !a.isDeleted).toArray()) || [];

  // Default initial values
  const [amount, setAmount] = useState<string>(
    qrData.am ? qrData.am.toString() : ""
  );
  const [note, setNote] = useState<string>(qrData.tn || "");
  const [copiedVpa, setCopiedVpa] = useState<boolean>(false);
  const [selectedAccountId, setSelectedAccountId] = useState<string>("");

  // Suggested category
  const defaultCategory = suggestCategory({
    mc: qrData.mc,
    pn: qrData.pn,
    pa: qrData.pa,
    availableCategories: categories,
  });

  const [category, setCategory] = useState<string>(defaultCategory);

  const parsedAmount = parseFloat(amount);
  const isValidAmount = !isNaN(parsedAmount) && parsedAmount > 0;

  const handleCopyVpa = () => {
    navigator.clipboard?.writeText(qrData.pa);
    setCopiedVpa(true);
    setTimeout(() => setCopiedVpa(false), 2000);
  };

  const handleQuickAdd = (addVal: number) => {
    const current = parseFloat(amount) || 0;
    setAmount((current + addVal).toString());
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isValidAmount) return;

    onConfirm({
      amount: Math.round(parsedAmount * 100) / 100,
      category: category || "General",
      note: note.trim(),
      accountId: selectedAccountId || undefined,
    });
  };

  const displayName = qrData.pn || qrData.pa.split("@")[0].toUpperCase();

  return (
    <div className="fixed inset-0 z-[120] bg-black/70 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
      <motion.div
        initial={{ y: "100%", opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        exit={{ y: "100%", opacity: 0 }}
        transition={{ type: "spring", stiffness: 350, damping: 32 }}
        className="w-full max-w-lg bg-surface rounded-t-[32px] sm:rounded-[32px] max-h-[92vh] flex flex-col overflow-hidden shadow-2xl border border-border"
      >
        {/* Header with Top-Left Back Button */}
        <div className="shrink-0 px-5 pt-5 pb-4 border-b border-border/60 flex items-center justify-between bg-surface">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onBack || onCancel}
              className="w-10 h-10 rounded-full flex items-center justify-center hover:bg-surface-hover text-text-secondary hover:text-text-primary active:scale-95 transition-all -ml-1.5"
              aria-label="Back"
            >
              <ChevronLeft size={24} />
            </button>
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
                <Store size={18} />
              </div>
              <div>
                <h2 className="text-base sm:text-lg font-bold text-text-primary tracking-tight">Review UPI Payment</h2>
                <p className="text-xs text-text-secondary">Verify recipient details before paying</p>
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={onCancel}
            className="p-2 rounded-full hover:bg-border/60 text-text-secondary transition-colors"
            aria-label="Close"
          >
            <X size={20} />
          </button>
        </div>

        {/* Scrollable Form Content */}
        <div className="flex-1 min-h-0 overflow-y-auto no-scrollbar p-6 space-y-5">
          {/* Recipient Card */}
          <div className="p-4 rounded-2xl bg-background border border-border space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-wider text-text-secondary flex items-center gap-1.5">
                <ShieldCheck size={14} className="text-emerald-500" />
                Paying Recipient
              </span>
              {qrData.isDynamic && (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-cyan-500/10 text-cyan-500 border border-cyan-500/20">
                  <Lock size={10} /> Dynamic QR
                </span>
              )}
            </div>

            <div>
              <h3 className="text-base font-bold text-text-primary truncate">{displayName}</h3>
              <div className="flex items-center gap-2 mt-0.5">
                <span className="font-mono text-xs text-text-secondary truncate">{qrData.pa}</span>
                <button
                  type="button"
                  onClick={handleCopyVpa}
                  className="p-1 rounded-md text-text-secondary hover:text-text-primary active:scale-95"
                  title="Copy UPI ID"
                >
                  {copiedVpa ? <Check size={13} className="text-emerald-500" /> : <Copy size={13} />}
                </button>
              </div>
            </div>

            {qrData.mc && (
              <p className="text-[11px] text-text-secondary/80 pt-1 border-t border-border/40">
                Merchant Category Code: <span className="font-mono">{qrData.mc}</span>
              </p>
            )}
          </div>

          {/* Amount Section */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold uppercase tracking-wider text-text-secondary">
                Payment Amount (₹) <span className="text-red-500">*</span>
              </label>
              {qrData.isDynamic && (
                <span className="text-[11px] text-text-secondary flex items-center gap-1">
                  <Lock size={12} /> Fixed by merchant
                </span>
              )}
            </div>

            <div className="relative">
              <span className="absolute left-4 top-1/2 -translate-y-1/2 text-2xl font-bold text-text-secondary">
                ₹
              </span>
              <input
                type="number"
                step="any"
                min="1"
                disabled={qrData.isDynamic}
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="0.00"
                className={`w-full pl-10 pr-4 py-4 rounded-2xl bg-background border text-2xl font-bold tracking-tight focus:outline-none transition-colors ${
                  qrData.isDynamic
                    ? "bg-surface-hover/50 border-border text-text-primary cursor-not-allowed opacity-90"
                    : "border-border text-text-primary focus:border-primary"
                }`}
                autoFocus={!qrData.isDynamic}
              />
            </div>

            {/* Quick Amount Suggestion Chips (only for static QR) */}
            {!qrData.isDynamic && (
              <div className="flex flex-wrap gap-2 pt-1">
                {[50, 100, 200, 500, 1000].map((quickVal) => (
                  <button
                    key={quickVal}
                    type="button"
                    onClick={() => handleQuickAdd(quickVal)}
                    className="px-3 py-1 text-xs font-bold rounded-xl bg-background border border-border hover:border-primary/50 text-text-secondary hover:text-text-primary transition-all active:scale-95"
                  >
                    +₹{quickVal}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Category Selection */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold uppercase tracking-wider text-text-secondary flex items-center gap-1.5">
                <Tag size={14} /> Expense Category
              </label>
              <span className="text-[11px] font-semibold text-cyan-600 dark:text-cyan-400">
                Auto-Suggested
              </span>
            </div>

            <div className="p-3.5 rounded-2xl bg-background border border-border">
              <CategorySelect
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                type="expense"
                className="text-sm font-semibold"
              />
            </div>
          </div>

          {/* Account Selection (Optional) */}
          {accounts.length > 0 && (
            <div className="space-y-2">
              <label className="text-xs font-bold uppercase tracking-wider text-text-secondary">
                Deduct From Account (Optional)
              </label>
              <select
                value={selectedAccountId}
                onChange={(e) => setSelectedAccountId(e.target.value)}
                className="w-full px-4 py-3 rounded-2xl bg-background border border-border text-sm font-semibold text-text-primary focus:border-primary focus:outline-none"
              >
                <option value="">Default Cash Account</option>
                {accounts.map((acc) => (
                  <option key={acc.id} value={acc.id}>
                    {acc.name} ({acc.type.toUpperCase()}) — ₹{acc.balance?.toLocaleString() || "0"}
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Transaction Note */}
          <div className="space-y-2">
            <label className="text-xs font-bold uppercase tracking-wider text-text-secondary flex items-center gap-1.5">
              <FileText size={14} /> Note / Remark (Optional)
            </label>
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="e.g. Lunch, Grocery items, Coffee"
              className="w-full px-4 py-3 rounded-2xl bg-background border border-border text-sm text-text-primary placeholder:text-text-secondary/50 focus:border-primary focus:outline-none"
            />
          </div>

          {/* Security Transparency Notice */}
          <div className="p-3.5 rounded-2xl bg-surface border border-border/80 flex items-start gap-2.5">
            <Info size={16} className="text-primary shrink-0 mt-0.5" />
            <p className="text-[11px] text-text-secondary leading-relaxed">
              FinLens will never ask for your UPI PIN. Your payment is authorized securely inside your chosen banking or UPI app.
            </p>
          </div>
        </div>

        {/* Sticky Action Footer - Always visible and aligned properly above navigation bar */}
        <div className="shrink-0 p-4 px-6 border-t border-border/60 bg-surface pb-[calc(env(safe-area-inset-bottom,16px)+12px)] shadow-[0_-4px_16px_rgba(0,0,0,0.06)]">
          <button
            type="button"
            onClick={handleSubmit}
            disabled={!isValidAmount}
            className={`w-full py-4 px-6 rounded-2xl font-bold text-base flex items-center justify-center gap-2 shadow-lg transition-all ${
              isValidAmount
                ? "bg-gradient-to-r from-blue-600 via-cyan-500 to-emerald-500 text-white shadow-cyan-500/25 active:scale-[0.98] cursor-pointer"
                : "bg-border text-text-secondary opacity-60 cursor-not-allowed shadow-none"
            }`}
          >
            <span>Continue to Pay ₹{isValidAmount ? parsedAmount.toFixed(2) : "0.00"}</span>
            <ArrowRight size={18} />
          </button>
        </div>
      </motion.div>
    </div>
  );
}

