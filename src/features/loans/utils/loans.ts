import { v4 as uuidv4 } from "uuid";
import { db } from "@/src/features/core/db/db";
import { Loan, Transaction } from "@/src/features/core/types/types";
import { TransactionEngine } from "@/src/features/timeline/utils/transactions";

export const LoanEngine = {
  getLoanTransactions(
    loanId: string,
    transactions: Transaction[],
  ): Transaction[] {
    return transactions.filter((t) => t.loanId === loanId && !t.isDeleted);
  },

  calculateOutstanding(loan: Loan, transactions: Transaction[]): number {
    const loanTxs = this.getLoanTransactions(loan.id!, transactions);

    // Total principal that has been added to the loan
    const principalDisbursed = loan.principalAmount;

    // Any extra interest charged
    const additionalInterest = loanTxs
      .filter((t) => t.type === "interest")
      .reduce((acc, t) => acc + t.amount, 0);

    // Total payments made
    const payments = loanTxs
      .filter((t) => t.type === "loan_payment" || t.type === "refund")
      .reduce((acc, t) => acc + t.amount, 0);

    return Math.max(0, principalDisbursed + additionalInterest - payments);
  },

  calculatePrincipalPaid(loan: Loan, transactions: Transaction[]): number {
    const loanTxs = this.getLoanTransactions(loan.id!, transactions);
    return loanTxs
      .filter((t) => t.type === "loan_payment" || t.type === "refund")
      .reduce((acc, t) => {
        if (t.principalAmount !== undefined) return acc + t.principalAmount;
        return acc + (t.amount - (t.interestAmount || 0));
      }, 0);
  },

  calculateProgress(loan: Loan, transactions: Transaction[]): number {
    const totalPrincipalPaid = this.calculatePrincipalPaid(loan, transactions);
    const total = loan.principalAmount;
    if (total === 0) return 0;
    const progress = (totalPrincipalPaid / total) * 100;
    return Math.max(0, Math.min(100, Math.round(progress)));
  },

  calculateNextPayment(
    loan: Loan,
    transactions: Transaction[],
  ): { amount: number; type: "loan_payment"; label: string } {
    const outstandingPrincipal = Math.max(
      0,
      loan.principalAmount - this.calculatePrincipalPaid(loan, transactions),
    );

    if (loan.template === "emi" && loan.emiAmount) {
      return {
        amount: loan.emiAmount,
        type: "loan_payment",
        label: "EMI Payment",
      };
    }
    if (loan.template === "monthly_interest") {
      const monthlyInt = (loan.principalAmount * loan.interestRate) / 100;
      return {
        amount: monthlyInt,
        type: "loan_payment",
        label: "Monthly Interest",
      };
    }
    if (loan.template === "installment" && loan.durationMonths) {
      const monthlyPrincipal = loan.principalAmount / loan.durationMonths;
      const currentInt = outstandingPrincipal * (loan.interestRate / 1200);
      return {
        amount: monthlyPrincipal + currentInt,
        type: "loan_payment",
        label: "Installment + Interest",
      };
    }
    if (loan.template === "running_credit" || loan.template === "flexible") {
      return {
        amount: outstandingPrincipal,
        type: "loan_payment",
        label: "Custom Payment",
      };
    }
    return {
      amount: outstandingPrincipal,
      type: "loan_payment",
      label: "Payment",
    };
  },

  async createLoan(
    data: Omit<Loan, "id" | "createdAt" | "updatedAt" | "status">,
    accountId?: string,
    categoryId?: string,
    categoryName?: string,
  ): Promise<string> {
    const id = uuidv4();
    const now = Date.now();
    const newLoan = {
      ...data,
      id,
      status: "active",
      createdAt: now,
      updatedAt: now,
    } as Loan;

    await db.loans.add(newLoan);

    // Initial transaction for the loan disbursement
    await TransactionEngine.add({
      accountId,
      amount: newLoan.principalAmount,
      type: newLoan.type === "given" ? "loan_given" : "loan_received",
      category: categoryName || "Loan Disbursement",
      categoryId: categoryId,
      date: newLoan.startDate,
      loanId: id,
      personId: newLoan.personId,
    });

    return id;
  },

  async addPayment(
    loan: Loan,
    data: {
      amount: number;
      accountId?: string;
      date: string;
      principalAmount?: number;
      interestAmount?: number;
      note?: string;
      categoryId?: string;
      categoryName?: string;
    },
  ) {
    const paymentType = loan.type === "given" ? "refund" : "loan_payment";
    await TransactionEngine.add({
      accountId: data.accountId,
      amount: data.amount,
      type: paymentType,
      category: data.categoryName || (loan.type === "given" ? "Loan Repayment Received" : "Loan Payment"),
      categoryId: data.categoryId,
      date: data.date,
      loanId: loan.id,
      personId: loan.personId,
      principalAmount: data.principalAmount,
      interestAmount: data.interestAmount,
      note: data.note,
    });

    // Auto-update loan status if fully paid off
    const allTxs = await db.transactions.toArray();
    const outstanding = this.calculateOutstanding(loan, allTxs);
    if (outstanding <= 0.01) {
      await db.loans.update(loan.id!, {
        status: "closed",
        updatedAt: Date.now(),
      });
    }
  },

  async addInterestCharge(
    loan: Loan,
    data: { amount: number; date: string; note?: string },
  ) {
    await TransactionEngine.add({
      accountId: "", // Not tied to an account, just modifies loan balance
      amount: data.amount,
      type: "interest",
      category: "Interest Charge",
      date: data.date,
      loanId: loan.id,
      personId: loan.personId,
      note: data.note,
    });
  },
};
