import { UPIQRData } from "../types/upi";

export interface ParseUPIResult {
  success: boolean;
  data?: UPIQRData;
  error?: string;
}

// Regex to validate standard UPI Virtual Payment Address (VPA / UPI ID)
// Format: username@bankhandle (e.g. merchant@okaxis, 9876543210@paytm, user@ibl)
const UPI_VPA_REGEX = /^[a-zA-Z0-9.\-_]{2,256}@[a-zA-Z]{2,64}$/;

/**
 * Sanitizes input string to prevent injection / malformed characters.
 */
function sanitizeInput(val: string): string {
  if (!val) return "";
  return val.replace(/[<>'"\\]/g, "").trim();
}

/**
 * Parses and validates standard UPI payment URIs.
 * Supports static and dynamic QR codes.
 * Treats all scanned QR content as untrusted input.
 */
export function parseUPIUri(rawInput: string): ParseUPIResult {
  if (!rawInput || typeof rawInput !== "string") {
    return { success: false, error: "Empty or invalid QR code input." };
  }

  const trimmed = rawInput.trim();

  // Validate scheme: must start with upi://pay? (case-insensitive)
  if (!/^upi:\/\/pay(\/|\?)?/i.test(trimmed)) {
    return {
      success: false,
      error: "This QR code is not a valid UPI payment QR code (missing 'upi://pay' scheme).",
    };
  }

  // Extract query string
  const queryIndex = trimmed.indexOf("?");
  if (queryIndex === -1 || queryIndex === trimmed.length - 1) {
    return { success: false, error: "Malformed UPI QR: missing payment parameters." };
  }

  const queryString = trimmed.substring(queryIndex + 1);
  const rawParams = new URLSearchParams(queryString);

  // Helper for case-insensitive query parameter retrieval
  const getParam = (key: string): string | null => {
    const direct = rawParams.get(key);
    if (direct !== null) return direct;
    const lowerKey = key.toLowerCase();
    for (const [k, v] of rawParams.entries()) {
      if (k.toLowerCase() === lowerKey) return v;
    }
    return null;
  };

  // 1. Payee UPI ID (pa) - Mandatory
  const rawPa = getParam("pa");
  if (!rawPa) {
    return { success: false, error: "Malformed UPI QR: missing payee UPI ID ('pa')." };
  }

  const pa = sanitizeInput(decodeURIComponent(rawPa));
  if (!UPI_VPA_REGEX.test(pa)) {
    return {
      success: false,
      error: `Invalid UPI ID format: '${pa}'. Valid format is username@bank.`,
    };
  }

  // 2. Payee Name (pn)
  const rawPn = getParam("pn");
  const pn = rawPn ? sanitizeInput(decodeURIComponent(rawPn)) : undefined;

  // 3. Merchant Category Code (mc)
  const rawMc = getParam("mc");
  const mc = rawMc ? sanitizeInput(decodeURIComponent(rawMc)) : undefined;

  // 4. Transaction Reference (tr)
  const rawTr = getParam("tr");
  const tr = rawTr ? sanitizeInput(decodeURIComponent(rawTr)) : undefined;

  // 5. Transaction Note (tn)
  const rawTn = getParam("tn");
  const tn = rawTn ? sanitizeInput(decodeURIComponent(rawTn)) : undefined;

  // 6. Currency (cu) - defaults to INR
  const rawCu = getParam("cu");
  const cu = rawCu ? sanitizeInput(decodeURIComponent(rawCu)).toUpperCase() : "INR";

  // 7. Transaction URL
  const rawUrl = getParam("url");
  let url: string | undefined = undefined;
  if (rawUrl) {
    const decodedUrl = decodeURIComponent(rawUrl).trim();
    if (/^https?:\/\//i.test(decodedUrl)) {
      url = decodedUrl;
    }
  }

  // 8. Amount (am) - Distinguishes Static vs Dynamic QR
  const rawAm = getParam("am");
  let am: number | undefined = undefined;
  let isDynamic = false;

  if (rawAm !== null && rawAm.trim() !== "") {
    const parsedAm = parseFloat(rawAm);
    if (!isNaN(parsedAm) && parsedAm > 0) {
      // Dynamic QR with fixed/preset amount
      am = Math.round(parsedAm * 100) / 100; // 2 decimal places precision
      isDynamic = true;
    } else if (!isNaN(parsedAm) && parsedAm <= 0) {
      return { success: false, error: "Invalid payment amount in QR (must be greater than 0)." };
    }
  }

  const mode = getParam("mode") || undefined;
  const orgid = getParam("orgid") || undefined;
  const sign = getParam("sign") || undefined;

  const data: UPIQRData = {
    pa,
    pn: pn || undefined,
    mc: mc || undefined,
    tr: tr || undefined,
    tn: tn || undefined,
    am,
    cu,
    url,
    mode: mode ? sanitizeInput(mode) : undefined,
    orgid: orgid ? sanitizeInput(orgid) : undefined,
    sign: sign ? sanitizeInput(sign) : undefined,
    isDynamic,
    rawUri: trimmed,
  };

  return { success: true, data };
}

/**
 * Builds a standard canonical UPI payment URI.
 */
export function buildUPIUri(params: {
  pa: string;
  pn?: string;
  am: number;
  cu?: string;
  tr?: string;
  tn?: string;
  mc?: string;
}): string {
  const query = new URLSearchParams();
  query.set("pa", params.pa);

  if (params.pn) {
    query.set("pn", params.pn);
  }

  if (params.mc) {
    query.set("mc", params.mc);
  }

  if (params.tr) {
    query.set("tr", params.tr);
  }

  if (params.tn) {
    query.set("tn", params.tn);
  }

  query.set("am", params.am.toFixed(2));
  query.set("cu", params.cu || "INR");

  return `upi://pay?${query.toString()}`;
}

/**
 * Generates a unique transaction reference ID for an attempt.
 */
export function generateTransactionReference(): string {
  const timestamp = Date.now().toString(36).toUpperCase();
  const random = Math.random().toString(36).substring(2, 6).toUpperCase();
  return `FL${timestamp}${random}`;
}
