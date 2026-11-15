import assert from "node:assert";
import { FinancialMessageParser } from "../src/features/import/utils/parsers/FinancialMessageParser";

console.log("Running FinancialMessageParser 20-fixture test suite...");

// 1. Successful debit
{
  const text = "A/c XX4321 debited by INR 350.00 on 18-Oct-2026. Info: Swiggy. Avl Bal: INR 15,200.";
  const res = FinancialMessageParser.parse(text);
  assert.strictEqual(res.isFinancial, true);
  assert.strictEqual(res.direction, "expense");
  assert.strictEqual(res.normalizedType, "expense");
  assert.strictEqual(res.amount, 350.0);
  assert.strictEqual(res.availableBalance, 15200.0);
  assert.strictEqual(res.accountHint, "XX4321");
  assert.strictEqual(res.date, "2026-10-18");
  assert.strictEqual(res.status, "success");
  assert.strictEqual(res.isAutoSaveEligible, true);
  console.log("✓ 1. Successful debit passed");
}

// 2. Successful credit
{
  const text = "Your A/c XX9876 is credited with Rs 25,000.00 on 01-Oct-2026 by Salary. Avl Bal: Rs 55,000.";
  const res = FinancialMessageParser.parse(text);
  assert.strictEqual(res.isFinancial, true);
  assert.strictEqual(res.direction, "income");
  assert.strictEqual(res.normalizedType, "income");
  assert.strictEqual(res.amount, 25000.0);
  assert.strictEqual(res.availableBalance, 55000.0);
  assert.strictEqual(res.status, "success");
  console.log("✓ 2. Successful credit passed");
}

// 3. UPI transfer sent
{
  const text = "Paid Rs. 450 to Pizza Cafe via UPI. UPI Ref: 123456789012.";
  const res = FinancialMessageParser.parse(text);
  assert.strictEqual(res.direction, "expense");
  assert.strictEqual(res.amount, 450.0);
  assert.strictEqual(res.merchant, "Pizza Cafe");
  assert.strictEqual(res.referenceId, "123456789012");
  assert.strictEqual(res.status, "success");
  assert.strictEqual(res.id, "txn_ref_123456789012");
  console.log("✓ 3. UPI transfer sent passed");
}

// 4. UPI transfer received
{
  const text = "Received Rs. 1,200.00 from Rahul Kumar via UPI. Txn ID: 987654321098.";
  const res = FinancialMessageParser.parse(text);
  assert.strictEqual(res.direction, "income");
  assert.strictEqual(res.amount, 1200.0);
  assert.strictEqual(res.merchant, "Rahul Kumar");
  assert.strictEqual(res.referenceId, "987654321098");
  assert.strictEqual(res.status, "success");
  console.log("✓ 4. UPI transfer received passed");
}

// 5. Refund
{
  const text = "Refund of INR 899.00 credited to your account for Order #456. Ref: 554433221100.";
  const res = FinancialMessageParser.parse(text);
  assert.strictEqual(res.direction, "refund");
  assert.strictEqual(res.amount, 899.0);
  assert.strictEqual(res.referenceId, "554433221100");
  console.log("✓ 5. Refund passed");
}

// 6. Reversal
{
  const text = "Reversal of Rs 500 completed for transaction on 15-Oct-2026. Avl Bal: Rs 4,500.";
  const res = FinancialMessageParser.parse(text);
  assert.strictEqual(res.direction, "refund");
  assert.strictEqual(res.amount, 500.0);
  console.log("✓ 6. Reversal passed");
}

// 7. Failed transaction
{
  const text = "Payment of Rs 1,500 to Uber failed due to bank network issue.";
  const res = FinancialMessageParser.parse(text);
  assert.strictEqual(res.status, "failed");
  assert.strictEqual(res.isAutoSaveEligible, false);
  console.log("✓ 7. Failed transaction passed");
}

// 8. Pending transaction
{
  const text = "Payment of INR 2,000 to Electricity Board is pending bank approval.";
  const res = FinancialMessageParser.parse(text);
  assert.strictEqual(res.status, "pending");
  assert.strictEqual(res.isAutoSaveEligible, false);
  console.log("✓ 8. Pending transaction passed");
}

// 9. Payment request
{
  const text = "Ajay has requested Rs 750 from you on Google Pay. Tap to pay.";
  const res = FinancialMessageParser.parse(text);
  assert.strictEqual(res.status, "request");
  assert.strictEqual(res.isAutoSaveEligible, false);
  console.log("✓ 9. Payment request passed");
}

// 10. Available balance included
{
  const text = "A/c debited by INR 150.00. Avl Bal: INR 12,500.";
  const res = FinancialMessageParser.parse(text);
  assert.strictEqual(res.amount, 150.0);
  assert.strictEqual(res.availableBalance, 12500.0);
  assert.notStrictEqual(res.amount, 12500.0);
  console.log("✓ 10. Balance vs amount passed");
}

