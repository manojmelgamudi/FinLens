export type UPIPaymentStatus =
  | "INITIATED"
  | "PENDING"
  | "USER_CONFIRMED"
  | "COMPLETED"
  | "FAILED"
  | "CANCELLED"
  | "UNKNOWN";

export interface UPIQRData {
  pa: string; // Payee UPI ID / VPA (mandatory)
  pn?: string; // Payee Name
  mc?: string; // Merchant Category Code
  tr?: string; // Transaction reference
  tn?: string; // Transaction note
  am?: number; // Amount (if specified in dynamic QR)
  cu: string; // Currency (default "INR")
  url?: string; // Transaction URL
  mode?: string;
  orgid?: string;
  sign?: string;
  isDynamic: boolean; // true if amount was encoded in QR
  rawUri: string;
}

export interface UPIPaymentAttempt {
  id: string; // Unique internal ID
  paymentRef: string; // Unique transaction reference (tr)
  qrData: UPIQRData;
  amount: number;
  note: string;
  category: string;
  accountId?: string;
  status: UPIPaymentStatus;
  appChosen: string; // e.g. "Google Pay", "PhonePe", "Paytm", "BHIM", "Generic UPI"
  initiatedAt: number;
  updatedAt: number;
  isVerified: boolean; // true ONLY if independently verified by PSP/bank
  verificationSource?: string;
  transactionId?: string; // ID of created expense in db.transactions
}

export interface UPIAppOption {
  id: "generic" | "gpay" | "phonepe" | "paytm" | "bhim";
  name: string;
  packageName?: string;
  color: string;
  isGeneric?: boolean;
}

