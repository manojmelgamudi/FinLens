import { BaseParser } from "./BaseParser";

export class PhonePeParser extends BaseParser {
  id = "phonepe";
  name = "PhonePe";

  detect(text: string): number {
    let score = 0;
    const lower = text.toLowerCase();
    if (lower.includes("phonepe")) score += 50;
    if (lower.includes("txn id") || lower.includes("utr")) score += 20;
    if (lower.includes("payment successful") || lower.includes("payment to")) score += 20;
    return score;
  }
}

export class GooglePayParser extends BaseParser {
  id = "gpay";
  name = "Google Pay";

  detect(text: string): number {
    let score = 0;
    const lower = text.toLowerCase();
    if (lower.includes("gpay") || lower.includes("google pay")) score += 50;
    if (lower.includes("upi transaction id")) score += 20;
    if (lower.includes("paid to") || lower.includes("received from")) score += 20;
    return score;
  }
}

export class PaytmParser extends BaseParser {
  id = "paytm";
  name = "Paytm";

  detect(text: string): number {
    let score = 0;
    const lower = text.toLowerCase();
    if (lower.includes("paytm")) score += 50;
    if (lower.includes("upi ref no")) score += 20;
    return score;
  }
}

export class GenericUpiParser extends BaseParser {
  id = "generic_upi";
  name = "Generic UPI";

  detect(text: string): number {
    let score = 0;
    const lower = text.toLowerCase();
    if (lower.includes("upi")) score += 30;
    if (lower.includes("utr") || lower.includes("ref no") || lower.includes("txn id")) score += 30;
    if (lower.includes("paid") || lower.includes("received")) score += 10;
    return Math.min(score, 70); // Never scores higher than a specific provider
  }
}

export class GenericReceiptParser extends BaseParser {
  id = "generic_receipt";
  name = "Generic Receipt";

  detect(text: string): number {
    return 10; // Lowest priority fallback
  }
}
