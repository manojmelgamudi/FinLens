import React, { useState, useEffect } from "react";
import { UPIPayButton } from "./UPIPayButton";
import { UPIScannerModal } from "./UPIScannerModal";
import { UPIPaymentReviewSheet } from "./UPIPaymentReviewSheet";
import { UPIAppSelectorModal } from "./UPIAppSelectorModal";
import { UPIReturnModal } from "./UPIReturnModal";
import { UPIPaymentHistorySheet } from "./UPIPaymentHistorySheet";
import { UPIPendingRecoveryBanner } from "./UPIPendingRecoveryBanner";
import { UPIQRData, UPIAppOption, UPIPaymentAttempt, UPIPaymentStatus } from "../types/upi";
import { buildUPIUri, generateTransactionReference } from "../utils/upiParser";
import { launchUPIApp } from "../utils/upiAppLauncher";
import { UPIStorageService } from "../services/upiStorage";
import { TransactionEngine } from "@/src/features/timeline/utils/transactions";
import { useToast } from "@/src/features/core/context/ToastContext";

interface UPIPayContainerProps {
  showRecoveryBanner?: boolean;
  showFloatingButton?: boolean;
  isScannerOpen?: boolean;
  onScannerClose?: () => void;
}

export function UPIPayContainer({
  showRecoveryBanner = true,
  showFloatingButton = false,
  isScannerOpen: controlledScannerOpen,
  onScannerClose,
}: UPIPayContainerProps) {
  const { toast } = useToast();

  const [internalScannerOpen, setInternalScannerOpen] = useState(false);
  const [scannedQR, setScannedQR] = useState<UPIQRData | null>(null);
  const [reviewData, setReviewData] = useState<{
    amount: number;
    category: string;
    note: string;
    accountId?: string;
  } | null>(null);

  const [activeAttempt, setActiveAttempt] = useState<UPIPaymentAttempt | null>(null);
  const [isHistoryOpen, setIsHistoryOpen] = useState(false);
  const [historyFromScanner, setHistoryFromScanner] = useState(false);
  const [pendingRecovery, setPendingRecovery] = useState<UPIPaymentAttempt | null>(null);

  // Sync external controlled open with internal state
  useEffect(() => {
    if (controlledScannerOpen) {
      setInternalScannerOpen(true);
    }
  }, [controlledScannerOpen]);

  // Support custom event "finlens:open-upi-scanner"
  useEffect(() => {
    const handleOpenEvent = () => {
      setInternalScannerOpen(true);
    };
    window.addEventListener("finlens:open-upi-scanner", handleOpenEvent);
    return () => {
      window.removeEventListener("finlens:open-upi-scanner", handleOpenEvent);
    };
  }, []);

  const closeScanner = () => {
    setInternalScannerOpen(false);
    onScannerClose?.();
  };

  // Track if any UPI modal or sheet is actively open
  const isUPIActive = internalScannerOpen || !!scannedQR || !!activeAttempt || isHistoryOpen;

  // Set data-upi-open attribute on document body to immediately hide the floating bottom navigation bar
  useEffect(() => {
    if (isUPIActive) {
      document.body.setAttribute("data-upi-open", "true");
    } else {
      document.body.removeAttribute("data-upi-open");
    }
    return () => {
      document.body.removeAttribute("data-upi-open");
    };
  }, [isUPIActive]);

  // Check for pending recovery on mount
  useEffect(() => {
    const pending = UPIStorageService.getPendingPayment();
    if (pending) {
      setPendingRecovery(pending);
    }
  }, []);

  // Listen to visibilitychange / window focus to show return modal when user switches back from UPI app
  useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        const pending = UPIStorageService.getPendingPayment();
        if (pending && pending.status === "INITIATED") {
          setActiveAttempt(pending);
        }
      }
    };

    const handleFocus = () => {
      const pending = UPIStorageService.getPendingPayment();
      if (pending && pending.status === "INITIATED") {
        setActiveAttempt(pending);
      }
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);
    window.addEventListener("focus", handleFocus);

    return () => {
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      window.removeEventListener("focus", handleFocus);
    };
  }, []);

  // 1. QR Scanned
  const handleQRDetected = (qr: UPIQRData) => {
    closeScanner();
    setScannedQR(qr);
  };

  // 2. Review Confirmed
  const handleReviewConfirmed = (data: {
    amount: number;
    category: string;
    note: string;
    accountId?: string;
  }) => {
    setReviewData(data);
  };

  // 3. App Selected -> Launch Payment
  const handleSelectApp = async (app: UPIAppOption) => {
    if (!scannedQR || !reviewData) return;

    const paymentRef = generateTransactionReference();
    const upiUri = buildUPIUri({
      pa: scannedQR.pa,
      pn: scannedQR.pn,
      mc: scannedQR.mc,
      tr: scannedQR.tr || paymentRef,
      tn: reviewData.note || scannedQR.tn,
      am: reviewData.amount,
      cu: scannedQR.cu || "INR",
    });

    const newAttempt: UPIPaymentAttempt = {
      id: `upi_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
      paymentRef: scannedQR.tr || paymentRef,
      qrData: scannedQR,
      amount: reviewData.amount,
      note: reviewData.note,
      category: reviewData.category,
      accountId: reviewData.accountId,
      status: "INITIATED",
      appChosen: app.name,
      initiatedAt: Date.now(),
      updatedAt: Date.now(),
      isVerified: false,
    };

    // Save pending state immediately before launching
    UPIStorageService.setPendingPayment(newAttempt);
    setPendingRecovery(newAttempt);

    // Close app selector and review
    setScannedQR(null);
    setReviewData(null);

    // Launch app deep link
    await launchUPIApp(app.id, upiUri);

    // Prepare active return attempt in case user returns immediately
    setTimeout(() => {
      setActiveAttempt(newAttempt);
    }, 1500);
  };

  // 4. Resolve Return Outcome
  const handleResolveOutcome = async (
    status: "USER_CONFIRMED" | "PENDING" | "FAILED" | "CANCELLED",
    isVerified: boolean = false
  ) => {
    const current = activeAttempt || pendingRecovery;
    if (!current) return;

    let transactionId: string | undefined = undefined;

    if (status === "USER_CONFIRMED") {
      try {
        // Prevent duplicate creation if transactionId already exists
        if (!current.transactionId) {
          const payeeName = current.qrData.pn || current.qrData.pa;
          const noteText = [
            current.note ? current.note : "",
            `[UPI Pay: ${current.qrData.pa}]`,
            `[Ref: ${current.paymentRef}]`,
            `(${current.appChosen})`,
          ]
            .filter(Boolean)
            .join(" ");

          transactionId = await TransactionEngine.add({
            amount: current.amount,
            type: "expense",
            category: current.category || "General",
            date: new Date().toISOString(),
            note: noteText,
            accountId: current.accountId,
            tags: ["UPI Pay", current.appChosen, "User Confirmed"],
          });

          toast(`Expense of ₹${current.amount.toFixed(2)} recorded (User Confirmed)`, "success");
        }
      } catch (err: any) {
        console.error("[UPIPay] Failed to add transaction:", err);
        toast(`Error saving expense: ${err?.message || "Failed"}`, "error");
      }
    } else if (status === "PENDING") {
      toast("Payment marked as pending. You can update it anytime.", "info");
    } else if (status === "FAILED") {
      toast("Payment marked as failed. No expense created.", "error");
    } else if (status === "CANCELLED") {
      toast("Payment cancelled.", "info");
    }

    // Update storage
    UPIStorageService.updateAttemptStatus(current.id, status, {
      transactionId,
      isVerified,
      verificationSource: isVerified ? "External Bank PSP" : "Manual User Confirmation",
    });

    setActiveAttempt(null);
    setPendingRecovery(null);
  };

  // Navigate back from Review Sheet to Scanner
  const handleReviewBack = () => {
    setScannedQR(null);
    setInternalScannerOpen(true);
  };

  // Navigate back from App Selector to Review Sheet
  const handleAppSelectorBack = () => {
    setReviewData(null);
  };

  // Open & Close History with back memory
  const handleOpenHistory = () => {
    closeScanner();
    setHistoryFromScanner(true);
    setIsHistoryOpen(true);
  };

  const handleCloseHistory = () => {
    setIsHistoryOpen(false);
    if (historyFromScanner) {
      setHistoryFromScanner(false);
      setInternalScannerOpen(true);
    }
  };

  return (
    <>
      {/* Pending Payment Recovery Banner (if browser was reopened with pending payment) */}
      {showRecoveryBanner && pendingRecovery && !activeAttempt && (
        <UPIPendingRecoveryBanner
          pendingAttempt={pendingRecovery}
          onOpenResolve={() => setActiveAttempt(pendingRecovery)}
          onDismiss={() => {
            UPIStorageService.clearPendingPayment();
            setPendingRecovery(null);
          }}
        />
      )}

      {/* Floating UPI Pay Pill Button - only when showFloatingButton is enabled and no UPI page is open */}
      {showFloatingButton && !isUPIActive && (
        <UPIPayButton onClick={() => setInternalScannerOpen(true)} />
      )}

      {/* Step 1: Scanner Modal */}
      <UPIScannerModal
        isOpen={internalScannerOpen}
        onClose={closeScanner}
        onQRDetected={handleQRDetected}
        onOpenHistory={handleOpenHistory}
      />

      {/* Step 2: Payment Review Sheet */}
      {scannedQR && !reviewData && (
        <UPIPaymentReviewSheet
          qrData={scannedQR}
          onBack={handleReviewBack}
          onCancel={() => {
            setScannedQR(null);
            setReviewData(null);
          }}
          onConfirm={handleReviewConfirmed}
        />
      )}

      {/* Step 3: UPI App Selector Modal */}
      {scannedQR && reviewData && (
        <UPIAppSelectorModal
          amount={reviewData.amount}
          qrData={scannedQR}
          onSelectApp={handleSelectApp}
          onBack={handleAppSelectorBack}
          onCancel={() => {
            setReviewData(null);
            setScannedQR(null);
          }}
        />
      )}

      {/* Step 4: Return Experience Modal */}
      {activeAttempt && (
        <UPIReturnModal
          attempt={activeAttempt}
          onResolve={handleResolveOutcome}
          onDismiss={() => setActiveAttempt(null)}
        />
      )}

      {/* Payment History Sheet */}
      {isHistoryOpen && (
        <UPIPaymentHistorySheet onClose={handleCloseHistory} />
      )}
    </>
  );
}

