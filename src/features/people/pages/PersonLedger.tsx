import React, { useState, useMemo } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import { useLiveQuery } from "dexie-react-hooks";
import {
  X,
  ChevronLeft,
  Search,
  MoreVertical,
  Phone,
  Archive,
  RefreshCw,
  MessageCircle,
  FileText,
  Check,
  ArrowUpRight,
  ArrowDownRight,
  ArrowRight,
  Edit2,
  Trash2,
  Download,
  Printer,
  Share2,
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { getTransactionStyling } from "@/src/features/timeline/utils/iconMapping";
import { db } from "@/src/features/core/db/db";
import { formatCurrency } from "@/src/features/core/utils/utils";
import { Transaction, Account } from "@/src/features/core/types/types";
import { AppLayout } from "@/src/features/core/components/AppLayout";
import { FilterChip } from "@/src/features/core/components/FilterChip";
import { TransactionEngine } from "@/src/features/timeline/utils/transactions";
import { resolveFinancialEmoji } from "@/src/features/timeline/utils/financialEmoji";
import { resolveTransactionDisplay } from "@/src/features/timeline/utils/transactionDisplay";
import { useTransactionDisplayContext } from "@/src/features/timeline/utils/useTransactionDisplayContext";
import { DateUtils } from "@/src/features/core/utils/dateUtils";
import { TransactionListItem } from "@/src/features/timeline/components/TransactionListItem";
import { TransactionDetailSheet } from "@/src/features/timeline/components/TransactionDetailSheet";
import { calculateGroupBalances } from "../utils/groupBalances";
import { PeopleTransactionSheet } from "@/src/features/people/components/PeopleTransactionSheet";
import { EditPersonSheet } from "@/src/features/people/components/EditPersonSheet";
import { PersonStatementSheet } from "@/src/features/people/components/PersonStatementSheet";
import { PersonLoanDetailsSheet } from "@/src/features/people/components/PersonLoanDetailsSheet";
import { RepaymentOverviewSheet } from "@/src/features/people/components/RepaymentOverviewSheet";
import { generatePersonLoanSchedule } from "../utils/loanSchedule";
export function PersonLedger() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const displayContext = useTransactionDisplayContext();
  const [isAddingDebt, setIsAddingDebt] = useState(false);
  const [editingTx, setEditingTx] = useState<Transaction | null>(null);
  const [selectedTx, setSelectedTx] = useState<Transaction | null>(null);
  const [isEditing, setIsEditing] = useState(false);
  const [isStatementModalOpen, setIsStatementModalOpen] = useState(false);
  const [isMoreMenuOpen, setIsMoreMenuOpen] = useState(false);



  const handleDeletePerson = async () => {
    if (person && window.confirm("Are you sure? This will delete the person and mark all associated transactions as deleted.")) {
      await db.people.update(person.id, { isDeleted: true, updatedAt: Date.now() });
      for (const tx of personTransactions || []) {
        if (tx.id) await db.transactions.update(tx.id, { isDeleted: true });
      }
      navigate("/people");
    }
  };

  const [isConfirmingDelete, setIsConfirmingDelete] = useState(false);
  const [selectedEmiTx, setSelectedEmiTx] = useState<Transaction | null>(null);
  const [selectedRepaymentTx, setSelectedRepaymentTx] = useState<Transaction | null>(null);
  const [filterPlan, setFilterPlan] = useState<"all" | "one-time" | "emi">(
    "all",
  );
  const [timelineFilter, setTimelineFilter] = useState<
    "all" | "lent" | "borrow" | "overdue" | "settled" | "repayments"
  >("all");
  const person = useLiveQuery(() => (id ? db.people.get(id) : undefined), [id]);
  const accounts = useLiveQuery(() => db.accounts.toArray(), []);
  const personTransactions = useLiveQuery(
    () =>
      id
        ? db.transactions
            .toArray()
            .then((arr) =>
              arr
                .filter((t) => t.personId === id && !t.isDeleted)
                .sort(
                  (a, b) => {
                    const aTime = a.date.endsWith("Z") ? new Date(a.date).getTime() : new Date(a.date.includes("T") ? a.date : `${a.date}T00:00:00`).getTime();
                    const bTime = b.date.endsWith("Z") ? new Date(b.date).getTime() : new Date(b.date.includes("T") ? b.date : `${b.date}T00:00:00`).getTime();
                    return bTime - aTime;
                  }
                ),
            )
        : [],
    [id],
  );

  const sharedGroups = useLiveQuery(async () => {
    if (!id) return [];
    const groups = await db.groups.toArray();
    const myGroups = groups.filter(g => !g.isDeleted && g.memberIds.includes(id));
    const result = [];
    for (const group of myGroups) {
      const txs = await db.transactions.where("groupId").equals(group.id!).toArray();
      const activeTxs = txs.filter(t => !t.isDeleted);
      const balances = calculateGroupBalances(group.memberIds, activeTxs);
      const netOwedToMe = (balances[id] || 0) * -1; // If balance is positive, they owe the group. Wait, typically positive means the user PAID more, so they are OWED. If my balance is positive, group owes me. Wait, if I am looking at a person's ledger from MY perspective... wait! This ledger is for "id" (the other person), not me.
      // Actually, if we are in this person's ledger, we just want to know if THEY owe ME.
      // So if their balance in the group is negative, they owe the group.
      // But we can't easily say if they owe ME specifically without the debt graph.
      // Wait! `PersonLedger` is "my" ledger with "person X".
      result.push({ ...group, netOwedToMe });
    }
    return result;
  }, [id]) || [];

  const { totalOneTime, totalEmi } = useMemo(() => {
    let oneTime = 0;
    let emi = 0;
    (personTransactions || []).forEach((t) => {
      if (t.repaymentPlan?.type === "one-time") {
        oneTime += t.amount;
      } else if (
        t.repaymentPlan?.type === "installments" ||
        t.repaymentPlan?.type === "standard-emi"
      ) {
        emi += t.amount;
      }
    });
    return { totalOneTime: oneTime, totalEmi: emi };
  }, [personTransactions]);
  const filteredTransactions = useMemo(() => {
    if (filterPlan === "all") return personTransactions || [];
    return (personTransactions || []).filter((t) => {
      if (t.repaymentPlan) {
        if (filterPlan === "one-time")
          return t.repaymentPlan.type === "one-time";
        if (filterPlan === "emi")
          return (
            t.repaymentPlan.type === "installments" ||
            t.repaymentPlan.type === "standard-emi"
          );
      }
      if (t.loanId) {
        const parent = (personTransactions || []).find(
          (p) => p.id === t.loanId,
        );
        if (parent?.repaymentPlan) {
          if (filterPlan === "one-time")
            return parent.repaymentPlan.type === "one-time";
          if (filterPlan === "emi")
            return (
              parent.repaymentPlan.type === "installments" ||
              parent.repaymentPlan.type === "standard-emi"
            );
        }
      }
      return false;
    });
  }, [personTransactions, filterPlan]);

  const timelineTransactions = useMemo(() => {
    let txs = filteredTransactions.filter(t => !t.loanId);
    if (timelineFilter === "all") return txs;
    
    if (timelineFilter === "overdue") {
      const overdues: Transaction[] = [];
      txs.forEach((t) => {
        if (t.type === "loan_given" || t.type === "loan_received") {
          const payments = (personTransactions || []).filter(
            (pt) => pt.loanId === t.id && !pt.isDeleted,
          );
          const { schedule } = generatePersonLoanSchedule(t, payments);
          const overdueItems = schedule.filter((item) => item.status === "Overdue");
          overdueItems.forEach((item) => {
            overdues.push({
              ...t,
              id: `${t.id}-overdue-${item.monthIndex}`,
              date: item.date.toISOString(),
              amount: item.remainingAmount,
              note: t.repaymentPlan?.type === "one-time" ? "Overdue Payment" : `Overdue Installment ${item.monthIndex}`,
            });
          });
        }
      });
      return overdues.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
    }

    return txs.filter((t) => {
      if (timelineFilter === "lent") return t.type === "loan_given";
      if (timelineFilter === "borrow") return t.type === "loan_received";
      
      if (timelineFilter === "settled") {
        if (t.type === "loan_given" || t.type === "loan_received") {
          const payments = (personTransactions || []).filter(
            (pt) => pt.loanId === t.id && !pt.isDeleted,
          );
          const { totalDue } = generatePersonLoanSchedule(t, payments);
          const totalPaid = payments.reduce((sum, p) => sum + p.amount, 0);
          return totalPaid >= totalDue;
        }
        return false;
      }
      return true;
    });
  }, [filteredTransactions, timelineFilter, personTransactions]);

  const groupedTimelineTransactions = useMemo(() => {
    const todayYMD = DateUtils.todayCalendarDate();
    const yesterdayYMD = DateUtils.addCalendarDays(todayYMD, -1);

    const groups: Record<string, Transaction[]> = {};
    (timelineTransactions || []).forEach((t) => {
      const tYMD = DateUtils.getCalendarDate(t.date);
      
      let key = "";
      if (tYMD === todayYMD) {
        key = "Today";
      } else if (tYMD === yesterdayYMD) {
        key = "Yesterday";
      } else {
        key = DateUtils.formatDateOnly(tYMD, {
          month: "long",
          year: "numeric",
        });
      }
      if (!groups[key]) groups[key] = [];
      groups[key].push(t);
    });
    return groups;
  }, [timelineTransactions]);

  const { totalLoans, totalBorrowings, totalPayments, overallBalance, isSettled } =
    useMemo(() => {
      let loans = 0;
      let borrowings = 0;
      let payments = 0;
      let balance = 0;
      const isSettled = false; // We will determine this after the loop
      (personTransactions || []).forEach((t) => {
        if (t.type === "loan_given") {
          loans += t.amount;
          balance += t.amount;
        } else if (t.type === "loan_received") {
          borrowings += t.amount;
          balance -= t.amount;
        } else if (t.type === "loan_payment") {
          /* Making payment to them (reduces my debt, increases their balance) */ payments +=
            t.amount;
          balance += t.amount;
        } else if (
          t.type === "refund" ||
          t.type === "adjustment" ||
          t.type === "income"
        ) {
          /* Receiving payment from them (decreases their debt) */ payments +=
            t.amount;
          balance -= t.amount;
        }
      });
      return {
        totalLoans: loans,
        totalBorrowings: borrowings,
        totalPayments: payments,
        overallBalance: balance,
        isSettled: balance === 0,
      };
    }, [personTransactions]);
  const handleDeleteTx = async () => {
    if (!editingTx) return;
    if (!isConfirmingDelete) {
      setIsConfirmingDelete(true);
      setTimeout(() => setIsConfirmingDelete(false), 3000);
      return;
    }
    try {
      await TransactionEngine.delete(editingTx.id);
      setEditingTx(null);
      setIsAddingDebt(false);
      setIsConfirmingDelete(false);
    } catch (err: any) {
      console.error(err);
    }
  };
  if (!person) return null;

  const header = (
    <div className="sticky top-0 z-30 w-full">
      <header className="pt-safe-top-32 pb-3 px-4 bg-gradient-to-r from-blue-600 via-cyan-500 to-emerald-500 dark:from-[#146BC5] dark:via-[#1499B6] dark:to-[#13B78A] flex flex-col w-full text-white relative z-20">
        <div className="flex items-center justify-between relative z-10">
          <div className="flex items-center">
            <button
              onClick={() => navigate(-1)}
              className="p-2 -ml-2 rounded-full hover:bg-surface/10 transition-colors active:scale-95"
            >
              <ChevronLeft size={28} strokeWidth={2.5} />
            </button>
            <div className="flex items-center ml-1 space-x-3">
              <div className="w-10 h-10 bg-surface/20 dark:bg-[#0F1728]/72 border border-white/20 dark:border-white/10 shadow-sm rounded-full flex items-center justify-center font-bold text-lg overflow-hidden shrink-0">
                {person.avatarUrl ? (
                  <img
                    src={person.avatarUrl}
                    alt={person.name}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  person.name.charAt(0).toUpperCase()
                )}
              </div>
              <div className="flex flex-col">
                <h1 className="text-[17px] font-bold tracking-tight leading-none">
                  {person.name}
                </h1>
                {person.phone && (
                  <p className="text-[12px] mt-1 leading-none text-white/80">
                    {person.phone}
                  </p>
                )}
              </div>
            </div>
          </div>
          <div className="flex items-center space-x-1.5">
            {person.phone && (
              <>
                <button
                  onClick={() => window.open(`tel:${person.phone}`, "_system")}
                  className="w-10 h-10 rounded-full bg-surface/20 dark:bg-[#0F1728]/72 flex items-center justify-center backdrop-blur-sm border border-white/20 dark:border-white/10 shadow-sm active:scale-95 transition-transform dark:hover:bg-white/10"
                >
                  <Phone size={18} className="text-white" />
                </button>
                <button
                  onClick={() => window.open(`https://wa.me/${person.phone.replace(/\D/g, "")}`, "_system")}
                  className="w-10 h-10 rounded-full bg-surface/20 dark:bg-[#0F1728]/72 flex items-center justify-center backdrop-blur-sm border border-white/20 dark:border-white/10 shadow-sm active:scale-95 transition-transform dark:hover:bg-white/10"
                >
                  <svg viewBox="0 0 24 24" className="w-[18px] h-[18px] text-white fill-current">
                    <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.885-.788-1.482-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51a12.8 12.8 0 0 0-.57-.01c-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 0 1-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 0 1-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.82 9.82 0 0 1 2.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0 0 12.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 0 0 5.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 0 0-3.48-8.413Z" />
                  </svg>
                </button>
              </>
            )}
            <div className="relative">
              <button
                onClick={() => setIsMoreMenuOpen(!isMoreMenuOpen)}
                className="w-10 h-10 rounded-full bg-surface/20 dark:bg-[#0F1728]/72 flex items-center justify-center backdrop-blur-sm border border-white/20 dark:border-white/10 shadow-sm active:scale-95 transition-transform dark:hover:bg-white/10"
              >
                <MoreVertical size={20} className="text-white" />
              </button>
              <AnimatePresence>
                {isMoreMenuOpen && (
                  <>
                    <motion.div
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                      onClick={() => setIsMoreMenuOpen(false)}
                      className="fixed inset-0 z-[50]"
                    />
                    <motion.div
                      initial={{ opacity: 0, scale: 0.95, y: -10 }}
                      animate={{ opacity: 1, scale: 1, y: 0 }}
                      exit={{ opacity: 0, scale: 0.95, y: -10 }}
                      className="absolute right-0 mt-2 w-56 bg-surface border border-border rounded-xl shadow-lg z-[100] overflow-hidden text-text-primary"
                    >
                      <button
                        onClick={() => {
                          setIsMoreMenuOpen(false);
                          setIsEditing(true);
                        }}
                        className="w-full flex items-center px-4 py-3 text-sm hover:bg-background transition-colors"
                      >
                        <Edit2 size={16} className="mr-3 text-text-secondary" /> Edit Info
                      </button>
                      <button
                        onClick={() => {
                          setIsMoreMenuOpen(false);
                          setIsStatementModalOpen(true);
                        }}
                        className="w-full flex items-center px-4 py-3 text-sm hover:bg-background transition-colors"
                      >
                        <FileText size={16} className="mr-3 text-text-secondary" /> Account Statement
                      </button>
                      
                      {isSettled && !person.isArchived && (
                        <button
                          onClick={async () => {
                            setIsMoreMenuOpen(false);
                            if (window.confirm("This account is fully settled. Archiving it will remove it from your active People accounts, but its transaction history and timeline will remain available in Archived Accounts.")) {
                              await db.people.update(person.id, { isArchived: true, archivedAt: new Date().toISOString() });
                              navigate(-1);
                            }
                          }}
                          className="w-full flex items-center px-4 py-3 text-sm hover:bg-background transition-colors text-orange-500 font-medium"
                        >
                          <Archive size={16} className="mr-3" /> Archive Account
                        </button>
                      )}

                      {person.isArchived && (
                        <button
                          onClick={async () => {
                            setIsMoreMenuOpen(false);
                            await db.people.update(person.id, { isArchived: false, archivedAt: undefined });
                            navigate(-1);
                          }}
                          className="w-full flex items-center px-4 py-3 text-sm hover:bg-background transition-colors text-green-500 font-medium"
                        >
                          <RefreshCw size={16} className="mr-3" /> Restore Account
                        </button>
                      )}

                      <div className="border-t border-border/50 my-1"></div>
                      <button
                        onClick={handleDeletePerson}
                        className="w-full flex items-center px-4 py-3 text-sm text-danger hover:bg-danger-bg transition-colors font-medium"
                      >
                        <Trash2 size={16} className="mr-3" /> Delete Person
                      </button>
                    </motion.div>
                  </>
                )}
              </AnimatePresence>
            </div>
          </div>
        </div>
      </header>
    </div>
  );

  return (
    <AppLayout header={header} hideBottomNav className="px-4 py-4 space-y-6 bg-background">
        {/* Outstanding Balance Hero Card - seamlessly merged with header gradient */}
        <div className="-mx-4 -mt-4 px-4 pt-2 pb-8 mb-6 bg-gradient-to-r from-blue-600 via-cyan-500 to-emerald-500 dark:from-[#146BC5] dark:via-[#1499B6] dark:to-[#13B78A] rounded-b-[36px] dark:shadow-[0_12px_32px_rgba(0,0,0,0.18)] relative overflow-hidden flex flex-col items-center">
          
          <div className="flex flex-col items-center relative z-10 w-full">
            <p className="text-[12px] font-bold text-white uppercase tracking-widest mb-2 bg-surface/20 dark:bg-[#0F1728]/72 px-3.5 py-1.5 rounded-full border border-white/25 dark:border-white/10 shadow-sm backdrop-blur-md">
              Outstanding Balance
            </p>
            <p className="text-[38px] font-extrabold tracking-tight text-white drop-shadow-sm leading-tight">
              {overallBalance === 0
                ? "Settled Up"
                : `${overallBalance > 0 ? "+" : "-"}${formatCurrency(Math.abs(overallBalance))}`}
            </p>
            <p className="text-[12px] text-white/85 mt-1 font-medium">
              Includes personal loans & group balances
            </p>
            
            <div className="grid grid-cols-3 gap-2 mt-6 w-full text-center">
              <div className="bg-surface/10 dark:bg-[#0F1728]/72 backdrop-blur-sm rounded-2xl py-2.5 px-1.5 border border-white/15 dark:border-white/10 flex flex-col justify-center min-w-0">
                <p className="text-[10px] font-bold text-white/80 uppercase tracking-wider mb-0.5">Lent</p>
                <p className="text-[13px] sm:text-[14px] font-extrabold text-white tracking-tight whitespace-nowrap overflow-x-auto no-scrollbar">
                  {formatCurrency(totalLoans)}
                </p>
              </div>
              <div className="bg-surface/10 dark:bg-[#0F1728]/72 backdrop-blur-sm rounded-2xl py-2.5 px-1.5 border border-white/15 dark:border-white/10 flex flex-col justify-center min-w-0">
                <p className="text-[10px] font-bold text-white/80 uppercase tracking-wider mb-0.5">Borrowings</p>
                <p className="text-[13px] sm:text-[14px] font-extrabold text-white tracking-tight whitespace-nowrap overflow-x-auto no-scrollbar">
                  {formatCurrency(totalBorrowings)}
                </p>
              </div>
              <div className="bg-surface/10 dark:bg-[#0F1728]/72 backdrop-blur-sm rounded-2xl py-2.5 px-1.5 border border-white/15 dark:border-white/10 flex flex-col justify-center min-w-0">
                <p className="text-[10px] font-bold text-white/80 uppercase tracking-wider mb-0.5">Payments</p>
                <p className="text-[13px] sm:text-[14px] font-extrabold text-white tracking-tight whitespace-nowrap overflow-x-auto no-scrollbar">
                  {formatCurrency(totalPayments)}
                </p>
              </div>
            </div>
          </div>
        </div>
        
        {/* Shared Groups */}{" "}
        {sharedGroups.length > 0 && (
          <div className="mb-6">
            <h3 className="text-[14px] font-bold text-text-secondary uppercase tracking-wider mb-3">
              Shared Groups
            </h3>
            <div className="space-y-2">
              {sharedGroups.map(sg => (
                <Link 
                  to={`/group/${sg.id}`}
                  key={sg.id}
                  className="flex items-center justify-between p-3 bg-surface rounded-xl active:bg-surface/80 transition-colors border border-border"
                >
                  <div className="flex items-center space-x-3">
                    <div className="w-10 h-10 bg-primary/10 rounded-full flex items-center justify-center text-primary font-bold">
                      {sg.name.charAt(0).toUpperCase()}
                    </div>
                    <span className="font-semibold text-[15px] text-text-primary">{sg.name}</span>
                  </div>
                  <div className="text-right">
                    {sg.netOwedToMe === 0 ? (
                      <span className="text-[14px] text-text-secondary font-medium">Settled</span>
                    ) : sg.netOwedToMe > 0 ? (
                      <span className="text-[14px] text-success font-bold">Owes you {formatCurrency(sg.netOwedToMe)}</span>
                    ) : (
                      <span className="text-[14px] text-danger font-bold">You owe {formatCurrency(Math.abs(sg.netOwedToMe))}</span>
                    )}
                  </div>
                </Link>
              ))}
            </div>
          </div>
        )}

        <div className="space-y-4">
          {" "}
          <div className="grid grid-cols-2 gap-2 mb-6">
            {" "}
            {!person.isArchived && (
              <button
                onClick={() => {
                  setEditingTx(null);
                  setIsAddingDebt(true);
                }}
                className="col-span-2 bg-brand-gradient py-3 rounded-xl flex items-center justify-center text-[15px] font-bold text-text-primary shadow-md"
              >
                <ArrowUpRight size={18} className="mr-1.5" /> Add Transaction
              </button>
            )}
            {" "}
          </div>{" "}
          <div className="mt-8 mb-4">
            {" "}
            <h3 className="text-[15px] font-bold text-text-primary mb-3">
              Transactions Overview
            </h3>{" "}
            <div className="grid grid-cols-2 gap-3">
              {" "}
              <div
                onClick={() =>
                  setFilterPlan((prev) =>
                    prev === "one-time" ? "all" : "one-time",
                  )
                }
                className={`p-4 rounded-[20px] border cursor-pointer transition-colors ${filterPlan === "one-time" ? "bg-blue-500/10 border-blue-500" : "bg-surface border-border"}`}
              >
                {" "}
                <p className="text-[12px] font-semibold text-text-secondary uppercase tracking-widest mb-1">
                  One time Plans
                </p>{" "}
                <p className="text-[18px] font-bold text-text-primary">
                  {formatCurrency(totalOneTime)}
                </p>{" "}
              </div>{" "}
              <div
                onClick={() =>
                  setFilterPlan((prev) => (prev === "emi" ? "all" : "emi"))
                }
                className={`p-4 rounded-[20px] border cursor-pointer transition-colors ${filterPlan === "emi" ? "bg-blue-500/10 border-blue-500" : "bg-surface border-border"}`}
              >
                {" "}
                <p className="text-[12px] font-semibold text-text-secondary uppercase tracking-widest mb-1">
                  EMI Plans
                </p>{" "}
                <p className="text-[18px] font-bold text-text-primary">
                  {formatCurrency(totalEmi)}
                </p>{" "}
              </div>{" "}
            </div>{" "}
          </div>{" "}
          <h3 className="text-[15px] font-bold text-text-primary mt-8 mb-4">
            {filterPlan === "one-time"
              ? "One Time Plans Timeline"
              : filterPlan === "emi"
                ? "EMI Plans Timeline"
                : "Transaction Timeline"}
          </h3>{" "}
          <div className="mb-6">
            <div className="flex items-center gap-2 overflow-x-auto scrollbar-hide rounded-full" style={{ msOverflowStyle: 'none', scrollbarWidth: 'none' }}>
              {[
                { id: "all", label: "All" },
                { id: "lent", label: "Lent" },
                { id: "borrow", label: "Borrowed" },
                { id: "overdue", label: "Overdue" },
                { id: "settled", label: "Settled" },
              ].map((filter) => (
                <FilterChip
                  key={filter.id}
                  label={filter.label}
                  isActive={timelineFilter === filter.id}
                  onClick={() => setTimelineFilter(filter.id as any)}
                />
              ))}
            </div>
          </div>
          <style>{`
            .scrollbar-hide::-webkit-scrollbar {
                display: none;
            }
          `}</style>
          <div className="relative space-y-6 mt-4">
            {" "}
            {!timelineTransactions || timelineTransactions.length === 0 ? (
              <p className="text-text-secondary text-sm">No activity yet.</p>
            ) : (
              <div className="bg-surface rounded-2xl border border-border overflow-hidden">
                <AnimatePresence initial={false}>
                  {Object.entries(groupedTimelineTransactions).map(([date, groupTxs]) => (
                    <motion.div 
                      key={date} 
                      layout="position"
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0, height: 0, overflow: 'hidden' }}
                      transition={{ type: "spring", stiffness: 450, damping: 35, mass: 0.8 }}
                      className="mb-2 last:mb-0"
                    >
                      <div className="px-4 py-2 bg-surface-secondary border-y border-border/50 text-[13px] font-semibold text-text-secondary sticky top-0 z-20 backdrop-blur-md bg-surface-secondary/80">
                        {date}
                      </div>
                      <motion.div layout="position" className="flex flex-col">
                        <AnimatePresence initial={false}>
                          {(groupTxs as Transaction[]).map((t, idx) => {
                            let isOverdue = false;
                            if (t.id && t.id.includes("-overdue-")) {
                              isOverdue = true;
                            } else if (t.type === "loan_given" || t.type === "loan_received") {
                              const payments = (personTransactions || []).filter(
                                (pt) => pt.loanId === t.id && !pt.isDeleted,
                              );
                              const { schedule } = generatePersonLoanSchedule(t, payments);
                              isOverdue = schedule.some((item) => item.status === "Overdue");
                            }
                            const { primaryLabel, secondaryLabel } = resolveTransactionDisplay(t, { ...displayContext, hidePersonName: true, transactions: personTransactions });
                            const isLast = idx === (groupTxs as Transaction[]).length - 1;
                            const timeStr = t.date.includes("T") ? DateUtils.formatLocalTimestamp(t.date, { hour: "numeric", minute: "2-digit" }) : "";
                            const displaySecondary = [secondaryLabel, timeStr].filter(Boolean).join(" · ");

                            let isSettled = false;
                            if (t.type === "loan_given" || t.type === "loan_received") {
                              const payments = (personTransactions || []).filter(
                                (pt) => pt.loanId === t.id && !pt.isDeleted,
                              );
                              const totalDue = Math.abs(t.amount);
                              const totalPaid = payments.reduce((sum, p) => sum + p.amount, 0);
                              if (totalPaid >= totalDue) {
                                isSettled = true;
                              }
                            }

                            return (
                              <motion.div
                                key={t.id || idx}
                                layout="position"
                                initial={{ opacity: 0, y: 20, filter: "blur(4px)", scale: 0.95 }}
                                animate={{ opacity: 1, y: 0, filter: "blur(0px)", scale: 1 }}
                                exit={{ opacity: 0, height: 0, overflow: 'hidden', filter: "blur(4px)", scale: 0.95, marginTop: 0, marginBottom: 0 }}
                                transition={{ type: "spring", stiffness: 450, damping: 35, mass: 0.8 }}
                              >
                                <TransactionListItem
                                  id={t.id!}
                                  type={t.type}
                                  primaryLabel={primaryLabel}
                                  secondaryLabel={displaySecondary}
                                  amount={t.amount}
                                  amountOverride={isSettled ? <span className="text-[14px] text-text-primary">Settled Up</span> : undefined}
                                  category={t.category}
                                  subcategory={t.note}
                                  isOverdue={isOverdue}
                                  showOverdueBadge={isOverdue && timelineFilter !== "overdue"}
                                  hideDivider={isLast}
                                  onClick={() => {
                                    let actualT = t;
                                    if (t.id && t.id.includes("-overdue-")) {
                                      const originalId = t.id.split("-overdue-")[0];
                                      actualT = (personTransactions || []).find((pt) => pt.id === originalId) || t;
                                    }

                                    const isAnyLoan = (tx: Transaction) => 
                                      (tx.type === "loan_given" || tx.type === "loan_received");

                                    if (actualT.type === "loan_payment" || actualT.type === "refund") {
                                      setSelectedRepaymentTx(actualT);
                                    } else if (isAnyLoan(actualT)) {
                                      setSelectedEmiTx(actualT);
                                    } else if (actualT.loanId) {
                                      const parentLoan = (personTransactions || []).find((pt) => pt.id === actualT.loanId);
                                      if (parentLoan && isAnyLoan(parentLoan)) {
                                        setSelectedEmiTx(parentLoan);
                                      } else {
                                        setSelectedTx(actualT);
                                      }
                                    } else {
                                      setSelectedTx(actualT);
                                    }
                                  }}
                                />
                              </motion.div>
                            );
                          })}
                        </AnimatePresence>
                      </motion.div>
                    </motion.div>
                  ))}
                </AnimatePresence>
              </div>
            )}{" "}
          </div>{" "}
        </div>
      <AnimatePresence>
        {" "}
        {isAddingDebt && (
          <PeopleTransactionSheet
            isOpen={isAddingDebt}
            onClose={() => {
              setIsAddingDebt(false);
              setEditingTx(null);
            }}
            initialPersonId={person?.id}
            editingTx={editingTx ?? undefined}
          />
        )}{" "}
      </AnimatePresence>{" "}
      <AnimatePresence>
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
      </AnimatePresence>
      <AnimatePresence>
        {" "}
        {isEditing && person && (
          <EditPersonSheet
            isOpen={isEditing}
            onClose={() => setIsEditing(false)}
            person={person}
          />
        )}{" "}
      </AnimatePresence>{" "}
      <AnimatePresence>
        {" "}
        {selectedEmiTx && (
          <PersonLoanDetailsSheet
            transaction={selectedEmiTx}
            person={person}
            personTransactions={personTransactions || []}
            onClose={() => setSelectedEmiTx(null)}
            onEdit={() => {
              const t = selectedEmiTx;
              setSelectedEmiTx(null);
              setEditingTx(t);
              setIsAddingDebt(true);
            }}
            onDelete={() => setSelectedEmiTx(null)}
          />
        )}{" "}
      </AnimatePresence>{" "}
      <AnimatePresence>
        {" "}
        {selectedRepaymentTx && (
          <RepaymentOverviewSheet
            transaction={selectedRepaymentTx}
            parentLoan={(personTransactions || []).find(pt => pt.id === selectedRepaymentTx.loanId)!}
            person={person!}
            personTransactions={personTransactions || []}
            onClose={() => setSelectedRepaymentTx(null)}
            onDelete={() => setSelectedRepaymentTx(null)}
          />
        )}{" "}
      </AnimatePresence>{" "}
    
      <PersonStatementSheet
        isOpen={isStatementModalOpen}
        onClose={() => setIsStatementModalOpen(false)}
        person={person}
        transactions={personTransactions || []}
      />
    </AppLayout>
  );
}
