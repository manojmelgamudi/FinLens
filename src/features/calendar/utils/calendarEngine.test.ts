import { describe, it, expect } from "vitest";
import { generateCalendarEvents, groupEventsByDay, categorizeGroupLabel } from "./calendarEngine";
import { CalendarRawData } from "./calendarEngine";

describe("Calendar Engine", () => {
  const mockData: CalendarRawData = {
    transactions: [],
    recurringItems: [
      {
        id: "rec1",
        name: "Rent",
        amount: 20000,
        type: "recurring_expense",
        categoryId: "c1",
        accountId: "a1",
        frequency: "monthly",
        startDate: "2026-08-01T00:00:00.000Z",
        isActive: true,
        createdAt: "2026-08-01T00:00:00.000Z",
        updatedAt: "2026-08-01T00:00:00.000Z"
      }
    ],
    occurrences: [
      {
        id: "occ1",
        recurringId: "rec1",
        occurrenceDate: new Date(Date.now() + 86400000 * 2).toISOString(), // +2 days
        amount: -20000,
        status: "upcoming"
      }
    ],
    goals: [
      {
        id: "goal1",
        name: "Emergency Fund",
        targetAmount: 100000,
        plannedContribution: 10000,
        status: "active",
        createdAt: "2026-08-01T00:00:00.000Z",
        updatedAt: "2026-08-01T00:00:00.000Z"
      }
    ],
    investments: [
      {
        id: "inv1",
        name: "SBI FD",
        type: "fixed_deposit",
        status: "active",
        currentValue: 500000,
        typeSpecificData: {
          maturityDate: new Date(Date.now() + 86400000 * 10).toISOString() // +10 days
        },
        createdAt: "2026-08-01T00:00:00.000Z",
        updatedAt: "2026-08-01T00:00:00.000Z"
      }
    ],
    reminders: [
      {
        id: "rem1",
        title: "Pay Tax",
        date: new Date(Date.now() + 86400000 * 15).toISOString(),
        isCompleted: false,
        createdAt: "2026-08-01T00:00:00.000Z",
        updatedAt: "2026-08-01T00:00:00.000Z"
      }
    ]
  };

  it("should generate events from multiple sources", () => {
    const events = generateCalendarEvents(mockData, 30);
    
    expect(events.length).toBeGreaterThanOrEqual(4); // 1 rec + min 1 goal + 1 inv + 1 rem
    
    const rent = events.find(e => e.title === "Rent");
    expect(rent).toBeDefined();
    expect(rent?.type).toBe("recurring");
    expect(rent?.priority).toBe("critical"); // Rent is critical

    const goal = events.find(e => e.title === "Emergency Fund");
    expect(goal).toBeDefined();
    expect(goal?.amount).toBe(-10000);

    const inv = events.find(e => e.title === "SBI FD");
    expect(inv).toBeDefined();
    expect(inv?.amount).toBe(500000);
  });

  it("should group events by day and calculate inline balances", () => {
    const events = generateCalendarEvents(mockData, 30);
    const groups = groupEventsByDay(events, 50000); // start with 50K
    
    // First event is +2 days (Rent -20k) -> Balance drops to 30K
    const rentGroup = groups.find(g => g.events.some(e => e.title === "Rent"));
    expect(rentGroup).toBeDefined();
    expect(rentGroup?.balanceBefore).toBe(50000);
    expect(rentGroup?.balanceAfter).toBe(30000);
  });
  
  it("should categorize groups correctly", () => {
    const today = new Date().toISOString().split('T')[0];
    expect(categorizeGroupLabel(today)).toBe("Today");
    
    const tomorrow = new Date(Date.now() + 86400000).toISOString();
    expect(categorizeGroupLabel(tomorrow)).toBe("Tomorrow");
  });
});
