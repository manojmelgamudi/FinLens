import {
  Account,
  Investment,
  Loan,
  Transaction,
  Person,
  PersonAgreement,
  PersonRepayment,
  DebtRepayment,
} from "@/src/features/core/types/types";
import { InvestmentEngine } from "@/src/features/investments/utils/investments";
import {
  calculatePeopleBalances,
  analyzeRepayment,
  loanToRepaymentTerms,
} from "@/src/features/core/utils/RepaymentEngine";
import { round2 } from "@/src/features/core/utils/FinancialEngine";

export interface InvestmentAllocation {
  category: string;
  amount: number;
  percentage: number;
}

export interface LiquidityProfile {
  highlyLiquid: number;
  moderatelyLiquid: number;
  illiquid: number;
}

export interface PeopleAnalytics {
  youAreOwed: number;
  youOwe: number;
  netPosition: number;
  topBorrower: string | null;
  topLender: string | null;
  overdueReceivablesCount: number;
}

export interface UpcomingMaturity {
  id: string;
  name: string;
  amount: number;
  maturityDate: string;
  daysToMaturity: number;
}

export interface LiabilityBreakdown {
  id: string;
  name: string;
  amount: number;
}

export interface WealthAnalyticsResult {
  netWorth: number;
  totalAssets: number;
  totalLiabilities: number;

  // Investments (Simple Register: total invested by type/category, zero valuations or P&L)
  totalInvested: number;
  investmentPortfolioValue: number;
  investmentAllocation: InvestmentAllocation[];
  liquidity: LiquidityProfile;
  outdatedValuationsCount: number;
  upcomingMaturities: UpcomingMaturity[];

  // Liabilities Details
  liabilitiesBreakdown: LiabilityBreakdown[];

  // People (from standalone People agreements & repayments)
  people: PeopleAnalytics;
}

export function calculateWealthAnalytics(
  _accounts: Account[],
  investments: Investment[],
  loans: Loan[],
  _transactions: Transaction[],
  people: Person[],
  peopleAgreements: PersonAgreement[] = [],
  peopleRepayments: PersonRepayment[] = [],
  debtRepayments: DebtRepayment[] = [],
): WealthAnalyticsResult {
  // 1. Simple Investment Register summary (recorded amountInvested only, no live valuations or P&L)
  const validInvestments = investments.filter(
    (i) =>
      !i.isDeleted &&
      !i.isArchived &&
      i.status !== "closed" &&
      i.status !== "cancelled",
  );
  const totalInvested = InvestmentEngine.calculateTotalInvested(validInvestments);

  const allocationMap = new Map<string, number>();
  validInvestments.forEach((i) => {
    const typeLabel = InvestmentEngine.getDisplayType(i);
    const amt = InvestmentEngine.getAmountInvested(i);
    allocationMap.set(typeLabel, (allocationMap.get(typeLabel) || 0) + amt);
  });

  const investmentAllocation: InvestmentAllocation[] = Array.from(
    allocationMap.entries(),
  )
    .map(([category, amount]) => ({
      category,
      amount: round2(amount),
      percentage: totalInvested > 0 ? (amount / totalInvested) * 100 : 0,
    }))
    .sort((a, b) => b.amount - a.amount);

  const liquidity: LiquidityProfile = {
    highlyLiquid: 0,
    moderatelyLiquid: 0,
    illiquid: 0,
  };
  validInvestments.forEach((i) => {
    const amt = InvestmentEngine.getAmountInvested(i);
    const t = InvestmentEngine.getDisplayType(i);
    if (t === "Stocks" || t === "Mutual Funds") {
      liquidity.highlyLiquid += amt;
    } else if (t === "Gold" || t === "Silver" || t === "Fixed Deposits") {
      liquidity.moderatelyLiquid += amt;
    } else {
      liquidity.illiquid += amt;
    }
  });

  // 2. Standalone People Analytics
  const { byPerson, totalReceivable, totalPayable, netPosition } =
    calculatePeopleBalances(peopleAgreements, peopleRepayments);

  const sortedBalances = Array.from(byPerson.entries()).sort(
    (a, b) => b[1].netBalance - a[1].netBalance,
  );
  const topBorrowerId =
    sortedBalances.length > 0 && sortedBalances[0][1].netBalance > 0
      ? sortedBalances[0][0]
      : null;
  const topLenderId =
    sortedBalances.length > 0 &&
    sortedBalances[sortedBalances.length - 1][1].netBalance < 0
      ? sortedBalances[sortedBalances.length - 1][0]
      : null;

  const topBorrower = topBorrowerId
    ? people.find((p) => p.id === topBorrowerId)?.name || null
    : null;
  const topLender = topLenderId
    ? people.find((p) => p.id === topLenderId)?.name || null
    : null;

  // 3. Standalone Debts Liabilities
  let institutionalLiabilities = 0;
  const liabilitiesBreakdown: LiabilityBreakdown[] = [];

  loans
    .filter((l) => !l.isDeleted && !l.isArchived && l.status === "active" && l.type === "received")
    .forEach((l) => {
      const reps = debtRepayments.filter((r) => !r.isDeleted && r.loanId === l.id);
      const analysis = analyzeRepayment(loanToRepaymentTerms(l), reps);
      const outstanding = analysis.outstandingPrincipal;

      if (outstanding > 0.01) {
        institutionalLiabilities = round2(institutionalLiabilities + outstanding);
        liabilitiesBreakdown.push({
          id: l.id,
          name: l.name || l.creditorName || "Debt",
          amount: outstanding,
        });
      }
    });

  liabilitiesBreakdown.sort((a, b) => b.amount - a.amount);

  const totalAssets = round2(totalInvested + totalReceivable);
  const totalLiabilities = round2(totalPayable + institutionalLiabilities);
  const netWorth = round2(totalAssets - totalLiabilities);

  return {
    netWorth,
    totalAssets,
    totalLiabilities,
    totalInvested,
    investmentPortfolioValue: totalInvested,
    investmentAllocation,
    liquidity,
    outdatedValuationsCount: 0,
    upcomingMaturities: [],
    liabilitiesBreakdown,
    people: {
      youAreOwed: totalReceivable,
      youOwe: totalPayable,
      netPosition,
      topBorrower,
      topLender,
      overdueReceivablesCount: 0,
    },
  };
}
