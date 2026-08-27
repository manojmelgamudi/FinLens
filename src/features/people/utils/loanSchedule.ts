import { Transaction, RepaymentPlan } from "@/src/features/core/types/types";

export interface ScheduleItem {
  monthIndex: number;
  date: Date;
  targetAmount: number;
  paidAmount: number;
  remainingAmount: number;
  status: "Paid" | "Partial" | "Pending" | "Overdue";
}

export function generatePersonLoanSchedule(
  transaction: Transaction,
  payments: Transaction[],
) {
  const rp = transaction.repaymentPlan;
  const items: ScheduleItem[] = [];
  let tDue = transaction.amount;
  let tInterest = 0;

  const totalPaid = payments.reduce((sum, t) => sum + t.amount, 0);

  // Separate lump sum vs specific installment payments
  const lumpSums = payments.filter(
    (p) => p.monthIndex === undefined || p.monthIndex === null,
  );
  const instPayments = payments.filter(
    (p) => p.monthIndex !== undefined && p.monthIndex !== null,
  );

  if (!rp || rp.type === "one-time") {
    // One-time payment
    tDue = transaction.amount;
    items.push({
      monthIndex: 0,
      date: rp?.dueDate ? new Date(rp.dueDate.includes("T") ? rp.dueDate : `${rp.dueDate}T00:00:00`) : new Date((transaction.date || "").includes("T") ? transaction.date : `${transaction.date || ""}T00:00:00`),
      targetAmount: tDue,
      paidAmount: totalPaid,
      remainingAmount: Math.max(0, tDue - totalPaid),
      status:
        totalPaid >= tDue ? "Paid" : totalPaid > 0 ? "Partial" : "Pending",
    });
  } else if (rp.type === "installments") {
    const p = transaction.amount;
    const emi = rp.emiAmount || 0;
    const t = rp.tenureMonths || 0;

    tDue = p;
    let remainingPrincipal = p;
    const baseDateStr = rp.emiStartDate || transaction.date;
    let date = new Date((baseDateStr || "").includes("T") ? baseDateStr : `${baseDateStr || ""}T00:00:00`);
    const initialDay = date.getDate();
    
    for (let i = 1; i <= t; i++) {
      const currentDate = new Date(date);
      
      // Advance by 1 month safely
      const nextMonth = date.getMonth() + 1;
      date.setMonth(nextMonth, 1); // Set to 1st of next month temporarily
      
      // Calculate last day of the new month
      const lastDayOfNextMonth = new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate();
      
      // Set to the initial day, or the last day of the month if it's shorter
      date.setDate(Math.min(initialDay, lastDayOfNextMonth));

      let targetAmount = emi;
      if (i === t) {
        // Final installment absorbs difference
        targetAmount = remainingPrincipal;
      }

      // Find payments specific to this installment
      const instPaid = instPayments
        .filter((p) => p.monthIndex === i)
        .reduce((sum, p) => sum + p.amount, 0);

      items.push({
        monthIndex: i,
        date: currentDate,
        targetAmount,
        paidAmount: instPaid,
        remainingAmount: Math.max(0, targetAmount - instPaid),
        status:
          instPaid >= targetAmount
            ? "Paid"
            : instPaid > 0
              ? "Partial"
              : "Pending",
      });

      remainingPrincipal -= targetAmount;
    }
  } else if (rp.type === "standard-emi") {
    const p = transaction.amount;
    const rStr = rp.interestRate || 0;
    const t = rp.tenureMonths || 0;
    const calcType = rp.calculationType || "reducing";

    const baseDateStr = rp.emiStartDate || transaction.date;
    let date = new Date((baseDateStr || "").includes("T") ? baseDateStr : `${baseDateStr || ""}T00:00:00`);
    let balance = p;

    if (calcType === "reducing") {
      const r = rStr / 12 / 100;
      const emi = (p * r * Math.pow(1 + r, t)) / (Math.pow(1 + r, t) - 1);
      tDue = emi * t;
      tInterest = tDue - p;

      for (let i = 1; i <= t; i++) {
        const currentDate = new Date(date);
        date.setMonth(date.getMonth() + 1);

        let interestPart = balance * r;
        let principalPart = emi - interestPart;
        let targetAmount = emi;

        if (i === t) {
          targetAmount = balance + interestPart;
        }

        balance -= principalPart;

        const instPaid = instPayments
          .filter((p) => p.monthIndex === i)
          .reduce((sum, p) => sum + p.amount, 0);

        items.push({
          monthIndex: i,
          date: currentDate,
          targetAmount,
          paidAmount: instPaid,
          remainingAmount: Math.max(0, targetAmount - instPaid),
          status:
            instPaid >= targetAmount
              ? "Paid"
              : instPaid > 0
                ? "Partial"
                : "Pending",
        });
      }
    } else {
      /* Flat */
      tInterest = p * (rStr / 100) * (t / 12);
      tDue = p + tInterest;
      const emi = tDue / t;

    let date = new Date((baseDateStr || "").includes("T") ? baseDateStr : `${baseDateStr || ""}T00:00:00`);
    const initialDay = date.getDate();

    for (let i = 1; i <= t; i++) {
      const currentDate = new Date(date);
      
      // Advance by 1 month safely
      const nextMonth = date.getMonth() + 1;
      date.setMonth(nextMonth, 1);
      const lastDayOfNextMonth = new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate();
      date.setDate(Math.min(initialDay, lastDayOfNextMonth));

        let targetAmount = emi;
        if (i === t) {
          targetAmount = tDue - emi * (t - 1); // absorb difference
        }

        const instPaid = instPayments
          .filter((p) => p.monthIndex === i)
          .reduce((sum, p) => sum + p.amount, 0);

        items.push({
          monthIndex: i,
          date: currentDate,
          targetAmount,
          paidAmount: instPaid,
          remainingAmount: Math.max(0, targetAmount - instPaid),
          status:
            instPaid >= targetAmount
              ? "Paid"
              : instPaid > 0
                ? "Partial"
                : "Pending",
        });
      }
    }
  }

  // Check for Overdue status
  const now = new Date();
  items.forEach((item) => {
    const isOneTimeNoDueDate = (!rp || rp.type === "one-time") && !rp?.dueDate;
    if (item.status !== "Paid" && item.date < now && !isOneTimeNoDueDate) {
      item.status = "Overdue";
    }
  });

  return {
    schedule: items,
    totalDue: tDue,
    lumpsumPayments: lumpSums,
    totalInterest: tInterest,
  };
}
