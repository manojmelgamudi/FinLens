import { UPIPaymentAttempt, UPIPaymentStatus } from "../types/upi";

const STORAGE_KEY_PENDING = "finlens_pending_upi_payment";
const STORAGE_KEY_HISTORY = "finlens_upi_payment_history";

/**
 * Service for persisting UPI payment attempts and managing restart recovery.
 */
export class UPIStorageService {
  /**
   * Retrieves the currently active pending payment attempt (if any).
   */
  static getPendingPayment(): UPIPaymentAttempt | null {
    try {
      const raw = localStorage.getItem(STORAGE_KEY_PENDING);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      // Only return if it was initiated in the last 24 hours to prevent ancient stale popups
      if (parsed && parsed.status === "INITIATED" || parsed.status === "PENDING") {
        const ageHours = (Date.now() - (parsed.initiatedAt || 0)) / (1000 * 60 * 60);
        if (ageHours < 24) {
          return parsed;
        } else {
          this.clearPendingPayment();
          return null;
        }
      }
      return null;
    } catch (e) {
      console.warn("[UPIStorage] Failed reading pending payment:", e);
      return null;
    }
  }

  /**
   * Sets or updates the pending payment attempt.
   */
  static setPendingPayment(attempt: UPIPaymentAttempt): void {
    try {
      localStorage.setItem(STORAGE_KEY_PENDING, JSON.stringify(attempt));
      this.upsertHistory(attempt);
    } catch (e) {
      console.error("[UPIStorage] Failed saving pending payment:", e);
    }
  }

  /**
   * Clears the pending payment attempt (e.g. after confirmation or cancellation).
   */
  static clearPendingPayment(): void {
    try {
      localStorage.removeItem(STORAGE_KEY_PENDING);
    } catch (e) {}
  }

  /**
   * Updates status of an existing attempt in storage and history.
   */
  static updateAttemptStatus(
    id: string,
    status: UPIPaymentStatus,
    updates?: { transactionId?: string; isVerified?: boolean; verificationSource?: string }
  ): UPIPaymentAttempt | null {
    try {
      const current = this.getPendingPayment();
      let updatedAttempt: UPIPaymentAttempt | null = null;

      if (current && current.id === id) {
        updatedAttempt = {
          ...current,
          status,
          updatedAt: Date.now(),
          ...updates,
        };
        if (status === "USER_CONFIRMED" || status === "COMPLETED" || status === "FAILED" || status === "CANCELLED") {
          this.clearPendingPayment();
        } else {
          this.setPendingPayment(updatedAttempt);
        }
      }

      // Also update history list
      const history = this.getHistory();
      const index = history.findIndex((h) => h.id === id);
      if (index !== -1) {
        history[index] = {
          ...history[index],
          status,
          updatedAt: Date.now(),
          ...updates,
        };
        updatedAttempt = history[index];
        localStorage.setItem(STORAGE_KEY_HISTORY, JSON.stringify(history));
      } else if (updatedAttempt) {
        history.unshift(updatedAttempt);
        localStorage.setItem(STORAGE_KEY_HISTORY, JSON.stringify(history.slice(0, 50)));
      }

      return updatedAttempt;
    } catch (e) {
      console.error("[UPIStorage] Failed updating attempt status:", e);
      return null;
    }
  }

  /**
   * Upserts an attempt into recent payment history (keeps up to 50 items).
   */
  static upsertHistory(attempt: UPIPaymentAttempt): void {
    try {
      const history = this.getHistory();
      const existingIdx = history.findIndex((h) => h.id === attempt.id);
      if (existingIdx !== -1) {
        history[existingIdx] = attempt;
      } else {
        history.unshift(attempt);
      }
      localStorage.setItem(STORAGE_KEY_HISTORY, JSON.stringify(history.slice(0, 50)));
    } catch (e) {}
  }

  /**
   * Retrieves all UPI payment history items.
   */
  static getHistory(): UPIPaymentAttempt[] {
    try {
      const raw = localStorage.getItem(STORAGE_KEY_HISTORY);
      if (!raw) return [];
      return JSON.parse(raw);
    } catch (e) {
      return [];
    }
  }
}

