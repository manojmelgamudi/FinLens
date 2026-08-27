import { ProviderParser } from "./BaseParser";
import { ImportTransactionCandidate, ImportCandidateStatus } from "../types";
import { OcrLine } from "../services/TransactionOcrService";
import { ParserUtils } from "../utils/parsers/ParserUtils";
import { OcrLayoutEngine, SemanticRow } from "../utils/parsers/OcrLayoutEngine";
import { v4 as uuidv4 } from "uuid";

export class PhonePeParser implements ProviderParser {
  id = "phonepe";

  detect(text: string): number {
    const lower = text.toLowerCase();
    if (lower.includes("phonepe") || lower.includes("transaction successful") || lower.includes("utr")) {
      if (lower.includes("phonepe")) return 90;
      return 60;
    }
    return 0;
  }

  parseGroup(lines: OcrLine[], fullText: string): ImportTransactionCandidate | null {
    if (lines.length === 0) return null;

    const rows = OcrLayoutEngine.buildLayout(lines);

    let amount: number | null = null;
    let date: string | null = null;
    let time: string | null = null;
    let name: string | null = null;
    let type: "expense" | "income" | "unknown" = "unknown";
    let referenceId: string | undefined = undefined;

    let confidenceAmount = 0;
    let confidenceDate = 0;
    let confidenceName = 0;
    let confidenceType = 0;

    const lowerFullText = fullText.toLowerCase();

    // 1. Determine Direction (Type)
    if (lowerFullText.includes("paid to") || lowerFullText.includes("sent to")) {
      type = "expense";
      confidenceType = 0.95;
    } else if (lowerFullText.includes("received from")) {
      type = "income";
      confidenceType = 0.95;
    } else {
      type = ParserUtils.parseTransactionDirection(fullText);
      if (type !== "unknown") confidenceType = 0.6;
    }

    // 2. Locate Semantic Anchors
    const anchorReceived = OcrLayoutEngine.findRow(rows, "received from");
    const anchorPaid = OcrLayoutEngine.findRow(rows, /paid to|sent to/i);
    const anchorSuccess = OcrLayoutEngine.findRow(rows, "transaction successful");
    
    // 3. Extract Name based on anchors
    const directionAnchor = anchorReceived || anchorPaid;
    if (directionAnchor) {
      // The name should be on the row directly below
      const nameRow = OcrLayoutEngine.getRowBelow(rows, directionAnchor.index);
      if (nameRow) {
        const cleanedName = ParserUtils.cleanPersonName(nameRow.fullText);
        if (cleanedName) {
          name = cleanedName;
          confidenceName = 0.9;
        }
      }
    }

    // Fallback name parsing
    if (!name) {
      const bankNameRow = OcrLayoutEngine.findRow(rows, "banking name");
      if (bankNameRow) {
        const cleanedName = ParserUtils.cleanPersonName(bankNameRow.fullText);
        if (cleanedName) {
          name = cleanedName;
          confidenceName = 0.7;
        }
      }
    }

    // 4. Extract Amount based on candidates
    // We want to find monetary strings.
    let bestAmount: number | null = null;
    let maxAmountScore = 0;

    for (const row of rows) {
      for (const block of row.blocks) {
        const parsedAmt = ParserUtils.parseTransactionAmount(block.text);
        if (parsedAmt) {
          let score = 0.5;
          // Positive context
          if (block.text.includes("₹")) score += 0.3;
          if (block.text.includes("$")) score += 0.1;
          
          // Negative context: near Transaction ID or Phone number
          if (row.fullText.toLowerCase().includes("transaction id") || row.fullText.toLowerCase().includes("utr")) {
            score -= 0.5;
          }
          if (/\+?91\d{10}/.test(row.fullText)) {
            score -= 0.5;
          }

          if (score > maxAmountScore && score > 0) {
            maxAmountScore = score;
            bestAmount = parsedAmt;
          }
        }
      }
    }

    if (bestAmount) {
      amount = bestAmount;
      confidenceAmount = maxAmountScore > 0.8 ? 0.95 : 0.7;
    }

    // 5. Extract Date based on Context
    let bestDate: string | null = null;
    let bestTime: string | null = null;
    
    // Check near success anchor first
    if (anchorSuccess) {
      const parsedDate = ParserUtils.parseTransactionDate(anchorSuccess.fullText);
      if (parsedDate) {
        bestDate = parsedDate;
        bestTime = ParserUtils.parseTransactionTime(anchorSuccess.fullText);
        confidenceDate = 0.95;
      }
    }

    // Fallback global date search
    if (!bestDate) {
      for (const row of rows) {
        const parsedDate = ParserUtils.parseTransactionDate(row.fullText);
        if (parsedDate) {
          // Negative check: ignore due dates or statement periods
          if (row.fullText.toLowerCase().includes("due date") || row.fullText.toLowerCase().includes("statement")) {
            continue;
          }
          bestDate = parsedDate;
          bestTime = ParserUtils.parseTransactionTime(row.fullText);
          confidenceDate = 0.6;
          break;
        }
      }
    }

    date = bestDate;
    time = bestTime;

    // 6. Extract Reference ID
    const refRow = OcrLayoutEngine.findRow(rows, /utr|txn id|transaction id/i);
    if (refRow) {
      const parts = refRow.fullText.split(/utr|txn id|transaction id/i);
      if (parts.length > 1 && parts[1].replace(/[^\d]/g, '').length >= 12) {
        referenceId = parts[1].replace(/[^\d]/g, '');
      } else {
        const nextRow = OcrLayoutEngine.getRowBelow(rows, refRow.index, 1);
        if (nextRow && nextRow.fullText.replace(/[^\d]/g, '').length >= 12) {
          referenceId = nextRow.fullText.replace(/[^\d]/g, '');
        }
      }
    }

    let status: ImportCandidateStatus = "ready";
    const isAmountMissing = !amount;
    const isDateMissing = !date;
    const isNameMissing = !name;
    const isTypeMissing = type === "unknown";

    if (isAmountMissing || isDateMissing || isNameMissing || isTypeMissing) {
      status = "needs-review";
    }

    // Even if totally broken, we return a candidate so the user can see what failed.
    return {
      id: uuidv4(),
      name: name || "Unknown",
      amount: amount || 0,
      type,
      date: date || "",
      time: time || undefined,
      category: "Other",
      source: this.id,
      referenceId,
      status,
      fieldStatus: {
        amount: { isMissing: isAmountMissing, needsReview: isAmountMissing, confidence: confidenceAmount },
        date: { isMissing: isDateMissing, needsReview: isDateMissing, confidence: confidenceDate },
        name: { isMissing: isNameMissing, needsReview: isNameMissing, confidence: confidenceName },
        type: { isMissing: isTypeMissing, needsReview: isTypeMissing, confidence: confidenceType }
      }
    };
  }
}
