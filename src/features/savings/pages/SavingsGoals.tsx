import { v4 as uuidv4 } from "uuid";
import { EventBus } from "@/src/features/core/services/EventBus";
import React, { useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { db } from "@/src/features/core/db/db";
import { useToast } from "@/src/features/core/context/ToastContext";
import { SavingsGoal, Transaction } from "@/src/features/core/types/types";
import {
  ChevronLeft,
  Plus,
  Target,
  Edit3,
  Trash2,
  CalendarDays,
  TrendingUp,
  AlertCircle,
  Wallet
} from "lucide-react";
import { useNavigate, useLocation } from "react-router-dom";
import { DateUtils } from "@/src/features/core/utils/dateUtils";
import { FieldLabel } from "@/src/features/core/components/FieldLabel";
import { formatCurrency } from "@/src/features/core/utils/utils";
import { AppLayout } from "@/src/features/core/components/AppLayout";
import { TransactionEngine } from "@/src/features/timeline/utils/transactions";
import { SafeSheetLayout } from "@/src/features/core/components/SafeSheetLayout";

const toLocalDatetime = (isoString?: string) => {
  if (!isoString) return "";
  const d = new Date(isoString);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 16);
};

export function SavingsGoals() {
  const navigate = useNavigate();
  const goals = useLiveQuery(() => db.savingsGoals.filter((g) => !g.isDeleted).toArray()) || [];
  const transactions = useLiveQuery(() => db.transactions.where("type").equals("saving").toArray()) || [];

  const [isAddingGoal, setIsAddingGoal] = useState(false);
  const [showAdvanced, setShowAdvanced] = useState(false);
  const { toast } = useToast();
  
  // Goal Form State
  const [newGoalName, setNewGoalName] = useState("");
  const [newGoalTarget, setNewGoalTarget] = useState("");
  const [newGoalCurrent, setNewGoalCurrent] = useState("");
  const [newGoalContribution, setNewGoalContribution] = useState("");
  const [newGoalDate, setNewGoalDate] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("");
  
  const [selectedGoal, setSelectedGoal] = useState<SavingsGoal | null>(null);
  const [showConfirmGoalDelete, setShowConfirmGoalDelete] = useState(false);
  const [editingGoal, setEditingGoal] = useState<SavingsGoal | null>(null);
  
  const location = useLocation();
  const hasOpenedRef = React.useRef(false);

  React.useEffect(() => {
    if (location.state?.openEntityId && goals.length > 0 && !hasOpenedRef.current) {
      const goal = goals.find((g) => g.id === location.state.openEntityId);
      if (goal) {
        hasOpenedRef.current = true;
        setSelectedGoal(goal);
      }
    }
  }, [location.state, goals]);

  const handleOpenEditGoal = (goal: SavingsGoal) => {
    setEditingGoal(goal);
    setNewGoalName(goal.name);
    setNewGoalTarget(goal.targetAmount.toString());
    setNewGoalCurrent(goal.currentAmount ? goal.currentAmount.toString() : "");
    setNewGoalContribution(goal.plannedContribution ? goal.plannedContribution.toString() : "");
    setNewGoalDate(goal.targetDate ? toLocalDatetime(goal.targetDate) : "");
    setShowAdvanced(!!goal.targetDate);
    setIsAddingGoal(true);
  };

  const handleDeleteGoal = async (goal: SavingsGoal) => {
    if (!confirm("Are you sure you want to delete this goal? All contributions will also be removed.")) return;
    await db.savingsGoals.update(goal.id, { isDeleted: true, updatedAt: Date.now() });
    EventBus.emit("savings_goal_deleted", goal);
    
    // Soft-delete all associated transactions
    const goalTxs = transactions.filter(t => t.savingsGoalId === goal.id);
    for (const tx of goalTxs) {
      await TransactionEngine.update(tx.id!, { isDeleted: true });
    }
    toast("Goal deleted", "success");
    setSelectedGoal(null);
    setShowConfirmGoalDelete(false);
  };

  const handleSaveGoal = async () => {
    if (!newGoalName || !newGoalTarget) return;
    
    const baseFields = {
      name: newGoalName,
      targetAmount: Number(newGoalTarget),
      currentAmount: newGoalCurrent ? Number(newGoalCurrent) : 0,
      plannedContribution: newGoalContribution ? Number(newGoalContribution) : 0,
      contributionFrequency: "monthly" as const,
      targetDate: newGoalDate ? new Date(newGoalDate).toISOString() : undefined,
      updatedAt: Date.now(),
    };

    if (editingGoal) {
      await db.savingsGoals.update(editingGoal.id, baseFields);
      const updatedGoal = await db.savingsGoals.get(editingGoal.id);
      if (updatedGoal) EventBus.emit("savings_goal_updated", updatedGoal);
      
      if (selectedGoal?.id === editingGoal.id) {
        setSelectedGoal({ ...selectedGoal, ...baseFields });
      }
    } else {
      const goal: SavingsGoal = {
        id: uuidv4(),
        ...baseFields,
        status: "active",
        createdAt: Date.now(),
      };
      await db.savingsGoals.add(goal);
    }
    
    toast(editingGoal ? "Goal updated" : "Goal added", "success");
    setIsAddingGoal(false);
    setEditingGoal(null);
    resetForm();
  };

  const resetForm = () => {
    setNewGoalName("");
    setNewGoalTarget("");
    setNewGoalCurrent("");
    setNewGoalContribution("");
    setNewGoalDate("");
    setShowAdvanced(false);
  };

  const getGoalAnalytics = (goal: SavingsGoal) => {
    const goalTxs = transactions.filter((t) => t.savingsGoalId === goal.id && !t.isDeleted);
    const txTotal = goalTxs.reduce((acc, t) => acc + Number(t.amount), 0);
    
    const current = (goal.currentAmount || 0) + txTotal;
    const remaining = Math.max(0, goal.targetAmount - current);
    
    let progress = (current / Number(goal.targetAmount)) * 100;
    if (isNaN(progress)) progress = 0;
    progress = Math.min(progress, 100);

    const contribution = goal.plannedContribution || 0;
    
    let estimatedCompletionDate: Date | null = null;
    if (remaining > 0 && contribution > 0) {
      const monthsNeeded = Math.ceil(remaining / contribution);
      estimatedCompletionDate = new Date();
      estimatedCompletionDate.setMonth(estimatedCompletionDate.getMonth() + monthsNeeded);
    } else if (remaining === 0) {
      estimatedCompletionDate = new Date(); // Completed now
    }

    let requiredContribution = 0;
    let contributionGap = 0;

    if (goal.targetDate && remaining > 0) {
      const target = new Date(goal.targetDate);
      const now = new Date();
      const monthsDiff = (target.getFullYear() - now.getFullYear()) * 12 + target.getMonth() - now.getMonth();
      if (monthsDiff > 0) {
        requiredContribution = remaining / monthsDiff;
        if (contribution < requiredContribution) {
          contributionGap = requiredContribution - contribution;
        }
      } else {
        requiredContribution = remaining; // Due this month
        contributionGap = requiredContribution - contribution;
      }
    }

    return { 
      current, 
      progress, 
      remaining, 
      contribution, 
      estimatedCompletionDate, 
      requiredContribution, 
      contributionGap 
    };
  };

  return (
    <div className="flex flex-col absolute inset-0 w-full min-h-0 bg-background overflow-hidden">
      <div className="bg-background">
        <header className="sticky top-0 z-30 flex flex-col bg-gradient-to-br from-blue-600 via-cyan-500 to-emerald-400 dark:from-[#146BC5] dark:via-[#1499B6] dark:to-[#13B78A] rounded-b-[32px] shadow-sm dark:shadow-[0_12px_32px_rgba(0,0,0,0.18)]">
          <div className="px-6 pt-28 pb-6 flex items-center justify-between">
            <div className="flex items-center min-w-0 flex-1">
              <button
                onClick={() => navigate(-1)}
                className="p-2 -ml-2 mr-2 text-white hover:bg-surface/20 rounded-full transition-colors shrink-0"
              >
                <ChevronLeft size={24} />
              </button>
              <h1 className="text-[28px] font-bold text-white tracking-wide truncate min-w-0 pr-4">
                Goals
              </h1>
            </div>
            <button
              onClick={() => setIsAddingGoal(true)}
              className="w-10 h-10 rounded-full bg-surface/20 dark:bg-[#0F1728]/72 border border-transparent dark:border-white/10 text-white flex items-center justify-center hover:bg-surface/30 dark:hover:bg-white/10 transition-colors"
            >
              <Plus size={20} />
            </button>
          </div>
        </header>
      </div>

      <main className="flex-1 overflow-y-auto overflow-x-hidden no-scrollbar px-5 py-6 pb-[calc(env(safe-area-inset-bottom,0px)+1.5rem)] space-y-4 bg-background">
      {goals.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16 text-center bg-surface rounded-[32px] border border-border">
          <div className="w-16 h-16 bg-background rounded-full flex items-center justify-center mb-4 text-text-secondary border border-border">
            <Target size={28} strokeWidth={1.5} />
          </div>
          <h3 className="text-[17px] font-bold text-text-primary mb-1">No goals yet</h3>
          <p className="text-[14px] text-text-secondary max-w-[200px] leading-relaxed mb-6">
            Create a goal to start saving for your future.
          </p>
          <button
            onClick={() => setIsAddingGoal(true)}
            className="px-6 py-2.5 bg-brand-gradient text-black font-bold border-0 rounded-2xl shadow-sm hover:opacity-90 active:scale-95 transition-all"
          >
            Create Goal
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {goals.map((goal) => {
            const { current, progress, contribution, estimatedCompletionDate } = getGoalAnalytics(goal);
            return (
              <div
                key={goal.id}
                className="bg-surface rounded-[28px] border border-border p-5 relative overflow-hidden cursor-pointer"
                onClick={() => setSelectedGoal(goal)}
              >
                <div className="flex items-center justify-between mb-4 min-w-0">
                  <div className="flex items-center space-x-3 min-w-0 flex-1">
                    <div className="w-12 h-12 rounded-2xl shrink-0 bg-primary/10 text-primary flex items-center justify-center">
                      <Target size={24} />
                    </div>
                    <div className="min-w-0 flex-1 pr-3">
                      <h3 className="text-[17px] font-bold text-text-primary leading-tight truncate">
                        {goal.name}
                      </h3>
                      <div className="flex items-center space-x-2 mt-1">
                        <p className="text-[13px] text-text-secondary truncate font-medium">
                          {formatCurrency(current)} / {formatCurrency(goal.targetAmount)}
                        </p>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Progress Bar */}
                <div className="h-3 bg-background rounded-full overflow-hidden border border-border/50">
                  <div
                    className="h-full bg-brand-gradient transition-all duration-1000 ease-out rounded-full"
                    style={{ width: `${progress}%` }}
                  />
                </div>
                <div className="flex justify-between items-center mt-2">
                  <span className="text-[13px] text-text-secondary font-semibold">
                    {contribution > 0 ? `${formatCurrency(contribution)} / month` : "No contribution"}
                  </span>
                  <span className="text-[13px] font-bold text-primary">
                    {progress.toFixed(0)}%
                  </span>
                </div>
                
                {estimatedCompletionDate && current < goal.targetAmount && (
                  <div className="mt-3 pt-3 border-t border-border/50 flex items-center space-x-2 text-[12px] font-medium text-text-secondary">
                    <CalendarDays size={14} />
                    <span>Est. {estimatedCompletionDate.toLocaleDateString('en-US', { month: 'short', year: 'numeric' })}</span>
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
              onClick={handleSaveGoal}
              disabled={!newGoalName || !newGoalTarget || !newGoalDate}
              className="w-full py-4 bg-brand-gradient text-black font-bold border-0 rounded-2xl text-[17px] shadow-sm disabled:opacity-50 transition-all flex items-center justify-center"
            >
              <Plus size={20} className="mr-2" strokeWidth={2.5} /> {editingGoal ? "Save Changes" : "Save Goal"}
            </button>
          }
        >
          <div className="space-y-4">
            <div>
              <label className="block text-[13px] font-bold text-text-secondary uppercase tracking-wider mb-2 ml-1">Goal Name</label>
              <input
                type="text"
                value={newGoalName}
                onChange={(e) => setNewGoalName(e.target.value)}
                placeholder="e.g. Emergency Fund"
                className="w-full min-w-0 bg-surface border border-border rounded-2xl px-4 py-3.5 text-[17px] text-text-primary placeholder:text-text-secondary/50 focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary transition-all"
              />
            </div>
            <div>
              <label className="block text-[13px] font-bold text-text-secondary uppercase tracking-wider mb-2 ml-1">Target Amount</label>
              <input
                type="number"
                value={newGoalTarget}
                onChange={(e) => setNewGoalTarget(e.target.value)}
                placeholder="0.00"
                className="w-full min-w-0 bg-surface border border-border rounded-2xl px-4 py-3.5 text-[17px] text-text-primary placeholder:text-text-secondary/50 focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary transition-all"
              />
            </div>
            <div>
              <label className="block text-[13px] font-bold text-text-secondary uppercase tracking-wider mb-2 ml-1">Already Saved</label>
              <input
                type="number"
                value={newGoalCurrent}
                onChange={(e) => setNewGoalCurrent(e.target.value)}
                placeholder="0.00"
                className="w-full min-w-0 bg-surface border border-border rounded-2xl px-4 py-3.5 text-[17px] text-text-primary placeholder:text-text-secondary/50 focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary transition-all"
              />
            </div>
            <div>
              <label className="block text-[13px] font-bold text-text-secondary uppercase tracking-wider mb-2 ml-1">Monthly Contribution</label>
              <input
                type="number"
                value={newGoalContribution}
                onChange={(e) => setNewGoalContribution(e.target.value)}
                placeholder="e.g. 20000"
                className="w-full min-w-0 bg-surface border border-border rounded-2xl px-4 py-3.5 text-[17px] text-text-primary placeholder:text-text-secondary/50 focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary transition-all"
              />
            </div>

            {!showAdvanced ? (
              <button onClick={() => setShowAdvanced(true)} className="w-full py-2 text-primary font-semibold text-[14px]">
                Show More Options
              </button>
            ) : (
              <div className="animate-in fade-in space-y-4 pt-2">
                <div>
                  <FieldLabel required>Category</FieldLabel>
                  <select
                    value={selectedCategory}
                    onChange={(e) => setSelectedCategory(e.target.value)}
                    className="w-full bg-surface border border-border rounded-xl px-4 py-3 text-[16px] text-text-primary focus:outline-none appearance-none"
                  >
                    <option value="" disabled>Select a Category...</option>
                    <option value="Savings">Savings</option>
                    <option value="Emergency Fund">Emergency Fund</option>
                    <option value="Vacation">Vacation</option>
                    <option value="Vehicle">Vehicle</option>
                    <option value="Housing">Housing</option>
                  </select>
                </div>
                <div>
                  <FieldLabel required>Target Date</FieldLabel>
                  <input
                    type="datetime-local"
                    value={newGoalDate}
                    onChange={(e) => setNewGoalDate(e.target.value)}
                    className="block w-full max-w-full overflow-hidden appearance-none min-w-0 bg-surface border border-border rounded-2xl px-4 py-3.5 text-[17px] text-text-primary focus:outline-none focus:border-primary transition-all [&::-webkit-calendar-picker-indicator]:dark:invert"
                  />
                </div>
              </div>
            )}
          </div>
        </SafeSheetLayout>
      )}

      {/* Goal Detail Sheet */}
      {selectedGoal && (() => {
        const analytics = getGoalAnalytics(selectedGoal);
        return (
          <SafeSheetLayout
            title={selectedGoal.name}
            onClose={() => { setSelectedGoal(null); setShowConfirmGoalDelete(false); }}
            footer={
              <div className="flex space-x-3">
                <button
                  onClick={() => handleOpenEditGoal(selectedGoal)}
                  className="flex-1 bg-surface border border-border text-text-primary py-4 rounded-[20px] font-bold flex items-center justify-center shadow-sm"
                >
                  <Edit3 size={20} className="mr-2" /> Edit
                </button>
                {showConfirmGoalDelete ? (
                  <button
                    onClick={() => handleDeleteGoal(selectedGoal)}
                    className="flex-1 bg-danger text-white py-4 rounded-[20px] font-bold flex items-center justify-center shadow-sm"
                  >
                    Confirm Delete
                  </button>
                ) : (
                  <button
                    onClick={() => setShowConfirmGoalDelete(true)}
                    className="flex-1 bg-danger-bg text-danger py-4 rounded-[20px] font-bold flex items-center justify-center shadow-sm"
                  >
                    <Trash2 size={20} className="mr-2" /> Delete
                  </button>
                )}
              </div>
            }
          >
            <div className="space-y-4">
              
              <div className="bg-surface rounded-[28px] border border-border p-6 text-center">
                <p className="text-[13px] font-bold text-text-secondary uppercase tracking-wider mb-2">Current Progress</p>
                <div className="text-4xl font-bold text-text-primary mb-2 truncate">
                  {formatCurrency(analytics.current)}
                </div>
                <p className="text-[15px] font-medium text-text-secondary mb-6">
                  of {formatCurrency(selectedGoal.targetAmount)} target
                </p>
                <div className="h-4 bg-background rounded-full overflow-hidden border border-border/50 mb-3">
                  <div
                    className="h-full bg-brand-gradient transition-all duration-1000 ease-out rounded-full"
                    style={{ width: `${analytics.progress}%` }}
                  />
                </div>
                <p className="text-[14px] font-bold text-primary">
                  {analytics.progress.toFixed(1)}% Completed
                </p>
              </div>

              {/* Planning & Status Details */}
              <div className="bg-surface rounded-[24px] border border-border p-5 space-y-4">
                <h3 className="text-[15px] font-semibold text-text-primary">Goal Planning</h3>
                
                <div className="flex justify-between items-center text-[14px]">
                  <span className="font-medium text-text-secondary">Planned Contribution</span>
                  <span className="font-bold text-text-primary">{formatCurrency(analytics.contribution)} / mo</span>
                </div>
                
                {analytics.estimatedCompletionDate && (
                  <div className="flex justify-between items-center text-[14px]">
                    <span className="font-medium text-text-secondary">Est. Completion</span>
                    <span className="font-bold text-text-primary">
                      {analytics.estimatedCompletionDate.toLocaleDateString('en-US', { month: 'short', year: 'numeric' })}
                    </span>
                  </div>
                )}
                
                {selectedGoal.targetDate && (
                  <div className="flex justify-between items-center text-[14px]">
                    <span className="font-medium text-text-secondary">Target Date</span>
                    <span className="font-bold text-text-primary">
                      {new Date(selectedGoal.targetDate).toLocaleDateString('en-US', { month: 'short', year: 'numeric' })}
                    </span>
                  </div>
                )}

                {analytics.contributionGap > 0 && (
                  <div className="mt-2 pt-3 border-t border-border/50">
                    <div className="bg-danger/5 border border-danger/20 rounded-xl p-3 flex items-start space-x-2">
                      <AlertCircle size={16} className="text-danger shrink-0 mt-0.5" />
                      <div>
                        <span className="block text-[13px] font-bold text-danger mb-1">Contribution Gap</span>
                        <span className="block text-[12px] text-danger/80">
                          To reach your goal by the target date, you need to contribute <strong>{formatCurrency(analytics.requiredContribution)}</strong> per month.
                        </span>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* Add Contribution Button */}
              <button 
                onClick={() => navigate(`/add?type=saving&savingsGoalId=${selectedGoal.id}&amount=${analytics.contribution || 0}&category=${encodeURIComponent(selectedGoal.name)}`)}
                className="w-full py-4 bg-brand-gradient text-black rounded-[24px] font-bold text-[15px] flex items-center justify-center space-x-2 active:scale-95 transition-transform"
              >
                <Wallet size={20} className="text-text-primary" />
                <span>Add Contribution</span>
              </button>

            </div>
          </SafeSheetLayout>
        );
      })()}
      </main>
    </div>
  );
}
