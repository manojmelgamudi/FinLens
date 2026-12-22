import { v4 as uuidv4 } from "uuid";
import { EventBus } from "@/src/features/core/services/EventBus";
import React, { useState, useMemo } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { db, getDbUserId } from "@/src/features/core/db/db";
import { useToast } from "@/src/features/core/context/ToastContext";
import { SavingsGoal, SavingsContribution } from "@/src/features/core/types/types";
import {
  ChevronLeft,
  Plus,
  Target,
  Edit3,
  Trash2,
  CalendarDays,
  CheckCircle2,
  ArrowUpRight,
  ArrowDownRight,
  PauseCircle,
  PlayCircle,
  Archive,
  XCircle,
} from "lucide-react";
import { useNavigate, useLocation } from "react-router-dom";
import { DateUtils } from "@/src/features/core/utils/dateUtils";
import { getLocalTodayDate, isFutureDate } from "@/src/features/core/utils/date-policy";
import { FieldLabel } from "@/src/features/core/components/FieldLabel";
import { formatCurrency, getCurrencyConfig } from "@/src/features/core/utils/utils";
import { SafeSheetLayout } from "@/src/features/core/components/SafeSheetLayout";
import { CategorySelect } from "@/src/features/categories/components/CategorySelect";
import {
  calculateSavingsGoalMetrics,
  countMonthsInclusive,
} from "@/src/features/savings/utils/savingsEngine";
import { round2 } from "@/src/features/core/utils/FinancialEngine";
import { TransactionLifecycleService } from "@/src/features/core/services/TransactionLifecycleService";

