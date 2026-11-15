import { v4 as uuidv4 } from "uuid";
import React, { useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { db } from "@/src/features/core/db/db";
import { Investment, Transaction } from "@/src/features/core/types/types";
import {
  ChevronLeft,
  Plus,
  TrendingUp,
  CheckCircle2,
  X,
  Activity,
  IndianRupee,
  ArrowUpRight,
  ArrowDownRight,
  Edit2,
  Edit3,
  Trash2,
  Coins,
  Home,
  Percent,
  Briefcase,
  LayoutList,
} from "lucide-react";
import { useNavigate } from "react-router-dom";
import { formatCurrency } from "@/src/features/core/utils/utils";
import { AppLayout } from "@/src/features/core/components/AppLayout";
import { TransactionEngine } from "@/src/features/timeline/utils/transactions";
import { FieldLabel } from "@/src/features/core/components/FieldLabel";
import { TransactionDisplayIcon } from "@/src/features/timeline/components/TransactionDisplayIcon";
import { InvestmentEngine } from "@/src/features/investments/utils/investments";
import { SegmentedControl } from "@/src/features/core/components/SegmentedControl";
import { ReceiptViewer } from "@/src/features/core/components/ReceiptViewer";
import { SafeSheetLayout } from "@/src/features/core/components/SafeSheetLayout";
import { AddInvestmentFlow } from "@/src/features/investments/components/forms/AddInvestmentFlow";
import { TransactionDetailSheet } from "@/src/features/timeline/components/TransactionDetailSheet";
const INVESTMENT_TYPES: Record<string, { label: string; icon: any }> = {
  gold: { label: "Gold", icon: Coins },
  stock: { label: "Stocks", icon: TrendingUp },
  etf: { label: "ETFs", icon: Activity },
  mutual_fund: { label: "Mutual Funds", icon: IndianRupee },
  crypto: { label: "Crypto", icon: Coins },
  fixed_deposit: { label: "Fixed Deposits", icon: Percent },
  real_estate: { label: "Real Estate", icon: Home },
  other: { label: "Other", icon: Briefcase },
};

const CATEGORY_ICONS: Record<string, any> = {
  "Precious Metals": Coins,
  "Real Estate": Home,
  "Fixed Income": Percent,
  "Market Investments": TrendingUp,
  "Retirement": Briefcase,
};

export function Investments() {
  const navigate = useNavigate();
  const investments =
    useLiveQuery(() => db.investments.filter((i) => !i.isDeleted).toArray()) ||
    [];
  const transactions =
    useLiveQuery(() =>
      db.transactions
        .where("type")
        .anyOf(["investment", "investment_buy", "investment_sell"])
        .toArray(),
    ) || [];
  const [isAddingInvestment, setIsAddingInvestment] = useState(false);
  const [selectedTx, setSelectedTx] = useState<Transaction | null>(null);
  const [newName, setNewName] = useState("");
  const [newSymbol, setNewSymbol] = useState("");
  const [newType, setNewType] = useState<string>("stock");
  const [selectedInvestment, setSelectedInvestment] =
    useState<Investment | null>(null);
  const activeSelectedInvestment = selectedInvestment
    ? investments.find((i) => i.id === selectedInvestment.id) || selectedInvestment
    : null;
  const [isAddingTx, setIsAddingTx] = useState(false);
  const [txType, setTxType] = useState<"investment_buy" | "investment_sell">(
    "investment_buy",
  );
  const [txAmount, setTxAmount] = useState("");
  const [txUnits, setTxUnits] = useState("");
  const [txPrice, setTxPrice] = useState("");
  const [selectedTxCategory, setSelectedTxCategory] = useState("");
  const [isUpdatingPrice, setIsUpdatingPrice] = useState(false);
  const [newCurrentPrice, setNewCurrentPrice] = useState("");
  
  const categories = useLiveQuery(() => db.categories.toArray()) || [];
  const sortedCategories = React.useMemo(
    () => [...categories]
      .filter(c => !c.isArchived && (c.type === 'both' || c.type === (txType === 'investment_sell' ? 'income' : 'expense')))
      .sort((a, b) => a.name.localeCompare(b.name)),
    [categories, txType]
  );
  
  const [editingInvestment, setEditingInvestment] = useState<Investment | null>(null);
  const [showConfirmDelete, setShowConfirmDelete] = useState(false);
  
  // New States for Groups
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  
  // Phase 4 Add Workflow state
  const [addFlowCategory, setAddFlowCategory] = useState<string | null>(null);
  const [addFlowSubtype, setAddFlowSubtype] = useState<string | null>(null);
  const handleOpenEdit = (inv: Investment) => {
    setEditingInvestment(inv);
    setNewName(inv.name);
    setNewSymbol(inv.symbol || "");
    setNewType(inv.type);
    setIsAddingInvestment(true);
  };

  const handleAddInvestment = async () => {
    if (!newName) return;

    if (editingInvestment) {
      await db.investments.update(editingInvestment.id, {
        name: newName,
        symbol: newSymbol || undefined,
        type: newType as any,
        updatedAt: Date.now()
      });
      setIsAddingInvestment(false);
      setEditingInvestment(null);
      setNewName("");
      setNewSymbol("");
      setNewType("stock");
      
      if (selectedInvestment?.id === editingInvestment.id) {
        setSelectedInvestment({
          ...selectedInvestment,
          name: newName,
          symbol: newSymbol || undefined,
          type: newType as any
        });
      }
      return;
    }

    const inv: Investment = {
      id: uuidv4(),
      name: newName,
      symbol: newSymbol || undefined,
      type: newType as any,
      status: "active",
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
    await db.investments.add(inv);
    setIsAddingInvestment(false);
    setNewName("");
    setNewSymbol("");
    setNewType("stock");
  };
  const handleAddTx = async () => {
    if (!selectedInvestment || !txAmount || !selectedTxCategory) return;
    await TransactionEngine.add({
      amount: Number(txAmount),
      type: txType,
      category: selectedTxCategory,
      categoryId: categories.find((c) => c.name === selectedTxCategory)?.id,
      investmentId: selectedInvestment.id,
      units: txUnits ? Number(txUnits) : undefined,
      date: new Date().toISOString(),
      note: `${txType === "investment_buy" ? "Bought" : "Sold"} ${selectedInvestment.name}`,
    });
    const isMarketInvestment = !selectedInvestment.category || selectedInvestment.category === "Market Investments" || ["stock", "etf", "mutual_fund", "crypto"].includes(selectedInvestment.type);

    /* Also update current price based on this transaction if it's buy/sell */ 
    if (txPrice && Number(txPrice) > 0) {
      await db.investments.update(selectedInvestment.id!, {
        currentPrice: Number(txPrice),
        updatedAt: Date.now(),
      });
      /* update local state */ setSelectedInvestment({
        ...selectedInvestment,
        currentPrice: Number(txPrice),
      });
    } else if (!isMarketInvestment) {
      // For non-market assets, automatically adjust the total current value (stored in currentPrice)
      let baseVal = selectedInvestment.currentPrice !== undefined ? selectedInvestment.currentPrice : (selectedInvestment.currentValue ?? selectedInvestment.investedAmount ?? 0);
      let newVal = txType === "investment_buy" ? baseVal + Number(txAmount) : baseVal - Number(txAmount);
      if (newVal < 0) newVal = 0;
      
      await db.investments.update(selectedInvestment.id!, {
        currentPrice: newVal,
        updatedAt: Date.now(),
      });
      setSelectedInvestment({
        ...selectedInvestment,
        currentPrice: newVal,
      });
    }
    setIsAddingTx(false);
    setTxAmount("");
    setTxUnits("");
    setTxPrice("");
    setSelectedTxCategory("");
  };
  const handleUpdatePrice = async () => {
    if (!selectedInvestment || !newCurrentPrice) return;
    await db.investments.update(selectedInvestment.id!, {
      currentPrice: Number(newCurrentPrice),
      updatedAt: Date.now(),
    });
    setSelectedInvestment({
      ...selectedInvestment,
      currentPrice: Number(newCurrentPrice),
    });
    setIsUpdatingPrice(false);
    setNewCurrentPrice("");
  };
  const handleDeleteInvestment = async (id: string) => {
    await db.investments.update(id, {
      isDeleted: true,
      deletedAt: Date.now(),
      updatedAt: Date.now(),
    });
    setSelectedInvestment(null);
  };
  /* Portfolio total */ let totalInvested = 0;
  let totalCurrent = 0;
  const enrichedInvestments = investments.map((inv) => {
    const stats = InvestmentEngine.calculateStats(inv, transactions);
    totalInvested += stats.netInvested;
    totalCurrent += stats.currentValue;
    return { ...inv, stats };
  });
  const totalReturns = totalCurrent - totalInvested;
  const totalReturnsPercentage =
    totalInvested > 0 ? (totalReturns / totalInvested) * 100 : 0;

  // Grouping
  const groupedInvestments = enrichedInvestments.reduce((acc, inv) => {
    const cat = inv.category || "Market Investments";
    if (!acc[cat]) {
      acc[cat] = {
        investments: [],
        totalValue: 0,
        totalInvested: 0,
      };
    }
    acc[cat].investments.push(inv);
    acc[cat].totalValue += inv.stats.currentValue;
    acc[cat].totalInvested += inv.stats.netInvested;
    return acc;
  }, {} as Record<string, { investments: any[], totalValue: number, totalInvested: number }>);

  const displayTotalInvested = selectedCategory && groupedInvestments[selectedCategory] ? groupedInvestments[selectedCategory].totalInvested : totalInvested;
  const displayTotalCurrent = selectedCategory && groupedInvestments[selectedCategory] ? groupedInvestments[selectedCategory].totalValue : totalCurrent;
  const displayTotalReturns = displayTotalCurrent - displayTotalInvested;
  const displayTotalReturnsPercentage = displayTotalInvested > 0 ? (displayTotalReturns / displayTotalInvested) * 100 : 0;
  
  return (
    <div className="flex flex-col absolute inset-0 w-full min-h-0 bg-background overflow-hidden">
      <div className="bg-background">
        <header className="sticky top-0 z-30 flex flex-col bg-gradient-to-br from-blue-600 via-cyan-500 to-emerald-400 dark:from-[#146BC5] dark:via-[#1499B6] dark:to-[#13B78A] rounded-b-[32px] shadow-sm dark:shadow-[0_12px_32px_rgba(0,0,0,0.18)]">
          <div className="px-6 pt-safe-top-32 pb-6 flex items-center justify-between">
            <div className="flex items-center min-w-0 flex-1">
              <button
                onClick={() => navigate(-1)}
                className="p-2 -ml-2 mr-2 text-white hover:bg-surface/20 rounded-full transition-colors shrink-0"
              >
                <ChevronLeft size={24} />
              </button>
              <h1 className="text-[28px] font-bold text-white tracking-wide truncate min-w-0 pr-4">
                Investments
              </h1>
            </div>
            <button
              onClick={() => setIsAddingInvestment(true)}
              className="w-10 h-10 rounded-full bg-surface/20 dark:bg-black/20 border border-transparent dark:border-white/10 text-white flex items-center justify-center hover:bg-surface/30 dark:hover:bg-white/10 transition-colors"
            >
              <Plus size={20} />
            </button>
          </div>
        </header>
      </div>

      <main className="flex-1 overflow-y-auto overflow-x-hidden no-scrollbar px-5 py-6 pb-[calc(env(safe-area-inset-bottom,0px)+1.5rem)] space-y-6 bg-background">
        {" "}
        {/* Portfolio Summary */}{" "}
        <div className="bg-surface rounded-[32px] border border-border p-6 text-center">
          {" "}
          <p className="text-[13px] font-bold text-text-secondary uppercase tracking-wider mb-2">
            {selectedCategory ? `Total ${selectedCategory} Value` : "Total Portfolio Value"}
          </p>{" "}
          <div className="text-4xl font-bold text-text-primary mb-1">
            {" "}
            {formatCurrency(displayTotalCurrent)}{" "}
          </div>{" "}
          <div
            className={`text-[15px] font-semibold flex items-center justify-center ${displayTotalReturns >= 0 ? "text-success" : "text-danger"}`}
          >
            {" "}
            {displayTotalReturns >= 0 ? (
              <ArrowUpRight size={18} className="mr-1" />
            ) : (
              <ArrowDownRight size={18} className="mr-1" />
            )}{" "}
            {formatCurrency(Math.abs(displayTotalReturns))} (
            {displayTotalReturnsPercentage.toFixed(2)}%){" "}
          </div>{" "}
          <div className="mt-4 pt-4 border-t border-border/50 text-[14px] text-text-secondary">
            {" "}
            Net Invested:{" "}
            <span className="font-bold text-text-primary">
              {formatCurrency(displayTotalInvested)}
            </span>{" "}
          </div>{" "}
        </div>{" "}
        {investments.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-12 text-center bg-surface/50 rounded-[32px] border border-border/50">
            {" "}
            <div className="w-16 h-16 bg-background rounded-full flex items-center justify-center mb-4 text-text-secondary border border-border">
              {" "}
              <TrendingUp size={28} strokeWidth={1.5} />{" "}
            </div>{" "}
            <h3 className="text-[17px] font-bold text-text-primary mb-1">
              No investments yet
            </h3>{" "}
            <p className="text-[14px] text-text-secondary max-w-[200px] leading-relaxed mb-6">
              Start tracking your wealth building journey.
            </p>{" "}
            <button
              onClick={() => setIsAddingInvestment(true)}
              className="px-6 py-2.5 bg-brand-gradient text-black font-bold border-0 rounded-2xl shadow-sm hover:opacity-90 active:scale-95 transition-all"
            >
              {" "}
              Add Asset{" "}
            </button>{" "}
          </div>
        ) : selectedCategory ? (
          <div className="space-y-4">
            {" "}
            <div className="flex items-center space-x-3 mb-2">
              <button 
                onClick={() => setSelectedCategory(null)} 
                className="p-2 -ml-2 text-text-secondary hover:text-text-primary rounded-full hover:bg-surface transition-colors"
              >
                <ChevronLeft size={20} />
              </button>
              <h2 className="text-[17px] font-bold text-text-primary px-1">
                {selectedCategory}
              </h2>
            </div>
            {" "}
            {groupedInvestments[selectedCategory]?.investments.map((inv) => {
              const Icon = INVESTMENT_TYPES[inv.type]?.icon || Activity;
              return (
                <div
                  key={inv.id}
                  className="bg-surface rounded-[28px] border border-border p-4 relative overflow-hidden group cursor-pointer"
                  onClick={() => setSelectedInvestment(inv)}
                >
                  {" "}
                  <div className="flex items-center justify-between">
                    {" "}
                    <div className="flex items-center space-x-4">
                      {" "}
                      <TransactionDisplayIcon 
                        category={inv.category || "Market Investments"} 
                        subcategory={inv.name} 
                        transactionType="investment_buy"
                        className="w-12 h-12 rounded-2xl"
                      />
                      <div>
                        {" "}
                        <h3 className="text-[17px] font-bold text-text-primary leading-tight flex items-center">
                          {" "}
                          {inv.name}{" "}
                          {inv.symbol && (
                            <span className="ml-2 text-[12px] px-2 py-0.5 bg-background border border-border rounded-lg text-text-secondary uppercase">
                              {inv.symbol}
                            </span>
                          )}{" "}
                        </h3>{" "}
                        <p className="text-[13px] text-text-secondary mt-1">
                          {inv.subtype || INVESTMENT_TYPES[inv.type]?.label || "Asset"}
                        </p>{" "}
                      </div>{" "}
                    </div>{" "}
                    <div className="text-right">
                      {" "}
                      <p className="text-[17px] font-bold text-text-primary">
                        {formatCurrency(inv.stats.currentValue)}
                      </p>{" "}
                      <p
                        className={`text-[13px] font-semibold flex items-center justify-end mt-0.5 ${inv.stats.returns >= 0 ? "text-success" : "text-danger"}`}
                      >
                        {" "}
                        {inv.stats.returns >= 0 ? "+" : ""}
                        {inv.stats.returnsPercentage.toFixed(2)}%{" "}
                      </p>{" "}
                    </div>{" "}
                  </div>{" "}
                </div>
              );
            })}{" "}
          </div>
        ) : (
          <div className="space-y-6">
            <div className="bg-surface rounded-[28px] border border-border p-5">
              <h3 className="text-[15px] font-bold text-text-primary mb-4">Portfolio Allocation</h3>
              <div className="space-y-3">
                {Object.entries(groupedInvestments)
                  .sort((a, b) => b[1].totalValue - a[1].totalValue)
                  .map(([cat, data]) => {
                  const pct = totalCurrent > 0 ? (data.totalValue / totalCurrent) * 100 : 0;
                  return (
                     <div key={cat} className="flex items-center justify-between">
                       <span className="text-[14px] font-medium text-text-secondary">{cat}</span>
                       <div className="flex items-center space-x-2">
                         <div className="w-24 h-1.5 bg-background rounded-full overflow-hidden">
                           <div className="h-full bg-primary" style={{ width: `${pct}%` }} />
                         </div>
                         <span className="text-[14px] font-bold text-text-primary w-12 text-right">{pct.toFixed(1)}%</span>
                       </div>
                     </div>
                  )
                })}
              </div>
            </div>
            
            <div className="space-y-3">
              <h3 className="text-[15px] font-bold text-text-primary mb-2 px-1">Assets by Group</h3>
              {Object.entries(groupedInvestments)
                .sort((a, b) => b[1].totalValue - a[1].totalValue)
                .map(([cat, data]) => {
                  const Icon = CATEGORY_ICONS[cat] || LayoutList;
                  return (
                    <div 
                      key={cat} 
                      onClick={() => setSelectedCategory(cat)} 
                      className="bg-surface rounded-[24px] border border-border p-4 flex items-center justify-between cursor-pointer active:scale-95 transition-transform"
                    >
                       <div className="flex items-center space-x-3">
                         <TransactionDisplayIcon 
                           category={cat} 
                           subcategory="" 
                           transactionType="investment_buy"
                           className="w-12 h-12 rounded-2xl"
                         />
                         <div>
                           <h4 className="text-[16px] font-bold text-text-primary">{cat}</h4>
                       <p className="text-[13px] text-text-secondary mt-0.5">{data.investments.length} Assets</p>
                     </div>
                   </div>
                   <div className="text-right flex items-center space-x-2">
                     <p className="text-[16px] font-bold text-text-primary">{formatCurrency(data.totalValue)}</p>
                     <ChevronLeft size={16} className="text-text-secondary rotate-180" />
                   </div>
                </div>
              )})}
            </div>
          </div>
        )}

      {/* Add Investment Sheet */}{" "}
      {isAddingInvestment && (
        <AddInvestmentFlow
          onClose={() => {
            setIsAddingInvestment(false);
            setEditingInvestment(null);
          }}
          editingInvestment={editingInvestment}
        />
      )}{" "}
      {/* Asset Detail Sheet */}{" "}
      {activeSelectedInvestment && (
        <SafeSheetLayout
          title={
              <div className="flex items-center space-x-2">
                {" "}
                <h2 className="text-[19px] font-bold text-text-primary">
                  {activeSelectedInvestment.name}
                </h2>{" "}
                {activeSelectedInvestment.symbol && (
                  <span className="text-[12px] px-2 py-0.5 bg-background border border-border rounded-lg text-text-secondary uppercase">
                    {activeSelectedInvestment.symbol}
                  </span>
                )}{" "}
              </div>
          }
          onClose={() => {
            setSelectedInvestment(null);
            setShowConfirmDelete(false);
          }}
          footer={
              <div className="flex space-x-3">
                <button
                  onClick={() => handleOpenEdit(activeSelectedInvestment)}
                  className="flex-1 bg-surface border border-border text-text-primary py-4 rounded-[20px] font-bold flex items-center justify-center shadow-sm"
                >
                  <Edit3 size={20} className="mr-2" /> Edit
                </button>
                {showConfirmDelete ? (
                  <button
                    onClick={() => {
                      handleDeleteInvestment(activeSelectedInvestment.id!);
                      setSelectedInvestment(null);
                      setShowConfirmDelete(false);
                    }}
                    className="flex-1 bg-danger text-white py-4 rounded-[20px] font-bold flex items-center justify-center shadow-sm"
                  >
                    Confirm Delete
                  </button>
                ) : (
                  <button
                    onClick={() => setShowConfirmDelete(true)}
                    className="flex-1 bg-danger-bg text-danger py-4 rounded-[20px] font-bold flex items-center justify-center shadow-sm"
                  >
                    <Trash2 size={20} className="mr-2" /> Delete
                  </button>
                )}
              </div>
          }
        >
              {(() => {
                const stats = InvestmentEngine.calculateStats(
                  activeSelectedInvestment,
                  transactions,
                );
                return (
                  <>
                    {" "}
                    <div className="bg-surface rounded-[28px] border border-border p-6 text-center">
                      {" "}
                      <p className="text-[13px] font-bold text-text-secondary uppercase tracking-wider mb-2">
                        Current Value
                      </p>{" "}
                      <div className="text-4xl font-bold text-text-primary mb-2">
                        {" "}
                        {formatCurrency(stats.currentValue)}{" "}
                      </div>{" "}
                      <div
                        className={`text-[15px] font-semibold flex items-center justify-center ${stats.returns >= 0 ? "text-success" : "text-danger"}`}
                      >
                        {" "}
                        {stats.returns >= 0 ? (
                          <ArrowUpRight size={18} className="mr-1" />
                        ) : (
                          <ArrowDownRight size={18} className="mr-1" />
                        )}{" "}
                        {formatCurrency(Math.abs(stats.returns))} (
                        {stats.returnsPercentage.toFixed(2)}%){" "}
                      </div>{" "}
                      <div className="mt-6 grid grid-cols-2 gap-4 text-left">
                        {" "}
                        <div className="bg-background p-4 rounded-2xl border border-border/50">
                          {" "}
                          <p className="text-[12px] font-semibold text-text-secondary uppercase tracking-wider">
                            Invested
                          </p>{" "}
                          <p className="text-[17px] font-bold text-text-primary mt-1">
                            {formatCurrency(stats.netInvested)}
                          </p>{" "}
                        </div>{" "}
                        <div className="bg-background p-4 rounded-2xl border border-border/50">
                          <p className="text-[12px] font-semibold text-text-secondary uppercase tracking-wider">
                            {activeSelectedInvestment.category === "Precious Metals" 
                              ? "Weight (g)"
                              : activeSelectedInvestment.category === "Real Estate"
                              ? "Ownership"
                              : "Units / Qty"}
                          </p>
                          <p className="text-[17px] font-bold text-text-primary mt-1">
                            {activeSelectedInvestment.category === "Real Estate"
                              ? `${stats.currentUnits || 100}%`
                              : stats.currentUnits > 0 ? stats.currentUnits : "-"}
                          </p>
                        </div>
                      </div>{" "}
                      <div className="mt-4 pt-4 border-t border-border/50 flex items-center justify-between">
                        <span className="text-[13px] font-bold text-text-secondary">
                          {(!activeSelectedInvestment.category || activeSelectedInvestment.category === "Market Investments") ? "Current Price" : "Total Est. Value"}
                        </span>
                        <div className="flex items-center space-x-3">
                          {" "}
                          <span className="text-[15px] font-bold text-text-primary">
                            {" "}
                            {activeSelectedInvestment.currentPrice
                              ? formatCurrency(activeSelectedInvestment.currentPrice)
                              : "Not Set"}{" "}
                          </span>{" "}
                          <button
                            onClick={() => setIsUpdatingPrice(!isUpdatingPrice)}
                            className="p-1.5 bg-background text-text-secondary rounded-lg border border-border hover:text-primary transition-colors"
                          >
                            {" "}
                            <Edit2 size={14} />{" "}
                          </button>{" "}
                        </div>{" "}
                      </div>{" "}
                      {isUpdatingPrice && (
                        <div className="mt-4 flex space-x-2 animate-in fade-in zoom-in-95">
                          {" "}
                          <input
                            type="number"
                            placeholder="New Price"
                            value={newCurrentPrice}
                            onChange={(e) => setNewCurrentPrice(e.target.value)}
                            className="flex-1 bg-background border border-border rounded-xl px-3 py-2 text-[15px] focus:border-primary focus:outline-none"
                          />{" "}
                          <button
                            onClick={handleUpdatePrice}
                            className="px-4 bg-brand-gradient text-black font-bold border-0 rounded-xl font-bold"
                          >
                            Save
                          </button>{" "}
                        </div>
                      )}{" "}
                    </div>{" "}
                    
                    {(activeSelectedInvestment.notes || activeSelectedInvestment.receiptUrl) && (
                      <div className="bg-surface rounded-[24px] border border-border p-5 text-left">
                        {activeSelectedInvestment.notes && (
                          <div className="mb-3">
                            <span className="text-[13px] font-bold text-text-secondary uppercase tracking-widest block mb-1">
                              Notes
                            </span>
                            <p className="text-[15px] text-text-primary">{activeSelectedInvestment.notes}</p>
                          </div>
                        )}
                        {activeSelectedInvestment.receiptUrl && (
                          <div className={activeSelectedInvestment.notes ? "mt-4 pt-4 border-t border-border/50" : ""}>
                            <ReceiptViewer receiptUrl={activeSelectedInvestment.receiptUrl} />
                          </div>
                        )}
                      </div>
                    )}
                    
                    {isAddingTx ? (
                      <div className="bg-surface rounded-[24px] border border-border p-5 animate-in fade-in zoom-in-95">
                        <SegmentedControl
                          options={[
                            { id: "investment_buy", label: "Buy" },
                            { id: "investment_sell", label: "Sell" }
                          ]}
                          value={txType}
                          onChange={(id) => setTxType(id as any)}
                          className="mb-4"
                        />
                        <div className="space-y-4">
                          {" "}
                          <div>
                            {" "}
                            <input
                              type="number"
                              value={txAmount}
                              onChange={(e) => setTxAmount(e.target.value)}
                              placeholder="Total Amount"
                              className="w-full bg-background border border-border rounded-xl px-4 py-3 text-[17px] text-text-primary focus:border-primary focus:ring-1 focus:ring-primary transition-all"
                            />{" "}
                          </div>{" "}
                          <div className="grid grid-cols-2 gap-3">
                            {" "}
                            <input
                              type="number"
                              value={txUnits}
                              onChange={(e) => setTxUnits(e.target.value)}
                              placeholder="Units (Optional)"
                              className="w-full bg-background border border-border rounded-xl px-4 py-3 text-[15px] text-text-primary focus:border-primary focus:ring-1 focus:ring-primary transition-all"
                            />{" "}
                            <input
                              type="number"
                              value={txPrice}
                              onChange={(e) => setTxPrice(e.target.value)}
                              placeholder="Price (Optional)"
                              className="w-full bg-background border border-border rounded-xl px-4 py-3 text-[15px] text-text-primary focus:border-primary focus:ring-1 focus:ring-primary transition-all"
                            />{" "}
                          </div>{" "}
                          <div className="mb-2">
                            <FieldLabel className="text-[13px] font-semibold text-text-secondary uppercase tracking-widest mb-1.5 block ml-1" required>
                              Category
                            </FieldLabel>
                            <select
                              required
                              value={selectedTxCategory}
                              onChange={(e) => setSelectedTxCategory(e.target.value)}
                              className="w-full min-w-0 appearance-none px-4 py-3 bg-background border border-border rounded-xl text-[15px]"
                            >
                              <option value="" disabled>Select Category</option>
                              {sortedCategories.map((c) => (
                                <option key={c.id} value={c.name}>{c.name}</option>
                              ))}
                            </select>
                          </div>
                          <div className="flex space-x-3 pt-2">
                            {" "}
                            <button
                              onClick={() => setIsAddingTx(false)}
                              className="flex-1 py-3 bg-background border border-border text-text-secondary font-bold rounded-xl hover:text-text-primary transition-colors"
                            >
                              {" "}
                              Cancel{" "}
                            </button>{" "}
                            <button
                              onClick={handleAddTx}
                              disabled={!txAmount || !selectedTxCategory}
                              className="flex-1 py-3 bg-brand-gradient text-black font-bold border-0 font-bold rounded-xl disabled:opacity-50 transition-colors"
                            >
                              {" "}
                              {txType === "investment_buy"
                                ? "Buy Asset"
                                : "Sell Asset"}{" "}
                            </button>{" "}
                          </div>{" "}
                        </div>{" "}
                      </div>
                    ) : (
                      <div className="flex space-x-3">
                        {" "}
                        <button
                          onClick={() => {
                            setTxType("investment_buy");
                            setIsAddingTx(true);
                          }}
                          className="flex-1 py-4 bg-brand-gradient text-black font-bold border-0 font-bold text-[17px] rounded-[20px] shadow-sm hover:opacity-90 transition-all active:scale-95"
                        >
                          {" "}
                          Buy{" "}
                        </button>{" "}
                        <button
                          onClick={() => {
                            setTxType("investment_sell");
                            setIsAddingTx(true);
                          }}
                          className="flex-1 py-4 bg-surface text-text-primary border border-border font-bold text-[17px] rounded-[20px] shadow-sm hover:bg-background transition-all active:scale-95"
                        >
                          {" "}
                          Sell{" "}
                        </button>{" "}
                      </div>
                    )}{" "}
                    <div>
                      {" "}
                      <h3 className="text-[17px] font-bold text-text-primary mb-4">
                        Transaction History
                      </h3>{" "}
                      <div className="space-y-3">
                        {" "}
                        {transactions.filter(
                          (t) => t.investmentId === selectedInvestment.id,
                        ).length === 0 ? (
                          <p className="text-[14px] text-text-secondary text-center py-6">
                            No transactions recorded.
                          </p>
                        ) : (
                          transactions
                            .filter(
                              (t) => t.investmentId === selectedInvestment.id,
                            )
                            .sort(
                              (a, b) =>
                                new Date(b.date.includes("T") ? b.date : `${b.date}T00:00:00`).getTime() -
                                new Date(a.date.includes("T") ? a.date : `${a.date}T00:00:00`).getTime(),
                            )
                            .map((tx) => {
                              const isBuy =
                                tx.type === "investment" ||
                                tx.type === "investment_buy";
                              return (
                                <div
                                  key={tx.id}
                                  role="button"
                                  tabIndex={0}
                                  onClick={() => setSelectedTx(tx)}
                                  onKeyDown={(e) => {
                                    if (e.key === "Enter" || e.key === " ") {
                                      setSelectedTx(tx);
                                    }
                                  }}
                                  className="relative w-full text-left flex items-center justify-between py-4 border-b border-border/50 last:border-0 hover:bg-surface/50 px-2 -mx-2 rounded-lg transition-colors group cursor-pointer"
                                >
                                  {" "}
                                  <div className="absolute right-4 top-4 flex space-x-2 opacity-0 group-hover:opacity-100 transition-opacity bg-surface pl-2">
                                    {" "}
                                    <button
                                      onClick={async (e) => {
                                        e.stopPropagation();
                                        if (
                                          window.confirm(
                                            "Delete this transaction?",
                                          )
                                        ) {
                                          await TransactionEngine.delete(
                                            tx.id!,
                                          );
                                        }
                                      }}
                                      className="p-1.5 bg-background text-text-secondary rounded-lg border border-border hover:text-danger opacity-0 group-hover:opacity-100 transition-opacity"
                                    >
                                      <Trash2 size={14} />
                                    </button>{" "}
                                  </div>{" "}
                                  <div className="flex items-center">
                                    {" "}
                                    <div
                                      className={`w-10 h-10 rounded-full flex items-center justify-center mr-3 ${isBuy ? "bg-primary/10 text-primary" : "bg-surface border border-border text-text-secondary"}`}
                                    >
                                      {" "}
                                      {isBuy ? (
                                        <ArrowDownRight size={18} />
                                      ) : (
                                        <ArrowUpRight size={18} />
                                      )}{" "}
                                    </div>{" "}
                                    <div>
                                      {" "}
                                      <p className="text-[15px] font-bold text-text-primary">
                                        {isBuy ? "Buy" : "Sell"}
                                      </p>{" "}
                                      <p className="text-[12px] text-text-secondary mt-0.5">
                                        {new Date(tx.date.includes("T") ? tx.date : `${tx.date}T00:00:00`).toLocaleDateString(
                                          "en-US",
                                          {
                                            month: "short",
                                            day: "numeric",
                                            year: "numeric",
                                            hour: "numeric",
                                            minute: "2-digit",
                                          },
                                        )}
                                      </p>{" "}
                                    </div>{" "}
                                  </div>{" "}
                                  <div className="text-right">
                                    {" "}
                                    <span
                                      className={`text-[15px] font-bold ${isBuy ? "text-text-primary" : "text-success"}`}
                                    >
                                      {" "}
                                      {isBuy ? "-" : "+"}
                                      {formatCurrency(tx.amount)}{" "}
                                    </span>{" "}
                                    {tx.units && (
                                      <p className="text-[12px] text-text-secondary mt-0.5">
                                        {tx.units} Units
                                      </p>
                                    )}{" "}
                                  </div>
                                </div>
                              );
                            })
                        )}{" "}
                      </div>{" "}
                    </div>{" "}
                  </>
                );
              })()}{" "}
        </SafeSheetLayout>
      )}{" "}

      {selectedTx && (
        <TransactionDetailSheet
          transaction={selectedTx}
          onClose={() => setSelectedTx(null)}
          onDelete={async (id) => {
            await TransactionEngine.delete(id);
            setSelectedTx(null);
          }}
        />
      )}
      </main>
    </div>
  );
}
