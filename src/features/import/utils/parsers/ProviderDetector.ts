import { TransactionType } from "@/src/features/core/types/types";

export interface ParsedTransactionData {
  merchant: string | null;
  amount: number | null;
  date: string | null;
  time: string | null;
  type: TransactionType | null;
  upiId: string | null;
  referenceNumber: string | null;
  confidenceScore: number;
}

export interface ProviderParser {
  id: string;
  name: string;
  
  /**
   * Evaluates how likely this parser is capable of handling the text.
   * @param text Raw OCR text
   * @returns A score between 0 and 100.
   */
  detect(text: string): number;
  
  /**
   * Parses the text according to the provider's known semantics.
   * @param text Raw OCR text
   * @returns An array of parsed data. Single transactions return length 1.
   */
  parse(text: string): ParsedTransactionData[];
}

export class ProviderDetector {
  private static parsers: ProviderParser[] = [];

  static register(parser: ProviderParser) {
    this.parsers.push(parser);
  }

  /**
   * Detects the best parser for the given text and runs it.
   */
  static parse(text: string): ParsedTransactionData[] {
    if (this.parsers.length === 0) return [];

    // Find the parser with the highest detection score
    let bestParser: ProviderParser | null = null;
    let maxScore = -1;

    for (const parser of this.parsers) {
      const score = parser.detect(text);
      if (score > maxScore) {
        maxScore = score;
        bestParser = parser;
      }
    }

    // If even the best parser is 0, we have a problem, but GenericReceiptParser should catch it.
    if (!bestParser || maxScore === 0) {
      // Fallback to the last registered generic parser if available
      bestParser = this.parsers.find(p => p.id === "statement") || this.parsers.find(p => p.id === "generic_receipt") || this.parsers[this.parsers.length - 1];
    }

    return bestParser.parse(text);
  }
}
