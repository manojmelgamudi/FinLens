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

export function archiveNotificationId(id: string): void {
  if (typeof window === "undefined" || !id) return;
  const current = getArchivedNotificationIds();
  if (!current.includes(id)) {
    const updated = [...current, id];
    localStorage.setItem(ARCHIVED_IDS_KEY, JSON.stringify(updated));
    window.dispatchEvent(new CustomEvent("archived-notifications-changed"));
  }
}

export function unarchiveNotificationId(id: string): void {
  if (typeof window === "undefined" || !id) return;
  const current = getArchivedNotificationIds();
  if (current.includes(id)) {
    const updated = current.filter((item) => item !== id);
    localStorage.setItem(ARCHIVED_IDS_KEY, JSON.stringify(updated));
    window.dispatchEvent(new CustomEvent("archived-notifications-changed"));
  }
}

export function isNotificationArchived(id: string): boolean {
  if (!id) return false;
  return getArchivedNotificationIds().includes(id);
}
