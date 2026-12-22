import "fake-indexeddb/auto";
import test from "node:test";
import assert from "node:assert/strict";
import { v4 as uuidv4 } from "uuid";

import { db } from "@/src/features/core/db/db";
import { EventBus } from "@/src/features/core/services/EventBus";
import { TransactionLifecycleService } from "@/src/features/core/services/TransactionLifecycleService";
import { FinancialEngine } from "@/src/features/core/utils/FinancialEngine";
import { DateUtils } from "@/src/features/core/utils/dateUtils";
import {
  analyzeRepayment,
  calculatePeopleBalances,
  loanToRepaymentTerms,
} from "@/src/features/core/utils/RepaymentEngine";
import { PeopleEngine } from "@/src/features/people/utils/peopleEngine";
import { InvestmentEngine } from "@/src/features/investments/utils/investments";
import { calculateBudgetAnalytics } from "@/src/features/analytics/utils/budgetAnalytics";
import { UpcomingPaymentService } from "@/src/features/notifications/reminderEngine/UpcomingPaymentService";

async function clearAllTables() {
  await Promise.all(db.tables.map((t) => t.clear()));
}

test.beforeEach(async () => {
  await clearAllTables();
});

test("1. Recurring partial & full occurrence payment syncs Cash Flow, Budgets, and Upcoming without duplicate Transactions", async () => {
  const today = DateUtils.todayCalendarDate();
  const monthStart = `${today.slice(0, 7)}-01`;
  const monthEnd = `${today.slice(0, 7)}-28`;
  const now = Date.now();

  const recurringId = uuidv4();
  const occId = uuidv4();

  await db.budgets.add({
    id: uuidv4(),
    category: "Housing",
    amount: 1500,
    period: "monthly",
    createdAt: now - 86400000 * 40,
    updatedAt: now,
    isDeleted: false,
  });

  await db.recurringItems.add({
    id: recurringId,
    name: "House Rent",
    amount: 1000,
    type: "recurring_expense",
    category: "Housing",
    frequency: "monthly",
    startDate: today,
    nextDueDate: today,
    status: "active",
    createdAt: now,
    updatedAt: now,
    isDeleted: false,
  });

  await db.recurringOccurrences.add({
    id: occId,
    recurringId,
    identity: `${recurringId}:${today}`,
    occurrenceDate: today,
    paymentDeadline: today,
    amount: 1000,
    status: "due",
    createdAt: now,
    updatedAt: now,
    isDeleted: false,
  });

  const events: string[] = [];
  const handler = (payload: any) => {
    events.push(`${payload.module}:${payload.action}:${payload.newStatus}`);
  };
  EventBus.subscribe("lifecycle:changed", handler);

  // Partial payment 400
  const partialRes = await TransactionLifecycleService.partialPayment({
    module: "recurring",
    recordId: occId,
    amount: 400,
    date: today,
    note: "First installment",
    idempotencyKey: "rec-partial-1",
  });
  assert.equal(partialRes.success, true);
  assert.equal(partialRes.newStatus, "partial");
  assert.equal(partialRes.paidAmount, 400);
  assert.equal(partialRes.remainingAmount, 600);

  let occ = await db.recurringOccurrences.get(occId);
  assert.equal(occ?.status, "partial");
  assert.equal(occ?.paidAmount, 400);
  assert.equal(occ?.remainingAmount, 600);
  assert.equal(occ?.paymentHistory?.length, 1);

  // Zero duplicate transactions created
  assert.equal(await db.transactions.count(), 0);

  // Cash flow & budget count 400 actual and 600 projected
  let txs = await db.transactions.toArray();
  let occs = await db.recurringOccurrences.toArray();
  let items = await db.recurringItems.toArray();
  let budgets = await db.budgets.toArray();

  let summary = FinancialEngine.calculateCashFlowSummary(txs, occs, items, {
    startDate: monthStart,
    endDate: monthEnd,
  });
  assert.equal(summary.actualExpense, 400);
  assert.equal(summary.projectedExpense, 600);

  let budgetResult = calculateBudgetAnalytics(budgets, txs, [], occs, items);
  assert.equal(budgetResult.totalSpentAgainstBudgets, 400);

  // Remains in Upcoming while partial with remaining = 600
  let upcoming = await UpcomingPaymentService.generateUpcomingItems();
  const occUpcoming = upcoming.find((u) => u.occurrenceId === occId);
  assert.ok(occUpcoming);
  assert.equal(occUpcoming.amount, 600);
  assert.equal(occUpcoming.status, "partial");

  // Complete remaining 600
  const paidRes = await TransactionLifecycleService.markPaid({
    module: "recurring",
    recordId: occId,
    amount: 600,
    date: today,
    note: "Final settlement",
    idempotencyKey: "rec-paid-2",
  });
  assert.equal(paidRes.newStatus, "paid");
  assert.equal(paidRes.paidAmount, 1000);
  assert.equal(paidRes.remainingAmount, 0);

  occ = await db.recurringOccurrences.get(occId);
  assert.equal(occ?.status, "paid");
  assert.equal(occ?.paymentHistory?.length, 2);
  assert.equal(await db.transactions.count(), 0);

  // Verify no double counting (total 1000, not 1400)
  occs = await db.recurringOccurrences.toArray();
  summary = FinancialEngine.calculateCashFlowSummary(txs, occs, items, {
    startDate: monthStart,
    endDate: monthEnd,
  });
  assert.equal(summary.actualExpense, 1000);
  assert.equal(summary.projectedExpense, 0);

  budgetResult = calculateBudgetAnalytics(budgets, txs, [], occs, items);
  assert.equal(budgetResult.totalSpentAgainstBudgets, 1000);

  // Removed from Upcoming once paid
  upcoming = await UpcomingPaymentService.generateUpcomingItems();
  assert.equal(upcoming.some((u) => u.occurrenceId === occId), false);
  assert.ok(events.includes("recurring:partial_payment:partial"));
  assert.ok(events.includes("recurring:mark_paid:paid"));

  EventBus.unsubscribe("lifecycle:changed", handler);
});

