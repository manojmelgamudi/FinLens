import { db } from "@/src/features/core/db/db";
import { WidgetBridge } from "./WidgetBridge";
import { Capacitor } from "@capacitor/core";
import { UpcomingPaymentService } from "@/src/features/notifications/reminderEngine/UpcomingPaymentService";
import { FinancialEngine } from "@/src/features/core/utils/FinancialEngine";
import { calculateTotalBalance } from "@/src/features/accounts/utils/balances";
import { DateUtils } from "@/src/features/core/utils/dateUtils";

export class WidgetSnapshotService {
  private static debounceTimer: NodeJS.Timeout | null = null;

  public static async triggerSnapshotUpdate(immediate = true) {
    if (!Capacitor.isNativePlatform()) return;

    if (this.debounceTimer) {
      clearTimeout(this.debounceTimer);
      this.debounceTimer = null;
    }

    try {
      await this.generateAndSendSnapshot();
    } catch (e) {
      console.error("Failed to generate widget snapshot", e);
    }
  }

  private static async generateAndSendSnapshot() {
    const currency = typeof localStorage !== "undefined" ? localStorage.getItem("finlens_currency") || "INR" : "INR";
    const symbolMap: Record<string, string> = { "INR": "₹", "USD": "$", "EUR": "€", "GBP": "£" };
    const symbol = symbolMap[currency] || currency;
    
    // Fetch all transactions and accounts
    const allTransactions = await db.transactions.toArray();
    const accounts = await db.accounts.toArray();
    
    const activeTransactions = allTransactions.filter(t => !t.isDeleted && !t.isPending && t.category !== "Person Ledger");

    // Canonical Balance calculation
    const balance = calculateTotalBalance(accounts, allTransactions);
    
    // Canonical Monthly calculation
    const now = new Date();
    const currentMonth = now.getMonth();
    const currentYear = now.getFullYear();
    
    let monthlyIncome = 0;
    let monthlyExpense = 0;

    activeTransactions.forEach(tx => {
      const calendarDate = DateUtils.getCalendarDate(tx.date);
      const [yearStr, monthStr] = calendarDate.split("-");
      if (Number(monthStr) - 1 === currentMonth && Number(yearStr) === currentYear) {
        monthlyIncome += FinancialEngine.getRecognizedIncome(tx);
        monthlyExpense += FinancialEngine.getRecognizedExpense(tx);
      }
    });

    const recent = activeTransactions
      .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
      .slice(0, 3)
      .map(tx => ({
        id: String(tx.id || "unknown_id"),
        title: String(tx.note || tx.category || (tx.type === "income" ? "Income" : "Expense")),
        amount: Number(tx.amount) || 0,
        type: String(tx.type || ""),
        date: String(tx.date || "")
      }));

    let upcoming = [];
    try {
      const allUpcoming = await UpcomingPaymentService.generateUpcomingItems();
      const upcomingFiltered = allUpcoming
        .filter(i => !i.isOverdue && i.daysRemaining >= 0 && i.daysRemaining <= 7)
        .sort((a, b) => a.daysRemaining - b.daysRemaining);
        
      upcoming = upcomingFiltered.map(u => {
        let dateText = "Future";
        if (u.daysRemaining === 0) dateText = "Today";
        else if (u.daysRemaining === 1) dateText = "Tomorrow";
        else if (u.daysRemaining <= 7) dateText = `In ${u.daysRemaining} days`;
        return {
          id: String(u.id || "unknown_id"),
          title: String(u.title || "Payment"),
          amount: Number(u.amount) || 0,
          dateText: String(dateText)
        };
      });
    } catch (err) {
      console.error("Failed to generate upcoming items for widget", err);
    }

    const snapshot = {
      version: 1,
      updatedAt: Math.floor(Date.now()),
      currency: {
        code: String(currency),
        symbol: String(symbol)
      },
      balance: Number(balance) || 0,
      monthlyIncome: Number(monthlyIncome) || 0,
      monthlyExpense: Number(monthlyExpense) || 0,
      recentTransactions: recent,
      upcomingPayments: upcoming
    };

    try {
      const snapshotString = JSON.stringify(snapshot);
      await WidgetBridge.updateWidgetSnapshot({ snapshot: snapshotString });
    } catch (err) {
      console.error("Bridge Error", err);
    }
  }
}
