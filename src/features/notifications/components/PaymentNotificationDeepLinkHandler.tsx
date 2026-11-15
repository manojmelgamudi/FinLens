import React, { useEffect } from "react";
import { useSearchParams } from "react-router-dom";
import { useToast } from "@/src/features/core/context/ToastContext";
import { useNotificationStore } from "@/src/features/notifications/store/NotificationStore";

export function PaymentNotificationDeepLinkHandler() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { toast } = useToast();
  const { setIsCenterOpen, setFilterCategory } = useNotificationStore();

  const paymentIdParam = searchParams.get("paymentId");

  const resolveAndShowPayment = async (rawPaymentId: string) => {
    if (!rawPaymentId) return;

    // If test payment notification
    if (rawPaymentId === "test_notification" || rawPaymentId === "test_tx") {
      toast("Test Lock Screen Push Notification received successfully!", "success");
    }

    // Open the notification center and filter to upcoming payments
    setFilterCategory("Upcoming Payments");
    setIsCenterOpen(true);
    
    clearQuery();
  };

  const clearQuery = () => {
    searchParams.delete("paymentId");
    setSearchParams(searchParams, { replace: true });
  };

  useEffect(() => {
    if (paymentIdParam) {
      resolveAndShowPayment(paymentIdParam);
    }
  }, [paymentIdParam]);

  useEffect(() => {
    // Listen for Service Worker postMessage events when app is already in background/open
    const handleSwMessage = (event: MessageEvent) => {
      if (event.data && event.data.type === "NOTIFICATION_CLICK" && event.data.paymentId) {
        resolveAndShowPayment(event.data.paymentId);
      }
    };

    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.addEventListener("message", handleSwMessage);
    }

    // Handle native iOS LocalNotification actions when tapped from lock screen / notification center
    let removeNativeListener: (() => void) | null = null;
    import("@capacitor/local-notifications").then(({ LocalNotifications }) => {
      LocalNotifications.addListener("localNotificationActionPerformed", (action) => {
        const paymentId = action.notification.extra?.paymentId;
        if (paymentId) {
          resolveAndShowPayment(paymentId);
        }
      }).then((handle) => {
        removeNativeListener = () => handle.remove();
      }).catch(() => {});
    }).catch(() => {});

    return () => {
      if ("serviceWorker" in navigator) {
        navigator.serviceWorker.removeEventListener("message", handleSwMessage);
      }
      if (removeNativeListener) {
        removeNativeListener();
      }
    };
  }, []);

  return null;
}
