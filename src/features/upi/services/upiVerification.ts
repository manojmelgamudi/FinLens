import { UPIPaymentAttempt, UPIPaymentStatus } from "../types/upi";

export interface VerificationResult {
  verified: boolean;
  status: UPIPaymentStatus;
  source: string;
  message: string;
  bankReference?: string;
  checkedAt: number;
}

/**
 * Modular interface for external PSP / Bank payment verification providers.
 *
 * NOTE ON PAYMENT VERIFICATION ARCHITECTURE (Part 15):
 * In the Indian UPI ecosystem (NPCI), peer-to-peer / merchant QR payments executed
 * via client-side deep links (upi://pay) cannot be directly verified by a third-party
 * client app without a direct merchant-PSP integration (e.g., Setu, Razorpay Smart Collect,
 * Cashfree, Decentro, or bank nodal APIs with Webhook notification).
 *
 * Requirements for real-time Automated Bank Verification:
 * 1. Business Merchant Onboarding (GSTIN, PAN, Bank settlement account).
 * 2. Dedicated Virtual Account / Dynamic QR generated via PSP API.
 * 3. Secure backend webhook service to receive real-time NPCI settlement callbacks.
 * 4. OAuth 2.0 / API keys stored strictly on the backend server (never frontend).
 *
 * For offline PWA & general QR scans, FinLens explicitly distinguishes:
 * - USER_CONFIRMED: The user self-reports having authorized and completed the payment in their UPI app.
 * - COMPLETED: The transaction is independently confirmed by a verified banking or payment gateway webhook.
 */
export interface IUPIVerificationProvider {
  name: string;
  isConfigured(): boolean;
  verifyPayment(attempt: UPIPaymentAttempt): Promise<VerificationResult>;
}

/**
 * Default offline / client provider that transparently informs the user
 * when independent verification requires merchant integration.
 */
class StandardClientVerificationProvider implements IUPIVerificationProvider {
  name = "Client Verification Gateway";

  isConfigured(): boolean {
    // Client-side fallback mode
    return false;
  }

  async verifyPayment(attempt: UPIPaymentAttempt): Promise<VerificationResult> {
    // Simulate real check or declare unverified
    return {
      verified: false,
      status: attempt.status,
      source: "Manual User Confirmation",
      message:
        "Independent bank verification is unavailable for generic peer-to-peer QR codes without a connected merchant PSP gateway. Transaction marked as User Confirmed (Unverified).",
      checkedAt: Date.now(),
    };
  }
}

export class UPIVerificationService {
  private static provider: IUPIVerificationProvider = new StandardClientVerificationProvider();

  /**
   * Allows plugging in an authorized PSP verification provider.
   */
  static registerProvider(provider: IUPIVerificationProvider): void {
    this.provider = provider;
  }

  /**
   * Checks the status of a payment attempt.
   */
  static async checkStatus(attempt: UPIPaymentAttempt): Promise<VerificationResult> {
    try {
      return await this.provider.verifyPayment(attempt);
    } catch (e: any) {
      return {
        verified: false,
        status: attempt.status,
        source: this.provider.name,
        message: e?.message || "Failed to check payment status with verification provider.",
        checkedAt: Date.now(),
      };
    }
  }

  /**
   * Helper to check if independent banking verification is active.
   */
  static isIndependentVerificationAvailable(): boolean {
    return this.provider.isConfigured();
  }
}

