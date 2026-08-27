import { v4 as uuidv4 } from "uuid";
import React, { useState, useEffect } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { useLiveQuery } from "dexie-react-hooks";
import { Camera } from "lucide-react";
import {
  ChevronLeft,
  Plus,
  Target,
  AlertCircle,
  Edit,
  Trash2,
  X,
  Bell,
  BellOff,
  PieChart,
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { ReceiptViewer } from "@/src/features/core/components/ReceiptViewer";
import { SafeSheetLayout } from "@/src/features/core/components/SafeSheetLayout";
import { SegmentedControl } from "@/src/features/core/components/SegmentedControl";
import { AppLayout } from "@/src/features/core/components/AppLayout";
import { db } from "@/src/features/core/db/db";
import { useToast } from "@/src/features/core/context/ToastContext";
import { formatCurrency, getCurrencyConfig } from "@/src/features/core/utils/utils";
import {
  Budget,
  BudgetPeriod,
  Transaction,
} from "@/src/features/core/types/types";
const CATEGORIES = [
  "All Categories",
  "Food & Dining",
  "Transportation",
  "Shopping",
  "Entertainment",
  "Housing",
  "Utilities",
  "Healthcare",
  "Personal Care",
  "Education",
  "Other",
];
export function BudgetsList() {
  const navigate = useNavigate();
  const allBudgets =
    useLiveQuery(() => db.budgets.orderBy("createdAt").reverse().toArray()) ||
    [];
  const budgets = allBudgets.filter(b => !b.isDeleted);
  const transactions =
    useLiveQuery(() =>
      db.transactions
        .where("type")
        .anyOf(["expense", "bill", "subscription"])
        .toArray(),
    ) || [];
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [selectedBudget, setSelectedBudget] = useState<Budget | null>(null);
  const location = useLocation();
  const hasOpenedRef = React.useRef(false);

  useEffect(() => {
    if (location.state?.openEntityId && budgets.length > 0 && !hasOpenedRef.current) {
      const budget = budgets.find((b) => b.id === location.state.openEntityId);
      if (budget) {
        hasOpenedRef.current = true;
        setSelectedBudget(budget);
      }
    }
  }, [location.state, budgets]);
  const getBudgetSpent = (budget: Budget) => {
    const now = new Date();
    let startDate = new Date();
    if (budget.period === "daily") {
      startDate.setHours(0, 0, 0, 0);
    } else if (budget.period === "weekly") {
      const day = startDate.getDay();
      const diff = startDate.getDate() - day + (day === 0 ? -6 : 1);
      /* Adjust when day is sunday */ startDate.setDate(diff);
      startDate.setHours(0, 0, 0, 0);
    } else if (budget.period === "monthly") {
      startDate.setDate(1);
      startDate.setHours(0, 0, 0, 0);
    }
    const relevantTx = transactions.filter((t) => {
      if (t.isPending) return false;
      const txDate = new Date(t.date);
      if (txDate < startDate) return false;
      if (
        budget.category !== "All Categories" &&
        t.category !== budget.category
      )
        return false;
      return true;
    });
    return relevantTx.reduce((acc, tx) => acc + tx.amount, 0);
  };
  return (
    <div className="flex flex-col absolute inset-0 w-full min-h-0 bg-background overflow-hidden">
      <div className="bg-background">
        <header className="sticky top-0 z-30 flex flex-col bg-gradient-to-br from-blue-600 via-cyan-500 to-emerald-400 dark:from-[#146BC5] dark:via-[#1499B6] dark:to-[#13B78A] rounded-b-[32px] shadow-sm dark:shadow-[0_12px_32px_rgba(0,0,0,0.18)]">
          <div className="px-6 pt-28 pb-6 flex items-center justify-between">
            <div className="flex items-center">
              <button
                onClick={() => navigate(-1)}
                className="p-2 -ml-2 mr-2 text-white hover:bg-surface/20 rounded-full transition-colors"
              >
                <ChevronLeft size={24} />
              </button>
              <h1 className="text-[28px] font-bold text-white tracking-wide">
                Budgets
              </h1>
            </div>
            <button
              onClick={() => setIsAddOpen(true)}
              className="w-10 h-10 rounded-full bg-surface/20 dark:bg-[#0F1728]/72 border border-transparent dark:border-white/10 text-white flex items-center justify-center hover:bg-surface/30 dark:hover:bg-white/10 transition-colors"
            >
              <Plus size={20} />
            </button>
          </div>
        </header>
      </div>

      <main className="flex-1 overflow-y-auto overflow-x-hidden no-scrollbar px-5 py-6 pb-[calc(env(safe-area-inset-bottom,0px)+1.5rem)] space-y-6 bg-background">
        {budgets.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-10 text-center">
            {" "}
            <div className="w-16 h-16 bg-surface rounded-full flex items-center justify-center mb-4 text-text-secondary shadow-sm border border-border">
              {" "}
              <PieChart size={32} strokeWidth={1.5} />{" "}
            </div>{" "}
            <p className="text-[15px] text-text-secondary mb-6">
              Set spending limits and track your progress.
            </p>{" "}
            <button
              onClick={() => setIsAddOpen(true)}
              className="px-6 py-3 bg-surface border border-border text-text-primary rounded-2xl text-[15px] font-bold shadow-sm"
            >
              {" "}
              Create Budget{" "}
            </button>{" "}
          </div>
        ) : (
          <div className="space-y-4">
            {" "}
            {budgets.map((budget) => {
              const spent = getBudgetSpent(budget);
              const progress = Math.min((spent / budget.amount) * 100, 100);
              const isWarning = progress >= 80 && progress < 100;
              const isOver = progress >= 100;
              return (
                <div
                  key={budget.id}
                  onClick={() => setSelectedBudget(budget)}
                  className={`bg-surface border ${isOver ? "border-danger/50" : isWarning ? "border-warning/50" : "border-border"} rounded-[24px] p-5 cursor-pointer active:scale-[0.98] transition-all shadow-sm`}
                >
                  {" "}
                  <div className="flex items-center justify-between mb-3">
                    {" "}
                    <div className="flex items-center space-x-3">
                      {" "}
                      <div
                        className={`w-10 h-10 rounded-full flex items-center justify-center ${isOver ? "bg-danger-bg text-danger" : isWarning ? "bg-warning/10 text-warning" : "bg-primary/10 text-primary"}`}
                      >
                        {" "}
                        {isOver ? (
                          <AlertCircle size={20} />
                        ) : (
                          <Target size={20} />
                        )}{" "}
                      </div>{" "}
                      <div>
                        {" "}
                        <h3 className="text-[16px] font-bold text-text-primary leading-tight">
                          {budget.name}
                        </h3>{" "}
                        <p className="text-[13px] font-medium text-text-secondary capitalize">
                          {budget.period} • {budget.category}
                        </p>{" "}
                      </div>{" "}
                    </div>{" "}
                  </div>{" "}
                  <div className="mb-2 flex justify-between items-end">
                    {" "}
                    <div>
                      {" "}
                      <span
                        className={`text-[20px] font-black ${isOver ? "text-danger" : "text-text-primary"}`}
                      >
                        {formatCurrency(spent)}
                      </span>{" "}
                      <span className="text-[14px] text-text-secondary font-medium ml-1">
                        of {formatCurrency(budget.amount)}
                      </span>{" "}
                    </div>{" "}
                    {isOver && budget.alertsEnabled && (
                      <span className="text-[12px] font-bold text-danger bg-danger-bg px-2 py-1 rounded-full uppercase tracking-wider">
                        Over
                      </span>
                    )}{" "}
                    {isWarning && !isOver && budget.alertsEnabled && (
                      <span className="text-[12px] font-bold text-warning bg-warning/10 px-2 py-1 rounded-full uppercase tracking-wider">
                        Near Limit
                      </span>
                    )}{" "}
                  </div>{" "}
                  <div className="h-2.5 w-full bg-background rounded-full overflow-hidden border border-border/50">
                    {" "}
                    <div
                      className={`h-full rounded-full transition-all duration-500 ease-out ${isOver ? "bg-danger" : isWarning ? "bg-warning" : "bg-primary"}`}
                      style={{ width: `${progress}%` }}
                    />{" "}
                  </div>{" "}
                </div>
              );
            })}{" "}
          </div>
        )}{" "}

      </main>

      <AnimatePresence>
        {" "}
        {isAddOpen && (
          <AddBudgetSheet onClose={() => setIsAddOpen(false)} />
        )}{" "}
      </AnimatePresence>{" "}
      <AnimatePresence>
        {" "}
        {selectedBudget && (
          <BudgetDetailSheet
            budget={selectedBudget}
            onClose={() => setSelectedBudget(null)}
            spent={getBudgetSpent(selectedBudget)}
          />
        )}{" "}
      </AnimatePresence>{" "}
    </div>
  );
}
function AddBudgetSheet({
  onClose,
  initialBudget,
}: {
  onClose: () => void;
  initialBudget?: Budget;
}) {
  const { toast } = useToast();
  const [name, setName] = useState(initialBudget?.name || "");
  const [amount, setAmount] = useState(initialBudget?.amount?.toString() || "");
  const [period, setPeriod] = useState<BudgetPeriod>(
    initialBudget?.period || "monthly",
  );
  const [category, setCategory] = useState(
    initialBudget?.category || "All Categories",
  );
  const [alertsEnabled, setAlertsEnabled] = useState(
    initialBudget?.alertsEnabled ?? true,
  );
  const [receiptUrl, setReceiptUrl] = useState(initialBudget?.receiptUrl || "");
  const periods: { id: BudgetPeriod; label: string }[] = [
    { id: "daily", label: "Daily" },
    { id: "weekly", label: "Weekly" },
    { id: "monthly", label: "Monthly" },
  ];
  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name || !amount) return;
    if (initialBudget?.id) {
      await db.budgets.update(initialBudget.id, {
        name,
        amount: Number(amount),
        period,
        category,
        alertsEnabled,
        updatedAt: Date.now(),
      });
    } else {
      await db.budgets.add({
        id: uuidv4(),
        name,
        amount: Number(amount),
        period,
        category,
        alertsEnabled,
        createdAt: Date.now(),
        updatedAt: Date.now(),
      });
    }
    toast(initialBudget?.id ? "Budget updated" : "Budget created", "success");
    onClose();
  };
  return (
    <>
      <SafeSheetLayout
        title={initialBudget ? "Edit Budget" : "New Budget"}
        onClose={onClose}
        isDragEnabled={true}
        footer={
          <button
            onClick={handleSave}
            className="w-full bg-brand-gradient text-black font-bold border-0 py-4 rounded-[20px] font-bold shadow-sm"
          >
            Save Budget
          </button>
        }
      >
          {" "}
          <form
            id="add-budget-form"
            onSubmit={handleSave}
            className="space-y-5"
          >
            {" "}
            <div className="space-y-4">
              {" "}
              <input
                type="text"
                required
                placeholder="Budget Name (e.g. Groceries)"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full px-5 py-4 bg-background border border-border rounded-2xl text-[17px] focus:outline-none focus:ring-2 focus:ring-primary/20"
              />{" "}
              <div className="relative mt-2">
                {" "}
                <span className="absolute left-4 top-1/2 -translate-y-1/2 text-text-primary text-[24px] font-bold">
                  {getCurrencyConfig().symbol}
                </span>{" "}
                <input
                  type="number"
                  step="0.01"
                  required
                  placeholder="Amount Limit"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  className="w-full pl-9 pr-5 py-4 bg-background border border-border rounded-2xl text-[17px] focus:outline-none focus:ring-2 focus:ring-primary/20"
                />{" "}
              </div>{" "}
              <div>
                {" "}
                <label className="block text-[14px] font-semibold text-text-secondary mb-2 ml-1">
                  Period
                </label>{" "}
                <SegmentedControl
                  options={periods}
                  value={period}
                  onChange={(id) => setPeriod(id as any)}
                />
              </div>{" "}
              <div>
                {" "}
                <label className="block text-[14px] font-semibold text-text-secondary mb-2 ml-1">
                  Category
                </label>{" "}
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full px-5 py-4 bg-background border border-border rounded-2xl text-[17px] focus:outline-none focus:ring-2 focus:ring-primary/20  text-text-primary"
                >
                  {" "}
                  {CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}{" "}
                </select>{" "}
              </div>{" "}
              <div className="flex items-center justify-between p-4 bg-background border border-border rounded-2xl">
                {" "}
                <div className="flex items-center space-x-3 text-text-primary">
                  {" "}
                  {alertsEnabled ? (
                    <Bell size={20} className="text-primary" />
                  ) : (
                    <BellOff size={20} className="text-text-secondary" />
                  )}{" "}
                  <span className="text-[15px] font-semibold">
                    Over-budget Alerts
                  </span>{" "}
                </div>{" "}
                <button
                  type="button"
                  onClick={() => setAlertsEnabled(!alertsEnabled)}
                  className={`w-12 h-7 rounded-full transition-colors relative flex items-center px-1 ${alertsEnabled ? "bg-brand-gradient border-transparent" : "bg-surface border border-border"}`}
                >
                  {" "}
                  <motion.div
                    layout
                    className={`w-5 h-5 rounded-full shadow-sm ${alertsEnabled ? "bg-surface" : "bg-text-secondary"}`}
                    animate={{ x: alertsEnabled ? 20 : 0 }}
                    transition={{ type: "spring", stiffness: 500, damping: 30 }}
                  />
                </button>
              </div>
            </div>
          </form>
      </SafeSheetLayout>
    </>
  );
}