test("2. Idempotency protects concurrent and repeated Mark as Paid / Record Payment calls", async () => {
  const today = DateUtils.todayCalendarDate();
  const now = Date.now();
  const recId = uuidv4();
  const occId = uuidv4();

  await db.recurringItems.add({
    id: recId,
    name: "Internet Fiber",
    amount: 800,
    type: "recurring_expense",
    category: "Utilities",
    frequency: "monthly",
    startDate: today,
    nextDueDate: today,
    status: "active",
    createdAt: now,
    updatedAt: now,
    isDeleted: false,
  });
  await db.recurringOccurrences.add({
    id: occId,
    recurringId: recId,
    identity: `${recId}:${today}`,
    occurrenceDate: today,
    amount: 800,
    status: "due",
    createdAt: now,
    updatedAt: now,
    isDeleted: false,
  });

  const sharedKey = "idem-double-click-occ";
  const [r1, r2] = await Promise.all([
    TransactionLifecycleService.markPaid({
      module: "recurring",
      recordId: occId,
      amount: 800,
      date: today,
      idempotencyKey: sharedKey,
    }),
    TransactionLifecycleService.markPaid({
      module: "recurring",
      recordId: occId,
      amount: 800,
      date: today,
      idempotencyKey: sharedKey,
    }),
  ]);

  assert.equal(r1.newStatus, "paid");
  assert.equal(r2.newStatus, "paid");

  // Retry after completion must short-circuit via persisted idempotency record
  const r3 = await TransactionLifecycleService.markPaid({
    module: "recurring",
    recordId: occId,
    amount: 800,
    date: today,
    idempotencyKey: sharedKey,
  });
  assert.equal(r3.deduplicated, true);

  const occ = await db.recurringOccurrences.get(occId);
  assert.equal(occ?.paymentHistory?.length, 1);
  assert.equal(occ?.paidAmount, 800);

  // Also test people repayment idempotency on retry
  const personId = uuidv4();
  await db.people.add({
    id: personId,
    name: "Alex",
    createdAt: now,
    updatedAt: now,
    isDeleted: false,
  });
  const agId = await PeopleEngine.createAgreement({
    personId,
    direction: "lent",
    principalAmount: 2000,
    startDate: today,
    dueDate: today,
    repaymentType: "one-time",
  });

  const ag = (await db.peopleAgreements.get(agId))!;
  await PeopleEngine.addRepayment(ag, {
    amount: 500,
    date: today,
    paymentKind: "one_time",
    isPartial: true,
    idempotencyKey: "people-idem-1",
  });
  await PeopleEngine.addRepayment(ag, {
    amount: 500,
    date: today,
    paymentKind: "one_time",
    isPartial: true,
    idempotencyKey: "people-idem-1",
  });

  const reps = await db.peopleRepayments.where("agreementId").equals(agId).toArray();
  assert.equal(reps.length, 1);
});

