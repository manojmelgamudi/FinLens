export interface SharedPaymentInput {
  text?: string;
  urls?: string[];
}
export interface ParsedPaymentData {
  merchant?: string;
  amount?: number;
  currency?: string;
  transactionDate?: string;
  transactionTime?: string;
  referenceId?: string; // UPI Ref, UTR, etc.
  status?: "success" | "pending" | "failed";
  paymentMethod?: string;
  isRefund?: boolean;
}

export class SharePaymentParser {
  static parse(input: SharedPaymentInput): ParsedPaymentData {
    const data: ParsedPaymentData = {
      currency: "INR",
      paymentMethod: "UPI",
    };

    if (input.urls && input.urls.length > 0) {
      // Phase 1: Try UPI URI
      for (const url of input.urls) {
        if (url.toLowerCase().startsWith('upi://')) {
          const parsed = this.parseUpiUrl(url);
          if (parsed.amount) data.amount = parsed.amount;
          if (parsed.merchant) data.merchant = parsed.merchant;
        }
      }
    }

    if (input.text) {
      // Phase 2: Deterministic Regex
      const textParsed = this.parseText(input.text);
      if (!data.amount && textParsed.amount) data.amount = textParsed.amount;
      if (!data.merchant && textParsed.merchant) data.merchant = textParsed.merchant;
      if (!data.referenceId && textParsed.referenceId) data.referenceId = textParsed.referenceId;
      if (!data.status && textParsed.status) data.status = textParsed.status;
      if (!data.transactionDate && textParsed.transactionDate) data.transactionDate = textParsed.transactionDate;
      if (textParsed.isRefund) data.isRefund = true;
    }

    return data;
  }

  private static parseUpiUrl(urlStr: string): Partial<ParsedPaymentData> {
    const result: Partial<ParsedPaymentData> = {};
    try {
      const url = new URL(urlStr);
      const am = url.searchParams.get('am');
      const pn = url.searchParams.get('pn');
      
      if (am) {
        const amount = parseFloat(am);
        if (!isNaN(amount)) result.amount = amount;
      }
      if (pn) {
        result.merchant = decodeURIComponent(pn);
      }
    } catch (e) {
      console.warn("Failed to parse UPI URL", e);
    }
    return result;
  }

  private static parseText(text: string): Partial<ParsedPaymentData> {
    const result: Partial<ParsedPaymentData> = {
      status: "success" // default assume success unless proven otherwise
    };

    const cleanText = text.replace(/\n/g, ' ').replace(/\s+/g, ' ');

    // 1. Status extraction
    if (/failed|payment failed/i.test(cleanText)) {
      result.status = "failed";
    } else if (/pending|processing/i.test(cleanText)) {
      result.status = "pending";
    }
    
    if (/refund|refunded|reversed|reversal/i.test(cleanText)) {
      result.isRefund = true;
    }

    // 2. Amount extraction (careful not to grab reference ids)
    // Common formats: ₹850, Rs. 850, INR 850, Paid ₹ 850
    const amountRegex = /(?:₹|rs\.?|inr)\s*([\d,]+\.?\d*)/i;
    const amountMatch = cleanText.match(amountRegex);
    if (amountMatch) {
      const val = parseFloat(amountMatch[1].replace(/,/g, ''));
      if (!isNaN(val)) result.amount = val;
    }

    // 3. Reference ID extraction (UPI Ref, UTR, Txn ID)
    const refRegex = /(?:upi ref|utr|txn id|transaction id|ref no|reference number)[\s:-]*(\d{10,12})/i;
    const refMatch = cleanText.match(refRegex);
    if (refMatch) {
      result.referenceId = refMatch[1];
    }

    // 4. Merchant extraction (Paid to <Name>, Sent to <Name>)
    const merchantRegex = /(?:paid to|sent to|merchant|receiver|to)[\s:]*([A-Za-z\s]+?)(?:₹|rs\.?|inr|upi|on|txn|date|$)/i;
    const merchantMatch = cleanText.match(merchantRegex);
    if (merchantMatch && merchantMatch[1].trim().length > 0) {
      result.merchant = merchantMatch[1].trim();
    }

    // 5. Date extraction (01 Oct 2026, 2026-10-01)
    // Very basic regex to catch DD MMM YYYY. Let the AI handle complex dates if this fails.
    const dateRegex = /(\d{1,2}\s*[a-z]{3}\s*\d{4})/i;
    const dateMatch = cleanText.match(dateRegex);
    if (dateMatch) {
      // Store raw, we can format it later or let AI normalize
      result.transactionDate = dateMatch[1];
    }

    return result;
  }
}
