import { useEffect } from "react";

import { useToast } from "@/src/features/core/context/ToastContext";

import { EventBus } from "@/src/features/core/services/EventBus";
import { Transaction } from "@/src/features/core/types/types";
import { getCurrencyConfig } from "@/src/features/core/utils/utils";

export function NotificationPopupHandler() {
  const { toast } = useToast();

  useEffect(() => {
    // Left intentionally blank, transient events are handled below.
  }, [toast]);

  // Handle transient events that are NOT in DB, but might be important
  useEffect(() => {
    EventBus.subscribe("cloud_sync_failed", () => {
      toast("Cloud sync failed.", "error");
    });
    EventBus.subscribe("ai_import_failed", () => {
      toast("Import failed.", "error");
    });
    EventBus.subscribe("large_expense_detected", (tx: Transaction) => {
      toast(`Large expense detected: ${getCurrencyConfig().symbol}${tx.amount}`, "info");
    });

    
  }, [toast]);

  return null;
}