test("3. People & Debts support EMI, partial, skip, archive guard, restore, cancel, and remain isolated from Cash Flow", async () => {
  const today = DateUtils.todayCalendarDate();
  const now = Date.now();

  const personId = uuidv4();
  await db.people.add({
    id: personId,
    name: "Jordan",
    createdAt: now,
    updatedAt: now,
    isDeleted: false,
  });

  const agId = await PeopleEngine.createAgreement({
    personId,
    direction: "lent",
    title: "Bike Loan",
    principalAmount: 3000,
    startDate: today,
    emiStartDate: today,
    repaymentType: "emi",
    emiMethod: "installment_count",
    tenureMonths: 3,
  });

  // Partial payment on EMI #1 (400 out of 1000)
  const payRes = await TransactionLifecycleService.partialPayment({
    module: "people",
    recordId: agId,
    amount: 400,
    date: today,
    paymentKind: "emi_installment",
    monthIndex: 1,
    idempotencyKey: "ppl-emi-1-part",
  });
  assert.equal(payRes.newStatus, "active");
  assert.equal(payRes.remainingAmount, 2600);

  let reps = await db.peopleRepayments.where("agreementId").equals(agId).toArray();
  let ag = (await db.peopleAgreements.get(agId))!;
  let analysis = PeopleEngine.analyzeAgreement(ag, reps);
  assert.equal(analysis.schedule[0].status, "Partial");
  assert.equal(analysis.schedule[0].remainingAmount, 600);
  assert.equal(analysis.outstandingPrincipal, 2600);

  // Skip EMI #2
  await TransactionLifecycleService.skip({
    module: "people",
    recordId: agId,
    monthIndex: 2,
    idempotencyKey: "ppl-skip-2",
  });
  ag = (await db.peopleAgreements.get(agId))!;
  analysis = PeopleEngine.analyzeAgreement(ag, reps);
  assert.equal(analysis.schedule[1].status, "Skipped");

  // Archive safety guard rejects without allowActiveArchive
  const safety = await TransactionLifecycleService.checkArchiveSafety("people", agId);
  assert.equal(safety.hasActiveObligation, true);
  assert.equal(safety.outstandingAmount, 2600);
  await assert.rejects(() =>
    TransactionLifecycleService.archive({
      module: "people",
      recordId: agId,
      recordType: "agreement",
    }),
  );

  // Archive with allowActiveArchive removes from balances and Upcoming
  await TransactionLifecycleService.archive({
    module: "people",
    recordId: agId,
    recordType: "agreement",
    allowActiveArchive: true,
  });
  let allAgs = await db.peopleAgreements.toArray();
  let balances = calculatePeopleBalances(allAgs, reps);
  assert.equal(balances.totalReceivable, 0);
  let upcoming = await UpcomingPaymentService.generateUpcomingItems();
  assert.equal(upcoming.some((u) => u.agreementId === agId), false);

  // Restore re-activates balance & Upcoming
  await TransactionLifecycleService.restore({
    module: "people",
    recordId: agId,
    recordType: "agreement",
  });
  allAgs = await db.peopleAgreements.toArray();
  balances = calculatePeopleBalances(allAgs, reps);
  assert.equal(balances.totalReceivable, 2600);

  // Debt EMI + Skip + Interest/Principal + Cancel + Cash Flow isolation
  const loanId = uuidv4();
  await db.loans.add({
    id: loanId,
    name: "Car Loan",
    type: "taken",
    creditorType: "bank",
    repaymentType: "emi",
    emiMethod: "installment_count",
    principalAmount: 5000,
    durationMonths: 5,
    startDate: today,
    emiStartDate: today,
    status: "active",
    createdAt: now,
    updatedAt: now,
    isDeleted: false,
  });

  await TransactionLifecycleService.recordPayment({
    module: "debts",
    recordId: loanId,
    amount: 1200,
    date: today,
    paymentKind: "principal_and_interest",
    principalAmount: 1000,
    interestAmount: 200,
    monthIndex: 1,
    idempotencyKey: "debt-emi-1",
  });
  await TransactionLifecycleService.skip({
    module: "debts",
    recordId: loanId,
    monthIndex: 2,
    idempotencyKey: "debt-skip-2",
  });

  const loan = (await db.loans.get(loanId))!;
  const debtReps = await db.debtRepayments.where("loanId").equals(loanId).toArray();
  const debtAnalysis = analyzeRepayment(loanToRepaymentTerms(loan), debtReps);
  assert.equal(debtAnalysis.principalPaid, 1000);
  assert.equal(debtAnalysis.interestPaid, 200);
  assert.equal(debtAnalysis.outstandingPrincipal, 4000);
  assert.equal(debtAnalysis.schedule[0].status, "Paid");
  assert.equal(debtAnalysis.schedule[1].status, "Skipped");

  // Verify People + Debts NEVER pollute Cash Flow summary
  const cf = FinancialEngine.calculateCashFlowSummary(
    await db.transactions.toArray(),
    await db.recurringOccurrences.toArray(),
    await db.recurringItems.toArray(),
  );
  assert.equal(cf.actualExpense, 0);
  assert.equal(cf.actualIncome, 0);

  // Cancel Debt strips it from Upcoming
  await TransactionLifecycleService.cancel({
    module: "debts",
    recordId: loanId,
  });
  upcoming = await UpcomingPaymentService.generateUpcomingItems();
  assert.equal(upcoming.some((u) => u.loanId === loanId), false);
});

