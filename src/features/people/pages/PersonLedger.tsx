import React, { useState, useMemo } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import { useLiveQuery } from "dexie-react-hooks";
import {
  ChevronLeft,
  MoreVertical,
  Phone,
  Archive,
  RefreshCw,
  FileText,
  ArrowUpRight,
  Edit2,
  Trash2,
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { db } from "@/src/features/core/db/db";
import { formatCurrency } from "@/src/features/core/utils/utils";
import {
  PersonAgreement,
  PersonRepayment,
} from "@/src/features/core/types/types";
import { AppLayout } from "@/src/features/core/components/AppLayout";
import { FilterChip } from "@/src/features/core/components/FilterChip";
import { DateUtils } from "@/src/features/core/utils/dateUtils";
import { TransactionListItem } from "@/src/features/timeline/components/TransactionListItem";
import { calculateGroupBalances } from "../utils/groupBalances";
import { PeopleTransactionSheet } from "@/src/features/people/components/PeopleTransactionSheet";
import { EditPersonSheet } from "@/src/features/people/components/EditPersonSheet";
import { PersonStatementSheet } from "@/src/features/people/components/PersonStatementSheet";
import { PersonLoanDetailsSheet } from "@/src/features/people/components/PersonLoanDetailsSheet";
import { RepaymentOverviewSheet } from "@/src/features/people/components/RepaymentOverviewSheet";
import { PeopleEngine } from "../utils/peopleEngine";
import { TransactionLifecycleService } from "@/src/features/core/services/TransactionLifecycleService";
import { calculatePeopleBalances } from "@/src/features/core/utils/RepaymentEngine";
import { isNativeApp } from "@/src/native/platform";

interface LedgerTimelineRow {
  rowId: string;
  rowKind: "agreement" | "repayment" | "overdue";
  date: string;
  amount: number;
  displayType: string;
  category: string;
  primaryLabel: string;
  secondaryLabel: string;
  isOverdue: boolean;
  isSettled: boolean;
  agreement: PersonAgreement;
  repayment?: PersonRepayment;
}

export function PersonLedger() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const [isAddingDebt, setIsAddingDebt] = useState(false);
  const [editingAgreement, setEditingAgreement] =
    useState<PersonAgreement | null>(null);
  const [selectedAgreementId, setSelectedAgreementId] = useState<string | null>(
    null,
  );
  const [selectedRepayment, setSelectedRepayment] =
    useState<PersonRepayment | null>(null);
  const [isEditing, setIsEditing] = useState(false);
  const [isStatementModalOpen, setIsStatementModalOpen] = useState(false);
  const [isMoreMenuOpen, setIsMoreMenuOpen] = useState(false);

  const [filterPlan, setFilterPlan] = useState<
    "all" | "one-time" | "emi" | "interest"
  >("all");
  const [timelineFilter, setTimelineFilter] = useState<
    "all" | "lent" | "borrow" | "overdue" | "settled" | "repayments"
  >("all");

  const person = useLiveQuery(() => (id ? db.people.get(id) : undefined), [id]);

  const agreements = useLiveQuery(
    () =>
      id
        ? db.peopleAgreements
            .where("personId")
            .equals(id)
            .filter((a) => !a.isDeleted && !a.isArchived)
            .toArray()
            .then((arr) =>
              arr.sort((a, b) => b.startDate.localeCompare(a.startDate)),
            )
        : [],
    [id],
  );

  const repayments = useLiveQuery(
    () =>
      id
        ? db.peopleRepayments
            .where("personId")
            .equals(id)
            .filter((r) => !r.isDeleted)
            .toArray()
            .then((arr) => arr.sort((a, b) => b.date.localeCompare(a.date)))
        : [],
    [id],
  );

  const sharedGroups =
    useLiveQuery(async () => {
      if (!id) return [];
      const groups = await db.groups.toArray();
      const myGroups = groups.filter(
        (g) => !g.isDeleted && g.memberIds.includes(id),
      );
      const result = [];
      for (const group of myGroups) {
        const txs = await db.transactions
          .where("groupId")
          .equals(group.id!)
          .toArray();
        const activeTxs = txs.filter((t) => !t.isDeleted);
        const balances = calculateGroupBalances(group.memberIds, activeTxs);
        const netOwedToMe = (balances[id] || 0) * -1;
        result.push({ ...group, netOwedToMe });
      }
      return result;
    }, [id]) || [];

  const selectedAgreement = useMemo(
    () =>
      (agreements || []).find((a) => a.id === selectedAgreementId) || null,
    [agreements, selectedAgreementId],
  );

  const handleDeletePerson = async () => {
    if (
      person &&
      window.confirm(
        "Are you sure? This will delete the person and mark all associated lending/borrowing entries as deleted.",
      )
    ) {
      const now = Date.now();
      await db.people.update(person.id, { isDeleted: true, updatedAt: now });
      for (const ag of agreements || []) {
        await PeopleEngine.deleteAgreement(ag.id);
      }
      const legacyTxs = await db.transactions
        .filter((t) => t.personId === person.id && !t.isDeleted)
        .toArray();
      for (const tx of legacyTxs) {
        await db.transactions.update(tx.id, { isDeleted: true, updatedAt: now });
      }
      navigate("/people");
    }
  };

  const {
    lentOutstanding,
    borrowedOutstanding,
    totalRepaid,
    overallBalance,
    isSettled,
  } = useMemo(() => {
    const activeAgreements = (agreements || []).filter(
      (a) => !a.isArchived && a.status !== "cancelled",
    );
    const summary = calculatePeopleBalances(activeAgreements, repayments || []);
    const stats = id
      ? summary.byPerson.get(id) || {
          lentOutstanding: 0,
          borrowedOutstanding: 0,
          netBalance: 0,
        }
      : { lentOutstanding: 0, borrowedOutstanding: 0, netBalance: 0 };

    const repaidSum = (repayments || []).reduce(
      (sum, r) => sum + (r.amount || 0),
      0,
    );

    return {
      lentOutstanding: stats.lentOutstanding,
      borrowedOutstanding: stats.borrowedOutstanding,
      totalRepaid: repaidSum,
      overallBalance: stats.netBalance,
      isSettled: Math.abs(stats.netBalance) <= 0.01,
    };
  }, [agreements, repayments, id]);

  const { totalOneTime, totalEmi, totalInterest } = useMemo(() => {
    let oneTime = 0;
    let emi = 0;
    let interest = 0;
    (agreements || []).forEach((ag) => {
      if (ag.repaymentType === "one-time") oneTime += ag.principalAmount;
      else if (ag.repaymentType === "emi") emi += ag.principalAmount;
      else if (ag.repaymentType === "interest") interest += ag.principalAmount;
    });
    return { totalOneTime: oneTime, totalEmi: emi, totalInterest: interest };
  }, [agreements]);

  const filteredAgreements = useMemo(() => {
    const list = agreements || [];
    if (filterPlan === "all") return list;
    return list.filter((ag) => ag.repaymentType === filterPlan);
  }, [agreements, filterPlan]);

  const timelineRows = useMemo<LedgerTimelineRow[]>(() => {
    const agMap = new Map((agreements || []).map((a) => [a.id, a]));
    const rows: LedgerTimelineRow[] = [];

    if (timelineFilter === "repayments") {
      (repayments || []).forEach((rep) => {
        const ag = agMap.get(rep.agreementId);
        if (!ag) return;
        if (filterPlan !== "all" && ag.repaymentType !== filterPlan) return;
        const isLent = ag.direction === "lent";
        const kindLabel =
          rep.paymentKind === "interest_only"
            ? "Interest Only"
            : rep.paymentKind === "principal_reduction"
              ? "Principal Reduction"
              : rep.monthIndex != null
                ? `EMI ${rep.monthIndex}`
                : "Repayment";
        rows.push({
          rowId: `rep-${rep.id}`,
          rowKind: "repayment",
          date: rep.date,
          amount: rep.amount,
          displayType: isLent ? "refund" : "loan_payment",
          category: ag.category || "Person Ledger",
          primaryLabel: ag.title || (isLent ? "Repayment Received" : "Repayment Paid"),
          secondaryLabel: `${kindLabel} · ${ag.title || (isLent ? "Lent" : "Borrowed")}`,
          isOverdue: false,
          isSettled: false,
          agreement: ag,
          repayment: rep,
        });
      });
      return rows.sort((a, b) => b.date.localeCompare(a.date));
    }

    if (timelineFilter === "overdue") {
      filteredAgreements.forEach((ag) => {
        const analysis = PeopleEngine.analyzeAgreement(ag, repayments || []);
        if (analysis.isSettled) return;
        const overdueItems = analysis.schedule.filter(
          (item) => item.status === "Overdue",
        );
        overdueItems.forEach((item) => {
          rows.push({
            rowId: `ovd-${ag.id}-overdue-${item.monthIndex}`,
            rowKind: "overdue",
            date: item.date,
            amount: item.remainingAmount,
            displayType:
              ag.direction === "lent" ? "loan_given" : "loan_received",
            category: ag.category || "Person Ledger",
            primaryLabel:
              ag.title ||
              (ag.direction === "lent" ? "Overdue Receivable" : "Overdue Payable"),
            secondaryLabel:
              ag.repaymentType === "one-time"
                ? "Overdue One-Time Payment"
                : ag.repaymentType === "interest"
                  ? "Overdue Monthly Interest"
                  : `Overdue Installment ${item.monthIndex}`,
            isOverdue: true,
            isSettled: false,
            agreement: ag,
          });
        });
      });
      return rows.sort((a, b) => b.date.localeCompare(a.date));
    }

    filteredAgreements.forEach((ag) => {
      if (timelineFilter === "lent" && ag.direction !== "lent") return;
      if (timelineFilter === "borrow" && ag.direction !== "borrowed") return;

      const analysis = PeopleEngine.analyzeAgreement(ag, repayments || []);
      if (timelineFilter === "settled" && !analysis.isSettled) return;

      const hasOverdue =
        !analysis.isSettled &&
        analysis.schedule.some((item) => item.status === "Overdue");

      const modeTag =
        ag.repaymentType === "emi"
          ? `EMI · ${analysis.schedule.filter((s) => s.status === "Paid").length}/${analysis.schedule.length}`
          : ag.repaymentType === "interest"
            ? `Interest ${ag.monthlyInterestRate || 0}%/mo`
            : "One-Time";

      const secondaryParts = [
        ag.direction === "lent" ? "Lent" : "Borrowed",
        modeTag,
        !analysis.isSettled &&
        analysis.outstandingPrincipal !== ag.principalAmount
          ? `Rem ${formatCurrency(analysis.outstandingPrincipal)}`
          : null,
      ].filter(Boolean);

      rows.push({
        rowId: `agr-${ag.id}`,
        rowKind: "agreement",
        date: ag.startDate,
        amount: ag.principalAmount,
        displayType:
          ag.direction === "lent" ? "loan_given" : "loan_received",
        category: ag.category || "Person Ledger",
        primaryLabel:
          ag.title ||
          (ag.direction === "lent" ? "Money Lent" : "Money Borrowed"),
        secondaryLabel: secondaryParts.join(" · "),
        isOverdue: hasOverdue,
        isSettled: analysis.isSettled,
        agreement: ag,
      });
    });

    return rows.sort((a, b) => b.date.localeCompare(a.date));
  }, [filteredAgreements, timelineFilter, agreements, repayments, filterPlan]);

  const groupedTimelineRows = useMemo(() => {
    const todayYMD = DateUtils.todayCalendarDate();
    const yesterdayYMD = DateUtils.addCalendarDays(todayYMD, -1);

    const groups: Record<string, LedgerTimelineRow[]> = {};
    timelineRows.forEach((row) => {
      const tYMD = DateUtils.getCalendarDate(row.date);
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
      groups[key].push(row);
    });
    return groups;
  }, [timelineRows]);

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
              <div className="w-10 h-10 bg-surface/20 dark:bg-black/20 border border-white/20 dark:border-white/10 shadow-sm rounded-full flex items-center justify-center font-bold text-lg overflow-hidden shrink-0">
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
                  className="w-10 h-10 rounded-full bg-surface/20 dark:bg-black/20 flex items-center justify-center backdrop-blur-sm border border-white/20 dark:border-white/10 shadow-sm active:scale-95 transition-transform dark:hover:bg-white/10"
                >
                  <Phone size={18} className="text-white" />
                </button>
                <button
                  onClick={() =>
                    window.open(
                      `https://wa.me/${person.phone?.replace(/\D/g, "")}`,
                      "_system",
                    )
                  }
                  className="w-10 h-10 rounded-full bg-surface/20 dark:bg-black/20 flex items-center justify-center backdrop-blur-sm border border-white/20 dark:border-white/10 shadow-sm active:scale-95 transition-transform dark:hover:bg-white/10"
                >
                  <svg
                    viewBox="0 0 24 24"
                    className="w-[18px] h-[18px] text-white fill-current"
                  >
                    <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.885-.788-1.482-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51a12.8 12.8 0 0 0-.57-.01c-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 0 1-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 0 1-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.82 9.82 0 0 1 2.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0 0 12.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 0 0 5.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 0 0-3.48-8.413Z" />
                  </svg>
                </button>
              </>
            )}
            <div className="relative">
              <button
                onClick={() => setIsMoreMenuOpen(!isMoreMenuOpen)}
                className="w-10 h-10 rounded-full bg-surface/20 dark:bg-black/20 flex items-center justify-center backdrop-blur-sm border border-white/20 dark:border-white/10 shadow-sm active:scale-95 transition-transform dark:hover:bg-white/10"
              >
                <MoreVertical size={20} className="text-white" />
              </button>
              <AnimatePresence>
                {isMoreMenuOpen && [
                    <motion.div
                      key="more-menu-backdrop"
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                      onClick={() => setIsMoreMenuOpen(false)}
                      className="fixed inset-0 z-[50]"
                    />,
                    <motion.div
                      key="more-menu-dropdown"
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
                        <Edit2 size={16} className="mr-3 text-text-secondary" />{" "}
                        Edit Info
                      </button>
                      <button
                        onClick={() => {
                          setIsMoreMenuOpen(false);
                          setIsStatementModalOpen(true);
                        }}
                        className="w-full flex items-center px-4 py-3 text-sm hover:bg-background transition-colors"
                      >
                        <FileText size={16} className="mr-3 text-text-secondary" />{" "}
                        Ledger Statement
                      </button>

                      {!person.isArchived && (
                        <button
                          onClick={async () => {
                            setIsMoreMenuOpen(false);
                            const safety = await TransactionLifecycleService.checkArchiveSafety(
                              "people",
                              person.id,
                            );
                            const msg = safety.hasActiveObligation
                              ? `${safety.reason} Archive this person ledger anyway?`
                              : "This ledger is settled. Archiving will move it out of your active People list while keeping history.";
                            if (window.confirm(msg)) {
                              await TransactionLifecycleService.archive({
                                module: "people",
                                recordId: person.id,
                                recordType: "person",
                                allowActiveArchive: true,
                              });
                              navigate(-1);
                            }
                          }}
                          className="w-full flex items-center px-4 py-3 text-sm hover:bg-background transition-colors text-orange-500 font-medium"
                        >
                          <Archive size={16} className="mr-3" /> Archive Person
                        </button>
                      )}

                      {person.isArchived && (
                        <button
                          onClick={async () => {
                            setIsMoreMenuOpen(false);
                            await TransactionLifecycleService.restore({
                              module: "people",
                              recordId: person.id,
                              recordType: "person",
                            });
                            navigate(-1);
                          }}
                          className="w-full flex items-center px-4 py-3 text-sm hover:bg-background transition-colors text-green-500 font-medium"
                        >
                          <RefreshCw size={16} className="mr-3" /> Restore
                          Person
                        </button>
                      )}

                      <div className="border-t border-border/50 my-1"></div>
                      <button
                        onClick={handleDeletePerson}
                        className="w-full flex items-center px-4 py-3 text-sm text-danger hover:bg-danger-bg transition-colors font-medium"
                      >
                        <Trash2 size={16} className="mr-3" /> Delete Person
                      </button>
                    </motion.div>,
                ]}
              </AnimatePresence>
            </div>
          </div>
        </div>
      </header>
    </div>
  );

  return (
    <AppLayout
      header={header}
      hideBottomNav
      className="px-4 py-4 space-y-6 bg-background"
    >
      {/* Outstanding Balance Hero Card */}
      <div className="-mx-4 -mt-4 px-4 pt-2 pb-8 mb-6 bg-gradient-to-r from-blue-600 via-cyan-500 to-emerald-500 dark:from-[#146BC5] dark:via-[#1499B6] dark:to-[#13B78A] rounded-b-[36px] dark:shadow-[0_12px_32px_rgba(0,0,0,0.18)] relative overflow-hidden flex flex-col items-center">
        <div className="flex flex-col items-center relative z-10 w-full">
          <p className="text-[12px] font-bold text-white uppercase tracking-widest mb-2 bg-surface/20 dark:bg-black/20 px-3.5 py-1.5 rounded-full border border-white/25 dark:border-white/10 shadow-sm backdrop-blur-md">
            Net Balance
          </p>
          <p className="text-[38px] font-extrabold tracking-tight text-white drop-shadow-sm leading-tight">
            {isSettled
              ? "Settled Up"
              : `${overallBalance > 0 ? "+" : "-"}${formatCurrency(Math.abs(overallBalance))}`}
          </p>
          <p className="text-[12px] text-white/85 mt-1 font-medium">
            {isSettled
              ? "All personal lending & borrowing settled"
              : overallBalance > 0
                ? `${person.name} owes you net ${formatCurrency(overallBalance)}`
                : `You owe ${person.name} net ${formatCurrency(Math.abs(overallBalance))}`}
          </p>

          <div className="grid grid-cols-3 gap-2 mt-6 w-full text-center">
            <div className="bg-surface/10 dark:bg-black/20 backdrop-blur-sm rounded-2xl py-2.5 px-1.5 border border-white/15 dark:border-white/10 flex flex-col justify-center min-w-0">
              <p className="text-[10px] font-bold text-white/80 uppercase tracking-wider mb-0.5">
                Lent Due
              </p>
              <p className="text-[13px] sm:text-[14px] font-extrabold text-white tracking-tight whitespace-nowrap overflow-x-auto no-scrollbar">
                {formatCurrency(lentOutstanding)}
              </p>
            </div>
            <div className="bg-surface/10 dark:bg-black/20 backdrop-blur-sm rounded-2xl py-2.5 px-1.5 border border-white/15 dark:border-white/10 flex flex-col justify-center min-w-0">
              <p className="text-[10px] font-bold text-white/80 uppercase tracking-wider mb-0.5">
                Borrowed Due
              </p>
              <p className="text-[13px] sm:text-[14px] font-extrabold text-white tracking-tight whitespace-nowrap overflow-x-auto no-scrollbar">
                {formatCurrency(borrowedOutstanding)}
              </p>
            </div>
            <div className="bg-surface/10 dark:bg-black/20 backdrop-blur-sm rounded-2xl py-2.5 px-1.5 border border-white/15 dark:border-white/10 flex flex-col justify-center min-w-0">
              <p className="text-[10px] font-bold text-white/80 uppercase tracking-wider mb-0.5">
                Repaid
              </p>
              <p className="text-[13px] sm:text-[14px] font-extrabold text-white tracking-tight whitespace-nowrap overflow-x-auto no-scrollbar">
                {formatCurrency(totalRepaid)}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Shared Groups (Preserved completely intact) */}
      {sharedGroups.length > 0 && (
        <div className="mb-6">
          <h3 className="text-[14px] font-bold text-text-secondary uppercase tracking-wider mb-3">
            Shared Groups
          </h3>
          <div className="space-y-2">
            {sharedGroups.map((sg, idx) => (
              <Link
                to={`/group/${sg.id}`}
                key={`${sg.id || "sg"}-${idx}`}
                className="flex items-center justify-between p-3 bg-surface rounded-xl active:bg-surface/80 transition-colors border border-border"
              >
                <div className="flex items-center space-x-3">
                  <div className="w-10 h-10 bg-primary/10 rounded-full flex items-center justify-center text-primary font-bold">
                    {sg.name.charAt(0).toUpperCase()}
                  </div>
                  <span className="font-semibold text-[15px] text-text-primary">
                    {sg.name}
                  </span>
                </div>
                <div className="text-right">
                  {sg.netOwedToMe === 0 ? (
                    <span className="text-[14px] text-text-secondary font-medium">
                      Settled
                    </span>
                  ) : sg.netOwedToMe > 0 ? (
                    <span className="text-[14px] text-success font-bold">
                      Owes you {formatCurrency(sg.netOwedToMe)}
                    </span>
                  ) : (
                    <span className="text-[14px] text-danger font-bold">
                      You owe {formatCurrency(Math.abs(sg.netOwedToMe))}
                    </span>
                  )}
                </div>
              </Link>
            ))}
          </div>
        </div>
      )}

      <div className="space-y-4">
        <div className="grid grid-cols-2 gap-2 mb-6">
          {!person.isArchived && (
            <button
              onClick={() => {
                setEditingAgreement(null);
                setIsAddingDebt(true);
              }}
              className="col-span-2 bg-brand-gradient py-3 rounded-xl flex items-center justify-center text-[15px] font-bold text-text-primary shadow-md"
            >
              <ArrowUpRight size={18} className="mr-1.5" /> Add Transaction
            </button>
          )}
        </div>

        <div className="mt-8 mb-4">
          <h3 className="text-[15px] font-bold text-text-primary mb-3">
            Plans Overview
          </h3>
          <div className="grid grid-cols-3 gap-2">
            {(
              [
                { key: "one-time", label: "One-Time", amount: totalOneTime },
                { key: "emi", label: "EMI Plans", amount: totalEmi },
                { key: "interest", label: "Interest", amount: totalInterest },
              ] as const
            ).map((plan) => {
              const formatted = formatCurrency(plan.amount);
              const amountSizeClass =
                formatted.length >= 13
                  ? "text-[10.5px] sm:text-[12px]"
                  : formatted.length >= 10
                    ? "text-[11.5px] sm:text-[13px]"
                    : "text-[13px] sm:text-[14px]";

              return (
                <div
                  key={plan.key}
                  onClick={() =>
                    setFilterPlan((prev) =>
                      prev === plan.key ? "all" : plan.key,
                    )
                  }
                  className={`px-2.5 py-3 rounded-[20px] border cursor-pointer transition-colors min-w-0 ${
                    filterPlan === plan.key
                      ? "bg-blue-500/10 border-blue-500"
                      : "bg-surface border-border"
                  }`}
                >
                  <p className="text-[10px] font-semibold text-text-secondary uppercase tracking-wider mb-1 truncate">
                    {plan.label}
                  </p>
                  <p
                    className={`${amountSizeClass} font-bold text-text-primary tracking-tight tabular-nums whitespace-nowrap overflow-x-auto no-scrollbar`}
                  >
                    {formatted}
                  </p>
                </div>
              );
            })}
          </div>
        </div>

        <h3 className="text-[15px] font-bold text-text-primary mt-8 mb-4">
          {filterPlan === "one-time"
            ? "One-Time Plans"
            : filterPlan === "emi"
              ? "EMI Plans"
              : filterPlan === "interest"
                ? "Interest Plans"
                : "Ledger Activity"}
        </h3>
        <div className="mb-6">
          <div
            className="flex items-center gap-2 overflow-x-auto scrollbar-hide rounded-full"
            style={{ msOverflowStyle: "none", scrollbarWidth: "none" }}
          >
            {[
              { id: "all", label: "All" },
              { id: "lent", label: "Lent" },
              { id: "borrow", label: "Borrowed" },
              { id: "overdue", label: "Overdue" },
              { id: "settled", label: "Settled" },
              { id: "repayments", label: "Repayments" },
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
          {timelineRows.length === 0 ? (
            <p className="text-text-secondary text-sm">No activity yet.</p>
          ) : (
            <div
              className={
                !isNativeApp()
                  ? "space-y-6 pb-4"
                  : "bg-surface rounded-2xl border border-border overflow-hidden"
              }
            >
              <AnimatePresence initial={false}>
                {(Object.entries(groupedTimelineRows) as [string, LedgerTimelineRow[]][]).map(([date, rows]) => (
                  <motion.div
                    key={date}
                    layout="position"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0, height: 0, overflow: "hidden" }}
                    transition={{
                      type: "spring",
                      stiffness: 450,
                      damping: 35,
                      mass: 0.8,
                    }}
                    className={!isNativeApp() ? "" : "mb-2 last:mb-0"}
                  >
                    <div
                      className={
                        !isNativeApp()
                          ? "px-1 pb-2.5 pt-1 bg-background/90 backdrop-blur-md text-[12.5px] font-semibold tracking-tight text-text-muted sticky top-0 z-20 text-left"
                          : "px-4 py-2 bg-surface-secondary border-y border-border/50 text-[13px] font-semibold text-text-secondary sticky top-0 z-20 backdrop-blur-md bg-surface-secondary/80"
                      }
                    >
                      {date}
                    </div>
                    <motion.div
                      layout="position"
                      className={
                        !isNativeApp()
                          ? "flex flex-col bg-background dark:bg-white/[0.02] rounded-[24px] border border-black/[0.06] dark:border-white/[0.08] py-1 shadow-[0_1px_3px_rgba(0,0,0,0.02)] overflow-hidden"
                          : "flex flex-col"
                      }
                    >
                      <AnimatePresence initial={false}>
                        {rows.map((row, idx) => {
                          const isLast = idx === rows.length - 1;
                          return (
                            <motion.div
                              key={`${row.rowId || "row"}-${idx}`}
                              layout="position"
                              initial={{
                                opacity: 0,
                                y: 20,
                                filter: "blur(4px)",
                                scale: 0.95,
                              }}
                              animate={{
                                opacity: 1,
                                y: 0,
                                filter: "blur(0px)",
                                scale: 1,
                              }}
                              exit={{
                                opacity: 0,
                                height: 0,
                                overflow: "hidden",
                                filter: "blur(4px)",
                                scale: 0.95,
                                marginTop: 0,
                                marginBottom: 0,
                              }}
                              transition={{
                                type: "spring",
                                stiffness: 450,
                                damping: 35,
                                mass: 0.8,
                              }}
                            >
                              <TransactionListItem
                                id={row.rowId}
                                type={row.displayType}
                                primaryLabel={row.primaryLabel}
                                secondaryLabel={row.secondaryLabel}
                                amount={row.amount}
                                amountOverride={
                                  row.isSettled ? (
                                    <span
                                      className={`${
                                        !isNativeApp()
                                          ? "text-[13px] font-semibold"
                                          : "text-[14px]"
                                      } text-success`}
                                    >
                                      Settled Up
                                    </span>
                                  ) : undefined
                                }
                                category={row.category}
                                subcategory={row.primaryLabel}
                                isOverdue={row.isOverdue}
                                showOverdueBadge={
                                  row.isOverdue && timelineFilter !== "overdue"
                                }
                                hideDivider={isLast}
                                variant={!isNativeApp() ? "minimal" : "default"}
                                onClick={() => {
                                  if (row.rowKind === "repayment" && row.repayment) {
                                    setSelectedRepayment(row.repayment);
                                  } else {
                                    setSelectedAgreementId(row.agreement.id);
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
          )}
        </div>
      </div>

      <AnimatePresence>
        {isAddingDebt && (
          <PeopleTransactionSheet
            isOpen={isAddingDebt}
            onClose={() => {
              setIsAddingDebt(false);
              setEditingAgreement(null);
            }}
            initialPersonId={person.id}
            editingAgreement={editingAgreement ?? undefined}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {isEditing && person && (
          <EditPersonSheet
            isOpen={isEditing}
            onClose={() => setIsEditing(false)}
            person={person}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {selectedAgreement && (
          <PersonLoanDetailsSheet
            agreement={selectedAgreement}
            person={person}
            personRepayments={repayments || []}
            onClose={() => setSelectedAgreementId(null)}
            onEdit={() => {
              const ag = selectedAgreement;
              setSelectedAgreementId(null);
              setEditingAgreement(ag);
              setIsAddingDebt(true);
            }}
            onDelete={() => setSelectedAgreementId(null)}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {selectedRepayment && (
          <RepaymentOverviewSheet
            repayment={selectedRepayment}
            agreement={
              (agreements || []).find(
                (a) => a.id === selectedRepayment.agreementId,
              )!
            }
            person={person}
            agreementRepayments={(repayments || []).filter(
              (r) => r.agreementId === selectedRepayment.agreementId,
            )}
            onClose={() => setSelectedRepayment(null)}
            onDelete={() => setSelectedRepayment(null)}
          />
        )}
      </AnimatePresence>

      <PersonStatementSheet
        isOpen={isStatementModalOpen}
        onClose={() => setIsStatementModalOpen(false)}
        person={person}
        agreements={agreements || []}
        repayments={repayments || []}
      />
    </AppLayout>
  );
}
