import { db } from "@/src/features/core/db/db";
import { Investment, Transaction } from "@/src/features/core/types/types";

export const InvestmentEngine = {
  calculateStats(investment: Investment, transactions: Transaction[]) {
    // Determine if this is a market investment (stock/etf/mutual_fund/crypto) or legacy where category isn't set
    const isMarketInvestment =
      !investment.category ||
      investment.category === "Market Investments" ||
      ["stock", "etf", "mutual_fund", "crypto"].includes(investment.type);

    const invTxs = transactions.filter(
      (t) => t.investmentId === investment.id && !t.isDeleted,
    );

    // Invested amount (buy transactions)
    const txInvestedAmount = invTxs
      .filter((t) => t.type === "investment" || t.type === "investment_buy")
      .reduce((acc, t) => acc + t.amount, 0);

    // Sold amount (sell transactions)
    const txSoldAmount = invTxs
      .filter((t) => t.type === "investment_sell")
      .reduce((acc, t) => acc + t.amount, 0);

    // Units
    const txUnitsBought = invTxs
      .filter((t) => t.type === "investment" || t.type === "investment_buy")
      .reduce((acc, t) => acc + (t.units || 0), 0);

    const txUnitsSold = invTxs
      .filter((t) => t.type === "investment_sell")
      .reduce((acc, t) => acc + (t.units || 0), 0);

    const hasTransactions = invTxs.length > 0;

    if (isMarketInvestment) {
      const investedAmount = hasTransactions ? txInvestedAmount : (investment.investedAmount || 0);
      const soldAmount = txSoldAmount;
      const currentUnits = txUnitsBought - txUnitsSold;
      const netInvested = investedAmount - soldAmount;

      // Current value
      let currentValue = 0;
      if (investment.currentPrice !== undefined && currentUnits > 0) {
        currentValue = investment.currentPrice * currentUnits;
      } else {
        currentValue = investedAmount - soldAmount;
        if (currentValue < 0) currentValue = 0;
      }

      const returns = currentValue - netInvested;
      const returnsPercentage =
        netInvested > 0 ? (returns / netInvested) * 100 : 0;

      return {
        investedAmount,
        soldAmount,
        netInvested,
        currentUnits,
        currentValue,
        returns,
        returnsPercentage,
      };
    } else {
      // For new non-market asset classes (Real Estate, Gold, FD, etc.)
      const investedAmount = hasTransactions ? txInvestedAmount : (investment.investedAmount || 0);
      const soldAmount = txSoldAmount;
      const netInvested = investedAmount - soldAmount;
      
      let currentValue = investment.currentValue ?? netInvested;

      if (investment.currentPrice !== undefined) {
        currentValue = investment.currentPrice;
      }

      // Real Estate ownership calculation
      if (
        investment.category === "Real Estate" &&
        investment.typeSpecificData?.ownershipPercentage
      ) {
        currentValue =
          (currentValue * investment.typeSpecificData.ownershipPercentage) / 100;
      // Invested amount might already be their share, or it might be the total. 
      // We assume investedAmount entered is their share.
    }
    

      const returns = currentValue - netInvested;
      const returnsPercentage =
        netInvested > 0 ? (returns / netInvested) * 100 : 0;
        
      let baseUnits = 0;
      if (investment.category === "Precious Metals") baseUnits = investment.typeSpecificData?.weight || 0;
      if (investment.category === "Real Estate") baseUnits = investment.typeSpecificData?.ownershipPercentage || 100;
      
      const currentUnits = baseUnits + txUnitsBought - txUnitsSold;

      return {
        investedAmount,
        soldAmount,
        netInvested,
        currentUnits,
        currentValue,
        returns,
        returnsPercentage,
      };
    }
  },
};
