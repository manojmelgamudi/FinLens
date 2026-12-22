import { Transaction, Person, Loan } from "@/src/features/core/types/types";

export function calculateAnalytics(
  transactions: Transaction[],
  people: Person[],
  loans: Loan[],
) {
  const now = new Date();

  // Start of day, week, month
  const startOfDay = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate(),
  ).getTime();

  // start of week (Sunday as first day)
  const dayOfWeek = now.getDay();
  const startOfWeek = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate() - dayOfWeek,
  ).getTime();

  const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1).getTime();

  let dailySpending = 0;
  let weeklySpending = 0;
  let monthlySpending = 0;
  let monthlyIncome = 0;
  let monthlySavings = 0;
  let upcomingDues = 0;

  const categoryTotals: Record<string, number> = {};

  const todayStr = now.toISOString().split("T")[0];

  transactions.forEach((tx) => {
    if (
      tx.isDeleted ||
      tx.isArchived ||
      tx.isPending ||
      tx.status === "cancelled" ||
      tx.status === "skipped" ||
      tx.status === "archived"
    ) {
      return;
    }

    const txTime = new Date(tx.date).getTime();

    // Expenses
    if (
      tx.category !== "Person Ledger" &&
      ["expense", "bill_payment", "subscription"].includes(tx.type)
    ) {
      if (txTime >= startOfDay) dailySpending += tx.amount;
      if (txTime >= startOfWeek) weeklySpending += tx.amount;
      if (txTime >= startOfMonth) {
        monthlySpending += tx.amount;

        // Category totals
        const cat = tx.category || "Uncategorized";
        categoryTotals[cat] = (categoryTotals[cat] || 0) + tx.amount;
      }
    }

    // Income
    if (
      tx.category !== "Person Ledger" &&
      ["income", "refund", "adjustment"].includes(tx.type)
    ) {
      if (txTime >= startOfMonth) {
        monthlyIncome += tx.amount;
      }
    }

    // Savings
    if (tx.type === "saving") {
      if (txTime >= startOfMonth) {
        monthlySavings += tx.amount;
      }
    }

    // Upcoming dues
    if (tx.dueDate && !["loan_payment", "refund"].includes(tx.type)) {
      const dueStr = tx.dueDate.split("T")[0];
      const txMonthStr = tx.dueDate.substring(0, 7);
      const currentMonthStr = todayStr.substring(0, 7);

      // If it's a loan, check if settled
      let isSettled = false;
      if (tx.type === "loan_given" || tx.type === "loan_received") {
        const payments = transactions.filter(
          (pt) => pt.loanId === tx.id && !pt.isDeleted,
        );
        const totalPaid = payments.reduce((sum, pt) => sum + pt.amount, 0);
        if (totalPaid >= tx.amount) isSettled = true;
      }

      if (!isSettled && txMonthStr === currentMonthStr) {
        upcomingDues += tx.amount;
      }
    }
  });

  const cashFlow = monthlyIncome - monthlySpending;

  // People balances
  // Negative means they owe us, positive means we owe them, or vice versa?
  // Let's just calculate net balance per person.
  // loan_given: they owe us (positive balance for us)
  // loan_received: we owe them (negative balance for us)
  const personBalances: Record<string, number> = {};
  people.forEach((p) => (personBalances[p.id!] = 0));

  transactions.forEach((tx) => {
    if (tx.isDeleted || tx.isArchived || tx.isPending || !tx.personId) return;

    if (tx.type === "loan_given") {
      personBalances[tx.personId] =
        (personBalances[tx.personId] || 0) + tx.amount;
    } else if (tx.type === "loan_received") {
      personBalances[tx.personId] =
        (personBalances[tx.personId] || 0) - tx.amount;
    } else if (tx.type === "loan_payment") {
      // payment against a loan
      // if it's payment from them (they are paying back), balance decreases
      // if it's payment from us (we are paying back), balance increases
      // Wait, how do we distinguish? Maybe from accountId/toAccountId?
      // Usually loan_payment is tied to a loanId. Let's look up the loan.
      const loan = loans.find((l) => l.id === tx.loanId);
      if (loan) {
        if (loan.type === "given") {
          personBalances[tx.personId] =
            (personBalances[tx.personId] || 0) - tx.amount;
        } else {
          personBalances[tx.personId] =
            (personBalances[tx.personId] || 0) + tx.amount;
        }
      }
    }
  });

  // Loan statistics
  let totalLent = 0;
  let totalBorrowed = 0;

  loans.forEach((loan) => {
    if (loan.isDeleted || loan.isArchived || loan.status !== "active") return;
    // Calculate remaining for active loans
    const loanTxs = transactions.filter(
      (t) => t.loanId === loan.id && !t.isDeleted,
    );
    const paid = loanTxs
      .filter((t) => t.type === "loan_payment")
      .reduce((acc, t) => acc + (t.principalAmount || t.amount), 0);
    const remaining = loan.principalAmount - paid;

    if (loan.type === "given") {
      totalLent += remaining;
    } else {
      totalBorrowed += remaining;
    }
  });

  return {
    dailySpending,
    weeklySpending,
    monthlySpending,
    monthlyIncome,
    monthlySavings,
    cashFlow,
    upcomingDues,
    categoryTotals,
    personBalances,
    totalLent,
    totalBorrowed,
  };
}
