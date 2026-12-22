import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useLiveQuery } from "dexie-react-hooks";
import {
  ChevronLeft,
  Search,
  Archive,
  Landmark,
  RotateCcw,
  Repeat,
  Receipt,
  Target,
  Briefcase,
  Handshake,
} from "lucide-react";
import { db } from "@/src/features/core/db/db";
import { motion, AnimatePresence } from "motion/react";
import { Loan, ModuleIdentifier } from "@/src/features/core/types/types";
import { LoanDetailSheet } from "@/src/features/loans/pages/Loans";
import { TransactionLifecycleService } from "@/src/features/core/services/TransactionLifecycleService";
import { useToast } from "@/src/features/core/context/ToastContext";

type ArchivedItemType =
  | "person"
  | "loan"
  | "agreement"
  | "recurring"
  | "transaction"
  | "savings"
  | "investment";

interface ArchivedAccountEntry {
  id: string;
  name: string;
  subtitle: string;
  avatarUrl?: string;
  type: ArchivedItemType;
  module: ModuleIdentifier;
  recordType?: "person" | "agreement" | "debt" | "template" | "transaction" | "goal" | "investment";
  link: string;
}

export function ArchivedPeople() {
  const navigate = useNavigate();
  const { toast } = useToast();
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedLoan, setSelectedLoan] = useState<Loan | null>(null);
  const [restoringKey, setRestoringKey] = useState<string | null>(null);

  const debtRepayments =
    useLiveQuery(() =>
      db.debtRepayments.filter((r) => !r.isDeleted).toArray(),
    ) || [];

  const archivedPeople =
    useLiveQuery(() =>
      db.people
        .filter((p) => !!p.isArchived && !p.isDeleted && !p.isGroupOnly)
        .toArray(),
    ) || [];

  const archivedLoans =
    useLiveQuery(() =>
      db.loans.filter((l) => !l.isDeleted && !!l.isArchived).toArray(),
    ) || [];

  const archivedAgreements =
    useLiveQuery(() =>
      db.peopleAgreements.filter((a) => !a.isDeleted && !!a.isArchived).toArray(),
    ) || [];

  const archivedRecurring =
    useLiveQuery(() =>
      db.recurringItems.filter((r) => !r.isDeleted && !!r.isArchived).toArray(),
    ) || [];

  const archivedTransactions =
    useLiveQuery(() =>
      db.transactions.filter((t) => !t.isDeleted && !!t.isArchived).toArray(),
    ) || [];

  const archivedGoals =
    useLiveQuery(() =>
      db.savingsGoals.filter((g) => !g.isDeleted && !!g.isArchived).toArray(),
    ) || [];

  const archivedInvestments =
    useLiveQuery(() =>
      db.investments.filter((i) => !i.isDeleted && !!i.isArchived).toArray(),
    ) || [];

  const allArchived: ArchivedAccountEntry[] = [
    ...archivedPeople.map((p) => ({
      id: p.id,
      name: p.name,
      subtitle: "Archived Person",
      avatarUrl: p.avatarUrl,
      type: "person" as const,
      module: "people" as const,
      recordType: "person" as const,
      link: `/person/${p.id}`,
    })),
    ...archivedAgreements.map((a) => ({
      id: a.id,
      name: a.title || "Person Agreement",
      subtitle: "Archived Agreement",
      type: "agreement" as const,
      module: "people" as const,
      recordType: "agreement" as const,
      link: `/person/${a.personId}`,
    })),
    ...archivedLoans.map((l) => ({
      id: l.id,
      name: l.name,
      subtitle: "Archived Debt",
      type: "loan" as const,
      module: "debts" as const,
      recordType: "debt" as const,
      link: "/loans",
    })),
    ...archivedRecurring.map((r) => ({
      id: r.id,
      name: r.name,
      subtitle: `Archived Recurring · ${r.category}`,
      type: "recurring" as const,
      module: "recurring" as const,
      recordType: "template" as const,
      link: "/recurring",
    })),
    ...archivedTransactions.map((t) => ({
      id: t.id,
      name: t.title || t.category || "Transaction",
      subtitle: `Archived Transaction · ${t.date}`,
      type: "transaction" as const,
      module: "transactions" as const,
      recordType: "transaction" as const,
      link: "/transactions",
    })),
    ...archivedGoals.map((g) => ({
      id: g.id,
      name: g.name,
      subtitle: "Archived Savings Goal",
      type: "savings" as const,
      module: "savings" as const,
      recordType: "goal" as const,
      link: "/savings",
    })),
    ...archivedInvestments.map((i) => ({
      id: i.id,
      name: i.name,
      subtitle: "Archived Investment",
      type: "investment" as const,
      module: "investments" as const,
      recordType: "investment" as const,
      link: "/investments",
    })),
  ];

  const filteredAccounts = allArchived.filter((a) =>
    a.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    a.subtitle.toLowerCase().includes(searchTerm.toLowerCase()),
  );

  const handleRestore = async (
    e: React.MouseEvent,
    account: ArchivedAccountEntry,
  ) => {
    e.stopPropagation();
    const key = `${account.type}-${account.id}`;
    if (restoringKey) return;
    setRestoringKey(key);
    try {
      await TransactionLifecycleService.restore({
        module: account.module,
        recordId: account.id,
        recordType: account.recordType,
      });
      toast(`${account.name} restored`, "success");
    } catch (err: any) {
      toast(err?.message || "Failed to restore record", "error");
    } finally {
      setRestoringKey(null);
    }
  };

  const renderIcon = (account: ArchivedAccountEntry) => {
    if (account.type === "person") {
      return (
        <div className="w-12 h-12 bg-border rounded-full flex items-center justify-center text-text-primary font-bold text-lg mr-4 shrink-0 overflow-hidden shadow-sm">
          {account.avatarUrl ? (
            <img
              src={account.avatarUrl}
              alt={account.name}
              className="w-full h-full object-cover"
            />
          ) : (
            account.name.charAt(0).toUpperCase()
          )}
        </div>
      );
    }

    const iconMap: Record<Exclude<ArchivedItemType, "person">, { bg: string; icon: React.ReactNode }> = {
      loan: { bg: "bg-emerald-500/10 text-emerald-500", icon: <Landmark size={22} /> },
      agreement: { bg: "bg-blue-500/10 text-blue-500", icon: <Handshake size={22} /> },
      recurring: { bg: "bg-cyan-500/10 text-cyan-500", icon: <Repeat size={22} /> },
      transaction: { bg: "bg-amber-500/10 text-amber-500", icon: <Receipt size={22} /> },
      savings: { bg: "bg-emerald-500/10 text-emerald-500", icon: <Target size={22} /> },
      investment: { bg: "bg-indigo-500/10 text-indigo-500", icon: <Briefcase size={22} /> },
    };
    const cfg = iconMap[account.type];
    return (
      <div className={`w-12 h-12 rounded-full ${cfg.bg} flex items-center justify-center shadow-sm mr-4 shrink-0`}>
        {cfg.icon}
      </div>
    );
  };

  return (
    <div className="flex flex-col absolute inset-0 w-full bg-background overflow-hidden">
      <div className="bg-background">
        <header className="sticky top-0 z-30 flex flex-col bg-gradient-to-br from-blue-600 via-cyan-500 to-emerald-400 rounded-b-[32px] shadow-sm">
          <div className="px-6 pt-safe-top-32 pb-4 flex flex-col gap-4">
            <div className="flex items-center">
              <button
                onClick={() => navigate(-1)}
                className="p-2 -ml-2 mr-2 text-white hover:bg-surface/20 rounded-full transition-colors"
              >
                <ChevronLeft size={24} />
              </button>
              <h1 className="text-[24px] sm:text-[28px] font-bold text-white tracking-wide">
                Archived Records
              </h1>
            </div>

            <div className="relative px-2 pb-2">
              <Search
                size={20}
                className="absolute left-6 top-1/2 -translate-y-[calc(50%+4px)] text-white/70 z-10 pointer-events-none"
              />
              <input
                type="text"
                placeholder="Search archived records..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-11 pr-4 py-3 bg-white/20 dark:bg-black/20 backdrop-blur-md border border-transparent dark:border-white/10 rounded-full text-[16px] focus:outline-none focus:ring-1 focus:ring-white transition-all text-white placeholder:text-white/70 shadow-sm"
              />
            </div>
          </div>
        </header>
      </div>

      <main className="flex-1 overflow-y-auto px-4 py-6">
        <AnimatePresence mode="popLayout">
          {filteredAccounts.length > 0 ? (
            <div className="space-y-3">
              {filteredAccounts.map((account, idx) => {
                const restoreKey = `${account.type}-${account.id}`;
                return (
                  <motion.div
                    key={`${restoreKey}-${idx}`}
                    layout
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.95 }}
                  >
                    <div
                      onClick={() => {
                        if (account.type === "loan") {
                          const loan = archivedLoans.find(
                            (l) => l.id === account.id,
                          );
                          if (loan) setSelectedLoan(loan);
                        } else {
                          navigate(account.link);
                        }
                      }}
                      className="flex items-center p-4 bg-surface rounded-2xl border border-border/60 hover:shadow-md transition-all active:scale-[0.98] cursor-pointer"
                    >
                      {renderIcon(account)}
                      <div className="flex-1 min-w-0 pr-3">
                        <h3 className="text-[16px] font-bold text-text-primary truncate">
                          {account.name}
                        </h3>
                        <p className="text-[13px] text-text-secondary truncate mt-0.5">
                          {account.subtitle}
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={restoringKey === restoreKey}
                        onClick={(e) => handleRestore(e, account)}
                        className="px-3 py-1.5 rounded-xl bg-primary/10 text-primary text-xs font-bold flex items-center gap-1.5 shrink-0 hover:bg-primary/20 disabled:opacity-50"
                      >
                        <RotateCcw size={13} />
                        <span>Restore</span>
                      </button>
                    </div>
                  </motion.div>
                );
              })}
            </div>
          ) : (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="py-12 flex flex-col items-center justify-center text-center"
            >
              <div className="w-16 h-16 bg-surface rounded-full flex items-center justify-center mb-4 shadow-sm border border-border/50">
                <Archive size={24} className="text-text-secondary opacity-50" />
              </div>
              <p className="text-text-secondary font-medium">
                No archived records
              </p>
              <p className="text-[13px] text-text-secondary/70 mt-1">
                Archived people, debts, recurring items, goals, and transactions appear here.
              </p>
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      <AnimatePresence>
        {selectedLoan && (
          <LoanDetailSheet
            loan={selectedLoan}
            repayments={debtRepayments.filter(
              (r) => r.loanId === selectedLoan.id,
            )}
            onClose={() => setSelectedLoan(null)}
            onUpdate={(updated) => setSelectedLoan(updated)}
          />
        )}
      </AnimatePresence>
    </div>
  );
}
