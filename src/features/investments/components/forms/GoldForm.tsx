import React, { useState } from "react";
import { Camera } from "lucide-react";
import { SafeSheetLayout } from "@/src/features/core/components/SafeSheetLayout";
import { ChevronLeft } from "lucide-react";
import { Investment } from "@/src/features/core/types/types";
import { v4 as uuidv4 } from "uuid";
import { db } from "@/src/features/core/db/db";
import { TransactionEngine } from "@/src/features/timeline/utils/transactions";
import { ReceiptSourcePicker } from "@/src/features/core/components/ReceiptSourcePicker";
import { FieldLabel } from "@/src/features/core/components/FieldLabel";
import { DateUtils } from "@/src/features/core/utils/dateUtils";
import { getLocalTodayDate } from "@/src/features/core/utils/date-policy";
import { useLiveQuery } from "dexie-react-hooks";
import { useToast } from "@/src/features/core/context/ToastContext";
interface GoldFormProps {
  onClose: () => void;
  onBack: () => void;
  editingInvestment?: Investment | null;
}

export function GoldForm({ onClose, onBack, editingInvestment }: GoldFormProps) {
  const [name, setName] = useState(editingInvestment?.name || "");
  const [investmentDate, setInvestmentDate] = useState(() => DateUtils.todayCalendarDate());
  const [note, setNote] = useState("");
  const { toast } = useToast();

  const [selectedCategory, setSelectedCategory] = useState("");

  const categories: any[] = useLiveQuery(() => db.categories.toArray()) || [];
  const sortedCategories = React.useMemo(
    () => [...categories]
      .filter(c => !c.isArchived && (c.type === 'both' || c.type === 'expense'))
      .sort((a, b) => a.name.localeCompare(b.name)),
    [categories]
  );

  const [subtype, setSubtype] = useState(editingInvestment?.subtype || "Physical Gold");
  const [investedAmount, setInvestedAmount] = useState(editingInvestment?.investedAmount?.toString() || "");
  const [currentValue, setCurrentValue] = useState(editingInvestment?.currentValue?.toString() || "");
  const [weight, setWeight] = useState(editingInvestment?.typeSpecificData?.weight?.toString() || "");
  const [purity, setPurity] = useState(editingInvestment?.typeSpecificData?.purity || "24K");
  const [notes, setNotes] = useState(editingInvestment?.notes || "");
  const [receiptUrl, setReceiptUrl] = useState(editingInvestment?.receiptUrl || "");
  const [showReceiptPicker, setShowReceiptPicker] = useState(false);

  const handleSave = async () => {
    if (!name || !investedAmount || (!editingInvestment && !selectedCategory)) return;
    
    const numInvested = Number(investedAmount);
    const numWeight = weight ? Number(weight) : undefined;
    const data = {
      name,
      category: "Precious Metals" as const,
      subtype,
      type: "gold" as any, // Legacy
      investedAmount: numInvested,
      currentValue: currentValue ? Number(currentValue) : numInvested,
      units: numWeight,
      notes: notes.trim() || undefined,
      receiptUrl: receiptUrl || undefined,
      valuationType: "MANUAL" as const,
      status: "active" as const,
      typeSpecificData: {
        weight: numWeight,
        purity,
      },
      updatedAt: Date.now()
    };

    const txAmount = numInvested || Number(currentValue) || 0;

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
          amount: txAmount,
          units: numWeight,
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
        amount: txAmount,
        units: numWeight,
        type: "investment_buy",
        category: selectedCategory,
        categoryId: categories.find((c: any) => c.name === selectedCategory)?.id,
        investmentId: newId,
        date: investmentDate,
        note: note || `Initial investment in ${name}`,
      });
    }
    toast(editingInvestment ? "Precious Metal updated" : "Precious Metal added", "success");
    onClose();
  };

  return (
    <SafeSheetLayout
      title={
        <div className="flex items-center space-x-2">
          {!editingInvestment && (
            <button onClick={onBack} className="p-1 -ml-2 text-white/80 hover:text-white rounded-lg hover:bg-white/10">
              <ChevronLeft size={20} />
            </button>
          )}
          <span>{editingInvestment ? "Edit Precious Metal" : "Add Precious Metal"}</span>
        </div>
      }
      onClose={onClose}
      footer={
        <button
          onClick={handleSave}
          disabled={!name || !investedAmount || (!editingInvestment && !selectedCategory) || !investmentDate || !note}
          className="w-full py-4 bg-brand-gradient text-black font-bold border-0 text-[17px] rounded-2xl shadow-sm hover:opacity-90 active:scale-95 transition-all disabled:opacity-50"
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
            <option value="Physical Gold">Physical Gold (Jewellery, Coins)</option>
            <option value="Digital Gold">Digital Gold</option>
            <option value="SGB">Sovereign Gold Bond (SGB)</option>
            <option value="Silver">Silver</option>
          </select>
        </div>


        <div className="grid grid-cols-2 gap-3">
          <div>
            <FieldLabel required>Investment Date</FieldLabel>
            <input
              type="date"
              max={getLocalTodayDate()}
              value={investmentDate}
              onChange={(e) => setInvestmentDate(e.target.value)}
              className="w-full bg-surface border border-border rounded-2xl px-4 py-3.5 text-[17px] text-text-primary focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary transition-all"
            />
          </div>
          <div>
            <FieldLabel required>Transaction Label / Notes</FieldLabel>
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
            placeholder="e.g. Gold Coins, Digital Gold"
            className="w-full bg-surface border border-border rounded-2xl px-4 py-3.5 text-[17px] text-text-primary placeholder:text-text-secondary/50 focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary transition-all"
          />
        </div>
        
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-[13px] font-bold text-text-secondary uppercase tracking-wider mb-2 ml-1">Total Cost</label>
            <input
              type="number"
              value={investedAmount}
              onChange={(e) => setInvestedAmount(e.target.value)}
              placeholder="0.00"
              className="w-full bg-surface border border-border rounded-2xl px-4 py-3.5 text-[17px] text-text-primary placeholder:text-text-secondary/50 focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary transition-all"
            />
          </div>
          <div>
            <label className="block text-[13px] font-bold text-text-secondary uppercase tracking-wider mb-2 ml-1">Est. Current Value</label>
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
            <label className="block text-[13px] font-bold text-text-secondary uppercase tracking-wider mb-2 ml-1">Weight (grams)</label>
            <input
              type="number"
              value={weight}
              onChange={(e) => setWeight(e.target.value)}
              placeholder="e.g. 50"
              className="w-full bg-surface border border-border rounded-2xl px-4 py-3.5 text-[17px] text-text-primary placeholder:text-text-secondary/50 focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary transition-all"
            />
          </div>
          <div>
            <label className="block text-[13px] font-bold text-text-secondary uppercase tracking-wider mb-2 ml-1">Purity</label>
            <select
              value={purity}
              onChange={(e) => setPurity(e.target.value)}
              className="w-full bg-surface border border-border rounded-2xl px-4 py-3.5 text-[17px] text-text-primary focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary transition-all"
            >
              <option value="24K">24K (99.9%)</option>
              <option value="22K">22K (91.6%)</option>
              <option value="18K">18K (75.0%)</option>
            </select>
          </div>
        </div>

        <div>
          <label className="block text-[13px] font-bold text-text-secondary uppercase tracking-wider mb-2 ml-1">
            Attachment
          </label>
          <button
            type="button"
            onClick={() => setShowReceiptPicker(true)}
            className="flex flex-col items-center justify-center w-full h-32 border-2 border-dashed border-border rounded-xl cursor-pointer hover:bg-background transition-colors overflow-hidden relative"
          >
            {receiptUrl ? (
              <img src={receiptUrl} alt="Receipt" className="max-h-full object-contain" />
            ) : (
              <>
                <Camera size={24} className="mb-2 text-text-secondary" />
                <span className="text-[14px] font-semibold text-text-secondary">Attach Receipt</span>
              </>
            )}
          </button>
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
            <FieldLabel className="text-[13px] font-semibold text-text-secondary uppercase tracking-widest mb-1.5 block ml-1" required>
              Category
            </FieldLabel>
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
            <FieldLabel className="text-[13px] font-semibold text-text-secondary uppercase tracking-widest mb-1.5 block ml-1" required>
              Category
            </FieldLabel>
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

      {showReceiptPicker && (
        <ReceiptSourcePicker
          onClose={() => setShowReceiptPicker(false)}
          onFileSelected={(file) => {
            const reader = new FileReader();
            reader.onloadend = () => {
              setReceiptUrl(reader.result as string);
              setShowReceiptPicker(false);
            };
            reader.readAsDataURL(file);
          }}
        />
      )}
    </SafeSheetLayout>
  );
}
