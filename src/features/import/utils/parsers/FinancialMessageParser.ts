/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { TransactionType } from "@/src/features/core/types/types";

export type MessageTransactionDirection = "expense" | "income" | "transfer" | "refund" | "request" | "unknown";
export type MessageTransactionStatus = "success" | "pending" | "failed" | "request";

export interface ParsedFinancialMessage {
  id: string; // Deterministic candidate ID
  fingerprint: string;
  isFinancial: boolean;
  direction: MessageTransactionDirection;
  normalizedType: TransactionType;
  amount: number | null;
  currency: string;
  merchant: string | null;
  accountHint: string | null; // e.g. "XX1234"
  referenceId: string | null; // UTR or Ref number
  date: string | null; // YYYY-MM-DD
  rawDateString: string | null;
  status: MessageTransactionStatus;
  confidence: number; // 0.0 - 1.0
  isAutoSaveEligible: boolean;
  confidenceReasons: string[];
  rawText: string;
  availableBalance?: number | null;
}

export interface ParseMessageOptions {
  sender?: string;
  source?: string;
  receivedAt?: number;
}

export class FinancialMessageParser {
  /**
   * Generates a stable hash code for message deduplication.
   */
  public static generateFingerprint(text: string): string {
    const clean = text.toLowerCase().replace(/[^a-z0-9]/g, "");
    let hash = 0;
    for (let i = 0; i < clean.length; i++) {
      hash = ((hash << 5) - hash + clean.charCodeAt(i)) | 0;
    }
    return Math.abs(hash).toString(36);
  }

