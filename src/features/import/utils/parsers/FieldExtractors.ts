export class FieldExtractors {
  /**
   * Extracts a monetary amount from a string.
   * Handles formats: ₹500, Rs 500, 1,250.00, INR 500, etc.
   * Tolerates common OCR errors like O for 0.
   */
  static extractAmount(text: string): number | null {
    let normalized = text.replace(/O/g, '0').replace(/o/g, '0').replace(/l/g, '1').replace(/I/g, '1');
    
    // 1. Explicit currency symbol or contextual keywords like "Paid" / "Amount"
    // Also include common OCR errors for the ₹ symbol like ? or E or F next to a number
    const explicitPatterns = [
      /(?:₹|rs\.?|inr|pay|paid|amount|sent)\s*[:\-]?\s*([\d,]+(?:\.\d{1,2})?)/i,
      /[₹$£€¥?E]\s*([\d,]+(?:\.\d{1,2})?)/i 
    ];
    
    for (const p of explicitPatterns) {
      const match = normalized.match(p);
      if (match && match[1]) {
        const parsed = parseFloat(match[1].replace(/,/g, ''));
        if (!isNaN(parsed) && parsed > 0) return parsed;
      }
    }
    
    // 2. Look for numbers explicitly formatted like prices (e.g., 1,500.00 or 50.00)
    // We require a decimal with exactly 2 digits, or an Indian comma formatting to distinguish from years (2026) or times
    const priceLikeMatch = normalized.match(/\b(\d{1,2},\d{2,3}(?:,\d{3})*(?:\.\d{1,2})?|\d{1,6}\.\d{2})\b/);
    if (priceLikeMatch && priceLikeMatch[1]) {
       const parsed = parseFloat(priceLikeMatch[1].replace(/,/g, ''));
       if (!isNaN(parsed) && parsed > 0) return parsed;
    }
    
    return null;
  }

  static extractDate(text: string): string | null {
    // Standard DD/MM/YYYY or DD-MM-YYYY or DD.MM.YYYY with optional spaces
    const ddmmyyMatch = text.match(/\b(\d{1,2})\s*[\/\-\.]\s*(\d{1,2})\s*[\/\-\.]\s*(\d{2,4})\b/);
    if (ddmmyyMatch) {
      let [_, d, m, y] = ddmmyyMatch;
      if (y.length === 2) y = "20" + y; // Assume 2000s
      if (y.length === 3) y = "20" + y.substring(1); // Fix weird OCR year like "026"
      
      // Ensure month is 1-12
      if (parseInt(m) <= 12 && parseInt(d) <= 31) {
        return `${y}-${m.padStart(2, '0')}-${d.padStart(2, '0')}`;
      }
    }

    // DD MMM YYYY (e.g. 19 Aug 2026, 19th August, 2026)
    const textualMatchUK = text.match(/\b(\d{1,2})(?:st|nd|rd|th)?\s*(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\s*,?\s*(\d{2,4})\b/i);
    if (textualMatchUK) {
      let [_, d, monStr, y] = textualMatchUK;
      if (y.length === 2) y = "20" + y;
      if (y.length === 3) y = "20" + y.substring(1);
      
      const months: Record<string, string> = {
        jan: '01', feb: '02', mar: '03', apr: '04', may: '05', jun: '06',
        jul: '07', aug: '08', sep: '09', oct: '10', nov: '11', dec: '12'
      };
      const m = months[monStr.toLowerCase().substring(0, 3)];
      if (m) {
        return `${y}-${m}-${d.padStart(2, '0')}`;
      }
    }

    // MMM DD YYYY (e.g. Aug 19 2026, August 19, 2026, Aug 19th 2026)
    const textualMatchUS = text.match(/\b(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\s*(\d{1,2})(?:st|nd|rd|th)?\s*,?\s*(\d{2,4})\b/i);
    if (textualMatchUS) {
      let [_, monStr, d, y] = textualMatchUS;
      if (y.length === 2) y = "20" + y;
      if (y.length === 3) y = "20" + y.substring(1);
      
      const months: Record<string, string> = {
        jan: '01', feb: '02', mar: '03', apr: '04', may: '05', jun: '06',
        jul: '07', aug: '08', sep: '09', oct: '10', nov: '11', dec: '12'
      };
      const m = months[monStr.toLowerCase().substring(0, 3)];
      if (m) {
        return `${y}-${m}-${d.padStart(2, '0')}`;
      }
    }

    // YYYY-MM-DD
    const isoMatch = text.match(/\b(\d{4})-(\d{2})-(\d{2})\b/);
    if (isoMatch) {
      return isoMatch[0];
    }

    return null;
  }

  /**
   * Extracts a time.
   * 12:42 PM, 18:42, etc.
   */
  static extractTime(text: string): string | null {
    const ampmMatch = text.match(/\b(\d{1,2}):(\d{2})\s*(AM|PM)\b/i);
    if (ampmMatch) {
      let h = parseInt(ampmMatch[1]);
      const m = ampmMatch[2];
      const ampm = ampmMatch[3].toUpperCase();
      
      if (ampm === "PM" && h < 12) h += 12;
      if (ampm === "AM" && h === 12) h = 0;
      
      return `${h.toString().padStart(2, '0')}:${m}`;
    }

    const milMatch = text.match(/\b([01]\d|2[0-3]):(\d{2})\b/);
    if (milMatch) {
      return milMatch[0];
    }

    return null;
  }

  /**
   * Extracts a standard UPI ID.
   */
  static extractUpiId(text: string): string | null {
    // Valid UPI format: [a-zA-Z0-9.\-_]{2,256}@[a-zA-Z]{2,64}
    const match = text.match(/\b([a-zA-Z0-9.\-_]{2,64}@[a-zA-Z]{2,64})\b/);
    if (match) {
      return match[1].toLowerCase();
    }
    return null;
  }

  /**
   * Extracts UTR / Transaction IDs based on preceding labels.
   */
  static extractReferenceNumber(text: string): string | null {
    const patterns = [
      /(?:UTR|UPI Ref|Reference No|Txn ID|Transaction ID|Ref No|RRN)[\s:.\-]*([0-9a-zA-Z]{8,24})\b/i,
      /\b(\d{12})\b/ // Many Indian UPI UTRs are exactly 12 digits
    ];

    for (const p of patterns) {
      const m = text.match(p);
      if (m && m[1]) return m[1];
    }
    
    return null;
  }
}
