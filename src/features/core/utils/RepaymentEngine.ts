import {
  PersonAgreement,
  PersonRepayment,
  Loan,
  DebtRepayment,
  UnifiedRepaymentType,
  EmiMethod,
} from "@/src/features/core/types/types";
import { round2 } from "./FinancialEngine";
import { DateUtils } from "./dateUtils";

export interface UnifiedScheduleItem {
  monthIndex: number;
  date: string; // YYYY-MM-DD
  targetAmount: number;
  paidAmount: number;
  remainingAmount: number;
  status: "Paid" | "Partial" | "Pending" | "Overdue" | "Skipped";
}

export interface RepaymentTerms {
  principalAmount: number;
  startDate: string;
  dueDate?: string;
  repaymentType: UnifiedRepaymentType;
  emiMethod?: EmiMethod;
  tenureMonths?: number;
  emiAmount?: number;
  emiStartDate?: string;
  monthlyInterestRate?: number;
  skippedInstallments?: number[];
}

export interface RepaymentRecordLike {
  amount: number;
  principalAmount: number;
  interestAmount: number;
  paymentKind: string;
  monthIndex?: number;
  date: string;
  isDeleted?: boolean;
}

export interface RepaymentAnalysis {
  repaymentType: UnifiedRepaymentType;
  initialPrincipal: number;
  principalPaid: number;
  interestPaid: number;
  totalPaid: number;
  outstandingPrincipal: number;
  monthlyInterestDue: number;
  totalDueScheduled: number;
  progressPercent: number;
  schedule: UnifiedScheduleItem[];
  lumpSumPayments: RepaymentRecordLike[];
  isSettled: boolean;
  nextDueDate?: string;
  nextDueAmount?: number;
}

/**
 * Computes exact EMI installment plan under both supported methods:
 * - Method A ("installment_count"): principal / N, rounded to 2 decimals, final installment absorbs rounding remainder.
 * - Method B ("fixed_emi"): N = ceil(principal / emi), installments 1..N-1 = emi, final installment absorbs remainder.
 */
export function buildEmiInstallments(
  principalAmount: number,
  options: {
    emiMethod?: EmiMethod;
    tenureMonths?: number;
    emiAmount?: number;
    startDate: string;
    emiStartDate?: string;
  },
): { monthIndex: number; date: string; targetAmount: number }[] {
  const principal = round2(Math.max(0, principalAmount));
  if (principal <= 0) return [];

  const method: EmiMethod =
    options.emiMethod ||
    (options.emiAmount && options.emiAmount > 0 && !options.tenureMonths
      ? "fixed_emi"
      : "installment_count");

  const anchorDate = DateUtils.getCalendarDate(
    options.emiStartDate || options.startDate || DateUtils.todayCalendarDate(),
  );

  let count = 0;
  let baseEmi = 0;

  if (method === "fixed_emi") {
    const fixedEmi = round2(Math.max(0, options.emiAmount || 0));
    if (fixedEmi <= 0) {
      count = Math.max(1, options.tenureMonths || 1);
      baseEmi = round2(principal / count);
    } else {
      count = Math.max(1, Math.ceil(principal / fixedEmi));
      baseEmi = Math.min(principal, fixedEmi);
    }
  } else {
    count = Math.max(1, Math.round(options.tenureMonths || 1));
    baseEmi = round2(principal / count);
  }

  const rows: { monthIndex: number; date: string; targetAmount: number }[] = [];
  let allocated = 0;

  for (let i = 1; i <= count; i++) {
    const dueYmd = DateUtils.addCalendarMonthsPreserveDay(anchorDate, i - 1);
    const target =
      i === count ? round2(Math.max(0, principal - allocated)) : baseEmi;
    allocated = round2(allocated + target);
    rows.push({
      monthIndex: i,
      date: dueYmd,
      targetAmount: target,
    });
  }

  return rows;
}

/**
 * Evaluates full repayment status, principal/interest split, schedule, and next payment
 * for either a PersonAgreement or a Debt (Loan).
 */
