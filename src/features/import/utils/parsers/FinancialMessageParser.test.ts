/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { describe, it, expect } from "vitest";
import { FinancialMessageParser } from "./FinancialMessageParser";

describe("FinancialMessageParser", () => {
  it("1. Successful debit", () => {
    const text = "A/c XX4321 debited by INR 350.00 on 18-Oct-2026. Info: Swiggy. Avl Bal: INR 15,200.";
    const res = FinancialMessageParser.parse(text);
    expect(res.isFinancial).toBe(true);
    expect(res.direction).toBe("expense");
    expect(res.normalizedType).toBe("expense");
    expect(res.amount).toBe(350.0);
    expect(res.availableBalance).toBe(15200.0);
    expect(res.accountHint).toBe("XX4321");
    expect(res.date).toBe("2026-10-18");
    expect(res.status).toBe("success");
    expect(res.isAutoSaveEligible).toBe(true);
  });

  it("2. Successful credit", () => {
    const text = "Your A/c XX9876 is credited with Rs 25,000.00 on 01-Oct-2026 by Salary. Avl Bal: Rs 55,000.";
    const res = FinancialMessageParser.parse(text);
    expect(res.isFinancial).toBe(true);
    expect(res.direction).toBe("income");
    expect(res.normalizedType).toBe("income");
    expect(res.amount).toBe(25000.0);
    expect(res.availableBalance).toBe(55000.0);
    expect(res.status).toBe("success");
  });

  it("3. UPI transfer sent", () => {
    const text = "Paid Rs. 450 to Pizza Cafe via UPI. UPI Ref: 123456789012.";
    const res = FinancialMessageParser.parse(text);
    expect(res.direction).toBe("expense");
    expect(res.amount).toBe(450.0);
    expect(res.merchant).toBe("Pizza Cafe");
    expect(res.referenceId).toBe("123456789012");
    expect(res.status).toBe("success");
    expect(res.id).toBe("txn_ref_123456789012");
  });

  it("4. UPI transfer received", () => {
    const text = "Received Rs. 1,200.00 from Rahul Kumar via UPI. Txn ID: 987654321098.";
    const res = FinancialMessageParser.parse(text);
    expect(res.direction).toBe("income");
    expect(res.amount).toBe(1200.0);
    expect(res.merchant).toBe("Rahul Kumar");
    expect(res.referenceId).toBe("987654321098");
    expect(res.status).toBe("success");
  });

  it("5. Refund", () => {
    const text = "Refund of INR 899.00 credited to your account for Order #456. Ref: 554433221100.";
    const res = FinancialMessageParser.parse(text);
    expect(res.direction).toBe("refund");
    expect(res.amount).toBe(899.0);
    expect(res.referenceId).toBe("554433221100");
  });

  it("6. Reversal", () => {
    const text = "Reversal of Rs 500 completed for transaction on 15-Oct-2026. Avl Bal: Rs 4,500.";
    const res = FinancialMessageParser.parse(text);
    expect(res.direction).toBe("refund");
    expect(res.amount).toBe(500.0);
  });

  it("7. Failed transaction (must not auto-save)", () => {
    const text = "Payment of Rs 1,500 to Uber failed due to bank network issue.";
    const res = FinancialMessageParser.parse(text);
    expect(res.status).toBe("failed");
    expect(res.isAutoSaveEligible).toBe(false);
  });

  it("8. Pending transaction (must not auto-save)", () => {
    const text = "Payment of INR 2,000 to Electricity Board is pending bank approval.";
    const res = FinancialMessageParser.parse(text);
    expect(res.status).toBe("pending");
    expect(res.isAutoSaveEligible).toBe(false);
  });

  it("9. Payment request (must not auto-save)", () => {
    const text = "Ajay has requested Rs 750 from you on Google Pay. Tap to pay.";
    const res = FinancialMessageParser.parse(text);
    expect(res.status).toBe("request");
    expect(res.isAutoSaveEligible).toBe(false);
  });

  it("10. Available balance included (balance NOT mistaken for amount)", () => {
    const text = "A/c debited by INR 150.00. Avl Bal: INR 12,500.";
    const res = FinancialMessageParser.parse(text);
    expect(res.amount).toBe(150.0);
    expect(res.availableBalance).toBe(12500.0);
    expect(res.amount).not.toBe(12500.0);
  });

  it("11. Multiple amounts (distinguishes debited from balance)", () => {
    const text = "Rs 499.00 debited from A/c XX1234. Fee: Rs 0.00. Available balance is Rs 9,501.00.";
    const res = FinancialMessageParser.parse(text);
    expect(res.amount).toBe(499.0);
  });

  it("12. Missing amount", () => {
    const text = "Your account was debited successfully today for your purchase.";
    const res = FinancialMessageParser.parse(text);
    expect(res.amount).toBeNull();
    expect(res.isAutoSaveEligible).toBe(false);
  });

  it("13. Missing merchant", () => {
    const text = "Rs 300 debited on 18-Oct-2026. Avl Bal: Rs 5,000.";
    const res = FinancialMessageParser.parse(text);
    expect(res.amount).toBe(300.0);
    expect(res.merchant).toBeNull();
    // Confidence is lower when merchant is missing
    expect(res.confidence).toBeLessThan(0.95);
  });

  it("14. Reference ID included (reference ID NOT mistaken for amount)", () => {
    const text = "Paid INR 75.00 at Chai Point. UPI Ref: 202610189999.";
    const res = FinancialMessageParser.parse(text);
    expect(res.amount).toBe(75.0);
    expect(res.referenceId).toBe("202610189999");
    expect(res.amount).not.toBe(202610189999);
  });

  it("15. Masked account number", () => {
    const text = "A/c No. ...7890 debited by Rs 1,000.";
    const res = FinancialMessageParser.parse(text);
    expect(res.accountHint).toBe("XX7890");
  });

  it("16. Duplicate message fingerprint", () => {
    const text1 = "Paid Rs 250 to Cafe. Ref: 112233.";
    const text2 = "Paid Rs 250 to Cafe. Ref: 112233.";
    const res1 = FinancialMessageParser.parse(text1);
    const res2 = FinancialMessageParser.parse(text2);
    expect(res1.fingerprint).toBe(res2.fingerprint);
    expect(res1.id).toBe(res2.id);
  });

  it("17. Same amount on same date for different transactions", () => {
    const textA = "Paid Rs 100 to Vendor A. Ref: AAA111.";
    const textB = "Paid Rs 100 to Vendor B. Ref: BBB222.";
    const resA = FinancialMessageParser.parse(textA);
    const resB = FinancialMessageParser.parse(textB);
    expect(resA.amount).toBe(resB.amount);
    expect(resA.id).not.toBe(resB.id);
  });

  it("18. Currency handling", () => {
    const textUSD = "Paid $45.50 to Starbucks on card ending 1234.";
    const resUSD = FinancialMessageParser.parse(textUSD);
    expect(resUSD.currency).toBe("USD");
    expect(resUSD.amount).toBe(45.5);
  });

  it("19. Different date formats", () => {
    const textISO = "Debited Rs 200 on 2026-10-18.";
    const resISO = FinancialMessageParser.parse(textISO);
    expect(resISO.date).toBe("2026-10-18");

    const textSlash = "Debited Rs 200 on 18/10/2026.";
    const resSlash = FinancialMessageParser.parse(textSlash);
    expect(resSlash.date).toBe("2026-10-18");
  });

  it("20. Unrecognized message", () => {
    const text = "Your OTP for login is 123456. Do not share with anyone.";
    const res = FinancialMessageParser.parse(text);
    expect(res.isFinancial).toBe(false);
    expect(res.isAutoSaveEligible).toBe(false);
  });
});
