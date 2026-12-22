import { db } from "@/src/features/core/db/db";
import { DateUtils } from "@/src/features/core/utils/dateUtils";
import { resolveTransactionDisplay, TransactionDisplayContext } from "@/src/features/timeline/utils/transactionDisplay";
import { PeopleEngine } from "@/src/features/people/utils/peopleEngine";
import { analyzeRepayment, loanToRepaymentTerms } from "@/src/features/core/utils/RepaymentEngine";
import { round2 } from "@/src/features/core/utils/FinancialEngine";
import { getArchivedNotificationIds } from "../utils/archiveUtils";

export type UpcomingItem = {
  id: string;
  occurrenceId?: string;
  agreementId?: string;
  loanId?: string;
  monthIndex?: number;
  entityType: "recurring" | "transaction" | "people" | "debt";
  title: string;
  secondaryTitle?: string;
  category: string;
  dueDate: Date;
  amount: number;
  totalAmount?: number;
  paidAmount?: number;
  status?: string;
  type: string;
  isOverdue: boolean;
  daysRemaining: number;
  route: string;
  isArchived?: boolean;
  hasExactTime?: boolean;
};

function toLocalNoon(ymd: string): Date {
  const clean = DateUtils.getCalendarDate(ymd);
  const [y, m, d] = clean.split("-").map(Number);
  return new Date(y, (m || 1) - 1, d || 1, 12, 0, 0);
}

