import { db } from "@/src/features/core/db/db";
import { WidgetBridge } from "./WidgetBridge";
import { Capacitor } from "@capacitor/core";
import { UpcomingPaymentService } from "@/src/features/notifications/reminderEngine/UpcomingPaymentService";
import { FinancialEngine } from "@/src/features/core/utils/FinancialEngine";
import { calculatePeopleBalances } from "@/src/features/core/utils/RepaymentEngine";
import { DateUtils } from "@/src/features/core/utils/dateUtils";
import { calculateGroupBalances } from "@/src/features/people/utils/groupBalances";
import { isAppLockEnabled } from "@/src/native";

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
    
    const [allTransactions, recurringItems, recurringOccurrences] = await Promise.all([
      db.transactions.filter(t => !t.isDeleted).toArray(),
      db.recurringItems.filter(r => !r.isDeleted).toArray(),
      db.recurringOccurrences.filter(o => !o.isDeleted).toArray(),
    ]);
    
    const activeTransactions = allTransactions.filter(t => !t.isDeleted && !t.isPending && !t.migratedTo && t.category !== "Person Ledger");

    const now = new Date();
    const currentMonth = now.getMonth();
    const currentYear = now.getFullYear();
    const monthStart = `${currentYear}-${String(currentMonth + 1).padStart(2, "0")}-01`;
    const lastDay = new Date(currentYear, currentMonth + 1, 0).getDate();
    const monthEnd = `${currentYear}-${String(currentMonth + 1).padStart(2, "0")}-${String(lastDay).padStart(2, "0")}`;

    const summary = FinancialEngine.calculateCashFlowSummary(
      allTransactions,
      recurringOccurrences,
      recurringItems,
      { startDate: monthStart, endDate: monthEnd },
    );

    const balance = summary.actualNet;
    const monthlyIncome = summary.actualIncome;
    const monthlyExpense = summary.actualExpense;
    const monthlyExpenseCount = summary.transactionExpenseCount + summary.paidRecurringExpenseCount;

    const monthNames = [
      "January", "February", "March", "April", "May", "June",
      "July", "August", "September", "October", "November", "December"
    ];
    const currentMonthRangeText = `${monthNames[currentMonth]} 1–${now.getDate()}`;

    const recent = activeTransactions
      .filter(t => t.type === "expense" || t.type === "income")
      .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
      .slice(0, 3)
      .map(tx => ({
        id: String(tx.id || "unknown_id"),
        title: String(tx.title || tx.category || (tx.type === "income" ? "Income" : "Expense")),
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

    // Canonical Outstanding Money calculation (Standalone People + Groups)
    let outstandingReceivable = 0;
    let outstandingPayable = 0;
    try {
      const [allAgreements, allRepayments, allGroups] = await Promise.all([
        db.peopleAgreements.filter(a => !a.isDeleted).toArray(),
        db.peopleRepayments.filter(r => !r.isDeleted).toArray(),
        db.groups.filter(g => !g.isDeleted).toArray(),
      ]);

      const peopleBal = calculatePeopleBalances(allAgreements, allRepayments);
      outstandingReceivable += peopleBal.totalReceivable;
      outstandingPayable += peopleBal.totalPayable;

      for (const group of allGroups) {
        const groupTxs = allTransactions.filter(t => t.groupId === group.id);
        const groupBals = calculateGroupBalances(group.memberIds, groupTxs);
        const youBal = groupBals["you"] || 0;
        if (youBal > 0) outstandingReceivable += youBal;
        else if (youBal < 0) outstandingPayable += Math.abs(youBal);
      }
    } catch (err) {
      console.error("Failed to calculate outstanding money for snapshot", err);
    }

    let isAppLocked = false;
    try {
      isAppLocked = await isAppLockEnabled();
    } catch {
      // ignore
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
      monthlyExpenseCount: Number(monthlyExpenseCount) || 0,
      currentMonthRangeText: String(currentMonthRangeText),
      recentTransactions: recent,
      upcomingPayments: upcoming,
      outstandingReceivable: Number(outstandingReceivable) || 0,
      outstandingPayable: Number(outstandingPayable) || 0,
      isAppLocked: Boolean(isAppLocked)
    };

    try {
      const snapshotString = JSON.stringify(snapshot);
      await WidgetBridge.updateWidgetSnapshot({ snapshot: snapshotString });
    } catch (err) {
      console.error("Bridge Error", err);
    }
  }
}
