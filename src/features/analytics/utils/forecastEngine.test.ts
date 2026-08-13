import { calculateForecastAnalytics } from "./forecastEngine";
import { Transaction, RecurringItem, RecurringOccurrence, Account, Person, Budget, Loan } from "@/src/features/core/types/types";

describe("Forecast Engine", () => {
  it("projects daily variable spend correctly over 90 days", () => {
    const now = new Date();
    
    const txs: Transaction[] = [];
    for (let i = 0; i < 90; i++) {
        const d = new Date(now);
        d.setDate(d.getDate() - i);
        txs.push({
            id: `tx_${i}`,
            amount: 100, // 100 per day = 9000 total
            type: "expense",
            category: "food",
            date: d.toISOString(),
            createdAt: Date.now(),
            updatedAt: Date.now(),
            isDeleted: false
        });
    }

    const accounts: Account[] = [
        { id: "a1", name: "Cash", type: "cash", color: "", balance: 1000, createdAt: 0, updatedAt: 0 }
    ];

    const result = calculateForecastAnalytics(txs, [], [], accounts, [], [], []);
    
    // We expect the variable pace to be 100 per day.
    // In the 30 day outlook, totalProjectedVariable should be ~3000
    expect(result.outlook30.totalProjectedVariable).toBeCloseTo(3000, 0);
  });

  it("detects shortfall risk", () => {
    const now = new Date();
    const futureDate = new Date(now);
    futureDate.setDate(futureDate.getDate() + 5);

    const accounts: Account[] = [
        { id: "a1", name: "Bank", type: "bank", color: "", balance: 500, createdAt: 0, updatedAt: 0 }
    ];

    const item: RecurringItem = {
        id: "r1",
        name: "Rent",
        type: "bill",
        amount: 1000,
        frequency: "monthly",
        category: "housing",
        nextDueDate: futureDate.toISOString(),
        status: "active",
        remindersEnabled: false,
        createdAt: 0,
        updatedAt: 0
    };

    const occ: RecurringOccurrence = {
        id: "o1",
        recurringId: "r1",
        occurrenceDate: futureDate.toISOString(),
        identity: "o1",
        status: "upcoming",
        amount: 1000,
        createdAt: 0,
        updatedAt: 0
    };

    const result = calculateForecastAnalytics([], [item], [occ], accounts, [], [], []);

    // Started with 500. Bill is 1000. Balance goes to -500.
    expect(result.outlook30.lowestBalance).toBe(-500);
    expect(result.outlook30.hasShortfallRisk).toBe(true);
  });
});