export function analyzeRepayment(
  terms: RepaymentTerms,
  rawRepayments: RepaymentRecordLike[],
  todayIso: string = DateUtils.todayCalendarDate(),
): RepaymentAnalysis {
  const repayments = rawRepayments.filter((r) => !r.isDeleted);
  const initialPrincipal = round2(Math.max(0, terms.principalAmount));

  let principalPaid = 0;
  let interestPaid = 0;
  let totalPaid = 0;

  for (const r of repayments) {
    const amt = round2(Math.max(0, r.amount || 0));
    totalPaid = round2(totalPaid + amt);

    if (r.paymentKind === "interest_only") {
      // STRICT RULE: Interest-only payments NEVER reduce principal.
      interestPaid = round2(interestPaid + amt);
    } else if (r.paymentKind === "principal_reduction") {
      principalPaid = round2(principalPaid + amt);
    } else {
      const pPart =
        r.principalAmount !== undefined
          ? round2(Math.max(0, r.principalAmount))
          : round2(Math.max(0, amt - (r.interestAmount || 0)));
      const iPart =
        r.interestAmount !== undefined
          ? round2(Math.max(0, r.interestAmount))
          : round2(Math.max(0, amt - pPart));

      principalPaid = round2(principalPaid + pPart);
      interestPaid = round2(interestPaid + iPart);
    }
  }

  const outstandingPrincipal = round2(Math.max(0, initialPrincipal - principalPaid));
  const monthlyRate = Math.max(0, terms.monthlyInterestRate || 0);
  const monthlyInterestDue =
    terms.repaymentType === "interest"
      ? round2((outstandingPrincipal * monthlyRate) / 100)
      : 0;

  const schedule: UnifiedScheduleItem[] = [];
  const lumpSumPayments = repayments.filter(
    (r) => r.monthIndex === undefined || r.monthIndex === null,
  );

  const skippedSet = new Set<number>(terms.skippedInstallments || []);

  if (terms.repaymentType === "one-time") {
    const dueYmd = DateUtils.getCalendarDate(terms.dueDate || terms.startDate);
    const paid = round2(principalPaid);
    const remaining = round2(Math.max(0, initialPrincipal - paid));
    let status: UnifiedScheduleItem["status"] =
      remaining <= 0.01
        ? "Paid"
        : skippedSet.has(1)
          ? "Skipped"
          : paid > 0
            ? "Partial"
            : "Pending";
    if (status !== "Paid" && status !== "Skipped" && terms.dueDate && dueYmd < todayIso) {
      status = "Overdue";
    }
    schedule.push({
      monthIndex: 1,
      date: dueYmd,
      targetAmount: initialPrincipal,
      paidAmount: paid,
      remainingAmount: status === "Skipped" ? 0 : remaining,
      status,
    });
  } else if (terms.repaymentType === "emi") {
    const baseRows = buildEmiInstallments(initialPrincipal, {
      emiMethod: terms.emiMethod,
      tenureMonths: terms.tenureMonths,
      emiAmount: terms.emiAmount,
      startDate: terms.startDate,
      emiStartDate: terms.emiStartDate,
    });

    // Apply installment-indexed payments directly, then allocate unindexed principal lump sums chronologically
    let unallocatedPrincipal = round2(
      lumpSumPayments.reduce((s, r) => {
        if (r.paymentKind === "interest_only") return s;
        return s + (r.principalAmount ?? r.amount ?? 0);
      }, 0),
    );

    for (const row of baseRows) {
      const explicitPaid = round2(
        repayments
          .filter((r) => r.monthIndex === row.monthIndex)
          .reduce((s, r) => s + (r.principalAmount ?? r.amount ?? 0), 0),
      );
      const isSkipped = skippedSet.has(row.monthIndex) && explicitPaid <= 0.01;
      let paid = explicitPaid;
      const room = isSkipped ? 0 : round2(Math.max(0, row.targetAmount - paid));
      if (room > 0 && unallocatedPrincipal > 0) {
        const applied = Math.min(room, unallocatedPrincipal);
        paid = round2(paid + applied);
        unallocatedPrincipal = round2(unallocatedPrincipal - applied);
      }

      const remaining = isSkipped ? 0 : round2(Math.max(0, row.targetAmount - paid));
      let status: UnifiedScheduleItem["status"] =
        isSkipped
          ? "Skipped"
          : remaining <= 0.01
            ? "Paid"
            : paid > 0
              ? "Partial"
              : "Pending";
      if (status !== "Paid" && status !== "Skipped" && row.date < todayIso) {
        status = "Overdue";
      }

      schedule.push({
        monthIndex: row.monthIndex,
        date: row.date,
        targetAmount: row.targetAmount,
        paidAmount: paid,
        remainingAmount: remaining,
        status,
      });
    }
  } else {
    // Interest-only mode: monthly interest cycle based on current outstanding principal
    const anchor = DateUtils.getCalendarDate(
      terms.emiStartDate || terms.startDate || todayIso,
    );
    const interestCycleCount = Math.max(
      1,
      repayments.filter((r) => r.paymentKind === "interest_only" || (r.interestAmount || 0) > 0).length +
        (terms.skippedInstallments?.length || 0) +
        1,
    );
    const nextInterestDate = DateUtils.addCalendarMonthsPreserveDay(anchor, interestCycleCount);
    if (outstandingPrincipal > 0.01 && monthlyInterestDue > 0) {
      schedule.push({
        monthIndex: interestCycleCount,
        date: nextInterestDate,
        targetAmount: monthlyInterestDue,
        paidAmount: 0,
        remainingAmount: monthlyInterestDue,
        status: nextInterestDate < todayIso ? "Overdue" : "Pending",
      });
    }
  }

  const nextUnpaidRow = schedule.find(
    (s) => s.status !== "Paid" && s.status !== "Skipped",
  );
  const progressPercent =
    initialPrincipal > 0
      ? Math.max(0, Math.min(100, Math.round((principalPaid / initialPrincipal) * 100)))
      : 100;

  return {
    repaymentType: terms.repaymentType,
    initialPrincipal,
    principalPaid,
    interestPaid,
    totalPaid,
    outstandingPrincipal,
    monthlyInterestDue,
    totalDueScheduled: initialPrincipal,
    progressPercent,
    schedule,
    lumpSumPayments,
    isSettled: outstandingPrincipal <= 0.01,
    nextDueDate: nextUnpaidRow?.date,
    nextDueAmount: nextUnpaidRow?.remainingAmount,
  };
}

