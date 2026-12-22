import { ModuleIdentifier } from "@/src/features/core/types/types";

const ARCHIVED_IDS_KEY = "finlens_archived_notification_ids";

export function getArchivedNotificationIds(): string[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(ARCHIVED_IDS_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export function archiveNotificationId(
  id: string,
  meta?: {
    module?: ModuleIdentifier;
    recordId?: string;
    title?: string;
    subtitle?: string;
    amount?: number;
    dueDate?: string;
  },
): void {
  if (!id) return;
  if (typeof window !== "undefined") {
    const current = getArchivedNotificationIds();
    if (!current.includes(id)) {
      const updated = [...current, id];
      localStorage.setItem(ARCHIVED_IDS_KEY, JSON.stringify(updated));
    }
    window.dispatchEvent(new CustomEvent("archived-notifications-changed"));
  }

  const inferredModule: ModuleIdentifier =
    meta?.module ||
    (id.startsWith("occ_")
      ? "recurring"
      : id.startsWith("pag_")
        ? "people"
        : id.startsWith("debt_")
          ? "debts"
          : "transactions");
  const inferredRecordId =
    meta?.recordId || id.replace(/^(occ_|pag_|debt_|tx_)/, "");

  import("@/src/features/core/services/TransactionLifecycleService")
    .then(({ TransactionLifecycleService }) =>
      TransactionLifecycleService.dismissNotification({
        sourceKey: id,
        module: inferredModule,
        recordId: inferredRecordId,
        title: meta?.title || "Notification",
        subtitle: meta?.subtitle,
        amount: meta?.amount,
        dueDate: meta?.dueDate,
      }),
    )
    .catch((err) => console.error("Failed to persist notification dismissal:", err));
}

export function unarchiveNotificationId(
  id: string,
  meta?: { module?: ModuleIdentifier; recordId?: string },
): void {
  if (!id) return;
  if (typeof window !== "undefined") {
    const current = getArchivedNotificationIds();
    if (current.includes(id)) {
      const updated = current.filter((item) => item !== id);
      localStorage.setItem(ARCHIVED_IDS_KEY, JSON.stringify(updated));
    }
    window.dispatchEvent(new CustomEvent("archived-notifications-changed"));
  }

  const inferredModule: ModuleIdentifier =
    meta?.module ||
    (id.startsWith("occ_")
      ? "recurring"
      : id.startsWith("pag_")
        ? "people"
        : id.startsWith("debt_")
          ? "debts"
          : "transactions");
  const inferredRecordId =
    meta?.recordId || id.replace(/^(occ_|pag_|debt_|tx_)/, "");

  import("@/src/features/core/services/TransactionLifecycleService")
    .then(({ TransactionLifecycleService }) =>
      TransactionLifecycleService.restoreNotification(
        id,
        inferredModule,
        inferredRecordId,
      ),
    )
    .catch((err) => console.error("Failed to restore notification dismissal:", err));
}

export function isNotificationArchived(id: string): boolean {
  if (!id) return false;
  return getArchivedNotificationIds().includes(id);
}
