import { Account, Investment, Loan, Transaction, Person } from "@/src/features/core/types/types";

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
  youAreOwed: number; // Receivables
  youOwe: number; // Payables
  netPosition: number;
  topBorrower: string | null;
  topLender: string | null;
  overdueReceivablesCount: number; // For insights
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
  
  // Investments
  totalInvested: number;
  investmentPortfolioValue: number;
  investmentAllocation: InvestmentAllocation[];
  liquidity: LiquidityProfile;
  outdatedValuationsCount: number; // Count of MANUAL valuations older than 30 days
  upcomingMaturities: UpcomingMaturity[];
  
  // Liabilities Details
  liabilitiesBreakdown: LiabilityBreakdown[];
  
  // People
  people: PeopleAnalytics;
}

export function calculateWealthAnalytics(
  accounts: Account[],
  investments: Investment[],
  loans: Loan[],
  transactions: Transaction[],
  people: Person[]
): WealthAnalyticsResult {
  
  // 1. Calculate Account Assets & Liabilities
  let accountAssets = 0;
  let accountLiabilities = 0;
  
  accounts.filter(a => !a.isDeleted).forEach(a => {
    if (a.balance > 0) {
      accountAssets += a.balance;
    } else {
      accountLiabilities += Math.abs(a.balance);
    }
  });

  // 2. Calculate Investment Assets & Maturities
  let investmentPortfolioValue = 0;
  let totalInvested = 0;
  let outdatedValuationsCount = 0;
  const upcomingMaturities: UpcomingMaturity[] = [];

  const validInvestments = investments.filter(i => !i.isDeleted && i.status === 'active');
  
  const nowTime = Date.now();
  const thirtyDaysAgo = nowTime - 30 * 24 * 60 * 60 * 1000;

  validInvestments.forEach(i => {
    const val = i.currentValue || i.investedAmount || 0;
    investmentPortfolioValue += val;
    totalInvested += i.investedAmount || 0;

    if (i.valuationType === 'MANUAL' && i.updatedAt < thirtyDaysAgo) {
      outdatedValuationsCount++;
    }

    // Check Maturity
    if (i.typeSpecificData?.maturityDate || (i.type === 'fixed_deposit' && (i as any).maturityDate)) {
       const maturityStr = i.typeSpecificData?.maturityDate || (i as any).maturityDate;
       const maturityTime = new Date(maturityStr).getTime();
       const diffTime = maturityTime - nowTime;
       const daysToMaturity = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
       
       if (daysToMaturity >= 0 && daysToMaturity <= 365) {
          upcomingMaturities.push({
            id: i.id,
            name: i.name,
            amount: i.typeSpecificData?.maturityAmount || val,
            maturityDate: maturityStr,
            daysToMaturity
          });
       }
    }
  });

  upcomingMaturities.sort((a, b) => a.daysToMaturity - b.daysToMaturity);

  // 3. Investment Allocation
  const allocationMap = new Map<string, number>();
  validInvestments.forEach(i => {
    const cat = i.category || 'Other';
    allocationMap.set(cat, (allocationMap.get(cat) || 0) + (i.currentValue || i.investedAmount || 0));
  });

  const investmentAllocation: InvestmentAllocation[] = Array.from(allocationMap.entries())
    .map(([category, amount]) => ({
      category,
      amount,
      percentage: investmentPortfolioValue > 0 ? (amount / investmentPortfolioValue) * 100 : 0
    }))
    .sort((a, b) => b.amount - a.amount);

  // 4. Investment Liquidity
  const liquidity: LiquidityProfile = { highlyLiquid: accountAssets, moderatelyLiquid: 0, illiquid: 0 };
  validInvestments.forEach(i => {
    const val = i.currentValue || i.investedAmount || 0;
    const cat = i.category || '';
    if (cat === 'Market Investments' || i.type === 'stock' || i.type === 'etf' || i.type === 'crypto' || i.type === 'mutual_fund') {
      liquidity.highlyLiquid += val;
    } else if (cat === 'Precious Metals' || cat === 'Fixed Income' || i.type === 'gold' || i.type === 'fixed_deposit') {
      liquidity.moderatelyLiquid += val;
    } else if (cat === 'Real Estate' || cat === 'Retirement' || i.type === 'real_estate') {
      liquidity.illiquid += val;
    } else {
      liquidity.moderatelyLiquid += val; // Default
    }
  });

  // 5. People Analytics (Transfers between people)
  let youAreOwed = 0;
  let youOwe = 0;
  let overdueReceivablesCount = 0;
  
  const personBalances = new Map<string, number>();
  people.filter(p => !p.isDeleted).forEach(p => personBalances.set(p.id, 0));

  const validTx = transactions.filter(t => !t.isDeleted);
  validTx.forEach(tx => {
    if (!tx.personId) return;
    if (tx.type === "loan_given") {
      personBalances.set(tx.personId, (personBalances.get(tx.personId) || 0) + tx.amount);
    } else if (tx.type === "loan_received") {
      personBalances.set(tx.personId, (personBalances.get(tx.personId) || 0) - tx.amount);
    } else if (tx.type === "loan_payment") {
      const loan = loans.find(l => l.id === tx.loanId);
      if (loan) {
        if (loan.type === "given") {
          personBalances.set(tx.personId, (personBalances.get(tx.personId) || 0) - tx.amount);
        } else {
          personBalances.set(tx.personId, (personBalances.get(tx.personId) || 0) + tx.amount);
        }
      }
    }
  });

  personBalances.forEach((bal) => {
    if (bal > 0) youAreOwed += bal;
    else if (bal < 0) youOwe += Math.abs(bal);
  });

  const sortedBalances = Array.from(personBalances.entries()).sort((a, b) => b[1] - a[1]);
  const topBorrowerId = sortedBalances.length > 0 && sortedBalances[0][1] > 0 ? sortedBalances[0][0] : null;
  const topLenderId = sortedBalances.length > 0 && sortedBalances[sortedBalances.length - 1][1] < 0 ? sortedBalances[sortedBalances.length - 1][0] : null;

  const topBorrower = topBorrowerId ? people.find(p => p.id === topBorrowerId)?.name || null : null;
  const topLender = topLenderId ? people.find(p => p.id === topLenderId)?.name || null : null;

  // 6. Net Worth Calculation & Institutional Liabilities
  let institutionalLiabilities = 0;
  const liabilitiesBreakdown: LiabilityBreakdown[] = [];
  
  loans.filter(l => !l.isDeleted && l.status === 'active' && l.type === 'received').forEach(l => {
     // Get outstanding principal for received loans (debts)
     // Calculate paid amount
     const payments = validTx.filter(tx => tx.loanId === l.id && tx.type === 'loan_payment');
     const totalPaid = payments.reduce((sum, tx) => sum + tx.amount, 0); // Warning: simplifies principal vs interest
     const outstanding = Math.max(0, l.principalAmount - totalPaid);
     
     if (outstanding > 0) {
       if (!l.personId) {
         institutionalLiabilities += outstanding;
       }
       liabilitiesBreakdown.push({
         id: l.id,
         name: l.name || 'Loan',
         amount: outstanding
       });
     }
  });
  
  // Sort liabilities largest first
  liabilitiesBreakdown.sort((a, b) => b.amount - a.amount);

  const totalAssets = accountAssets + investmentPortfolioValue + youAreOwed;
  
  // totalLiabilities = account overdrafts + youOwe (people) + institutionalLiabilities
  const totalLiabilities = accountLiabilities + youOwe + institutionalLiabilities;
  const netWorth = totalAssets - totalLiabilities;

  return {
    netWorth,
    totalAssets,
    totalLiabilities,
    totalInvested,
    investmentPortfolioValue,
    investmentAllocation,
    liquidity,
    outdatedValuationsCount,
    upcomingMaturities,
    liabilitiesBreakdown,
    people: {
      youAreOwed,
      youOwe,
      netPosition: youAreOwed - youOwe,
      topBorrower,
      topLender,
      overdueReceivablesCount
    }
  };
}

