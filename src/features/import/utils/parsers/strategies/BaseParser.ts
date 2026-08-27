import { ParsedTransactionData, ProviderParser } from "../ProviderDetector";
import { FieldExtractors } from "../FieldExtractors";
import { TransactionType } from "@/src/features/core/types/types";

export abstract class BaseParser implements ProviderParser {
  abstract id: string;
  abstract name: string;
  abstract detect(text: string): number;

  protected extractMerchant(text: string, providerIndicators: RegExp[]): string | null {
    // 1. Try explicit labels
    const labels = [
      /Paid to\s+([A-Za-z0-9\s.,-]+?)(?:\s*(?:₹|Rs|INR|\n|$))/i,
      /Received from\s+([A-Za-z0-9\s.,-]+?)(?:\s*(?:₹|Rs|INR|\n|$))/i,
      /Beneficiary:?\s*([A-Za-z0-9\s.,-]+)/i,
      /To:?\s*([A-Za-z0-9\s.,-]+)/i,
      /Paying\s+([A-Za-z0-9\s.,-]+)/i
    ];

    for (const label of labels) {
      const match = text.match(label);
      if (match && match[1]) {
        const cleaned = match[1].trim();
        if (cleaned.length > 2 && !cleaned.toLowerCase().includes("bank")) return cleaned;
      }
    }

    // 2. Try falling back to the first non-numeric, non-provider line that looks like a name
    const lines = text.split('\n').map(l => l.trim()).filter(l => l.length > 0);
    
    for (const line of lines) {
      const isProvider = providerIndicators.some(r => r.test(line));
      const isStatus = /successful|failed|pending|paid|received|money|transfer/i.test(line);
      const isDate = FieldExtractors.extractDate(line) !== null;
      const isNumber = /^[0-9₹.,\s]+$/.test(line);
      const isUpi = line.includes('@');
      
      if (!isProvider && !isStatus && !isDate && !isNumber && !isUpi && line.length > 3) {
        return line;
      }
    }

    return null;
  }

  protected extractType(text: string): TransactionType {
    const lower = text.toLowerCase();
    
    if (lower.includes("received") || lower.includes("credited") || lower.includes("money received")) {
      return "income";
    }
    
    if (lower.includes("paid") || lower.includes("debited") || lower.includes("sent") || lower.includes("payment successful")) {
      return "expense";
    }

    return "expense"; // Default assumption
  }

  protected calculateConfidence(data: Partial<ParsedTransactionData>): number {
    let score = 0;
    if (data.amount) score += 40;
    if (data.date) score += 20;
    if (data.merchant) score += 20;
    if (data.referenceNumber) score += 20;
    return score;
  }

  parse(text: string): ParsedTransactionData[] {
    const amount = FieldExtractors.extractAmount(text);
    const date = FieldExtractors.extractDate(text);
    const time = FieldExtractors.extractTime(text);
    const upiId = FieldExtractors.extractUpiId(text);
    const referenceNumber = FieldExtractors.extractReferenceNumber(text);
    const type = this.extractType(text);
    const merchant = this.extractMerchant(text, [new RegExp(this.name, 'i')]);

    const data: ParsedTransactionData = {
      merchant,
      amount,
      date,
      time,
      type,
      upiId,
      referenceNumber,
      confidenceScore: 0
    };

    data.confidenceScore = this.calculateConfidence(data);
    return [data];
  }
}
