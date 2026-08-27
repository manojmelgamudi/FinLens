import { ProviderParser } from "./BaseParser";
import { ImportTransactionCandidate, ImportCandidateStatus } from "../types";
import { OcrLine } from "../services/TransactionOcrService";
import { ParserUtils } from "../utils/parsers/ParserUtils";
import { v4 as uuidv4 } from "uuid";

export class GenericUpiParser implements ProviderParser {
  id = "generic_upi";

  detect(text: string): number {
    const lower = text.toLowerCase();
    // Catch common UPI patterns
    if (lower.includes("upi") || lower.includes("utr") || lower.includes("txn id") || lower.includes("payment to") || lower.includes("paid to")) {
      return 50; // Higher than generic (10), lower than specific providers (60-90)
    }
    return 0;
  }

  parseGroup(lines: OcrLine[], fullText: string): ImportTransactionCandidate | null {
    if (lines.length === 0) return null;

    let amount: number | null = null;
    let date: string | null = null;
    let name: string | null = null;
    let type: "expense" | "income" | "unknown" = "unknown";
    let referenceId: string | undefined = undefined;

    const combinedText = lines.map(l => l.text).join(" ");
    
    // Direction logic
    if (combinedText.toLowerCase().includes("paid to") || combinedText.toLowerCase().includes("sent to") || combinedText.toLowerCase().includes("payment to")) {
      type = "expense";
    } else if (combinedText.toLowerCase().includes("received from")) {
      type = "income";
    } else {
      type = ParserUtils.parseTransactionDirection(combinedText);
    }

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i].text;
      const lower = line.toLowerCase();
      
      // Amount
      if (!amount && (line.includes("₹") || line.includes("$") || lower.includes("inr") || lower.includes("rs") || /\d+[\.,]\d{2}/.test(line))) {
        amount = ParserUtils.parseTransactionAmount(line);
      }

      // Date
      if (!date) {
        const parsedDate = ParserUtils.parseTransactionDate(line);
        if (parsedDate) date = parsedDate;
      }

      // Reference ID / UTR
      if (!referenceId && (lower.includes("utr") || lower.includes("txn id") || lower.includes("transaction id") || lower.includes("upi ref"))) {
        const parts = line.split(/utr|txn id|transaction id|upi ref/i);
        if (parts.length > 1 && parts[1].replace(/[^\d]/g, '').length >= 10) {
          referenceId = parts[1].replace(/[^\d]/g, '');
        } else if (i + 1 < lines.length && lines[i+1].text.replace(/[^\d]/g, '').length >= 10) {
          referenceId = lines[i+1].text.replace(/[^\d]/g, '');
        }
      }

      // Name (Usually right after "Paid to" or "Received from")
      if (!name) {
        if (lower.includes("paid to") || lower.includes("sent to") || lower.includes("payment to") || lower.includes("received from")) {
           const cleaned = line.replace(/paid to/i, '').replace(/sent to/i, '').replace(/payment to/i, '').replace(/received from/i, '').trim();
           if (cleaned.length > 2) {
             name = cleaned;
           } else if (i + 1 < lines.length) {
             name = lines[i+1].text.trim();
           }
        }
      }
    }

    if (!date) {
       // fallback global date search
       const globalLines = fullText.split('\n');
       for (const line of globalLines) {
         const parsedDate = ParserUtils.parseTransactionDate(line);
         if (parsedDate) {
           date = parsedDate;
           break;
         }
       }
    }
    
    // If we still don't have a name, let's just pick the first valid non-numeric string as a fallback
    if (!name) {
      for (const line of lines) {
        const t = line.text;
        if (!t.includes("₹") && !t.includes("Rs") && !ParserUtils.parseTransactionDate(t) && ParserUtils.parseTransactionDirection(t) === "unknown") {
          const parsedName = ParserUtils.parseTransactionName(t);
          if (parsedName && parsedName.length > 2) {
            name = parsedName;
            break;
          }
        }
      }
    }

    // Do not reject even if name and amount are missing. We want to return a partial candidate 
    // so the UI can show the debug info instead of failing silently.

    let status: ImportCandidateStatus = "ready";
    const isAmountMissing = !amount;
    const isDateMissing = !date;
    const isNameMissing = !name;
    const isTypeMissing = type === "unknown";

    if (isAmountMissing || isDateMissing || isNameMissing || isTypeMissing) {
      status = "needs-review";
    }

    return {
      id: uuidv4(),
      name: name || "Unknown",
      amount: amount || 0,
      type,
      date: date || "",
      category: "Other",
      source: this.id,
      referenceId,
      status,
      fieldStatus: {
        amount: { isMissing: isAmountMissing, needsReview: isAmountMissing },
        date: { isMissing: isDateMissing, needsReview: isDateMissing },
        name: { isMissing: isNameMissing, needsReview: isNameMissing },
        type: { isMissing: isTypeMissing, needsReview: isTypeMissing }
      }
    };
  }
}
