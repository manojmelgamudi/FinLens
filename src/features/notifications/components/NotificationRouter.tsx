import React, { useState, useEffect } from "react";
import { isSpending, isIncome } from "@/src/features/core/utils/transactionClassification";
import { useNavigate, useParams } from "react-router-dom";
import { useNotificationStore } from "../store/NotificationStore";
import { db } from "@/src/features/core/db/db";
import { useLiveQuery } from "dexie-react-hooks";
import { motion } from "motion/react";
import { ArrowLeft, AlertCircle, ExternalLink, Calendar, CreditCard, Tag, User, RefreshCw, Hash, FileText } from "lucide-react";
import { formatCurrency } from "@/src/features/core/utils/utils";

export function NotificationRouter({ type }: { type: string }) {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { clearPendingNavigation } = useNotificationStore();

  const [loading, setLoading] = useState(true);
  const [entity, setEntity] = useState<any>(null);

  useEffect(() => {
    clearPendingNavigation();
  }, [clearPendingNavigation]);

  useEffect(() => {
    let isMounted = true;
    async function loadEntity() {
      if (!id) return;
      try {
        let data = null;
        switch (type) {
          case "transaction":
            data = await db.transactions.get(id);
            break;
          case "bill":
            data = await db.recurringItems.get(id);
            break;
          case "budget":
            data = await db.budgets.get(id);
            break;
          case "person":
            data = await db.people.get(id);
            break;
          case "saving":
            data = await db.savingsGoals.get(id);
            break;
        }
        if (isMounted) {
          setEntity(data || null);
          setLoading(false);
        }
      } catch (e) {
        if (isMounted) {
          setEntity(null);
          setLoading(false);
        }
      }
    }
    loadEntity();
    return () => { isMounted = false; };
  }, [id, type]);

  const getParentRoute = () => {
    switch (type) {
      case "transaction": return "/transactions";
      case "bill": return "/recurring";
      case "budget": return "/budgets";
      case "person": return "/people";
      case "saving": return "/savings";
      default: return "/";
    }
  };

  const parentRoute = getParentRoute();

  if (loading) {
    return (
      <div className="flex-1 w-full max-w-md mx-auto h-full bg-background relative flex items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
      </div>
    );
  }

  if (!entity || entity.isDeleted) {
    return (
      <div className="flex-1 w-full max-w-md mx-auto h-full bg-background relative flex flex-col">
 <header className="px-5 pb-4 pt-safe-top-16 glass-header sticky top-0 z-10 flex items-center">
          <button
            onClick={() => navigate(parentRoute, { replace: true })}
            className="p-2 -ml-2 mr-2 text-text-primary hover:bg-surface rounded-full transition-colors"
          >
            <ArrowLeft size={24} />
          </button>
          <h1 className="text-[28px] font-bold text-text-primary tracking-tight">
            Not Found
          </h1>
        </header>
        <div className="flex-1 px-6 pt-12 pb-4 flex flex-col">
        
        <div className="flex-1 flex flex-col items-center justify-center text-center max-w-sm mx-auto w-full">
          <div className="w-20 h-20 rounded-3xl bg-red-500/10 text-red-500 flex items-center justify-center mb-6">
            <AlertCircle size={40} />
          </div>
          <h1 className="text-2xl font-bold text-text-primary mb-3">Item Not Found</h1>
          <p className="text-text-secondary mb-8 leading-relaxed">
            This item is no longer available. It may have been deleted or moved.
          </p>
          <div className="w-full space-y-3">
            <button
              onClick={() => navigate(-1)}
              className="w-full py-4 bg-primary text-primary-foreground font-bold rounded-2xl hover:opacity-90 transition-opacity"
            >
              Go Back
            </button>
            <button
              onClick={() => navigate(parentRoute, { replace: true })}
              className="w-full py-4 bg-surface text-text-primary font-bold rounded-2xl border border-border hover:bg-black/5 dark:hover:bg-white/5 transition-colors"
            >
              View Related Page
            </button>
          </div>
        </div>
      </div>
      </div>
    );
  }

  const renderDetails = () => {
    switch (type) {
      case "transaction":
        return (
          <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
            <div className="text-center py-6">
              <span className={`inline-block px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider mb-4 ${
                isIncome(entity) ? "bg-green-500/10 text-green-500" :
                isSpending(entity) ? "bg-red-500/10 text-red-500" :
                "bg-blue-500/10 text-blue-500"
              }`}>
                {entity.type}
              </span>
              <h2 className="text-4xl font-black text-text-primary mb-2">
                {formatCurrency(entity.amount)}
              </h2>
              {entity.date && (
                <p className="text-text-secondary font-medium">
                  {new Date(entity.date).toLocaleDateString(undefined, { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}
                </p>
              )}
            </div>
            
            <div className="bg-surface rounded-3xl p-6 border border-border/50 shadow-sm space-y-4">
              {entity.category && (
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3 text-text-secondary">
                    <Tag size={20} />
                    <span className="font-medium">Category</span>
                  </div>
                  <span className="font-bold text-text-primary capitalize">{entity.category}</span>
                </div>
              )}
              {entity.accountId && (
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3 text-text-secondary">
                    <CreditCard size={20} />
                    <span className="font-medium">Account</span>
                  </div>
                  <span className="font-bold text-text-primary capitalize">{entity.accountId.replace("_", " ")}</span>
                </div>
              )}
              {entity.personId && (
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3 text-text-secondary">
                    <User size={20} />
                    <span className="font-medium">Person</span>
                  </div>
                  <span className="font-bold text-text-primary capitalize">{entity.personId}</span>
                </div>
              )}
              {entity.note && (
                <div className="pt-4 mt-4 border-t border-border/50">
                  <div className="flex items-start gap-3 text-text-secondary mb-2">
                    <FileText size={20} />
                    <span className="font-medium">Transaction Label / Notes</span>
                  </div>
                  <p className="text-text-primary bg-background rounded-2xl p-4">{entity.note}</p>
                </div>
              )}
            </div>
          </div>
        );
      
      case "bill":
        return (
          <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
            <div className="text-center py-6">
              <span className={`inline-block px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider mb-4 ${
                entity.status === "active" ? "bg-green-500/10 text-green-500" : "bg-text-secondary/20 text-text-secondary"
              }`}>
                {entity.status}
              </span>
              <h2 className="text-3xl font-bold text-text-primary mb-2">
                {entity.name}
              </h2>
              {entity.nextDueDate && (
                <p className="text-primary font-bold">
                  Next Due: {new Date(entity.nextDueDate).toLocaleDateString()}
                </p>
              )}
            </div>

            <div className="bg-surface rounded-3xl p-6 border border-border/50 shadow-sm space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3 text-text-secondary">
                  <RefreshCw size={20} />
                  <span className="font-medium">Frequency</span>
                </div>
                <span className="font-bold text-text-primary capitalize">{entity.frequency}</span>
              </div>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3 text-text-secondary">
                  <Tag size={20} />
                  <span className="font-medium">Type</span>
                </div>
                <span className="font-bold text-text-primary capitalize">{entity.type.replace("_", " ")}</span>
              </div>
            </div>
          </div>
        );

      // Simple generic fallback for other types
      default:
        return (
          <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
            <div className="text-center py-6">
              <h2 className="text-3xl font-bold text-text-primary mb-2">
                {entity.name || "Details"}
              </h2>
              <p className="text-text-secondary font-medium capitalize">
                {type}
              </p>
            </div>
            <div className="bg-surface rounded-3xl p-6 border border-border/50 shadow-sm space-y-4">
              {Object.entries(entity).map(([key, value]) => {
                if (key === "id" || key === "createdAt" || key === "updatedAt" || typeof value === "object") return null;
                return (
                  <div key={key} className="flex items-center justify-between">
                    <span className="font-medium text-text-secondary capitalize">{key.replace(/([A-Z])/g, ' $1').trim()}</span>
                    <span className="font-bold text-text-primary truncate max-w-[200px] text-right">{String(value)}</span>
                  </div>
                );
              })}
            </div>
          </div>
        );
    }
  };

  return (
    <div className="flex-1 w-full max-w-md mx-auto h-full bg-background relative overflow-y-auto overflow-x-hidden">
 <header className="px-5 pb-4 pt-safe-top-16 glass-header sticky top-0 z-10 flex items-center">
        <button
          onClick={() => navigate(parentRoute, { replace: true })}
          className="p-2 -ml-2 mr-2 text-text-primary hover:bg-surface rounded-full transition-colors"
        >
          <ArrowLeft size={24} />
        </button>
        <h1 className="text-[28px] font-bold text-text-primary tracking-tight capitalize">
          {type} Details
        </h1>
      </header>
      
      <div className="p-6">
        {renderDetails()}
        
        <div className="mt-8">
          <button
            onClick={() => navigate(parentRoute, { replace: true })}
            className="w-full py-4 bg-primary text-primary-foreground font-bold rounded-2xl hover:opacity-90 transition-opacity flex items-center justify-center gap-2 shadow-xl shadow-primary/20"
          >
            <ExternalLink size={20} />
            View all {type}s
          </button>
        </div>
      </div>
    </div>
  );
}