/**
 * Helper to extract normalized RepaymentTerms from a Debt (Loan) record,
 * supporting both redesigned Debts and migrated legacy Loan templates.
 */
export function loanToRepaymentTerms(loan: Loan): RepaymentTerms {
  let repaymentType: UnifiedRepaymentType = loan.repaymentType || "one-time";
  let monthlyInterestRate = loan.monthlyInterestRate ?? 0;

  if (!loan.repaymentType) {
    if (loan.template === "monthly_interest") {
      repaymentType = "interest";
      monthlyInterestRate = loan.interestRate || 0;
    } else if (loan.template === "emi" || loan.template === "installment") {
      repaymentType = "emi";
    } else {
      repaymentType = "one-time";
    }
  }

  return {
    principalAmount: loan.principalAmount,
    startDate: loan.startDate,
    dueDate: loan.dueDate || loan.endDate,
    repaymentType,
    emiMethod:
      loan.emiMethod ||
      (loan.emiAmount && loan.emiAmount > 0 && !loan.durationMonths
        ? "fixed_emi"
        : "installment_count"),
    tenureMonths: loan.durationMonths,
    emiAmount: loan.emiAmount,
    emiStartDate: loan.emiStartDate,
    monthlyInterestRate,
    skippedInstallments: loan.skippedInstallments,
  };
}

export function agreementToRepaymentTerms(agreement: PersonAgreement): RepaymentTerms {
  return {
    principalAmount: agreement.principalAmount,
    startDate: agreement.startDate,
    dueDate: agreement.dueDate,
    repaymentType: agreement.repaymentType,
    emiMethod: agreement.emiMethod,
    tenureMonths: agreement.tenureMonths,
    emiAmount: agreement.emiAmount,
    emiStartDate: agreement.emiStartDate,
    monthlyInterestRate: agreement.monthlyInterestRate,
    skippedInstallments: agreement.skippedInstallments,
  };
}

/**
 * Aggregates standalone People balances across all active PersonAgreements & PersonRepayments.
 * Completely independent from Transactions & Cash Flow.
 */
export function calculatePeopleBalances(
  agreements: PersonAgreement[],
  repayments: PersonRepayment[],
) {
  const byPerson = new Map<
    string,
    {
      lentOutstanding: number;
      borrowedOutstanding: number;
      netBalance: number; // +ve => they owe you (receivable), -ve => you owe them (payable)
    }
  >();

  const repaymentsByAgreement = new Map<string, PersonRepayment[]>();
  for (const rep of repayments) {
    if (rep.isDeleted) continue;
    const list = repaymentsByAgreement.get(rep.agreementId) || [];
    list.push(rep);
    repaymentsByAgreement.set(rep.agreementId, list);
  }

  let totalReceivable = 0;
  let totalPayable = 0;

  for (const ag of agreements) {
    if (ag.isDeleted || ag.status === "cancelled" || ag.isArchived) continue;
    const analysis = analyzeRepayment(
      agreementToRepaymentTerms(ag),
      repaymentsByAgreement.get(ag.id) || [],
    );
    const outstanding = analysis.outstandingPrincipal;

    const current = byPerson.get(ag.personId) || {
      lentOutstanding: 0,
      borrowedOutstanding: 0,
      netBalance: 0,
    };

    if (ag.direction === "lent") {
      current.lentOutstanding = round2(current.lentOutstanding + outstanding);
      totalReceivable = round2(totalReceivable + outstanding);
    } else {
      current.borrowedOutstanding = round2(current.borrowedOutstanding + outstanding);
      totalPayable = round2(totalPayable + outstanding);
    }

    current.netBalance = round2(
      current.lentOutstanding - current.borrowedOutstanding,
    );
    byPerson.set(ag.personId, current);
  }

  return {
    byPerson,
    totalReceivable,
    totalPayable,
    netPosition: round2(totalReceivable - totalPayable),
  };
}

/**
 * Checks whether an agreement or debt already has repayments,
 * requiring explicit user confirmation / restriction before changing core financial terms.
 */
export function checkHistoricalEditSafety(repayments: { isDeleted?: boolean }[]): {
  hasHistory: boolean;
  repaymentCount: number;
  warningMessage: string | null;
} {
  const count = repayments.filter((r) => !r.isDeleted).length;
  if (count === 0) {
    return { hasHistory: false, repaymentCount: 0, warningMessage: null };
  }
  return {
    hasHistory: true,
    repaymentCount: count,
    warningMessage: `${count} repayment${count > 1 ? "s have" : " has"} already been recorded. Only remaining unpaid schedule items and future terms will adjust; recorded payments remain preserved.`,
  };
}

export const RepaymentEngine = {
  buildEmiInstallments,
  analyzeRepayment,
  loanToRepaymentTerms,
  agreementToRepaymentTerms,
  calculatePeopleBalances,
  checkHistoricalEditSafety,
};