export function SavingsGoals() {
  const navigate = useNavigate();
  const location = useLocation();
  const { toast } = useToast();

  const goals =
    useLiveQuery(() =>
      db.savingsGoals.filter((g) => !g.isDeleted && !g.isArchived).toArray(),
    ) || [];
  const contributions =
    useLiveQuery(() =>
      db.savingsContributions.filter((c) => !c.isDeleted).toArray(),
    ) || [];

  const [isAddingGoal, setIsAddingGoal] = useState(false);
  const [editingGoal, setEditingGoal] = useState<SavingsGoal | null>(null);
  const [selectedGoalId, setSelectedGoalId] = useState<string | null>(null);
  const [showConfirmGoalDelete, setShowConfirmGoalDelete] = useState(false);

  // Goal Form State
  const [newGoalName, setNewGoalName] = useState("");
  const [newGoalTarget, setNewGoalTarget] = useState("");
  const [newGoalCurrent, setNewGoalCurrent] = useState("");
  const [newGoalStartDate, setNewGoalStartDate] = useState(() =>
    DateUtils.todayCalendarDate(),
  );
  const [newGoalTargetDate, setNewGoalTargetDate] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("");
  const [notes, setNotes] = useState("");

  // Contribution Modal State
  const [isAddingContrib, setIsAddingContrib] = useState(false);
  const [contribKind, setContribKind] = useState<"contribution" | "withdrawal">(
    "contribution",
  );
  const [contribAmount, setContribAmount] = useState("");
  const [contribDate, setContribDate] = useState(() =>
    DateUtils.todayCalendarDate(),
  );
  const [contribNotes, setContribNotes] = useState("");
  const [isSavingContrib, setIsSavingContrib] = useState(false);
  const contribIdempotencyRef = React.useRef<string>("");

  const hasOpenedRef = React.useRef(false);
  React.useEffect(() => {
    if (
      location.state?.openEntityId &&
      goals.length > 0 &&
      !hasOpenedRef.current
    ) {
      const goal = goals.find((g) => g.id === location.state.openEntityId);
      if (goal) {
        hasOpenedRef.current = true;
        setSelectedGoalId(goal.id);
      }
    }
  }, [location.state, goals]);

  const selectedGoal = useMemo(
    () => goals.find((g) => g.id === selectedGoalId) || null,
    [goals, selectedGoalId],
  );

  const previewMonthlyTarget = useMemo(() => {
    const t = Number(newGoalTarget) || 0;
    const saved = Number(newGoalCurrent) || 0;
    if (t <= 0 || !newGoalTargetDate) return null;
    const months = countMonthsInclusive(
      newGoalStartDate || DateUtils.todayCalendarDate(),
      newGoalTargetDate,
    );
    return round2(Math.max(0, t - saved) / months);
  }, [newGoalTarget, newGoalCurrent, newGoalStartDate, newGoalTargetDate]);

  const resetForm = () => {
    setNewGoalName("");
    setNewGoalTarget("");
    setNewGoalCurrent("");
    setNewGoalStartDate(DateUtils.todayCalendarDate());
    setNewGoalTargetDate("");
    setSelectedCategory("");
    setNotes("");
  };

  const handleOpenEditGoal = (goal: SavingsGoal) => {
    setEditingGoal(goal);
    setNewGoalName(goal.name);
    setNewGoalTarget(goal.targetAmount.toString());
    setNewGoalCurrent(goal.currentAmount ? goal.currentAmount.toString() : "");
    setNewGoalStartDate(
      goal.startDate
        ? DateUtils.getCalendarDate(goal.startDate)
        : DateUtils.todayCalendarDate(),
    );
    setNewGoalTargetDate(
      goal.targetDate ? DateUtils.getCalendarDate(goal.targetDate) : "",
    );
    setSelectedCategory(goal.category || "");
    setNotes(goal.notes || "");
    setIsAddingGoal(true);
  };

  const handleDeleteGoal = async (goal: SavingsGoal) => {
    if (
      !window.confirm(
        "Delete this savings goal and all its recorded contributions?",
      )
    )
      return;
    const now = Date.now();
    await db.savingsGoals.update(goal.id, { isDeleted: true, updatedAt: now });
    EventBus.emit("savings_goal_deleted", goal);

    const goalContribs = contributions.filter((c) => c.goalId === goal.id);
    for (const c of goalContribs) {
      await db.savingsContributions.update(c.id, {
        isDeleted: true,
        updatedAt: now,
      });
    }
    EventBus.emit("lifecycle:changed", {
      module: "savings",
      recordId: goal.id,
      action: "edit",
    });
    toast("Savings goal deleted", "success");
    setSelectedGoalId(null);
    setShowConfirmGoalDelete(false);
  };

  const handleSaveGoal = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetNum = Number(newGoalTarget);
    if (!newGoalName.trim() || !targetNum || targetNum <= 0) {
      toast("Goal name and valid target amount are required", "error");
      return;
    }
    if (isFutureDate(newGoalStartDate)) {
      toast("Future start dates are not allowed", "error");
      return;
    }

    const now = Date.now();
    const startYmd = newGoalStartDate || DateUtils.todayCalendarDate();
    const targetYmd = newGoalTargetDate || undefined;
    const initialSaved = Number(newGoalCurrent) || 0;

    let plannedMonthly = 0;
    if (targetYmd) {
      const m = countMonthsInclusive(startYmd, targetYmd);
      plannedMonthly = round2(targetNum / m);
    }

    if (editingGoal) {
      await TransactionLifecycleService.edit({
        module: "savings",
        recordId: editingGoal.id,
        recordType: "goal",
        updates: {
          name: newGoalName.trim(),
          targetAmount: targetNum,
          plannedContribution: plannedMonthly || editingGoal.plannedContribution || 0,
          startDate: startYmd,
          targetDate: targetYmd,
          category: selectedCategory || undefined,
          notes: notes.trim() || undefined,
        },
      });
      await syncGoalCompletionStatus(editingGoal.id);
      const updated = await db.savingsGoals.get(editingGoal.id);
      if (updated) EventBus.emit("savings_goal_updated", updated);
      toast("Goal updated", "success");
    } else {
      const goalId = uuidv4();
      const isReached = initialSaved >= targetNum;
      const goal: SavingsGoal = {
        id: goalId,
        userId: getDbUserId(),
        module: "savings",
        recordType: "savings_goal",
        name: newGoalName.trim(),
        targetAmount: targetNum,
        currentAmount: initialSaved,
        plannedContribution: plannedMonthly,
        contributionFrequency: "monthly",
        startDate: startYmd,
        targetDate: targetYmd,
        category: selectedCategory || undefined,
        notes: notes.trim() || undefined,
        status: isReached ? "reached" : "active",
        completedAt: isReached ? now : undefined,
        createdAt: now,
        updatedAt: now,
      };
      await db.savingsGoals.add(goal);

      if (initialSaved > 0) {
        await db.savingsContributions.add({
          id: uuidv4(),
          goalId,
          userId: getDbUserId(),
          module: "savings",
          recordType: "savings_contribution",
          parentRecordId: goalId,
          amount: initialSaved,
          date: startYmd,
          kind: "contribution",
          notes: "Starting balance",
          createdAt: now,
          updatedAt: now,
          isDeleted: false,
        });
      }
      EventBus.emit("lifecycle:changed", {
        module: "savings",
        recordId: goalId,
        action: "edit",
        newStatus: goal.status,
      });
      toast("Savings goal saved (independent from Expenses)", "success");
    }

    setIsAddingGoal(false);
    setEditingGoal(null);
    resetForm();
  };

  const syncGoalCompletionStatus = async (goalId: string) => {
    const goal = await db.savingsGoals.get(goalId);
    if (!goal || goal.isDeleted || goal.status === "cancelled") return;
    const goalContribs = await db.savingsContributions
      .where("goalId")
      .equals(goalId)
      .filter((c) => !c.isDeleted)
      .toArray();
    const metrics = calculateSavingsGoalMetrics(goal, goalContribs);
    const now = Date.now();
    await db.savingsGoals.update(goalId, {
      currentAmount: metrics.totalSaved,
      ...(metrics.totalSaved >= goal.targetAmount && goal.status !== "reached"
        ? { status: "reached" as const, completedAt: now }
        : metrics.totalSaved < goal.targetAmount && goal.status === "reached"
          ? { status: "active" as const, completedAt: undefined }
          : {}),
      updatedAt: now,
    });
  };

  const handleSaveContribution = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedGoal || isSavingContrib) return;
    const amt = Number(contribAmount);
    if (!amt || isNaN(amt) || amt <= 0) return;
    if (isFutureDate(contribDate)) {
      toast("Future dates are not allowed", "error");
      return;
    }

    setIsSavingContrib(true);
    try {
      if (!contribIdempotencyRef.current) {
        contribIdempotencyRef.current = uuidv4();
      }
      await TransactionLifecycleService.recordPayment({
        module: "savings",
        recordId: selectedGoal.id,
        recordType: "goal",
        amount: amt,
        date: contribDate || DateUtils.todayCalendarDate(),
        contributionKind: contribKind,
        note:
          contribNotes.trim() ||
          (contribKind === "contribution" ? "Contribution" : "Withdrawal"),
        idempotencyKey: contribIdempotencyRef.current,
      });

      toast(
        contribKind === "contribution"
          ? "Contribution added to goal"
          : "Withdrawal recorded",
        "success",
      );
      setIsAddingContrib(false);
      setContribAmount("");
      setContribNotes("");
      setContribKind("contribution");
      contribIdempotencyRef.current = "";
    } catch (err: any) {
      toast(err?.message || "Failed to update savings goal", "error");
    } finally {
      setIsSavingContrib(false);
    }
  };

  const handleDeleteContribution = async (contribId: string) => {
    if (!selectedGoal || !window.confirm("Delete this entry?")) return;
    await db.savingsContributions.update(contribId, {
      isDeleted: true,
      updatedAt: Date.now(),
    });
    await syncGoalCompletionStatus(selectedGoal.id);
    EventBus.emit("lifecycle:changed", {
      module: "savings",
      recordId: selectedGoal.id,
      action: "edit",
    });
    toast("Entry removed", "success");
  };

  const handleTogglePauseGoal = async (goal: SavingsGoal) => {
    const nextStatus = goal.status === "paused" ? "active" : "paused";
    try {
      await TransactionLifecycleService.edit({
        module: "savings",
        recordId: goal.id,
        recordType: "goal",
        updates: { status: nextStatus },
      });
      toast(
        nextStatus === "paused" ? "Savings goal paused" : "Savings goal resumed",
        "success",
      );
    } catch (err: any) {
      toast(err?.message || "Failed to update goal status", "error");
    }
  };

  const handleCancelGoal = async (goal: SavingsGoal) => {
    try {
      await TransactionLifecycleService.cancel({
        module: "savings",
        recordId: goal.id,
        recordType: "goal",
      });
      toast("Savings goal cancelled", "success");
    } catch (err: any) {
      toast(err?.message || "Failed to cancel goal", "error");
    }
  };

  const handleArchiveGoal = async (goal: SavingsGoal) => {
    try {
      await TransactionLifecycleService.archive({
        module: "savings",
        recordId: goal.id,
        recordType: "goal",
        allowActiveArchive: true,
      });
      toast("Savings goal archived", "success");
      setSelectedGoalId(null);
    } catch (err: any) {
      toast(err?.message || "Failed to archive goal", "error");
    }
  };

  const totalSavedAll = useMemo(() => {
    return goals
      .filter((g) => g.status !== "cancelled")
      .reduce(
        (sum, g) => sum + calculateSavingsGoalMetrics(g, contributions).totalSaved,
        0,
      );
  }, [goals, contributions]);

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
                Savings Goals
              </h1>
            </div>
            <button
              onClick={() => {
                setEditingGoal(null);
                resetForm();
                setIsAddingGoal(true);
              }}
              className="w-10 h-10 rounded-full bg-surface/20 dark:bg-black/20 border border-transparent dark:border-white/10 text-white flex items-center justify-center hover:bg-surface/30 dark:hover:bg-white/10 transition-colors"
            >
              <Plus size={20} />
            </button>
          </div>
        </header>
      </div>

      <main className="flex-1 overflow-y-auto overflow-x-hidden no-scrollbar px-5 py-6 pb-[calc(env(safe-area-inset-bottom,0px)+1.5rem)] space-y-4 bg-background">
        {goals.length > 0 && (
          <div className="bg-surface border border-border rounded-[24px] p-4 flex items-center justify-between">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-text-secondary">
                Total Saved Across Goals
              </p>
              <p className="text-2xl font-bold text-text-primary mt-0.5">
                {formatCurrency(totalSavedAll)}
              </p>
            </div>
            <span className="text-xs font-semibold text-text-secondary bg-background px-3 py-1.5 rounded-full border border-border">
              {goals.filter((g) => g.status === "reached").length}/{goals.length}{" "}
              Completed
            </span>
          </div>
        )}

        {goals.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 text-center bg-surface rounded-[32px] border border-border">
            <div className="w-16 h-16 bg-background rounded-full flex items-center justify-center mb-4 text-text-secondary border border-border">
              <Target size={28} strokeWidth={1.5} />
            </div>
            <h3 className="text-[17px] font-bold text-text-primary mb-1">
              No goals yet
            </h3>
            <p className="text-[14px] text-text-secondary max-w-[220px] leading-relaxed mb-6">
              Track personal savings targets independently from your monthly
              cash flow.
            </p>
            <button
              onClick={() => {
                setEditingGoal(null);
                resetForm();
                setIsAddingGoal(true);
              }}
              className="px-6 py-2.5 bg-brand-gradient text-black font-bold border-0 rounded-2xl shadow-sm hover:opacity-90 active:scale-95 transition-all"
            >
              Create Goal
            </button>
          </div>
        ) : (
          <div className="space-y-4">
            {goals.map((goal, idx) => {
              const metrics = calculateSavingsGoalMetrics(goal, contributions);
              return (
                <div
                  key={`${goal.id || "goal"}-${idx}`}
                  className="bg-surface rounded-[28px] border border-border p-5 relative overflow-hidden cursor-pointer active:scale-[0.98] transition-transform"
                  onClick={() => setSelectedGoalId(goal.id)}
                >
                  <div className="flex items-center justify-between mb-4 min-w-0">
                    <div className="flex items-center space-x-3 min-w-0 flex-1">
                      <div
                        className={`w-12 h-12 rounded-2xl shrink-0 flex items-center justify-center ${
                          metrics.isCompleted
                            ? "bg-success-bg text-success"
                            : "bg-primary/10 text-primary"
                        }`}
                      >
                        {metrics.isCompleted ? (
                          <CheckCircle2 size={24} />
                        ) : (
                          <Target size={24} />
                        )}
                      </div>
                      <div className="min-w-0 flex-1 pr-3">
                        <div className="flex items-center gap-2">
                          <h3 className="text-[17px] font-bold text-text-primary leading-tight truncate">
                            {goal.name}
                          </h3>
                          {goal.status === "cancelled" ? (
                            <span className="bg-danger-bg text-danger text-[10px] font-bold uppercase px-2 py-0.5 rounded-full shrink-0">
                              Cancelled
                            </span>
                          ) : goal.status === "paused" ? (
                            <span className="bg-warning/15 text-warning text-[10px] font-bold uppercase px-2 py-0.5 rounded-full shrink-0">
                              Paused
                            </span>
                          ) : metrics.isCompleted ? (
                            <span className="bg-success-bg text-success text-[10px] font-bold uppercase px-2 py-0.5 rounded-full shrink-0">
                              Completed
                            </span>
                          ) : null}
                        </div>
                        <p className="text-[13px] text-text-secondary truncate font-medium mt-1">
                          {formatCurrency(metrics.totalSaved)} /{" "}
                          {formatCurrency(goal.targetAmount)}
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="h-3 bg-background rounded-full overflow-hidden border border-border/50">
                    <div
                      className="h-full bg-brand-gradient transition-all duration-500 ease-out rounded-full"
                      style={{ width: `${metrics.progressPercent}%` }}
                    />
                  </div>
                  <div className="flex justify-between items-center mt-2">
                    <span className="text-[13px] text-text-secondary font-semibold">
                      {metrics.isCompleted
                        ? "Target reached!"
                        : metrics.dynamicMonthlyTarget !== null
                          ? `Need ${formatCurrency(metrics.dynamicMonthlyTarget)} / mo`
                          : "Flexible timeline"}
                    </span>
                    <span className="text-[13px] font-bold text-primary">
                      {metrics.progressPercent}%
                    </span>
                  </div>

                  {goal.targetDate && (
                    <div className="mt-3 pt-3 border-t border-border/50 flex items-center justify-between text-[12px] font-medium text-text-secondary">
                      <div className="flex items-center space-x-2">
                        <CalendarDays size={14} />
                        <span>
                          Target {DateUtils.formatDateOnly(goal.targetDate)}
                        </span>
                      </div>
                      {!metrics.isCompleted &&
                        metrics.remainingMonths !== null && (
                          <span>
                            {metrics.remainingMonths} mo
                            {metrics.remainingMonths === 1 ? "" : "s"} left
                          </span>
                        )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {/* Add/Edit Goal Sheet */}
        {isAddingGoal && (
          <SafeSheetLayout
            title={editingGoal ? "Edit Savings Goal" : "New Savings Goal"}
            onClose={() => {
              setIsAddingGoal(false);
              setEditingGoal(null);
              resetForm();
            }}
            footer={
              <button
                type="submit"
                form="savings-goal-form"
                disabled={!newGoalName.trim() || !newGoalTarget}
                className="w-full py-4 bg-brand-gradient text-black font-bold border-0 rounded-2xl text-[17px] shadow-sm disabled:opacity-50 transition-all flex items-center justify-center"
              >
                <Plus size={20} className="mr-2" strokeWidth={2.5} />{" "}
                {editingGoal ? "Save Changes" : "Save Goal"}
              </button>
            }
          >
            <form
              id="savings-goal-form"
              onSubmit={handleSaveGoal}
              className="space-y-4 pb-4"
            >
              <div>
                <label className="block text-[13px] font-bold text-text-secondary uppercase tracking-wider mb-2 ml-1">
                  Target Amount *
                </label>
                <input
                  type="number"
                  step="0.01"
                  required
                  value={newGoalTarget}
                  onChange={(e) => setNewGoalTarget(e.target.value)}
                  placeholder="0.00"
                  className="w-full min-w-0 bg-surface border border-border rounded-2xl px-4 py-3.5 text-[17px] text-text-primary placeholder:text-text-secondary/50 focus:outline-none focus:border-primary"
                />
              </div>
              <div>
                <label className="block text-[13px] font-bold text-text-secondary uppercase tracking-wider mb-2 ml-1">
                  Goal Name *
                </label>
                <input
                  type="text"
                  required
                  value={newGoalName}
                  onChange={(e) => setNewGoalName(e.target.value)}
                  placeholder="e.g. Emergency Fund, Vacation"
                  className="w-full min-w-0 bg-surface border border-border rounded-2xl px-4 py-3.5 text-[17px] text-text-primary placeholder:text-text-secondary/50 focus:outline-none focus:border-primary"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[12px] font-bold text-text-secondary uppercase tracking-wider mb-1.5 ml-1">
                    Start Date
                  </label>
                  <input
                    type="date"
                    max={getLocalTodayDate()}
                    value={newGoalStartDate}
                    onChange={(e) => {
                      const val = e.target.value;
                      if (val && val > getLocalTodayDate()) return;
                      setNewGoalStartDate(val);
                    }}
                    className="w-full bg-surface border border-border rounded-2xl px-3.5 py-3 text-[14px] text-text-primary"
                  />
                </div>
                <div>
                  <label className="block text-[12px] font-bold text-text-secondary uppercase tracking-wider mb-1.5 ml-1">
                    Target Date
                  </label>
                  <input
                    type="date"
                    value={newGoalTargetDate}
                    onChange={(e) => setNewGoalTargetDate(e.target.value)}
                    className="w-full bg-surface border border-border rounded-2xl px-3.5 py-3 text-[14px] text-text-primary"
                  />
                </div>
              </div>

              {!editingGoal && (
                <div>
                  <label className="block text-[13px] font-bold text-text-secondary uppercase tracking-wider mb-2 ml-1">
                    Initial Saved Amount (Optional)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    value={newGoalCurrent}
                    onChange={(e) => setNewGoalCurrent(e.target.value)}
                    placeholder="0.00"
                    className="w-full min-w-0 bg-surface border border-border rounded-2xl px-4 py-3.5 text-[16px] text-text-primary"
                  />
                </div>
              )}

              {previewMonthlyTarget !== null && (
                <div className="p-3.5 rounded-2xl bg-primary/10 border border-primary/20 flex justify-between items-center text-xs">
                  <span className="text-text-secondary font-semibold">
                    Initial Monthly Savings Target:
                  </span>
                  <span className="font-bold text-primary text-sm">
                    {formatCurrency(previewMonthlyTarget)} / mo
                  </span>
                </div>
              )}

              <div>
                <FieldLabel
                  className="block text-[13px] font-bold text-text-secondary uppercase tracking-wider mb-2 ml-1"
                >
                  Category
                </FieldLabel>
                <CategorySelect
                  value={selectedCategory}
                  onChange={(e: any) => setSelectedCategory(e.target.value)}
                  type="expense"
                  className="w-full bg-surface border border-border rounded-xl px-4 py-3 text-[15px] text-text-primary"
                />
              </div>

              <div>
                <label className="block text-[13px] font-bold text-text-secondary uppercase tracking-wider mb-2 ml-1">
                  Notes
                </label>
                <input
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Optional notes"
                  className="w-full bg-surface border border-border rounded-xl px-4 py-3 text-[15px] text-text-primary"
                />
              </div>
            </form>
          </SafeSheetLayout>
        )}

        {/* Goal Detail Sheet */}
        {selectedGoal &&
          (() => {
            const metrics = calculateSavingsGoalMetrics(
              selectedGoal,
              contributions,
            );
            const goalContribs = contributions
              .filter((c) => c.goalId === selectedGoal.id)
              .sort((a, b) => b.date.localeCompare(a.date));

            return (
              <SafeSheetLayout
                title={selectedGoal.name}
                onClose={() => {
                  setSelectedGoalId(null);
                  setShowConfirmGoalDelete(false);
                }}
                footer={
                  <div className="space-y-2.5">
                    <div className="flex space-x-2">
                      {selectedGoal.status !== "cancelled" && !metrics.isCompleted && (
                        <button
                          onClick={() => handleTogglePauseGoal(selectedGoal)}
                          className="flex-1 bg-surface border border-border text-text-secondary py-3 rounded-[16px] font-semibold text-xs flex items-center justify-center shadow-sm"
                        >
                          {selectedGoal.status === "paused" ? (
                            <>
                              <PlayCircle size={15} className="mr-1" /> Resume
                            </>
                          ) : (
                            <>
                              <PauseCircle size={15} className="mr-1" /> Pause
                            </>
                          )}
                        </button>
                      )}
                      {selectedGoal.status !== "cancelled" && (
                        <button
                          onClick={() => handleCancelGoal(selectedGoal)}
                          className="flex-1 bg-surface border border-border text-text-secondary py-3 rounded-[16px] font-semibold text-xs flex items-center justify-center shadow-sm"
                        >
                          <XCircle size={15} className="mr-1" /> Cancel
                        </button>
                      )}
                      <button
                        onClick={() => handleArchiveGoal(selectedGoal)}
                        className="flex-1 bg-surface border border-border text-text-secondary py-3 rounded-[16px] font-semibold text-xs flex items-center justify-center shadow-sm"
                      >
                        <Archive size={15} className="mr-1" /> Archive
                      </button>
                    </div>
                    <div className="flex space-x-3">
                      <button
                        onClick={() => handleOpenEditGoal(selectedGoal)}
                        className="flex-1 bg-surface border border-border text-text-primary py-3.5 rounded-[20px] font-bold flex items-center justify-center shadow-sm"
                      >
                        <Edit3 size={18} className="mr-2" /> Edit
                      </button>
                      {showConfirmGoalDelete ? (
                        <button
                          onClick={() => handleDeleteGoal(selectedGoal)}
                          className="flex-1 bg-danger text-white py-3.5 rounded-[20px] font-bold flex items-center justify-center shadow-sm"
                        >
                          Confirm Delete
                        </button>
                      ) : (
                        <button
                          onClick={() => setShowConfirmGoalDelete(true)}
                          className="flex-1 bg-danger-bg text-danger py-3.5 rounded-[20px] font-bold flex items-center justify-center shadow-sm"
                        >
                          <Trash2 size={18} className="mr-2" /> Delete
                        </button>
                      )}
                    </div>
                  </div>
                }
              >
                <div className="space-y-4 pb-4">
                  <div className="bg-surface rounded-[28px] border border-border p-6 text-center">
                    <p className="text-[13px] font-bold text-text-secondary uppercase tracking-wider mb-2">
                      {metrics.isCompleted
                        ? "Goal Reached!"
                        : "Total Saved"}
                    </p>
                    <div
                      className={`text-4xl font-bold mb-2 truncate ${
                        metrics.isCompleted
                          ? "text-success"
                          : "text-text-primary"
                      }`}
                    >
                      {formatCurrency(metrics.totalSaved)}
                    </div>
                    <p className="text-[15px] font-medium text-text-secondary mb-6">
                      of {formatCurrency(selectedGoal.targetAmount)} target ·{" "}
                      {formatCurrency(metrics.remainingAmount)} remaining
                    </p>
                    <div className="h-4 bg-background rounded-full overflow-hidden border border-border/50 mb-3">
                      <div
                        className="h-full bg-brand-gradient transition-all duration-500 ease-out rounded-full"
                        style={{ width: `${metrics.progressPercent}%` }}
                      />
                    </div>
                    <p className="text-[14px] font-bold text-primary">
                      {metrics.progressPercent}% Completed
                    </p>
                  </div>

                  <div className="bg-surface rounded-[24px] border border-border p-5 space-y-3.5">
                    <h3 className="text-[15px] font-semibold text-text-primary">
                      Savings Plan & Target Recalculation
                    </h3>

                    {metrics.initialMonthlyTarget !== null && (
                      <div className="flex justify-between items-center text-[14px]">
                        <span className="font-medium text-text-secondary">
                          Initial Monthly Target
                        </span>
                        <span className="font-bold text-text-primary">
                          {formatCurrency(metrics.initialMonthlyTarget)} / mo
                        </span>
                      </div>
                    )}

                    {metrics.dynamicMonthlyTarget !== null &&
                      !metrics.isCompleted && (
                        <div className="flex justify-between items-center text-[14px]">
                          <span className="font-medium text-text-secondary">
                            Updated Target ({metrics.remainingMonths} mo
                            {metrics.remainingMonths === 1 ? "" : "s"} left)
                          </span>
                          <span className="font-bold text-primary">
                            {formatCurrency(metrics.dynamicMonthlyTarget)} / mo
                          </span>
                        </div>
                      )}

                    {selectedGoal.targetDate && (
                      <div className="flex justify-between items-center text-[14px]">
                        <span className="font-medium text-text-secondary">
                          Target Date
                        </span>
                        <span className="font-bold text-text-primary">
                          {DateUtils.formatDateOnly(selectedGoal.targetDate)}
                        </span>
                      </div>
                    )}
                  </div>

                  {selectedGoal.status !== "cancelled" && (
                    <button
                      onClick={() => {
                        contribIdempotencyRef.current = uuidv4();
                        setContribKind("contribution");
                        setContribAmount(
                          metrics.dynamicMonthlyTarget &&
                            metrics.dynamicMonthlyTarget > 0
                            ? metrics.dynamicMonthlyTarget.toFixed(2)
                            : "",
                        );
                        setContribDate(DateUtils.todayCalendarDate());
                        setContribNotes("");
                        setIsAddingContrib(true);
                      }}
                      className="w-full py-4 bg-brand-gradient text-black rounded-[24px] font-bold text-[15px] flex items-center justify-center space-x-2 active:scale-95 transition-transform"
                    >
                      <Plus size={18} />
                      <span>Add Contribution / Withdrawal</span>
                    </button>
                  )}

                  <div>
                    <h3 className="text-[16px] font-bold text-text-primary mb-3">
                      Contributions History
                    </h3>
                    {goalContribs.length === 0 ? (
                      <p className="text-sm text-text-secondary text-center py-4">
                        No contributions recorded yet.
                      </p>
                    ) : (
                      <div className="space-y-2.5">
                        {goalContribs.map((c, idx) => (
                          <div
                            key={`${c.id || "contrib"}-${idx}`}
                            className="flex items-center justify-between p-3.5 bg-surface rounded-2xl border border-border/60"
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              <div
                                className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 ${
                                  c.kind === "withdrawal"
                                    ? "bg-danger/10 text-danger"
                                    : "bg-success-bg text-success"
                                }`}
                              >
                                {c.kind === "withdrawal" ? (
                                  <ArrowDownRight size={17} />
                                ) : (
                                  <ArrowUpRight size={17} />
                                )}
                              </div>
                              <div className="min-w-0">
                                <p className="text-sm font-bold text-text-primary truncate">
                                  {c.notes ||
                                    (c.kind === "withdrawal"
                                      ? "Withdrawal"
                                      : "Contribution")}
                                </p>
                                <p className="text-xs text-text-secondary">
                                  {DateUtils.formatDateOnly(c.date)}
                                </p>
                              </div>
                            </div>
                            <div className="flex items-center gap-2 shrink-0">
                              <span
                                className={`text-sm font-bold ${
                                  c.kind === "withdrawal"
                                    ? "text-danger"
                                    : "text-success"
                                }`}
                              >
                                {c.kind === "withdrawal" ? "-" : "+"}
                                {formatCurrency(c.amount)}
                              </span>
                              <button
                                onClick={() => handleDeleteContribution(c.id)}
                                className="p-1.5 rounded-lg text-text-secondary hover:text-danger"
                                title="Delete Entry"
                              >
                                <Trash2 size={14} />
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </SafeSheetLayout>
            );
          })()}

        {/* Add Contribution / Withdrawal Sheet */}
        {isAddingContrib && selectedGoal && (
          <SafeSheetLayout
            title={`Update ${selectedGoal.name}`}
            onClose={() => setIsAddingContrib(false)}
            zIndex={130}
            footer={
              <button
                type="submit"
                form="contrib-form"
                disabled={isSavingContrib || !contribAmount || Number(contribAmount) <= 0}
                className="w-full py-4 bg-brand-gradient text-black font-bold rounded-2xl text-[16px] disabled:opacity-50"
              >
                {isSavingContrib
                  ? "Saving..."
                  : contribKind === "contribution"
                    ? "Add Contribution"
                    : "Record Withdrawal"}
              </button>
            }
          >
            <form
              id="contrib-form"
              onSubmit={handleSaveContribution}
              className="space-y-4 p-2"
            >
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setContribKind("contribution")}
                  className={`py-2.5 rounded-xl text-xs font-bold border ${
                    contribKind === "contribution"
                      ? "bg-success-bg border-success/30 text-success"
                      : "bg-background border-border text-text-secondary"
                  }`}
                >
                  Contribution (+)
                </button>
                <button
                  type="button"
                  onClick={() => setContribKind("withdrawal")}
                  className={`py-2.5 rounded-xl text-xs font-bold border ${
                    contribKind === "withdrawal"
                      ? "bg-danger-bg border-danger/30 text-danger"
                      : "bg-background border-border text-text-secondary"
                  }`}
                >
                  Withdrawal (-)
                </button>
              </div>

              <div>
                <label className="block text-xs font-semibold text-text-secondary uppercase tracking-wider mb-1.5">
                  Amount *
                </label>
                <div className="relative">
                  <span className="absolute left-4 top-1/2 -translate-y-1/2 text-lg font-bold text-text-primary">
                    {getCurrencyConfig().symbol}
                  </span>
                  <input
                    type="number"
                    step="0.01"
                    required
                    value={contribAmount}
                    onChange={(e) => setContribAmount(e.target.value)}
                    className="w-full pl-10 pr-4 py-3 bg-background border border-border rounded-xl text-lg font-bold"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-text-secondary uppercase tracking-wider mb-1.5">
                  Date *
                </label>
                <input
                  type="date"
                  max={getLocalTodayDate()}
                  required
                  value={contribDate}
                  onChange={(e) => {
                    const val = e.target.value;
                    if (val && val > getLocalTodayDate()) return;
                    setContribDate(val);
                  }}
                  className="w-full px-4 py-3 bg-background border border-border rounded-xl text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-text-secondary uppercase tracking-wider mb-1.5">
                  Notes
                </label>
                <input
                  type="text"
                  value={contribNotes}
                  onChange={(e) => setContribNotes(e.target.value)}
                  placeholder="Optional note"
                  className="w-full px-4 py-3 bg-background border border-border rounded-xl text-sm"
                />
              </div>
            </form>
          </SafeSheetLayout>
        )}

      </main>
    </div>
  );
}
