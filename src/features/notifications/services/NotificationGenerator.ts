import { EventBus } from "@/src/features/core/services/EventBus";
import { NotificationService } from "./NotificationService";

export class NotificationGenerator {
  static init() {
    import("./NotificationScheduler").then(m => m.NotificationScheduler.evaluateAll().catch(e => console.error("Scheduler error", e)));

    EventBus.subscribe("ai_import_completed", async (result) => {
      await NotificationService.createNotification({
        id: `ai_import_completed_${Date.now()}`,
        title: "AI Import Completed",
        description: `Successfully imported ${result?.count || 0} transactions`,
        type: "ai",
        priority: "success",
        relatedRoute: "/transactions",
      });
    });
    
    EventBus.subscribe("ai_imports_requiring_review", async (count) => {
      await NotificationService.createNotification({
        id: `ai_review_${Date.now()}`,
        title: "AI Imports Requiring Review",
        description: `${count} imported transactions need your review.`,
        type: "ai",
        priority: "important",
        relatedRoute: "/transactions",
      });
    });

    EventBus.subscribe("ai_import_failed", async () => {
      await NotificationService.createNotification({
        id: `ai_fail_${Date.now()}`,
        title: "AI Import Failed",
        description: `Could not import transactions via AI.`,
        type: "ai",
        priority: "critical",
      });
    });

    EventBus.subscribe("cloud_sync_completed", async (payload?: { isManual?: boolean }) => {
      if (!payload?.isManual) return;
      await NotificationService.createNotification({
        id: `sync_comp_${Date.now()}`,
        title: "Cloud Sync Completed",
        description: `Your data has been synced to the cloud`,
        type: "sync",
        priority: "success",
      });
    });
    
    EventBus.subscribe("cloud_sync_failed", async (payload?: { isManual?: boolean }) => {
      if (!payload?.isManual) return;
      await NotificationService.createNotification({
        id: `sync_fail_${Date.now()}`,
        title: "Cloud Sync Failed",
        description: `Could not sync data to the cloud`,
        type: "sync",
        priority: "critical",
      });
    });
    
    EventBus.subscribe("backup_completed", async () => {
      await NotificationService.createNotification({
        id: `bkp_comp_${Date.now()}`,
        title: "Backup Completed",
        description: `Your data has been backed up successfully`,
        type: "sync",
        priority: "success",
      });
    });

    EventBus.subscribe("auto_payment_failed", async (billName) => {
      await NotificationService.createNotification({
        id: `autopay_fail_${Date.now()}`,
        title: "Auto-Payment Failed",
        description: `Failed to process auto-payment for ${billName}`,
        type: "bill",
        priority: "critical",
      });
    });

    EventBus.subscribe("bill_created", async (bill) => {
      await NotificationService.createNotification({
        id: `bill_created_${bill.id}`,
        title: "Bill Created",
        description: `New recurring bill: ${bill.name}`,
        type: "bill",
        priority: "information",
        relatedRoute: "/recurring",
        relatedEntityId: bill.id,
      });
    });

    EventBus.subscribe("bill_paid", async (tx) => {
      await NotificationService.createNotification({
        id: `bill_paid_${tx.id}`,
        title: "Bill Paid",
        description: `Paid ${tx.amount}`,
        type: "bill",
        priority: "success",
        relatedRoute: "/transactions",
        relatedEntityId: tx.id,
      });
    });
    
    EventBus.subscribe("large_expense_detected", async (tx) => {
      await NotificationService.createNotification({
        id: `large_expense_${tx.id}`,
        title: "Large Expense Detected",
        description: `An expense of ${tx.amount} was recorded.`,
        type: "transaction",
        priority: "important",
        relatedRoute: "/transactions",
        relatedEntityId: tx.id,
      });
    });
    
    EventBus.subscribe("savings_goal_achieved", async (goal) => {
      await NotificationService.createNotification({
        id: `goal_achieved_${goal.id}`,
        title: "Savings Goal Achieved",
        description: `You have reached your goal: ${goal.name}`,
        type: "saving",
        priority: "success",
        relatedRoute: "/savings-goals",
        relatedEntityId: goal.id,
      });
    });

    EventBus.subscribe("investment_matured", async (inv) => {
      await NotificationService.createNotification({
        id: `inv_matured_${inv.id}_${Date.now()}`,
        title: "Investment Matured",
        description: `Your investment "${inv.name}" has matured today.`,
        type: "saving",
        priority: "important",
        relatedRoute: "/investments",
      });
    });

    EventBus.subscribe("investment_maturing", async (inv) => {
      await NotificationService.createNotification({
        id: `inv_maturing_${inv.id}_${Date.now()}`,
        title: "Investment Maturing Soon",
        description: `Your investment "${inv.name}" is maturing within 7 days.`,
        type: "saving",
        priority: "information",
        relatedRoute: "/investments",
      });
    });
  }
}
