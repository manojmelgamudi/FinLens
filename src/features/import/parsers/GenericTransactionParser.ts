import { ProviderParser } from "./BaseParser";
import { ImportTransactionCandidate, ImportCandidateStatus } from "../types";
import { OcrLine } from "../services/TransactionOcrService";
import { ParserUtils } from "../utils/parsers/ParserUtils";
import { v4 as uuidv4 } from "uuid";

export class GenericTransactionParser implements ProviderParser {
  id = "generic";
  
  detect(text: string): number {
    return 10; // Lowest score, fallback parser
  }

  parseGroup(lines: OcrLine[], fullText: string): ImportTransactionCandidate | null {
    if (lines.length === 0) return null;

    let amount: number | null = null;
    let date: string | null = null;
    let name: string | null = null;
    let type: "expense" | "income" | "unknown" = "unknown";

    const textLines = lines.map(l => l.text);
    const combinedText = textLines.join(" ");

    // 1. Find Amount
    for (const line of lines) {
      if (line.text.includes("₹") || line.text.includes("Rs") || line.text.includes("INR") || /\d+[\.,]\d{2}/.test(line.text)) {
        const parsed = ParserUtils.parseTransactionAmount(line.text);
        if (parsed) {
          amount = parsed;
          break;
        }
      }
    }

    // 2. Find Date
    for (const line of lines) {
      const parsedDate = ParserUtils.parseTransactionDate(line.text);
      if (parsedDate) {
        date = parsedDate;
        break;
      }
    }
    
    // Fallback: search global text for date if row doesn't have one
    if (!date) {
      const globalLines = fullText.split('\n');
      for (const line of globalLines) {
        const parsedDate = ParserUtils.parseTransactionDate(line);
        if (parsedDate) {
          date = parsedDate;
          break;
        }
      }
    }

    // 3. Find Direction
    type = ParserUtils.parseTransactionDirection(combinedText);

    // 4. Find Name (Simple heuristic: first non-numeric line that isn't a date or direction)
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
      type: type,
      date: date || "",
      category: "Other", // Suggestion engine would run here later
      source: this.id,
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