export class UpcomingPaymentService {
  /**
   * Generates a definitive list of UpcomingItems directly from Dexie.
   * Covers recurringOccurrences, peopleAgreements, loans/debtRepayments, and pending transactions.
   * Excludes archived, cancelled, skipped, and completed records, as well as Savings Goals and Investments.
   */
  static async generateUpcomingItems(): Promise<UpcomingItem[]> {
    const [
      transactions,
      recurringItems,
      recurringOccurrences,
      people,
      groups,
      investments,
      loans,
      peopleAgreements,
      peopleRepayments,
      debtRepayments,
      notificationRecords,
    ] = await Promise.all([
      db.transactions.filter((t) => !t.isDeleted).toArray(),
      db.recurringItems.filter((r) => !r.isDeleted).toArray(),
      db.recurringOccurrences.filter((o) => !o.isDeleted).toArray(),
      db.people.filter((p) => !p.isDeleted).toArray(),
      db.groups.filter((g) => !g.isDeleted).toArray(),
      db.investments.filter((i) => !i.isDeleted).toArray(),
      db.loans.filter((l) => !l.isDeleted).toArray(),
      db.peopleAgreements.filter((a) => !a.isDeleted).toArray(),
      db.peopleRepayments.filter((r) => !r.isDeleted).toArray(),
      db.debtRepayments.filter((r) => !r.isDeleted).toArray(),
      db.notificationRecords.filter((n) => !n.isDeleted).toArray(),
    ]);

    const displayContext: TransactionDisplayContext = {
      people,
      groups,
      recurringItems,
      investments,
      loans,
      accounts: [],
      transactions,
    };

    const archivedSourceKeys = new Set<string>(getArchivedNotificationIds());
    for (const rec of notificationRecords) {
      if (rec.isArchived || rec.status === "archived") {
        archivedSourceKeys.add(rec.sourceKey);
      } else if (rec.status === "active" && !rec.isArchived) {
        archivedSourceKeys.delete(rec.sourceKey);
      }
    }

    const items: UpcomingItem[] = [];
    const seenOccurrenceIds = new Set<string>();

    const todayNoon = toLocalNoon(DateUtils.todayCalendarDate());
    const diffDaysFromToday = (targetNoon: Date) =>
      Math.round((targetNoon.getTime() - todayNoon.getTime()) / (1000 * 60 * 60 * 24));

    // 1. Recurring Occurrences (upcoming / pending / due / overdue / partial)
    recurringOccurrences.forEach((o) => {
      if (
        o.isDeleted ||
        o.isArchived ||
        o.status === "paid" ||
        o.status === "skipped" ||
        o.status === "cancelled"
      ) {
        return;
      }
      if (seenOccurrenceIds.has(o.identity)) return;
      seenOccurrenceIds.add(o.identity);

      const item = recurringItems.find((r) => r.id === o.recurringId && !r.isDeleted);
      if (
        !item ||
        item.isArchived ||
        item.status === "stopped" ||
        item.status === "paused" ||
        item.status === "cancelled" ||
        item.status === "archived"
      ) {
        return;
      }

      const paidAmt = round2(o.paidAmount || 0);
      const remaining =
        o.status === "partial"
          ? round2(Math.max(0, o.remainingAmount ?? (o.amount - paidAmt)))
          : round2(o.remainingAmount ?? o.amount);
      if (remaining <= 0.01) return;

      const dueNoon = toLocalNoon(o.paymentDeadline || o.occurrenceDate);
      const daysRemaining = diffDaysFromToday(dueNoon);

      if (daysRemaining <= 7) {
        const itemId = `occ_${o.id}`;
        items.push({
          id: itemId,
          occurrenceId: o.id,
          entityType: "recurring",
          title: item.name,
          secondaryTitle:
            o.status === "partial"
              ? `${item.category} • Partial (${paidAmt} paid)`
              : item.category,
          category: item.category,
          dueDate: dueNoon,
          amount: remaining,
          totalAmount: o.amount,
          paidAmount: paidAmt,
          status: o.status,
          type: item.type === "recurring_income" ? "income" : "expense",
          isOverdue: o.status === "overdue" || daysRemaining < 0,
          daysRemaining,
          route: `/recurring`,
          isArchived: archivedSourceKeys.has(itemId),
        });
      }
    });

    // 2. Standalone People Lending / Borrowing Agreements (active, non-archived, due within 7 days)
    peopleAgreements.forEach((ag) => {
      if (ag.status !== "active" || ag.isDeleted || ag.isArchived) return;
      const person = people.find((p) => p.id === ag.personId && !p.isArchived);
      if (!person) return;

      const effectiveRepaymentType = ag.repaymentType || "one-time";
      if (effectiveRepaymentType === "one-time" && !(ag.dueDate && ag.dueDate.trim())) return;

      const analysis = PeopleEngine.analyzeAgreement(ag, peopleRepayments);
      if (analysis.outstandingPrincipal <= 0.01) return;

      const nextRow = analysis.schedule.find(
        (r) => r.status !== "Paid" && r.status !== "Skipped",
      );
      if (!nextRow) return;

      const dueNoon = toLocalNoon(nextRow.date);
      const daysRemaining = diffDaysFromToday(dueNoon);
      if (daysRemaining > 7) return;

      const remaining =
        nextRow.remainingAmount > 0 ? nextRow.remainingAmount : analysis.outstandingPrincipal;

      const itemId = `pag_${ag.id}`;
      items.push({
        id: itemId,
        agreementId: ag.id,
        monthIndex: nextRow.monthIndex > 0 ? nextRow.monthIndex : undefined,
        entityType: "people",
        title:
          ag.direction === "lent"
            ? `Receive from ${person.name}`
            : `Pay ${person.name}`,
        secondaryTitle:
          nextRow.status === "Partial"
            ? `${ag.title || "People Agreement"} • Partial`
            : ag.title || ag.notes || "People Agreement",
        category: "People",
        dueDate: dueNoon,
        amount: round2(remaining),
        totalAmount: nextRow.targetAmount || ag.principalAmount,
        paidAmount: nextRow.paidAmount || 0,
        status: nextRow.status.toLowerCase(),
        type: ag.direction === "lent" ? "income" : "expense",
        isOverdue: nextRow.status === "Overdue" || daysRemaining < 0,
        daysRemaining,
        route: `/person/${person.id}`,
        isArchived: archivedSourceKeys.has(itemId),
      });
    });

    // 3. Standalone Debts (Loans) (active, non-archived, due within 7 days)
    loans.forEach((loan) => {
      if (loan.status !== "active" || loan.isArchived || loan.isDeleted) return;
      const terms = loanToRepaymentTerms(loan);
      if (terms.repaymentType === "one-time" && !(terms.dueDate && terms.dueDate.trim())) return;

      const reps = debtRepayments.filter((r) => r.loanId === loan.id);
      const analysis = analyzeRepayment(terms, reps);
      if (analysis.outstandingPrincipal <= 0.01) return;

      const nextRow = analysis.schedule.find(
        (r) => r.status !== "Paid" && r.status !== "Skipped",
      );
      if (!nextRow) return;

      const dueNoon = toLocalNoon(nextRow.date);
      const daysRemaining = diffDaysFromToday(dueNoon);
      if (daysRemaining > 7) return;

      const remaining =
        nextRow.remainingAmount > 0 ? nextRow.remainingAmount : analysis.outstandingPrincipal;

      const itemId = `debt_${loan.id}`;
      items.push({
        id: itemId,
        loanId: loan.id,
        monthIndex: nextRow.monthIndex > 0 ? nextRow.monthIndex : undefined,
        entityType: "debt",
        title: loan.name || loan.creditorName || "Debt Payment",
        secondaryTitle:
          nextRow.status === "Partial"
            ? `${loan.creditorType ? `${loan.creditorType.replace("_", " ")} debt` : "Debt"} • Partial`
            : loan.creditorType
              ? `${loan.creditorType.replace("_", " ")} debt`
              : "Debt obligation",
        category: "Loans",
        dueDate: dueNoon,
        amount: round2(remaining),
        totalAmount: nextRow.targetAmount || loan.principalAmount,
        paidAmount: nextRow.paidAmount || 0,
        status: nextRow.status.toLowerCase(),
        type: loan.type === "given" ? "income" : "expense",
        isOverdue: nextRow.status === "Overdue" || daysRemaining < 0,
        daysRemaining,
        route: `/loans`,
        isArchived: archivedSourceKeys.has(itemId),
      });
    });

    // 4. Pending Daily Transactions (excluding archived/cancelled/skipped/migrated)
    transactions.forEach((t) => {
      if (t.isDeleted || t.isArchived || t.migratedTo) return;
      if (
        t.status === "cancelled" ||
        t.status === "skipped" ||
        t.status === "completed" ||
        t.status === "archived"
      ) {
        return;
      }
      if (!t.isPending || !t.dueDate) return;

      const paidAmt = round2(t.paidAmount || 0);
      const remaining =
        t.status === "partial"
          ? round2(Math.max(0, t.remainingAmount ?? (Math.abs(t.amount) - paidAmt)))
          : round2(t.remainingAmount ?? Math.abs(t.amount));
      if (remaining <= 0.01) return;

      const { primaryLabel, secondaryLabel } = resolveTransactionDisplay(t, displayContext);
      const computedDueNoon = toLocalNoon(t.dueDate);
      let hasExactTime = false;
      let exactDueDate: Date | null = null;
      if (
        t.dueDate.includes("T") &&
        !t.dueDate.endsWith("T00:00:00.000Z") &&
        !t.dueDate.endsWith("T12:00:00.000Z")
      ) {
        exactDueDate = new Date(t.dueDate);
        hasExactTime = true;
      }

      const daysRemaining = diffDaysFromToday(computedDueNoon);
      if (daysRemaining <= 7) {
        const itemId = `tx_${t.id}`;
        items.push({
          id: itemId,
          entityType: "transaction",
          title: primaryLabel,
          secondaryTitle: t.status === "partial" ? `${secondaryLabel} • Partial` : secondaryLabel,
          category: t.category,
          dueDate: hasExactTime && exactDueDate ? exactDueDate : computedDueNoon,
          amount: remaining,
          totalAmount: Math.abs(t.amount),
          paidAmount: paidAmt,
          status: t.status || "pending",
          type: t.type,
          isOverdue: daysRemaining < 0,
          daysRemaining,
          route: `/edit/${t.id}`,
          isArchived: archivedSourceKeys.has(itemId),
          hasExactTime,
        });
      }
    });

    const dedupedItems = Array.from(
      new Map(items.map((item) => [item.id, item])).values(),
    );

    return dedupedItems.sort((a, b) => {
      if (a.isOverdue && !b.isOverdue) return -1;
      if (!a.isOverdue && b.isOverdue) return 1;
      return a.daysRemaining - b.daysRemaining;
    });
  }
}
