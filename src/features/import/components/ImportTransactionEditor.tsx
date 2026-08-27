import React, { useState } from "react";
import { ImportTransactionCandidate } from "../types";
import { SafeSheetLayout } from "@/src/features/core/components/SafeSheetLayout";
import { formatCurrency } from "@/src/features/core/utils/utils";
import { DateUtils } from "@/src/features/core/utils/dateUtils";
import { Check, AlertCircle } from "lucide-react";

interface ImportTransactionEditorProps {
  candidate: ImportTransactionCandidate;
  onSave: (updatedCandidate: ImportTransactionCandidate) => void;
  onCancel: () => void;
}

export function ImportTransactionEditor({ candidate, onSave, onCancel }: ImportTransactionEditorProps) {
  const [name, setName] = useState(candidate.name);
  const [amount, setAmount] = useState(candidate.amount ? candidate.amount.toString() : "");
  const [type, setType] = useState<"expense" | "income">(candidate.type === "income" ? "income" : "expense");
  const [date, setDate] = useState(candidate.date || DateUtils.todayCalendarDate());

  const handleSave = () => {
    const updated = { ...candidate };
    updated.name = name;
    updated.amount = parseFloat(amount) || 0;
    updated.type = type;
    updated.date = date;
    
    // Clear missing/review flags if we fixed them
    if (updated.name.trim().length > 0) {
      updated.fieldStatus.name.isMissing = false;
      updated.fieldStatus.name.needsReview = false;
    }
    if (updated.amount > 0) {
      updated.fieldStatus.amount.isMissing = false;
      updated.fieldStatus.amount.needsReview = false;
    }
    if (updated.date) {
      updated.fieldStatus.date.isMissing = false;
      updated.fieldStatus.date.needsReview = false;
    }
    updated.fieldStatus.type.isMissing = false;
    updated.fieldStatus.type.needsReview = false;
    
    // Update overall status
    if (!updated.fieldStatus.name.isMissing && !updated.fieldStatus.amount.isMissing && !updated.fieldStatus.date.isMissing && !updated.fieldStatus.type.isMissing) {
      if (updated.status === "needs-review" || updated.status === "invalid") {
        updated.status = "ready";
      }
    }

    onSave(updated);
  };

  const today = DateUtils.todayCalendarDate();

  return (
    <SafeSheetLayout title="Edit Transaction" onClose={onCancel} isDragEnabled={false}>
      <div className="flex flex-col gap-5 px-1 pb-6 pt-2 h-[80vh] overflow-y-auto">
        <div className="flex bg-secondary p-1 rounded-[16px]">
          <button 
            onClick={() => setType("expense")}
            className={`flex-1 py-2.5 rounded-[12px] text-[15px] font-bold transition-all ${type === "expense" ? "bg-white text-danger shadow-sm" : "text-text-secondary"}`}
          >
            Expense
          </button>
          <button 
            onClick={() => setType("income")}
            className={`flex-1 py-2.5 rounded-[12px] text-[15px] font-bold transition-all ${type === "income" ? "bg-white text-success shadow-sm" : "text-text-secondary"}`}
          >
            Income
          </button>
        </div>

        <div>
          <label className="block text-[13px] font-bold text-text-secondary uppercase tracking-wider mb-2 flex items-center justify-between">
            Amount
            {(candidate.fieldStatus.amount.confidence ?? 1) < 0.8 && (
              <span className="text-orange-500 text-[11px] flex items-center gap-1"><AlertCircle size={12}/> Double check</span>
            )}
          </label>
          <div className="relative">
            <span className="absolute left-4 top-1/2 -translate-y-1/2 text-2xl font-bold text-text-primary">₹</span>
            <input 
              type="number" 
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className={`w-full bg-card-bg border rounded-2xl py-4 pl-10 pr-4 text-2xl font-bold text-text-primary outline-none transition-colors ${candidate.fieldStatus.amount.isMissing || (candidate.fieldStatus.amount.confidence ?? 1) < 0.8 ? 'border-orange-500/50 focus:border-orange-500' : 'border-border-color focus:border-primary'}`}
              placeholder="0.00"
            />
          </div>
        </div>

        <div>
          <label className="block text-[13px] font-bold text-text-secondary uppercase tracking-wider mb-2 flex items-center justify-between">
            Name / Merchant
            {(candidate.fieldStatus.name.confidence ?? 1) < 0.8 && (
              <span className="text-orange-500 text-[11px] flex items-center gap-1"><AlertCircle size={12}/> Double check</span>
            )}
          </label>
          <input 
            type="text" 
            value={name}
            onChange={(e) => setName(e.target.value)}
            className={`w-full bg-card-bg border rounded-2xl py-3.5 px-4 text-[16px] font-semibold text-text-primary outline-none transition-colors ${candidate.fieldStatus.name.isMissing || (candidate.fieldStatus.name.confidence ?? 1) < 0.8 ? 'border-orange-500/50 focus:border-orange-500' : 'border-border-color focus:border-primary'}`}
            placeholder="Name"
          />
        </div>

        <div>
          <label className="block text-[13px] font-bold text-text-secondary uppercase tracking-wider mb-2 flex items-center justify-between">
            Date
            {(candidate.fieldStatus.date.confidence ?? 1) < 0.8 && (
              <span className="text-orange-500 text-[11px] flex items-center gap-1"><AlertCircle size={12}/> Double check</span>
            )}
          </label>
          <input 
            type="date" 
            value={date}
            max={today}
            onChange={(e) => setDate(e.target.value)}
            className={`w-full bg-card-bg border rounded-2xl py-3.5 px-4 text-[16px] font-semibold text-text-primary outline-none transition-colors ${candidate.fieldStatus.date.isMissing || (candidate.fieldStatus.date.confidence ?? 1) < 0.8 ? 'border-orange-500/50 focus:border-orange-500' : 'border-border-color focus:border-primary'}`}
          />
        </div>
      </div>
      
      <div className="absolute bottom-0 left-0 right-0 p-4 bg-background border-t border-border-color">
        <button 
          onClick={handleSave}
          disabled={!name || !amount || parseFloat(amount) <= 0 || !date}
          className="w-full py-4 bg-primary text-white rounded-2xl font-semibold text-[16px] shadow-sm disabled:opacity-50 disabled:active:scale-100 active:scale-[0.98] transition-all flex justify-center items-center gap-2"
        >
          <Check size={20} />
          <span>Save Changes</span>
        </button>
      </div>
    </SafeSheetLayout>
  );
}
