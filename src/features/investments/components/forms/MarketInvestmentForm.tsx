import React, { useState } from "react";
import { Camera } from "lucide-react";
import { SafeSheetLayout } from "@/src/features/core/components/SafeSheetLayout";
import { ChevronLeft } from "lucide-react";
import { Investment, InvestmentType, InvestmentCategory } from "@/src/features/core/types/types";
import { v4 as uuidv4 } from "uuid";
import { db } from "@/src/features/core/db/db";
import { TransactionEngine } from "@/src/features/timeline/utils/transactions";
import { DateUtils } from "@/src/features/core/utils/dateUtils";

interface MarketInvestmentFormProps {
  onClose: () => void;
  onBack?: () => void;
  category?: InvestmentCategory;
  editingInvestment?: Investment | null;
}

const TYPE_OPTIONS: { id: InvestmentType; label: string }[] = [
  { id: "stock", label: "Stock" },
  { id: "etf", label: "ETF" },
  { id: "mutual_fund", label: "Mutual Fund" },
  { id: "crypto", label: "Crypto" },
  { id: "other", label: "Other" },
];

export function MarketInvestmentForm({
  onClose,
  onBack,
  category = "Market Investments",
  editingInvestment,
}: MarketInvestmentFormProps) {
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

  const [symbol, setSymbol] = useState(editingInvestment?.symbol || "");
  const [type, setType] = useState<InvestmentType>(editingInvestment?.type || "stock");
  const [investedAmount, setInvestedAmount] = useState(
    editingInvestment?.investedAmount?.toString() || ""
  );
  const [units, setUnits] = useState(
    editingInvestment?.units?.toString() || ""
  );
  const [currentPrice, setCurrentPrice] = useState(
    editingInvestment?.currentPrice?.toString() || ""
  );
  const [currentValue, setCurrentValue] = useState(
    editingInvestment?.currentValue?.toString() || ""
  );
  const [notes, setNotes] = useState(editingInvestment?.notes || "");
  const [receiptUrl, setReceiptUrl] = useState(editingInvestment?.receiptUrl || "");

  const handleUnitsChange = (val: string) => {
    setUnits(val);
    const u = parseFloat(val);
    const p = parseFloat(currentPrice);
    if (!isNaN(u) && !isNaN(p) && u > 0 && p > 0) {
      setCurrentValue((u * p).toString());
    }
  };

  const handlePriceChange = (val: string) => {
    setCurrentPrice(val);
    const u = parseFloat(units);
    const p = parseFloat(val);
    if (!isNaN(u) && !isNaN(p) && u > 0 && p > 0) {
      setCurrentValue((u * p).toString());
    }
  };

  const handleSave = async () => {
    if (!name) return;

    const numInvested = parseFloat(investedAmount) || 0;
    const numUnits = parseFloat(units) || undefined;
    const numPrice = parseFloat(currentPrice) || undefined;
    let numVal = parseFloat(currentValue);
    if (isNaN(numVal)) {
      if (numUnits && numPrice) {
        numVal = numUnits * numPrice;
      } else {
        numVal = numInvested;
      }
    }

    const data = {
      name,
      symbol: symbol.trim().toUpperCase() || undefined,
      type,
      category,
      investedAmount: numInvested,
      units: numUnits,
      currentPrice: numPrice,
      currentValue: numVal,
      notes: notes.trim() || undefined,
      receiptUrl: receiptUrl || undefined,
      valuationType: "LIVE" as const,
      status: "active" as const,
      updatedAt: Date.now(),
    };

    const txAmount = numInvested || numVal || ((numUnits || 0) * (numPrice || 0)) || 0;

    if (editingInvestment) {
      await db.investments.update(editingInvestment.id, data);

      // Sync initial buy transaction if present
      const invTxs = await db.transactions
        .where("investmentId")
        .equals(editingInvestment.id)
        .toArray();

      const activeTxs = invTxs.filter((t) => !t.isDeleted);
      const initialTx = activeTxs.find((t) => t.type === "investment_buy" || t.type === "investment");

      if (initialTx) {
        await db.transactions.update(initialTx.id, {
          amount: txAmount,
          units: numUnits,
          note: `Initial investment in ${name}`,
        });
      } else if (activeTxs.length === 0 && txAmount > 0) {
        await TransactionEngine.add({
          amount: txAmount,
          type: "investment_buy",
          category: selectedCategory,
        categoryId: categories.find((c: any) => c.name === selectedCategory)?.id,
          investmentId: editingInvestment.id,
          units: numUnits,
          date: investmentDate,
          note: note,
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

      if (txAmount > 0) {
        await TransactionEngine.add({
          amount: txAmount,
          type: "investment_buy",
          category: selectedCategory,
        categoryId: categories.find((c: any) => c.name === selectedCategory)?.id,
          investmentId: newId,
          units: numUnits,
          date: investmentDate,
          note: note,
          note: `Initial investment in ${name}`,
        });
      }
    }

    onClose();
  };

  return (
    <SafeSheetLayout
      title={
        <div className="flex items-center space-x-2">
          {onBack && !editingInvestment && (
            <button
              onClick={onBack}
              className="p-1 -ml-2 text-text-secondary hover:text-text-primary rounded-lg hover:bg-surface"
            >
              <ChevronLeft size={20} />
            </button>
          )}
          <span>{editingInvestment ? "Edit Asset" : "Add Market Asset"}</span>
        </div>
      }
      onClose={onClose}
      footer={
        <button
          onClick={handleSave}
          disabled={!name || !investmentDate || !note}
          className="w-full py-4 bg-brand-gradient text-text-primary font-bold border-0 text-[17px] rounded-2xl shadow-sm hover:opacity-90 active:scale-95 transition-all disabled:opacity-50"
        >
          {editingInvestment ? "Update Asset" : "Save Asset"}
        </button>
      }
    >
      <div className="space-y-4">
        {/* Asset Type Selector */}
        <div>
          <label className="block text-[13px] font-bold text-text-secondary uppercase tracking-wider mb-2 ml-1">
            Asset Type
          </label>
          <div className="flex flex-wrap gap-2">
            {TYPE_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setType(opt.id)}
                className={`px-4 py-2.5 rounded-xl text-[14px] font-bold transition-all ${
                  type === opt.id
                    ? "bg-primary text-primary-foreground shadow-sm"
                    : "bg-surface border border-border text-text-secondary hover:text-text-primary"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {/* Asset Name */}
        <div>
          <label className="block text-[13px] font-bold text-text-secondary uppercase tracking-wider mb-2 ml-1">
            Asset Name *
          </label>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Apple Inc, Vanguard S&P 500"
            className="w-full bg-surface border border-border rounded-2xl px-4 py-3.5 text-[17px] text-text-primary placeholder:text-text-secondary/50 focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary transition-all"
          />
        </div>

        {/* Symbol / Ticker */}
        <div>
          <label className="block text-[13px] font-bold text-text-secondary uppercase tracking-wider mb-2 ml-1">
            Symbol / Ticker (Optional)
          </label>
          <input
            type="text"
            value={symbol}
            onChange={(e) => setSymbol(e.target.value)}
            placeholder="e.g. AAPL, VOO, BTC"
            className="w-full bg-surface border border-border rounded-2xl px-4 py-3.5 text-[17px] text-text-primary placeholder:text-text-secondary/50 focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary transition-all uppercase"
          />
        </div>

        {/* Invested Amount & Quantity */}
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-[13px] font-bold text-text-secondary uppercase tracking-wider mb-2 ml-1">
              Invested Amount
            </label>
            <input
              type="number"
              value={investedAmount}
              onChange={(e) => setInvestedAmount(e.target.value)}
              placeholder="0.00"
              className="w-full bg-surface border border-border rounded-2xl px-4 py-3.5 text-[17px] text-text-primary placeholder:text-text-secondary/50 focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary transition-all"
            />
          </div>
          <div>
            <label className="block text-[13px] font-bold text-text-secondary uppercase tracking-wider mb-2 ml-1">
              Quantity / Units
            </label>
            <input
              type="number"
              value={units}
              onChange={(e) => handleUnitsChange(e.target.value)}
              placeholder="e.g. 10"
              className="w-full bg-surface border border-border rounded-2xl px-4 py-3.5 text-[17px] text-text-primary placeholder:text-text-secondary/50 focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary transition-all"
            />
          </div>
        </div>

        {/* Current Price & Current Value */}
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-[13px] font-bold text-text-secondary uppercase tracking-wider mb-2 ml-1">
              Current Unit Price
            </label>
            <input
              type="number"
              value={currentPrice}
              onChange={(e) => handlePriceChange(e.target.value)}
              placeholder="0.00"
              className="w-full bg-surface border border-border rounded-2xl px-4 py-3.5 text-[17px] text-text-primary placeholder:text-text-secondary/50 focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary transition-all"
            />
          </div>
          <div>
            <label className="block text-[13px] font-bold text-text-secondary uppercase tracking-wider mb-2 ml-1">
              Est. Current Value
            </label>
            <input
              type="number"
              value={currentValue}
              onChange={(e) => setCurrentValue(e.target.value)}
              placeholder="0.00"
              className="w-full bg-surface border border-border rounded-2xl px-4 py-3.5 text-[17px] text-text-primary placeholder:text-text-secondary/50 focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary transition-all"
            />
          </div>
        </div>

        {/* Attachment */}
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
                {/* Notes */}
        <div>
          <label className="block text-[13px] font-bold text-text-secondary uppercase tracking-wider mb-2 ml-1">
            Transaction Label / Notes (Optional)
          </label>
          <textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Add any additional details or purchase notes..."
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