  /**
   * Parses an SMS or notification text deterministically.
   */
  public static parse(rawText: string, options: ParseMessageOptions = {}): ParsedFinancialMessage {
    const text = (rawText || "").trim();
    const fingerprint = this.generateFingerprint(text);
    const confidenceReasons: string[] = [];

    if (!text || text.length < 5) {
      return {
        id: `cand_${fingerprint}`,
        fingerprint,
        isFinancial: false,
        direction: "unknown",
        normalizedType: "expense",
        amount: null,
        currency: "INR",
        merchant: null,
        accountHint: null,
        referenceId: null,
        date: null,
        rawDateString: null,
        status: "failed",
        confidence: 0,
        isAutoSaveEligible: false,
        confidenceReasons: ["Message is too short or empty"],
        rawText: text,
      };
    }

    // 1. Status Check: Failed, Pending, or Request
    let status: MessageTransactionStatus = "success";
    const lower = text.toLowerCase();

    const isRequest =
      /\b(has requested|requested money|request to pay|collect request|declined request|pending request)\b/i.test(lower);
    const isFailed =
      /\b(failed|payment failed|declined|unsuccessful|could not be processed|rejected|txn failed)\b/i.test(lower);
    const isPending =
      /\b(is pending|is processing|under review|in process|will be credited)\b/i.test(lower);

    if (isRequest) {
      status = "request";
      confidenceReasons.push("Message is a payment request, not a completed transaction");
    } else if (isFailed) {
      status = "failed";
      confidenceReasons.push("Message indicates transaction failed or was declined");
    } else if (isPending) {
      status = "pending";
      confidenceReasons.push("Message indicates transaction is pending/processing");
    }

    // 2. Reference ID Extraction (UTR, Ref No, Txn ID)
    let referenceId: string | null = null;
    const refMatch = text.match(
      /\b(?:upi\s*ref|utr|txn\s*id|transaction\s*id|ref\s*no|reference\s*(?:no|num(?:ber)?)?|ref|rrn)[\s:-]*([a-z0-9]{8,22})\b/i
    );
    if (refMatch) {
      referenceId = refMatch[1].trim();
    }

    // 3. Available Balance Extraction (so it is NEVER mistaken for transaction amount)
    let availableBalance: number | null = null;
    const balMatch = text.match(
      /\b(?:avl\s*bal|avail(?:able)?\s*bal(?:ance)?|bal(?:ance)?\s*is|total\s*bal|new\s*bal)[\s:-]*(?:inr|rs\.?|₹)?\s*([\d,]+(?:\.\d{1,2})?)/i
    );
    if (balMatch) {
      const parsedBal = parseFloat(balMatch[1].replace(/,/g, ""));
      if (!isNaN(parsedBal)) {
        availableBalance = parsedBal;
      }
    }

    // 4. Direction Detection
    let direction: MessageTransactionDirection = "unknown";
    let normalizedType: TransactionType = "expense";

    const isRefund = /\b(refund|refunded|reversal|reversed)\b/i.test(lower);
    const isDebit =
      /\b(debited|debit|withdrawn|spent|paid|sent to|deducted|charged)\b/i.test(lower) ||
      /\bpayment to\b/i.test(lower) ||
      /\btransferred to\b/i.test(lower);
    const isCredit =
      /\b(credited|credit|received from|received|deposited|salary)\b/i.test(lower) ||
      /\btransferred from\b/i.test(lower);

    if (isRequest) {
      direction = "request";
    } else if (isRefund) {
      direction = "refund";
      normalizedType = "refund";
      confidenceReasons.push("Detected refund or reversal");
    } else if (isDebit && !isCredit) {
      direction = "expense";
      normalizedType = "expense";
    } else if (isCredit && !isDebit) {
      direction = "income";
      normalizedType = "income";
    } else if (isDebit && isCredit) {
      // Both present - inspect ordering or sentence structure
      const debitIdx = lower.indexOf("debit");
      const creditIdx = lower.indexOf("credit");
      if (debitIdx !== -1 && (creditIdx === -1 || debitIdx < creditIdx)) {
        direction = "expense";
        normalizedType = "expense";
      } else {
        direction = "income";
        normalizedType = "income";
      }
    }

    // 5. Amount Extraction
    let amount: number | null = null;
    let currency = "INR";

    // Detect currency symbol or code
    if (/\$|\busd\b/i.test(text)) currency = "USD";
    else if (/€|\beur\b/i.test(text)) currency = "EUR";
    else if (/£|\bgbp\b/i.test(text)) currency = "GBP";

    // Match amount patterns like "debited by INR 450.00", "Rs. 250", "₹1,250.50"
    // We isolate patterns that are explicitly tied to transaction words first
    const primaryAmountRegexes = [
      /(?:debited(?:\s*by)?|credited(?:\s*by)?|paid|sent|received|spent|withdrawn|transferred|amount(?:ed)?\s*to)[\s:]*(?:inr|rs\.?|₹|\$|€|£)?\s*([\d,]+(?:\.\d{1,2})?)/i,
      /(?:inr|rs\.?|₹|\$|€|£)\s*([\d,]+(?:\.\d{1,2})?)\s*(?:debited|credited|paid|sent|received|withdrawn)/i,
      /(?:(?:inr|rs\.?|₹)\s*([\d,]+(?:\.\d{1,2})?))/i,
    ];

    for (const regex of primaryAmountRegexes) {
      const match = text.match(regex);
      if (match) {
        const candidateVal = parseFloat(match[1].replace(/,/g, ""));
        // Safety: Ensure it's not the available balance or a reference number
        if (!isNaN(candidateVal) && candidateVal > 0) {
          if (availableBalance !== null && Math.abs(candidateVal - availableBalance) < 0.001) {
            // This matched the available balance! Continue searching.
            continue;
          }
          if (referenceId && match[1] === referenceId) {
            // This matched reference number! Continue searching.
            continue;
          }
          amount = candidateVal;
          break;
        }
      }
    }

    // 6. Account Hint Extraction (e.g. "A/c XX1234", "account ...5678", "card ending 9012")
    let accountHint: string | null = null;
    const acctMatch = text.match(
      /\b(?:a\/c|acct|account|card)\s*(?:no\.?|number)?\s*[:.-]?\s*(?:x+|[*]+|\.+|ending\s*(?:with)?\s*)?([0-9]{3,6})\b/i
    );
    if (acctMatch) {
      accountHint = `XX${acctMatch[1]}`;
    }

    // 7. Merchant / Counterparty Extraction
    let merchant: string | null = null;
    const merchantPatterns = [
      /(?:paid to|sent to|transfer to|spent on|at|to)\s+([A-Za-z0-9\s&'-]{2,30}?)(?=\s*(?:on|via|ref|upi|avl|bal|date|using|\.|\n|$))/i,
      /(?:received from|transfer from|from)\s+([A-Za-z0-9\s&'-]{2,30}?)(?=\s*(?:on|via|ref|upi|avl|bal|date|using|\.|\n|$))/i,
      /(?:info[:\s]*(?:upi\/)?)([A-Za-z0-9\s&'-]{2,30}?)(?=\s*(?:\/|\.|\n|$))/i,
    ];

    for (const pattern of merchantPatterns) {
      const mMatch = text.match(pattern);
      if (mMatch && mMatch[1]) {
        const cleaned = mMatch[1].trim().replace(/\s+/g, " ");
        // Validate it's not a generic word like "your", "my", "account", "the"
        if (cleaned.length >= 2 && !/^(your|my|account|the|bank|upi|imps|neft)$/i.test(cleaned)) {
          merchant = cleaned;
          break;
        }
      }
    }

    // 8. Date Extraction (e.g. 18-Oct-2026, 18/10/2026, 2026-10-18)
    let parsedDate: string | null = null;
    let rawDateString: string | null = null;

    const datePattern1 = /\b(\d{1,2})[-/]([a-z]{3})[-/](\d{2,4})\b/i; // 18-Oct-2026
    const datePattern2 = /\b(\d{1,2})[-/](\d{1,2})[-/](\d{2,4})\b/; // 18/10/2026
    const datePattern3 = /\b(\d{4})[-/](\d{1,2})[-/](\d{1,2})\b/; // 2026-10-18

    const d1 = text.match(datePattern1);
    const d2 = text.match(datePattern2);
    const d3 = text.match(datePattern3);

    const monthMap: Record<string, string> = {
      jan: "01", feb: "02", mar: "03", apr: "04", may: "05", jun: "06",
      jul: "07", aug: "08", sep: "09", oct: "10", nov: "11", dec: "12"
    };

    if (d1) {
      rawDateString = d1[0];
      const day = d1[1].padStart(2, "0");
      const month = monthMap[d1[2].toLowerCase()] || "01";
      const year = d1[3].length === 2 ? `20${d1[3]}` : d1[3];
      parsedDate = `${year}-${month}-${day}`;
    } else if (d3) {
      rawDateString = d3[0];
      const year = d3[1];
      const month = d3[2].padStart(2, "0");
      const day = d3[3].padStart(2, "0");
      parsedDate = `${year}-${month}-${day}`;
    } else if (d2) {
      rawDateString = d2[0];
      const day = d2[1].padStart(2, "0");
      const month = d2[2].padStart(2, "0");
      const year = d2[3].length === 2 ? `20${d2[3]}` : d2[3];
      parsedDate = `${year}-${month}-${day}`;
    } else if (options.receivedAt) {
      // Fallback to received timestamp
      const d = new Date(options.receivedAt);
      parsedDate = d.toISOString().slice(0, 10);
    } else {
      const d = new Date();
      parsedDate = d.toISOString().slice(0, 10);
    }

    // 9. Confidence Calculation
    let confidence = 0.0;
    const isFinancial = (isDebit || isCredit || isRefund || isRequest) && amount !== null;

    if (!isFinancial) {
      confidence = 0.1;
      confidenceReasons.push("Could not reliably identify a financial event or amount");
    } else if (status === "failed") {
      confidence = 0.2;
      confidenceReasons.push("Transaction failed");
    } else if (status === "request") {
      confidence = 0.3;
      confidenceReasons.push("Payment request requires explicit user authorization");
    } else if (status === "pending") {
      confidence = 0.6;
      confidenceReasons.push("Transaction is pending bank clearance");
    } else {
      // Base confidence for valid completed transaction
      confidence = 0.80;

      if (amount !== null && amount > 0) {
        confidence += 0.08;
      } else {
        confidence -= 0.3;
        confidenceReasons.push("Amount is missing or invalid");
      }

      if (direction === "expense" || direction === "income" || direction === "refund") {
        confidence += 0.05;
      } else {
        confidence -= 0.2;
        confidenceReasons.push("Transaction direction is ambiguous");
      }

      if (merchant) {
        confidence += 0.04;
      } else {
        confidence -= 0.05;
        confidenceReasons.push("Merchant or counterparty name is unconfirmed");
      }

      if (referenceId) {
        confidence += 0.03;
      }

      if (parsedDate) {
        confidence += 0.02;
      }
    }

    // Clamp confidence between 0.0 and 1.0
    confidence = Math.max(0, Math.min(1.0, Math.round(confidence * 100) / 100));

    // Hard Safety Rules for Auto-Save
    const isAutoSaveEligible =
      confidence >= 0.95 &&
      status === "success" &&
      amount !== null &&
      amount > 0 &&
      direction !== "unknown" &&
      direction !== "request";

    // Stable Candidate ID: prioritize referenceId if present, else fingerprint
    const candidateId = referenceId ? `txn_ref_${referenceId}` : `cand_${fingerprint}`;

    return {
      id: candidateId,
      fingerprint,
      isFinancial,
      direction,
      normalizedType,
      amount,
      currency,
      merchant,
      accountHint,
      referenceId,
      date: parsedDate,
      rawDateString,
      status,
      confidence,
      isAutoSaveEligible,
      confidenceReasons,
      rawText: text,
      availableBalance,
    };
  }

  /**
   * Parses natural language quick input, e.g. "Spent ₹250 on lunch" or "Received ₹5000 salary".
   */
  public static parseNaturalLanguageInput(
    rawText: string,
    existingCategories: { id: string; name: string; type: string }[] = []
  ): {
    type: "expense" | "income";
    amount: number | null;
    note: string;
    categoryId?: string;
    categoryName?: string;
  } {
    const text = (rawText || "").trim();
    const lower = text.toLowerCase();

    // 1. Detect Direction / Type
    let type: "expense" | "income" = "expense";
    if (/\b(received|got|earned|credited|income|salary|deposit|bonus|sold)\b/i.test(lower)) {
      type = "income";
    }

    // 2. Extract Amount
    let amount: number | null = null;
    const numMatches = [...text.matchAll(/(?:₹|rs\.?|inr|\$|€|£)?\s*(\d+(?:,\d+)*(?:\.\d{1,2})?)/gi)];
    for (const m of numMatches) {
      const val = parseFloat(m[1].replace(/,/g, ""));
      if (!isNaN(val) && val > 0) {
        amount = val;
        break;
      }
    }

    // 3. Extract Note / Description
    let note = text
      .replace(/(?:spent|paid|received|got|earned|credited|bought|purchased)\s+/i, "")
      .replace(/(?:₹|rs\.?|inr|\$|€|£)\s*[\d,]+(?:\.\d{1,2})?/gi, "")
      .replace(/\b(?:on|for|to|from)\s+/i, "")
      .trim();

    // 4. Category Matching (fuzzy matching from existing categories)
    let matchedCategoryId: string | undefined;
    let matchedCategoryName: string | undefined;

    if (existingCategories.length > 0 && note) {
      const noteLower = note.toLowerCase();
      for (const cat of existingCategories) {
        const catLower = cat.name.toLowerCase();
        if (noteLower.includes(catLower) || catLower.includes(noteLower)) {
          matchedCategoryId = cat.id;
          matchedCategoryName = cat.name;
          break;
        }
      }

      if (!matchedCategoryId) {
        const keywords: Record<string, string[]> = {
          food: ["lunch", "dinner", "breakfast", "burger", "pizza", "coffee", "tea", "restaurant", "cafe", "swiggy", "zomato", "snack", "groceries"],
          transport: ["uber", "ola", "metro", "bus", "train", "flight", "taxi", "cab", "petrol", "fuel", "gas"],
          utilities: ["electricity", "water", "wifi", "internet", "bill", "recharge", "mobile"],
          shopping: ["amazon", "flipkart", "clothes", "shoes", "mall"],
          entertainment: ["movie", "cinema", "netflix", "spotify", "game", "concert"],
          health: ["medicine", "doctor", "hospital", "pharmacy", "clinic"],
          salary: ["salary", "stipend", "paycheck", "wage"]
        };

        for (const [key, words] of Object.entries(keywords)) {
          if (words.some((w) => noteLower.includes(w))) {
            const matchingCat = existingCategories.find((c) => c.name.toLowerCase().includes(key));
            if (matchingCat) {
              matchedCategoryId = matchingCat.id;
              matchedCategoryName = matchingCat.name;
              break;
            }
          }
        }
      }
    }

    return {
      type,
      amount,
      note,
      categoryId: matchedCategoryId,
      categoryName: matchedCategoryName,
    };
  }
}
