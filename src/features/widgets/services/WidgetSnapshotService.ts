import { db } from "@/src/features/core/db/db";
import { WidgetBridge } from "./WidgetBridge";
import { Capacitor } from "@capacitor/core";
import { UpcomingPaymentService } from "@/src/features/notifications/reminderEngine/UpcomingPaymentService";
import { FinancialEngine } from "@/src/features/core/utils/FinancialEngine";
import { calculateTotalBalance } from "@/src/features/accounts/utils/balances";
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
    let monthlyExpenseCount = 0;

    activeTransactions.forEach(tx => {
      const calendarDate = DateUtils.getCalendarDate(tx.date);
      const [yearStr, monthStr] = calendarDate.split("-");
      if (Number(monthStr) - 1 === currentMonth && Number(yearStr) === currentYear) {
        monthlyIncome += FinancialEngine.getRecognizedIncome(tx);
        const exp = FinancialEngine.getRecognizedExpense(tx);
        monthlyExpense += exp;
        if (exp > 0) {
          monthlyExpenseCount++;
        }
      }
    });

    const monthNames = [
      "January", "February", "March", "April", "May", "June",
      "July", "August", "September", "October", "November", "December"
    ];
    const currentMonthRangeText = `${monthNames[currentMonth]} 1–${now.getDate()}`;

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

    // Canonical Outstanding Money calculation (People & Groups)
    let outstandingReceivable = 0;
    let outstandingPayable = 0;
    try {
      const allPeople = await db.people.toArray();
      const allLoans = await db.loans.toArray();
      const personBalances = new Map<string, number>();
      allPeople.filter(p => !p.isDeleted).forEach(p => personBalances.set(p.id, 0));

      const validTx = allTransactions.filter(t => !t.isDeleted);
      validTx.forEach(tx => {
        if (!tx.personId) return;
        if (tx.type === "loan_given") {
          personBalances.set(tx.personId, (personBalances.get(tx.personId) || 0) + tx.amount);
        } else if (tx.type === "loan_received") {
          personBalances.set(tx.personId, (personBalances.get(tx.personId) || 0) - tx.amount);
        } else if (tx.type === "loan_payment") {
          const loan = allLoans.find(l => l.id === tx.loanId);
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
        if (bal > 0) outstandingReceivable += bal;
        else if (bal < 0) outstandingPayable += Math.abs(bal);
      });

      const allGroups = await db.groups.toArray();
      for (const group of allGroups.filter(g => !g.isDeleted)) {
        const groupTxs = validTx.filter(t => t.groupId === group.id);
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
