export type NotificationType =
  | "bill"
  | "budget"
  | "saving"
  | "people"
  | "transaction"
  | "income"
  | "ai"
  | "sync"
  | "security"
  | "system";

export type NotificationPriority = "critical" | "important" | "information" | "success";

export interface AppNotification {
  id: string;
  userId: string;
  type: NotificationType;
  category?: string;
  priority: NotificationPriority;
  title: string;
  description: string;
  createdAt: number;
  expiresAt?: number;
  read: boolean;
  dismissed: boolean;
  archived: boolean;
  relatedRoute?: string;
  relatedEntityId?: string;
  icon?: string;
  action?: {
    label: string;
    url?: string;
    actionId?: string;
  };
  metadata?: Record<string, any>;
}
