export class ParserUtils {
  static parseTransactionAmount(text: string): number | null {
    if (!text) return null;
    
    // Only apply contextual correction to strings that look like they MIGHT be monetary.
    // e.g., have some digits, and possibly common OCR corruptions like O or l or S
    const isLikelyMoney = /\d/.test(text) && (text.includes('.') || text.includes(',') || text.includes('₹') || text.includes('$'));
    
    let cleaned = text;
    if (isLikelyMoney) {
      cleaned = cleaned
        .replace(/O/gi, '0')
        .replace(/l/g, '1')
        .replace(/I/g, '1')
        .replace(/S/g, '5');
    }

    cleaned = cleaned.replace(/[^\d.,]/g, '');

    // Handle European formats where comma is decimal if needed, but in India typically it's 1,250.00
    // Remove commas
    cleaned = cleaned.replace(/,/g, '');
    
    const amount = parseFloat(cleaned);
    if (!isNaN(amount) && amount > 0) {
      return amount;
    }
    return null;
  }

  static parseTransactionDate(text: string): string | null {
    if (!text) return null;

    // Handle specific formats like "25 Aug 2026", "25 August", "25/08/2026", "2026-08-25"
    // Also strip out extraneous time strings like "at 09:27" to help the Date parser
    const cleaned = text.replace(/at\s+\d{1,2}:\d{2}/i, '').trim();
    
    const parsedDate = new Date(cleaned);
    if (!isNaN(parsedDate.getTime())) {
      const today = new Date();
      // Reset times to compare dates purely
      today.setHours(0, 0, 0, 0);
      parsedDate.setHours(0, 0, 0, 0);
      
      if (parsedDate > today) {
        // NO FUTURE DATES
        return null;
      }
      return parsedDate.toISOString().split('T')[0];
    }
    return null;
  }

  static parseTransactionTime(text: string): string | null {
    if (!text) return null;
    const timeRegex = /(\d{1,2}):(\d{2})(?:\s*(AM|PM))?/i;
    const match = text.match(timeRegex);
    if (match) {
      return match[0];
    }
    return null;
  }

  static parseTransactionDirection(text: string): "expense" | "income" | "unknown" {
    const lower = text.toLowerCase();
    if (lower.includes("paid") || lower.includes("sent") || lower.includes("debited") || lower.includes("payment made")) {
      return "expense";
    }
    if (lower.includes("received") || lower.includes("credited")) {
      return "income";
    }
    return "unknown";
  }

  static parseTransactionName(text: string): string | null {
    return this.cleanPersonName(text);
  }

  static cleanPersonName(text: string): string | null {
    if (!text) return null;
    let cleaned = text
      .replace(/Paid to/i, '')
      .replace(/Payment to/i, '')
      .replace(/Received from/i, '')
      .replace(/Transfer to/i, '')
      .replace(/Credited to/i, '')
      .replace(/Banking name\s*:/i, '');

    // Strip out currency, symbols, phone numbers, transaction IDs
    // Remove anything that looks like a phone number (+91...)
    cleaned = cleaned.replace(/\+?91\d{10}/g, '');
    
    // Remove anything that looks like an amount (numbers with commas)
    cleaned = cleaned.replace(/\d{1,3}(,\d{3})*(\.\d{2})?/g, '');
    
    // Remove stray OCR characters and brackets
    cleaned = cleaned.replace(/[()[\]{}&%$@!~*/\\;:"<>=]/g, '');

    // Remove UTR/Txn IDs (long strings of alphanumeric)
    cleaned = cleaned.replace(/\b[T\d]{12,24}\b/gi, ''); // e.g. T260...

    cleaned = cleaned.trim();
    if (cleaned.length < 2) return null;
    return cleaned;
  }
}