// 11. Multiple amounts
{
  const text = "Rs 499.00 debited from A/c XX1234. Fee: Rs 0.00. Available balance is Rs 9,501.00.";
  const res = FinancialMessageParser.parse(text);
  assert.strictEqual(res.amount, 499.0);
  console.log("✓ 11. Multiple amounts passed");
}

// 12. Missing amount
{
  const text = "Your account was debited successfully today for your purchase.";
  const res = FinancialMessageParser.parse(text);
  assert.strictEqual(res.amount, null);
  assert.strictEqual(res.isAutoSaveEligible, false);
  console.log("✓ 12. Missing amount passed");
}

// 13. Missing merchant
{
  const text = "Rs 300 debited on 18-Oct-2026. Avl Bal: Rs 5,000.";
  const res = FinancialMessageParser.parse(text);
  assert.strictEqual(res.amount, 300.0);
  assert.strictEqual(res.merchant, null);
  assert.strictEqual(res.confidence < 0.95, true);
  console.log("✓ 13. Missing merchant passed");
}

// 14. Reference ID included
{
  const text = "Paid INR 75.00 at Chai Point. UPI Ref: 202610189999.";
  const res = FinancialMessageParser.parse(text);
  assert.strictEqual(res.amount, 75.0);
  assert.strictEqual(res.referenceId, "202610189999");
  assert.notStrictEqual(res.amount, 202610189999);
  console.log("✓ 14. Reference ID passed");
}

// 15. Masked account number
{
  const text = "A/c No. ...7890 debited by Rs 1,000.";
  const res = FinancialMessageParser.parse(text);
  assert.strictEqual(res.accountHint, "XX7890");
  console.log("✓ 15. Masked account passed");
}

// 16. Duplicate message fingerprint
{
  const text1 = "Paid Rs 250 to Cafe. Ref: 112233.";
  const text2 = "Paid Rs 250 to Cafe. Ref: 112233.";
  const res1 = FinancialMessageParser.parse(text1);
  const res2 = FinancialMessageParser.parse(text2);
  assert.strictEqual(res1.fingerprint, res2.fingerprint);
  assert.strictEqual(res1.id, res2.id);
  console.log("✓ 16. Duplicate fingerprint passed");
}

// 17. Same amount on same date for different transactions
{
  const textA = "Paid Rs 100 to Vendor A. Ref: AAA111.";
  const textB = "Paid Rs 100 to Vendor B. Ref: BBB222.";
  const resA = FinancialMessageParser.parse(textA);
  const resB = FinancialMessageParser.parse(textB);
  assert.strictEqual(resA.amount, resB.amount);
  assert.notStrictEqual(resA.id, resB.id);
  console.log("✓ 17. Different IDs passed");
}

// 18. Currency handling
{
  const textUSD = "Paid $45.50 to Starbucks on card ending 1234.";
  const resUSD = FinancialMessageParser.parse(textUSD);
  assert.strictEqual(resUSD.currency, "USD");
  assert.strictEqual(resUSD.amount, 45.5);
  console.log("✓ 18. Currency handling passed");
}

// 19. Different date formats
{
  const textISO = "Debited Rs 200 on 2026-10-18.";
  const resISO = FinancialMessageParser.parse(textISO);
  assert.strictEqual(resISO.date, "2026-10-18");

  const textSlash = "Debited Rs 200 on 18/10/2026.";
  const resSlash = FinancialMessageParser.parse(textSlash);
  assert.strictEqual(resSlash.date, "2026-10-18");
  console.log("✓ 19. Date formats passed");
}

// 20. Unrecognized message
{
  const text = "Your OTP for login is 123456. Do not share with anyone.";
  const res = FinancialMessageParser.parse(text);
  assert.strictEqual(res.isFinancial, false);
  assert.strictEqual(res.isAutoSaveEligible, false);
  console.log("✓ 20. Unrecognized message passed");
}

// 21. Natural language expense
{
  const cats = [{ id: "c1", name: "Food & Dining", type: "expense" }, { id: "c2", name: "Salary", type: "income" }];
  const res = FinancialMessageParser.parseNaturalLanguageInput("Spent ₹250 on lunch", cats);
  assert.strictEqual(res.type, "expense");
  assert.strictEqual(res.amount, 250);
  assert.strictEqual(res.categoryId, "c1");
  console.log("✓ 21. Natural language expense passed");
}

// 22. Natural language income
{
  const cats = [{ id: "c1", name: "Food & Dining", type: "expense" }, { id: "c2", name: "Salary", type: "income" }];
  const res = FinancialMessageParser.parseNaturalLanguageInput("Received ₹5,000 salary", cats);
  assert.strictEqual(res.type, "income");
  assert.strictEqual(res.amount, 5000);
  assert.strictEqual(res.categoryId, "c2");
  console.log("✓ 22. Natural language income passed");
}

console.log("\nALL FINANCIAL MESSAGE PARSER & QUICK LOG TESTS PASSED PERFECTLY!");
