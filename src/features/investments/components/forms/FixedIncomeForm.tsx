import React, { useState } from "react";
import { Camera } from "lucide-react";
import { SafeSheetLayout } from "@/src/features/core/components/SafeSheetLayout";
import { ChevronLeft } from "lucide-react";
import { Investment } from "@/src/features/core/types/types";
import { v4 as uuidv4 } from "uuid";
import { db } from "@/src/features/core/db/db";
import { TransactionEngine } from "@/src/features/timeline/utils/transactions";
import { DateUtils } from "@/src/features/core/utils/dateUtils";

interface FixedIncomeFormProps {
  onClose: () => void;
  onBack: () => void;
  editingInvestment?: Investment | null;
}

export function FixedIncomeForm({ onClose, onBack, editingInvestment }: FixedIncomeFormProps) {
  const [name, setName] = useState(editingInvestment?.name || "");
  const [investmentDate, setInvestmentDate] = useState(() => DateUtils.todayCalendarDate());
  const [note, setNote] = useState("");

  const [selectedCategory, setSelectedCategory] = useState("");
  const { useLiveQuery } = require("dexie-react-hooks");
  const categories: any[] = useLiveQuery(() => db.categories.toArray()) || [];
  const sortedCategories = React.useMemo(
    () => [...categories]
      .filter(c => !c.isArchived && (c.type === 'both' || c.type === 'expense'))
      .sort((a, b) => a.name.localeCompare(b.name)),
    [categories]
  );

  const [subtype, setSubtype] = useState(editingInvestment?.subtype || "Fixed Deposit");
  const [investedAmount, setInvestedAmount] = useState(editingInvestment?.investedAmount?.toString() || "");
  const [currentValue, setCurrentValue] = useState(editingInvestment?.currentValue?.toString() || "");
  const [interestRate, setInterestRate] = useState(editingInvestment?.typeSpecificData?.interestRate?.toString() || "");
  const [maturityDate, setMaturityDate] = useState(editingInvestment?.typeSpecificData?.maturityDate || "");
  const [notes, setNotes] = useState(editingInvestment?.notes || "");
  const [receiptUrl, setReceiptUrl] = useState(editingInvestment?.receiptUrl || "");

  const handleSave = async () => {
    if (!name || !investedAmount || (!editingInvestment && !selectedCategory)) return;
    
    const numInvested = Number(investedAmount);
    const data = {
      name,
      category: "Fixed Income" as const,
      subtype,
      type: "fixed_deposit" as any, // Legacy
      investedAmount: numInvested,
      currentValue: currentValue ? Number(currentValue) : numInvested,
      notes: notes.trim() || undefined,
      receiptUrl: receiptUrl || undefined,
      valuationType: "MANUAL" as const,
      status: "active" as const,
      typeSpecificData: {
        interestRate: interestRate ? Number(interestRate) : undefined,
        maturityDate: maturityDate || undefined,
      },
      updatedAt: Date.now()
    };

    if (editingInvestment) {
      await db.investments.update(editingInvestment.id, data);

      const invTxs = await db.transactions
        .where("investmentId")
        .equals(editingInvestment.id)
        .toArray();
      const activeTxs = invTxs.filter((t) => !t.isDeleted);
      const initialTx = activeTxs.find((t) => t.type === "investment_buy" || t.type === "investment");

      if (initialTx) {
        await db.transactions.update(initialTx.id, {
          amount: numInvested,
          note: `Initial investment in ${name}`,
        });
      }
    } else {
      const newId = uuidv4();
      await db.investments.add({
        id: newId,
        ...data,
        createdAt: Date.now(),
      });
      await TransactionEngine.add({
        amount: numInvested,
        type: "investment_buy",
        category: selectedCategory,
        categoryId: categories.find((c: any) => c.name === selectedCategory)?.id,
        investmentId: newId,
        date: investmentDate,
          note: note,
        note: `Initial investment in ${name}`,
      });
    }
    onClose();
  };

  return (
    <SafeSheetLayout
      title={
        <div className="flex items-center space-x-2">
          {!editingInvestment && (
            <button onClick={onBack} className="p-1 -ml-2 text-text-secondary hover:text-text-primary rounded-lg hover:bg-surface">
              <ChevronLeft size={20} />
            </button>
          )}
          <span>{editingInvestment ? "Edit Fixed Income" : "Add Fixed Income"}</span>
        </div>
      }
      onClose={onClose}
      footer={
        <button
          onClick={handleSave}
          disabled={!name || !investedAmount || (!editingInvestment && !selectedCategory) || !investmentDate || !note}
          className="w-full py-4 bg-brand-gradient text-text-primary font-bold border-0 text-[17px] rounded-2xl shadow-sm hover:opacity-90 active:scale-95 transition-all disabled:opacity-50"
        >
          Save Asset
        </button>
      }
    >
      <div className="space-y-4">
        <div>
          <label className="block text-[13px] font-bold text-text-secondary uppercase tracking-wider mb-2 ml-1">Subtype</label>
          <select
            value={subtype}
            onChange={(e) => setSubtype(e.target.value)}
            className="w-full bg-surface border border-border rounded-2xl px-4 py-3.5 text-[17px] text-text-primary focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary transition-all"
          >
            <option value="Fixed Deposit">Fixed Deposit (FD)</option>
            <option value="Recurring Deposit">Recurring Deposit (RD)</option>
            <option value="Government Bonds">Government Bonds</option>
            <option value="Corporate Bonds">Corporate Bonds</option>
          </select>
        </div>


        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-[13px] font-bold text-text-secondary uppercase tracking-wider mb-2 ml-1">Investment Date (Required) *</label>
            <input
              type="date"
              value={investmentDate}
              onChange={(e) => setInvestmentDate(e.target.value)}
              className="w-full bg-surface border border-border rounded-2xl px-4 py-3.5 text-[17px] text-text-primary focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary transition-all"
            />
          </div>
          <div>
            <label className="block text-[13px] font-bold text-text-secondary uppercase tracking-wider mb-2 ml-1">Transaction Label / Notes (Required) *</label>
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Description"
              className="w-full bg-surface border border-border rounded-2xl px-4 py-3.5 text-[17px] text-text-primary placeholder:text-text-secondary/50 focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary transition-all"
            />
          </div>
        </div>

        <div>
          <label className="block text-[13px] font-bold text-text-secondary uppercase tracking-wider mb-2 ml-1">Asset Name</label>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. SBI 5-Year FD"
            className="w-full bg-surface border border-border rounded-2xl px-4 py-3.5 text-[17px] text-text-primary placeholder:text-text-secondary/50 focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary transition-all"
          />
        </div>
        
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-[13px] font-bold text-text-secondary uppercase tracking-wider mb-2 ml-1">Principal</label>
            <input
              type="number"
              value={investedAmount}
              onChange={(e) => setInvestedAmount(e.target.value)}
              placeholder="0.00"
              className="w-full bg-surface border border-border rounded-2xl px-4 py-3.5 text-[17px] text-text-primary placeholder:text-text-secondary/50 focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary transition-all"
            />
          </div>
          <div>
            <label className="block text-[13px] font-bold text-text-secondary uppercase tracking-wider mb-2 ml-1">Current Value</label>
            <input
              type="number"
              value={currentValue}
              onChange={(e) => setCurrentValue(e.target.value)}
              placeholder="0.00"
              className="w-full bg-surface border border-border rounded-2xl px-4 py-3.5 text-[17px] text-text-primary placeholder:text-text-secondary/50 focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary transition-all"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-[13px] font-bold text-text-secondary uppercase tracking-wider mb-2 ml-1">Interest Rate %</label>
            <input
              type="number"
              value={interestRate}
              onChange={(e) => setInterestRate(e.target.value)}
              placeholder="e.g. 7.5"
              className="w-full bg-surface border border-border rounded-2xl px-4 py-3.5 text-[17px] text-text-primary placeholder:text-text-secondary/50 focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary transition-all"
            />
          </div>
          <div>
            <label className="block text-[13px] font-bold text-text-secondary uppercase tracking-wider mb-2 ml-1">Maturity Date</label>
            <input
              type="date"
              value={maturityDate}
              onChange={(e) => setMaturityDate(e.target.value)}
              className="w-full bg-surface border border-border rounded-2xl px-4 py-3.5 text-[17px] text-text-primary focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary transition-all"
            />
          </div>
        </div>

        <div>
          <label className="block text-[13px] font-bold text-text-secondary uppercase tracking-wider mb-2 ml-1">
            Attachment
          </label>
          <label className="flex flex-col items-center justify-center w-full h-32 border-2 border-dashed border-border rounded-xl cursor-pointer hover:bg-background transition-colors overflow-hidden relative">
            <input
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) {
                  const reader = new FileReader();
                  reader.onloadend = () => setReceiptUrl(reader.result as string);
                  reader.readAsDataURL(file);
                }
              }}
            />
            {receiptUrl ? (
              <img src={receiptUrl} alt="Receipt" className="max-h-full object-contain" />
            ) : (
              <>
                <Camera size={24} className="mb-2 text-text-secondary" />
                <span className="text-[14px] font-semibold text-text-secondary">Attach Receipt</span>
              </>
            )}
          </label>
        </div>

        <div>
          <label className="block text-[13px] font-bold text-text-secondary uppercase tracking-wider mb-2 ml-1">Transaction Label / Notes (Optional)</label>
          <textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Add any additional details..."
            rows={2}
            className="w-full bg-surface border border-border rounded-2xl px-4 py-3.5 text-[15px] text-text-primary placeholder:text-text-secondary/50 focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary transition-all resize-none"
          />
        </div>
      
        {!editingInvestment && (
          <div className="mb-4">
            <label className="text-[13px] font-semibold text-text-secondary uppercase tracking-widest mb-1.5 block ml-1">
              Category <span className="text-red-500">*</span>
            </label>
            <select
              required
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
              className="w-full min-w-0 appearance-none px-4 py-3 bg-background border border-border rounded-xl text-[15px]"
            >
              <option value="" disabled>Select Category</option>
              {sortedCategories.map((c: any) => (
                <option key={c.id} value={c.name}>{c.name}</option>
              ))}
            </select>
          </div>
        )}
      
        {!editingInvestment && (
          <div className="mb-4">
            <label className="text-[13px] font-semibold text-text-secondary uppercase tracking-widest mb-1.5 block ml-1">
              Category <span className="text-red-500">*</span>
            </label>
            <select
              required
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
              className="w-full min-w-0 appearance-none px-4 py-3 bg-background border border-border rounded-xl text-[15px]"
            >
              <option value="" disabled>Select Category</option>
              {sortedCategories.map((c: any) => (
                <option key={c.id} value={c.name}>{c.name}</option>
              ))}
            </select>
          </div>
        )}
      </div>
    </SafeSheetLayout>
  );
}
