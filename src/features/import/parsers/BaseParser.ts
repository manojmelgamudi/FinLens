import { ImportTransactionCandidate } from "../types";
import { OcrLine } from "../services/TransactionOcrService";

export interface ProviderParser {
  id: string;
  
  /**
   * Evaluates how likely this parser is capable of handling the text.
   * @param text Raw OCR text
   * @returns A score between 0 and 100.
   */
  detect(text: string): number;
  
  /**
   * Parses a single group of lines into a transaction candidate.
   * @param lines The lines for this transaction group
   * @param fullText The full text of the image for global context
   */
  parseGroup(lines: OcrLine[], fullText: string): ImportTransactionCandidate | null;
}
