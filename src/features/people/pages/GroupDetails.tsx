import React, { useMemo, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { useLiveQuery } from "dexie-react-hooks";
import { ChevronLeft, MoreVertical, Plus, Trash2, X, IndianRupee, FileText, ReceiptIndianRupee } from "lucide-react";
import { db } from "@/src/features/core/db/db";
import { calculateGroupBalances, simplifyDebts, Debt } from "../utils/groupBalances";
import { formatCurrency } from "@/src/features/core/utils/utils";
import { getTransactionStyling } from "@/src/features/timeline/utils/iconMapping";
import { TransactionDisplayIcon } from "@/src/features/timeline/components/TransactionDisplayIcon";
import { resolveTransactionDisplay } from "@/src/features/timeline/utils/transactionDisplay";
import { useTransactionDisplayContext } from "@/src/features/timeline/utils/useTransactionDisplayContext";
import { GroupExpenseSheet } from "../components/GroupExpenseSheet";
import { GroupSettlementSheet } from "../components/GroupSettlementSheet";
import { GroupStatementSheet } from "../components/GroupStatementSheet";
import { TransactionDetailSheet } from "@/src/features/timeline/components/TransactionDetailSheet";
import { TransactionListItem } from "@/src/features/timeline/components/TransactionListItem";
import { Transaction } from "@/src/features/core/types/types";
import { AppLayout } from "@/src/features/core/components/AppLayout";
import { motion, AnimatePresence } from "motion/react";

export function GroupDetails() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const displayContext = useTransactionDisplayContext();

  const [isExpenseOpen, setIsExpenseOpen] = useState(false);
  const [isSettlementOpen, setIsSettlementOpen] = useState(false);
  const [settlementPrefill, setSettlementPrefill] = useState<{ payerId: string; payeeId: string; amount: number } | null>(null);
  const [isStatementModalOpen, setIsStatementModalOpen] = useState(false);
  const [selectedTransaction, setSelectedTransaction] = useState<Transaction | null>(null);
  const [transactionToEdit, setTransactionToEdit] = useState<Transaction | null>(null);
  const [isMenuOpen, setIsMenuOpen] = useState(false);

  const group = useLiveQuery(() => id ? db.groups.get(id) : undefined, [id]);
  const transactions = useLiveQuery(() => 
    id ? db.transactions.where("groupId").equals(id).toArray() : []
  , [id]);
  const people = useLiveQuery(() => db.people.toArray()) || [];

  const { balances, youOwed, youOwe, allDebts } = useMemo(() => {
    if (!group || !transactions) return { balances: {}, youOwed: 0, youOwe: 0, allDebts: [] };
    
    const activeTx = transactions.filter(
      (t) =>
        !t.isDeleted &&
        !t.isArchived &&
        t.status !== "cancelled" &&
        t.status !== "skipped",
    );
    const b = calculateGroupBalances(group.memberIds, activeTx);
    
    const allDebts = simplifyDebts(b);
    
    return { 
      balances: b,
      youOwed: b["you"] > 0 ? b["you"] : 0,
      youOwe: b["you"] < 0 ? Math.abs(b["you"]) : 0,
      allDebts,
    };
  }, [group, transactions]);

  if (!group) return null;

  const handleDeleteGroup = async () => {
    if (window.confirm("Are you sure you want to delete this group? All group transactions will be deleted as well.")) {
      await db.transaction('rw', [db.groups, db.transactions], async () => {
        await db.groups.update(group.id, { isDeleted: true, updatedAt: Date.now() });
        const txs = await db.transactions.where("groupId").equals(group.id).toArray();
        for (const tx of txs) {
          if (tx.id) {
            await db.transactions.update(tx.id, { isDeleted: true, deletedAt: Date.now(), updatedAt: Date.now() });
          }
        }
      });
      navigate('/people', { replace: true });
    }
  };

  const sortedTx = [...(transactions || [])]
    .filter(
      (t) =>
        !t.isDeleted &&
        !t.isArchived &&
        t.status !== "cancelled" &&
        t.status !== "skipped",
    )
    .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime() || b.createdAt - a.createdAt);

  const totalGroupExpense = sortedTx.reduce((sum, tx) => {
    if (tx.type === "group_expense") {
      return sum + (tx.splitDetails?.totalAmount || tx.amount || 0);
    }
    return sum;
  }, 0);

  const header = (
    <>
      <div className="bg-gradient-to-br from-blue-600 via-cyan-500 to-emerald-400 dark:from-[#146BC5] dark:via-[#1499B6] dark:to-[#13B78A] rounded-b-[40px] shadow-sm dark:shadow-[0_12px_32px_rgba(0,0,0,0.18)] relative overflow-hidden flex flex-col w-full text-white">
      <header className="px-5 pt-safe-top-16 pb-4 flex items-center justify-between relative z-50 w-full">
        <div className="flex items-center">
          <button
            onClick={() => navigate(-1)}
            className="w-10 h-10 -ml-2 flex items-center justify-center active:scale-95 transition-transform outline-none focus:outline-none [-webkit-tap-highlight-color:transparent] overflow-hidden"
          >
            <ChevronLeft size={28} strokeWidth={2.5} />
          </button>
          <h1 className="text-[17px] font-bold tracking-tight leading-none ml-2">
            {group.name}
          </h1>
        </div>
        
        <div className="relative">
          <button 
            onClick={() => setIsMenuOpen(true)}
            className="w-10 h-10 rounded-full bg-surface/20 dark:bg-black/20 border border-white/20 dark:border-white/10 backdrop-blur-sm flex items-center justify-center text-white active:scale-95 transition-transform outline-none focus:outline-none [-webkit-tap-highlight-color:transparent] overflow-hidden dark:hover:bg-white/10"
          >
            <MoreVertical size={20} />
          </button>
          
          <AnimatePresence>
            {isMenuOpen && [
                <motion.div
                  key="group-menu-backdrop"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="fixed inset-0 z-40 bg-black/20"
                  onClick={(e) => {
                    e.stopPropagation();
                    setIsMenuOpen(false);
                  }}
                />,
                <motion.div
                  key="group-menu-dropdown"
                  initial={{ opacity: 0, scale: 0.95, y: -10 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.95, y: -10 }}
                  transition={{ duration: 0.15 }}
                  onClick={(e) => e.stopPropagation()}
                  className="absolute right-0 top-12 w-56 bg-surface rounded-2xl shadow-xl border border-border overflow-hidden z-50 origin-top-right text-text-primary"
                >
                  <button
                    onClick={() => {
                      setIsMenuOpen(false);
                      setIsStatementModalOpen(true);
                    }}
                    className="w-full flex items-center px-4 py-3 text-sm hover:bg-background transition-colors"
                  >
                    <FileText size={16} className="mr-3 text-text-secondary" /> Group Statement
                  </button>
                  <div className="border-t border-border/50 my-1"></div>
                  <button
                    onClick={() => {
                      setIsMenuOpen(false);
                      handleDeleteGroup();
                    }}
                    className="w-full flex items-center px-4 py-3 text-sm text-danger hover:bg-danger-bg transition-colors font-medium"
                  >
                    <Trash2 size={16} className="mr-3" /> Delete Group
                  </button>
                </motion.div>,
            ]}
          </AnimatePresence>
        </div>
      </header>

      <div className="flex flex-col items-center relative z-10 text-center w-full px-5 pt-2 pb-10">
        <p className="text-[13px] font-bold uppercase tracking-widest mb-2 bg-surface/20 dark:bg-black/20 px-4 py-2 rounded-xl border border-white/20 dark:border-white/10 shadow-sm backdrop-blur-sm">
          Total Group Expense
        </p>
        <p className="text-[40px] font-bold tracking-tight drop-shadow-sm">
          {formatCurrency(totalGroupExpense)}
        </p>
        <p className="text-[13px] text-white/80 mt-3 font-medium">
          {group.memberIds.length} Members: You{group.memberIds.filter(id => id !== "you").length > 0 ? ", " : ""}
          {group.memberIds.filter(id => id !== "you").map(id => people.find(p => p.id === id)?.name || "Unknown").join(", ")}
        </p>
      </div>
    </div>
    </>
  );

  return (
    <AppLayout header={header} hideBottomNav className="px-5 pt-4 pb-4 space-y-6">


      <div className="space-y-6">
        {/* Balances specific to you in this group */}
        {(youOwe > 0 || youOwed > 0) && (
          <div className="flex space-x-3">
            <button 
              onClick={() => setIsSettlementOpen(true)}
              className="flex-1 bg-surface rounded-xl p-3 active:scale-[0.98] transition-transform text-left border border-border"
            >
              <p className="text-[12px] font-semibold text-text-secondary uppercase tracking-wider mb-1">
                You are owed
              </p>
              <p className="text-[17px] font-bold text-success">
                {formatCurrency(youOwed)}
              </p>
            </button>
            <button 
              onClick={() => setIsSettlementOpen(true)}
              className="flex-1 bg-surface rounded-xl p-3 active:scale-[0.98] transition-transform text-left border border-border"
            >
              <p className="text-[12px] font-semibold text-text-secondary uppercase tracking-wider mb-1">
                You owe
              </p>
              <p className="text-[17px] font-bold text-danger">
                {formatCurrency(youOwe)}
              </p>
            </button>
          </div>
        )}

        {/* Individual Member Debts */}
        {allDebts.length > 0 && (
          <div className="bg-surface rounded-2xl border border-border p-4 space-y-3">
            {allDebts.map((d: Debt, idx: number) => {
              const fromName = d.from === "you" ? "You" : people.find(p => p.id === d.from)?.name || "Unknown";
              const toName = d.to === "you" ? "you" : people.find(p => p.id === d.to)?.name || "Unknown";
              
              let label = `${fromName} owes ${toName}`;
              let colorClass = "text-text-primary";
              
              if (d.to === "you") {
                colorClass = "text-success";
              } else if (d.from === "you") {
                colorClass = "text-danger";
              }

              return (
                <button
                  key={`${d.from}-${d.to}-${idx}`}
                  type="button"
                  onClick={() => {
                    setTransactionToEdit(null);
                    setSettlementPrefill({ payerId: d.from, payeeId: d.to, amount: d.amount });
                    setIsSettlementOpen(true);
                  }}
                  className="w-full flex justify-between items-center text-[15px] hover:bg-surface-hover/50 p-1 rounded-lg transition-colors text-left"
                >
                  <span className="text-text-primary font-medium">
                    {label}
                  </span>
                  <span className={`${colorClass} font-bold`}>{formatCurrency(d.amount)}</span>
                </button>
              );
            })}
          </div>
        )}

        <div className="mb-4">
          <h2 className="text-[18px] font-bold text-text-primary">Group Activity</h2>
        </div>

        {sortedTx.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-12 text-center">
            <div className="w-16 h-16 bg-surface rounded-full flex items-center justify-center mb-4 text-text-secondary">
              <ReceiptIndianRupee size={32} strokeWidth={1.5} />
            </div>
            <p className="text-[15px] text-text-secondary font-medium">No expenses yet</p>
          </div>
        ) : (
          <div className="bg-surface rounded-2xl border border-border overflow-hidden mb-24">
            <div className="flex flex-col">
              {sortedTx.map((tx, index) => {
                const isSettlement = tx.type.startsWith("group_settlement") || tx.type === "group_settlement";
                let payerName = "You";
                let payeeName = "You";

                if (isSettlement) {
                  const pId = tx.splitDetails?.payerId || (tx.type === "group_settlement_paid" ? "you" : tx.personId || "you");
                  const rId = tx.splitDetails?.payeeId || (tx.type === "group_settlement_paid" ? tx.personId || "you" : "you");
                  payerName = pId === "you" ? "You" : people.find(p => p.id === pId)?.name || "Member";
                  payeeName = rId === "you" ? "You" : people.find(p => p.id === rId)?.name || "Member";
                } else {
                  const payer = people.find(p => p.id === tx.splitDetails?.payerId);
                  payerName = payer?.name || "You";
                }

                const isLast = index === sortedTx.length - 1;
                const { primaryLabel, secondaryLabel } = resolveTransactionDisplay(tx, displayContext);
                const subLabel = isSettlement 
                  ? `${payerName} paid ${payeeName}`
                  : `${payerName} paid`;
                  
                return (
                  <TransactionListItem
                    key={`${tx.id || "tx"}-${index}`}
                    id={tx.id!}
                    type={tx.type}
                    primaryLabel={primaryLabel}
                    secondaryLabel={`${subLabel}${secondaryLabel ? ` · ${secondaryLabel}` : ""}`}
                    amount={tx.splitDetails?.totalAmount || tx.amount}
                    category={tx.category}
                    subcategory={tx.title || (tx as any).merchantName}
                    onClick={() => setSelectedTransaction(tx)}
                    hideDivider={isLast}
                  />
                );
              })}
            </div>
          </div>
        )}
      </div>

      <div className="fixed bottom-0 left-0 w-full px-5 pt-8 pb-[calc(env(safe-area-inset-bottom,0px)+24px)] bg-gradient-to-t from-background via-background/95 to-transparent pointer-events-none z-20">
        <div className="flex space-x-3 pointer-events-auto">
          <button
            onClick={() => {
              setTransactionToEdit(null);
              setSettlementPrefill(null);
              setIsSettlementOpen(true);
            }}
            className="flex-1 py-4 bg-surface text-text-primary rounded-2xl font-bold text-[17px] active:scale-95 transition-transform shadow-sm border border-border"
          >
            Settle Up
          </button>
          <button
            onClick={() => {
              setTransactionToEdit(null);
              setIsExpenseOpen(true);
            }}
            className="flex-1 py-4 bg-brand-gradient text-black rounded-2xl font-bold text-[17px] active:scale-95 transition-transform shadow-lg shadow-primary/25"
          >
            Add Expense
          </button>
        </div>
      </div>

      <GroupExpenseSheet 
        isOpen={isExpenseOpen}
        onClose={() => {
          setIsExpenseOpen(false);
          setTransactionToEdit(null);
        }}
        group={group}
        people={people}
        transactionToEdit={transactionToEdit}
      />
      
      <GroupSettlementSheet
        isOpen={isSettlementOpen}
        onClose={() => {
          setIsSettlementOpen(false);
          setSettlementPrefill(null);
          setTransactionToEdit(null);
        }}
        group={group}
        people={people}
        balances={balances}
        initialPayerId={settlementPrefill?.payerId}
        initialPayeeId={settlementPrefill?.payeeId}
        initialAmount={settlementPrefill?.amount}
        transactionToEdit={transactionToEdit}
      />
      
      {selectedTransaction && (
        <TransactionDetailSheet
          transaction={selectedTransaction}
          onClose={() => setSelectedTransaction(null)}
          onEdit={(tx) => {
            setSelectedTransaction(null);
            setTransactionToEdit(tx);
            if (tx.type === "group_expense") {
              setIsExpenseOpen(true);
            } else {
              setIsSettlementOpen(true);
            }
          }}
          onDelete={async (id) => {
            const { TransactionEngine } = await import("@/src/features/timeline/utils/transactions");
            await TransactionEngine.delete(id);
            setSelectedTransaction(null);
          }}
        />
      )}
      
      <GroupStatementSheet
        isOpen={isStatementModalOpen}
        onClose={() => setIsStatementModalOpen(false)}
        group={group}
        transactions={sortedTx}
        people={people}
        allDebts={allDebts}
      />

    </AppLayout>
  );
}
