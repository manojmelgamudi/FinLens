import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useLiveQuery } from "dexie-react-hooks";
import { ChevronLeft, Search, Archive, Landmark } from "lucide-react";
import { db } from "@/src/features/core/db/db";
import { AppLayout } from "@/src/features/core/components/AppLayout";
import { motion, AnimatePresence } from "motion/react";
import { Loan } from "@/src/features/core/types/types";
import { LoanDetailSheet } from "@/src/features/loans/pages/Loans";

export function ArchivedPeople() {
  const navigate = useNavigate();
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedLoan, setSelectedLoan] = useState<Loan | null>(null);

  const transactions = useLiveQuery(() =>
    db.transactions
      .where("type")
      .anyOf([
        "loan_given",
        "loan_received",
        "loan_payment",
        "refund",
        "interest",
      ])
      .toArray(),
  ) || [];

  const archivedPeople = useLiveQuery(() => 
    db.people.filter(p => !!p.isArchived && !p.isDeleted && !p.isGroupOnly).toArray()
  ) || [];

  const archivedLoans = useLiveQuery(() => 
    db.loans.filter(l => !!l.isArchived).toArray()
  ) || [];

  const allArchived = [
    ...archivedPeople.map(p => ({
      id: p.id,
      name: p.name,
      avatarUrl: p.avatarUrl,
      type: "person",
      link: `/person/${p.id}`,
      state: undefined
    })),
    ...archivedLoans.map(l => ({
      id: l.id!,
      name: l.name,
      avatarUrl: undefined,
      type: "loan",
      link: `/loans`,
      state: { openEntityId: l.id }
    }))
  ];

  const filteredAccounts = allArchived.filter(a => 
    a.name.toLowerCase().includes(searchTerm.toLowerCase())
  );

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
              <h1 className="text-[28px] font-bold text-white tracking-wide">
                Archived Accounts
              </h1>
            </div>
            
            <div className="relative px-2 pb-2">
              <Search size={20} className="absolute left-6 top-1/2 -translate-y-[calc(50%+4px)] text-white/70 z-10 pointer-events-none" />
              <input
                type="text"
                placeholder="Search archived accounts..."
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
              {filteredAccounts.map((account) => (
                <motion.div
                  key={account.id}
                  layout
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.95 }}
                >
                  <div
                    onClick={() => {
                      if (account.type === "loan") {
                        const loan = archivedLoans.find((l) => l.id === account.id);
                        if (loan) setSelectedLoan(loan);
                      } else {
                        navigate(account.link);
                      }
                    }}
                    className="flex items-center p-4 bg-surface rounded-2xl border border-border/60 hover:shadow-md transition-all active:scale-[0.98] cursor-pointer"
                  >
                    {account.type === "person" ? (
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
                    ) : (
                      <div className="w-12 h-12 rounded-full bg-emerald-500/10 text-emerald-500 flex items-center justify-center shadow-sm mr-4">
                        <Landmark size={24} />
                      </div>
                    )}
                    <div className="flex-1 min-w-0">
                      <h3 className="text-[16px] font-bold text-text-primary truncate">{account.name}</h3>
                      <p className="text-[13px] text-text-secondary truncate mt-0.5">
                        {account.type === "loan" ? "Archived Debt" : "People archived"}
                      </p>
                    </div>
                  </div>
                </motion.div>
              ))}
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
              <p className="text-text-secondary font-medium">No archived accounts</p>
              <p className="text-[13px] text-text-secondary/70 mt-1">
                Settled accounts and debts that you archive will appear here.
              </p>
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      <AnimatePresence>
        {selectedLoan && (
          <LoanDetailSheet
            loan={selectedLoan}
            transactions={transactions}
            onClose={() => setSelectedLoan(null)}
            onUpdate={(updated) => setSelectedLoan(updated)}
          />
        )}
      </AnimatePresence>
    </div>
  );
}