test("4. Notification records sync Upcoming, Notification History, dismissNotification, and restoreNotification", async () => {
  const today = DateUtils.todayCalendarDate();
  const now = Date.now();
  const txId = uuidv4();

  await db.transactions.add({
    id: txId,
    amount: 500,
    type: "expense",
    category: "Bills",
    title: "Water Bill",
    date: today,
    dueDate: today,
    isPending: true,
    status: "pending",
    createdAt: now,
    updatedAt: now,
    isDeleted: false,
  });

  // Dismiss notification removes alert from active Upcoming
  await TransactionLifecycleService.dismissNotification({
    sourceKey: `tx_${txId}`,
    module: "transactions",
    recordId: txId,
    title: "Water Bill",
    amount: 500,
    dueDate: today,
  });

  let upcoming = await UpcomingPaymentService.generateUpcomingItems();
  let item = upcoming.find((u) => u.id === `tx_${txId}`);
  assert.ok(item);
  assert.equal(item.isArchived, true);

  // Restore notification brings alert back
  await TransactionLifecycleService.restoreNotification(`tx_${txId}`, "transactions", txId);
  upcoming = await UpcomingPaymentService.generateUpcomingItems();
  item = upcoming.find((u) => u.id === `tx_${txId}`);
  assert.equal(item?.isArchived, false);

  // Mark paid updates transaction and syncs notification history record to "paid"
  await TransactionLifecycleService.markPaid({
    module: "transactions",
    recordId: txId,
    amount: 500,
    date: today,
    idempotencyKey: "tx-pay-water",
  });

  const notifRec = await db.notificationRecords.get(`notif_tx_${txId}`);
  assert.equal(notifRec?.status, "paid");
  upcoming = await UpcomingPaymentService.generateUpcomingItems();
  assert.equal(upcoming.some((u) => u.id === `tx_${txId}`), false);
});

test("5. Savings Goals & Investments uphold lifecycle boundaries and exclusions", async () => {
  const today = DateUtils.todayCalendarDate();
  const now = Date.now();

  const goalId = uuidv4();
  await db.savingsGoals.add({
    id: goalId,
    name: "Emergency Fund",
    targetAmount: 1000,
    currentAmount: 0,
    startDate: today,
    status: "active",
    createdAt: now,
    updatedAt: now,
    isDeleted: false,
  });

  // Skip is forbidden for savings & investments
  await assert.rejects(() =>
    TransactionLifecycleService.skip({ module: "savings", recordId: goalId }),
  );

  await TransactionLifecycleService.recordPayment({
    module: "savings",
    recordId: goalId,
    recordType: "goal",
    amount: 600,
    date: today,
    contributionKind: "contribution",
    idempotencyKey: "sav-1",
  });
  let goal = await db.savingsGoals.get(goalId);
  assert.equal(goal?.status, "active");
  assert.equal(goal?.currentAmount, 600);

  await TransactionLifecycleService.recordPayment({
    module: "savings",
    recordId: goalId,
    recordType: "goal",
    amount: 400,
    date: today,
    contributionKind: "contribution",
    idempotencyKey: "sav-2",
  });
  goal = await db.savingsGoals.get(goalId);
  assert.equal(goal?.status, "reached");
  assert.equal(goal?.currentAmount, 1000);

  const invId = uuidv4();
  await db.investments.add({
    id: invId,
    name: "Index ETF",
    type: "etf",
    investmentType: "Stocks",
    amountInvested: 2500,
    investedAmount: 2500,
    investmentDate: today,
    status: "active",
    createdAt: now,
    updatedAt: now,
    isDeleted: false,
  });

  await assert.rejects(() =>
    TransactionLifecycleService.skip({ module: "investments", recordId: invId }),
  );

  assert.equal(
    InvestmentEngine.calculateTotalInvested(await db.investments.toArray()),
    2500,
  );

  // Archive excludes from InvestmentEngine total; restore brings it back
  await TransactionLifecycleService.archive({
    module: "investments",
    recordId: invId,
    recordType: "investment",
    allowActiveArchive: true,
  });
  assert.equal(
    InvestmentEngine.calculateTotalInvested(await db.investments.toArray()),
    0,
  );

  await TransactionLifecycleService.restore({
    module: "investments",
    recordId: invId,
    recordType: "investment",
  });
  assert.equal(
    InvestmentEngine.calculateTotalInvested(await db.investments.toArray()),
    2500,
  );

  // Savings goals and investments NEVER appear in Upcoming
  const upcoming = await UpcomingPaymentService.generateUpcomingItems();
  assert.equal(upcoming.length, 0);
});
