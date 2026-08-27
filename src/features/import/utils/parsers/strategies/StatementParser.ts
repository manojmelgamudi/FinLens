import { ParsedTransactionData } from "../ProviderDetector";
import { BaseParser } from "./BaseParser";
import { FieldExtractors } from "../FieldExtractors";
import { TransactionType } from "@/src/features/core/types/types";

export class StatementParser extends BaseParser {
  id = "statement";
  name = "Statement (Multi-Transaction)";

  detect(text: string): number {
    // A statement usually has multiple dates and multiple amounts
    const lines = text.split('\n');
    let datesFound = 0;
    let amountsFound = 0;

    for (const line of lines) {
      if (FieldExtractors.extractDate(line)) datesFound++;
      if (FieldExtractors.extractAmount(line)) amountsFound++;
    }

    // High confidence if there are 2+ dates AND 2+ amounts.
    if (datesFound >= 2 && amountsFound >= 2) {
      return 60; // Higher than generic receipts, but lower than explicit UPI formats
    }
    return 0;
  }

  parse(text: string): ParsedTransactionData[] {
    const lines = text.split('\n').map(l => l.trim()).filter(l => l.length > 0);
    const transactions: ParsedTransactionData[] = [];
    
    // We will group lines into "blocks". 
    // A new block starts when we encounter a Date.
    let currentBlock: string[] = [];
    const blocks: string[][] = [];

    // First pass: extract a global date if present, sometimes statements have a header date
    // But we rely on row-level dates primarily.

    for (const line of lines) {
      const hasDate = FieldExtractors.extractDate(line) !== null;
      if (hasDate) {
        // Start a new block
        if (currentBlock.length > 0) {
          blocks.push([...currentBlock]);
        }
        currentBlock = [line];
      } else {
        currentBlock.push(line);
      }
    }
    if (currentBlock.length > 0) {
      blocks.push([...currentBlock]);
    }

    // Now process each block as a potential transaction
    for (const block of blocks) {
      const blockText = block.join(' ');
      const amount = FieldExtractors.extractAmount(blockText);
      const date = FieldExtractors.extractDate(blockText);
      
      // If a block doesn't have an amount or date, it's probably not a transaction row
      if (!amount || !date) continue;

      const type = this.extractType(blockText);
      
      // Heuristic for Merchant: Find the first line in the block that is not a date and not an amount
      let merchant: string | null = null;
      for (const line of block) {
        const isOnlyDate = FieldExtractors.extractDate(line) !== null && line.length < 15;
        const isOnlyAmount = /^[₹$£€¥?E\s]*[\d,]+(?:\.\d{1,2})?$/.test(line);
        if (!isOnlyDate && !isOnlyAmount && line.length > 2) {
          merchant = line;
          break;
        }
      }

      // If no suitable merchant found, fallback to generic
      if (!merchant) {
        merchant = "Transaction";
      }

      // Clean up merchant name (remove common noise)
      merchant = merchant.replace(/^(to|from|by|dr|cr|upi|neft|imps|rtgs)[\s:]+/i, '').trim();

      const tx: ParsedTransactionData = {
        merchant,
        amount,
        date,
        time: FieldExtractors.extractTime(blockText),
        type,
        upiId: FieldExtractors.extractUpiId(blockText),
        referenceNumber: FieldExtractors.extractReferenceNumber(blockText),
        confidenceScore: 0
      };

      tx.confidenceScore = this.calculateConfidence(tx);
      
      // Additional penalty for statement extraction to encourage manual review
      tx.confidenceScore = Math.max(0, tx.confidenceScore - 10); 

      transactions.push(tx);
    }

    return transactions;
  }
}
