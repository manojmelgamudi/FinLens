import { db } from "@/src/features/core/db/db";
import { WidgetBridge } from "./WidgetBridge";
import { Capacitor } from "@capacitor/core";

export class WidgetSnapshotService {
  private static debounceTimer: NodeJS.Timeout | null = null;

  public static async triggerSnapshotUpdate() {
    // Only run on iOS native
    if (!Capacitor.isNativePlatform() || Capacitor.getPlatform() !== 'ios') return;

    if (this.debounceTimer) {
      clearTimeout(this.debounceTimer);
    }

    this.debounceTimer = setTimeout(async () => {
      try {
        await this.generateAndSendSnapshot();
      } catch (e) {
        console.error("Failed to generate widget snapshot", e);
      }
    }, 1000); // Debounce bulk imports
  }

  private static async generateAndSendSnapshot() {
    const currency = typeof localStorage !== "undefined" ? localStorage.getItem("finlens_currency") || "INR" : "INR";
    const symbolMap: Record<string, string> = { "INR": "₹", "USD": "$", "EUR": "€", "GBP": "£" };
    const symbol = symbolMap[currency] || currency;

    // Calculate current month start
    const now = new Date();
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1).getTime();
    
    // Fetch all transactions
    const allTransactions = await db.transactions.toArray();
    
    let balance = 0;
    let monthlyIncome = 0;
    let monthlyExpense = 0;

    // Sort descending by date
    allTransactions.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

    for (const tx of allTransactions) {
      if (tx.isDeleted) continue;
      
      const txTime = new Date(tx.date).getTime();
      
      // Balance calculation
      if (tx.type === "income") balance += tx.amount;
      if (tx.type === "expense") balance -= tx.amount;
      
      // Monthly calculation
      if (txTime >= startOfMonth) {
        if (tx.type === "income") monthlyIncome += tx.amount;
        if (tx.type === "expense") monthlyExpense += tx.amount;
      }
    }

    const validRecent = allTransactions.filter(tx => !tx.isDeleted);
    const recent = validRecent.slice(0, 3).map(tx => ({
      id: tx.id,
      title: tx.note || tx.category || (tx.type === "income" ? "Income" : "Expense"),
      amount: tx.amount,
      type: tx.type,
      date: tx.date
    }));

    const snapshot = {
      version: 1,
      updatedAt: Date.now(),
      currency: {
        code: currency,
        symbol: symbol
      },
      balance,
      monthlyIncome,
      monthlyExpense,
      recentTransactions: recent
    };

    const snapshotString = JSON.stringify(snapshot);
    await WidgetBridge.updateWidgetSnapshot({ snapshot: snapshotString });
  }
}