function BudgetDetailSheet({
  budget,
  onClose,
  spent,
}: {
  budget: any;
  onClose: () => void;
  spent: number;
}) {
  const { toast } = useToast();
  const [isEditing, setIsEditing] = React.useState(false);
  const [showConfirm, setShowConfirm] = React.useState(false);

  const deleteBudget = async () => {
    await db.budgets.update(budget.id, { isDeleted: true, updatedAt: Date.now() });
    toast("Budget deleted", "success");
    onClose();
  };

  const progress = Math.min((spent / budget.amount) * 100, 100);
  const isWarning = progress >= 80;
  const isOver = progress >= 100;
  const remaining = budget.amount - spent;

  if (isEditing) {
    return <AddBudgetSheet initialBudget={budget} onClose={onClose} />;
  }

  return (
    <>
      <SafeSheetLayout
        onClose={onClose}
        isDragEnabled={true}
        customHeader={
          <div className="flex-none flex items-center justify-between px-4 pt-5 pb-4 border-b border-border/50 bg-surface z-10 sticky top-0">
            <div className="flex items-center space-x-4">
              <div
                className={`w-14 h-14 rounded-full flex items-center justify-center shadow-md ${isOver ? "bg-danger text-white" : isWarning ? "bg-warning text-white" : "bg-brand-gradient text-black font-bold border-0"}`}
              >
                <Target size={24} />
              </div>
              <div>
                <h2 className="text-[22px] font-bold text-text-primary leading-tight">
                  {budget.name}
                </h2>
                <span className="text-[14px] font-medium text-text-secondary capitalize">
                  {budget.period} • {budget.category}
                </span>
              </div>
            </div>
          </div>
        }
      >
        <div className="space-y-6">
          {" "}
          <div
            className={`bg-background rounded-[24px] p-6 border ${isOver ? "border-danger/40" : isWarning ? "border-warning/40" : "border-border"}`}
          >
            {" "}
            <div className="flex justify-between items-end mb-4">
              {" "}
              <div>
                {" "}
                <p className="text-[13px] font-semibold text-text-secondary uppercase tracking-widest mb-1">
                  Spent
                </p>{" "}
                <p
                  className={`text-[32px] font-black leading-none tracking-tight ${isOver ? "text-danger" : "text-text-primary"}`}
                >
                  {formatCurrency(spent)}
                </p>{" "}
              </div>{" "}
              <div className="text-right">
                {" "}
                <p className="text-[13px] font-semibold text-text-secondary uppercase tracking-widest mb-1">
                  Limit
                </p>{" "}
                <p className="text-[18px] font-bold text-text-secondary">
                  {formatCurrency(budget.amount)}
                </p>{" "}
              </div>{" "}
            </div>{" "}
            <div className="h-3 w-full bg-surface rounded-full overflow-hidden border border-border">
              {" "}
              <div
                className={`h-full rounded-full transition-all duration-500 ease-out ${isOver ? "bg-danger" : isWarning ? "bg-warning" : "bg-primary"}`}
                style={{ width: `${progress}%` }}
              />{" "}
            </div>{" "}
            <div className="mt-4 pt-4 border-t border-border flex justify-between items-center">
              {" "}
              <span className="text-[15px] font-semibold text-text-secondary">
                Remaining
              </span>{" "}
              <span
                className={`text-[18px] font-black ${remaining < 0 ? "text-danger" : "text-success"}`}
              >
                {formatCurrency(remaining)}
              </span>{" "}
            </div>{" "}
          </div>{" "}
          {budget.receiptUrl && (
            <div className="flex justify-center mb-4">
              <ReceiptViewer receiptUrl={budget.receiptUrl} />
            </div>
          )}
          <div className="flex space-x-3">
            {" "}
            <button
              onClick={() => setIsEditing(true)}
              className="flex-1 bg-surface border border-border text-text-primary py-4 rounded-[20px] font-bold flex items-center justify-center shadow-sm"
            >
              {" "}
              <Edit size={20} className="mr-2" /> Edit{" "}
            </button>{" "}
            {showConfirm ? (
              <button
                onClick={deleteBudget}
                className="flex-1 bg-danger text-white py-4 rounded-[20px] font-bold flex items-center justify-center shadow-sm"
              >
                Confirm Delete
              </button>
            ) : (
              <button
                onClick={() => setShowConfirm(true)}
                className="flex-1 bg-danger-bg text-danger py-4 rounded-[20px] font-bold flex items-center justify-center shadow-sm"
              >
                <Trash2 size={20} className="mr-2" /> Delete
              </button>
            )}{" "}
          </div>{" "}
        </div>
      </SafeSheetLayout>
    </>
  );
}
