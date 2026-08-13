const fs = require('fs');
const code = `import { useMemo, useState, useEffect } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { db } from "@/src/features/core/db/db";
import { AppNotification, NotificationPriority } from "../models/types";
import { useNotificationStore } from "../store/NotificationStore";

export type NotificationGroup = {
  title: string;
  items: AppNotification[];
};

export function useDynamicNotifications() {
  const transactions = useLiveQuery(() => db.transactions.toArray(), []) || [];
  const recurringItems = useLiveQuery(() => db.recurringItems.toArray(), []) || [];
  const budgets = useLiveQuery(() => db.budgets.toArray(), []) || [];
  const savingsGoals = useLiveQuery(() => db.savingsGoals.toArray(), []) || [];
  const loans = useLiveQuery(() => db.loans.toArray(), []) || [];
  const people = useLiveQuery(() => db.people.toArray(), []) || [];

  const [readIds, setReadIds] = useState<Set<string>>(new Set());
  const [dismissedIds, setDismissedIds] = useState<Set<string>>(new Set());
  const { notifications: firestoreNotifications } = useNotificationStore();

  useEffect(() => {
    const stored = localStorage.getItem("finlens_read_notifications");
    if (stored) {
      try {
        setReadIds(new Set(JSON.parse(stored)));
      } catch (e) {}
    }
    const storedD = localStorage.getItem("finlens_dismissed_notifications");
    if (storedD) {
      try {
        setDismissedIds(new Set(JSON.parse(storedD)));
      } catch (e) {}
    }
  }, []);

  const markAsRead = (id: string) => {
    setReadIds((prev) => {
      const next = new Set(prev);
      next.add(id);
      localStorage.setItem("finlens_read_notifications", JSON.stringify(Array.from(next)));
      return next;
    });
  };
  
  const markAsUnread = (id: string) => {
    setReadIds((prev) => {
      const next = new Set(prev);
      next.delete(id);
      localStorage.setItem("finlens_read_notifications", JSON.stringify(Array.from(next)));
      return next;
    });
  };

  const deleteNotification = (id: string) => {
    setDismissedIds((prev) => {
      const next = new Set(prev);
      next.add(id);
      localStorage.setItem("finlens_dismissed_notifications", JSON.stringify(Array.from(next)));
      return next;
    });
  };

  const groups = useMemo(() => {
    const actionRequired: AppNotification[] = [];
    const upcomingPayments: AppNotification[] = [];
    const peopleNotifs: AppNotification[] = [];
    const recentActivity: AppNotification[] = [];

    const now = new Date();
    const todayStr = now.toISOString().slice(0,10);
    const today = new Date(todayStr);

    // Merge in Firestore notifications
    firestoreNotifications.forEach(n => {
      if (n.title.includes("Failed") || n.title.includes("Review") || (n.priority === "critical" && n.type !== "people")) {
        actionRequired.push(n);
      } else if (n.type === "bill" && (n.title.includes("Due") || n.title.includes("Upcoming") || n.title.includes("Generated"))) {
        upcomingPayments.push(n);
      } else if (n.type === "people") {
        peopleNotifs.push(n);
      } else {
        recentActivity.push(n);
      }
    });

    // 1. Action Required: Budget exceeded
    budgets.forEach(budget => {
      const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1).getTime();
      const spent = transactions
        .filter(t => t.type === "expense" && !t.isDeleted && !t.isPending && t.createdAt >= startOfMonth)
        .filter(t => budget.category === "All" || t.category === budget.category)
        .reduce((sum, t) => sum + t.amount, 0);

      const ratio = spent / budget.amount;
      if (ratio >= 1) {
        actionRequired.push({
          id: \`budget_exceed_\${budget.id}\`,
          userId: "",
          type: "budget",
          priority: "critical",
          title: "Budget Exceeded",
          description: \`You have exceeded your \${budget.category} budget.\`,
          createdAt: Date.now(),
          read: readIds.has(\`budget_exceed_\${budget.id}\`),
          dismissed: false,
          archived: false,
          relatedRoute: "/budgets",
          relatedEntityId: budget.id
        });
      }
    });

    // 2. Action Required & Upcoming Payments: Recurring Items
    recurringItems.forEach(item => {
      if (item.status === "active" && !item.isDeleted && item.nextDueDate) {
        const dueDate = new Date(item.nextDueDate.slice(0, 10));
        const diffDays = Math.floor((dueDate.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
        
        if (diffDays < 0) {
          actionRequired.push({
            id: \`recurring_overdue_\${item.id}\`,
            userId: "",
            type: "bill",
            priority: "critical",
            title: "Overdue Bill",
            description: \`\${item.name} was due \${Math.abs(diffDays)} days ago.\`,
            createdAt: Date.now(),
            read: readIds.has(\`recurring_overdue_\${item.id}\`),
            dismissed: false,
            archived: false,
            relatedRoute: "/recurring",
            relatedEntityId: item.id
          });
        } else if (diffDays <= 7) {
          upcomingPayments.push({
            id: \`recurring_upcoming_\${item.id}\`,
            userId: "",
            type: "bill",
            priority: (diffDays <= 1) ? "important" : "information",
            title: diffDays === 0 ? "Due Today" : "Upcoming Payment",
            description: \`\${item.name} is due in \${diffDays === 0 ? "today" : diffDays + " days"}.\`,
            createdAt: dueDate.getTime(), // Sort by due date
            read: readIds.has(\`recurring_upcoming_\${item.id}\`),
            dismissed: false,
            archived: false,
            relatedRoute: "/recurring",
            relatedEntityId: item.id
          });
        }
      }
    });

    // 3. People / Loans
    transactions.forEach(tx => {
      if ((tx.type === "loan_given" || tx.type === "loan_received") && !tx.isDeleted) {
        const personName = people.find(p => p.id === tx.personId)?.name || tx.category || "Loan";
        
        if (tx.dueDate) {
          const dueDate = new Date(tx.dueDate.split("T")[0]);
          const diffDays = Math.floor((dueDate.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
          
          if (diffDays < 0) {
            actionRequired.push({
              id: \`loan_overdue_\${tx.id}\`,
              userId: "",
              type: "people",
              priority: "critical",
              title: "Repayment Overdue",
              description: \`Repayment for \${personName} is overdue by \${Math.abs(diffDays)} days.\`,
              createdAt: Date.now(),
              read: readIds.has(\`loan_overdue_\${tx.id}\`),
              dismissed: false,
              archived: false,
              relatedRoute: tx.loanId ? "/loans" : \`/person/\${tx.personId}\`,
              relatedEntityId: tx.loanId || tx.personId
            });
          } else if (diffDays <= 7) {
            peopleNotifs.push({
              id: \`loan_upcoming_\${tx.id}\`,
              userId: "",
              type: "people",
              priority: diffDays === 0 ? "important" : "information",
              title: "Repayment Due Soon",
              description: \`Repayment for \${personName} is due in \${diffDays === 0 ? "today" : diffDays + " days"}.\`,
              createdAt: dueDate.getTime(),
              read: readIds.has(\`loan_upcoming_\${tx.id}\`),
              dismissed: false,
              archived: false,
              relatedRoute: tx.loanId ? "/loans" : \`/person/\${tx.personId}\`,
              relatedEntityId: tx.loanId || tx.personId
            });
          }
        } else {
          // General people activity
          peopleNotifs.push({
            id: \`loan_logged_\${tx.id}\`,
            userId: "",
            type: "people",
            priority: "information",
            title: tx.type === "loan_given" ? "Money I Owe" : "Money Owed to Me",
            description: \`\${tx.type === "loan_given" ? "Borrowed from" : "Lent to"} \${personName}\`,
            createdAt: tx.createdAt,
            read: readIds.has(\`loan_logged_\${tx.id}\`),
            dismissed: false,
            archived: false,
            relatedRoute: tx.loanId ? "/loans" : \`/person/\${tx.personId}\`,
            relatedEntityId: tx.loanId || tx.personId
          });
        }
      }
      
      if (tx.type === "refund" && !tx.isDeleted && tx.personId) {
        const personName = people.find(p => p.id === tx.personId)?.name || "Someone";
        peopleNotifs.push({
          id: \`repayment_\${tx.id}\`,
          userId: "",
          type: "people",
          priority: "success",
          title: "Partial Repayment",
          description: \`Repayment logged for \${personName}\`,
          createdAt: tx.createdAt,
          read: readIds.has(\`repayment_\${tx.id}\`),
          dismissed: false,
          archived: false,
          relatedRoute: tx.loanId ? "/loans" : \`/person/\${tx.personId}\`,
          relatedEntityId: tx.loanId || tx.personId
        });
      }
    });

    // 4. Recent Activity
    const recentTxs = transactions
      .filter(t => !t.isDeleted && !t.isPending)
      .sort((a, b) => b.createdAt - a.createdAt)
      .slice(0, 20);
    
    recentTxs.forEach(tx => {
      const diffHrs = Math.floor((now.getTime() - tx.createdAt) / (1000 * 60 * 60));
      if (diffHrs < 72 && (tx.type === "expense" || tx.type === "income")) { 
        recentActivity.push({
          id: \`recent_tx_\${tx.id}\`,
          userId: "",
          type: tx.type === "expense" ? "transaction" : "income",
          priority: "information",
          title: tx.type === "expense" ? "Expense Added" : "Income Added",
          description: \`₹\${tx.amount} for \${tx.category}\`,
          createdAt: tx.createdAt,
          read: readIds.has(\`recent_tx_\${tx.id}\`),
          dismissed: false,
          archived: false,
          relatedRoute: "/transactions",
          relatedEntityId: tx.id
        });
      }
    });

    const result: NotificationGroup[] = [
      { title: "Action Required", items: actionRequired.sort((a,b) => b.createdAt - a.createdAt) },
      // Upcoming Payments sorted by nearest due date ascending (earlier dates first)
      { title: "Upcoming Payments", items: upcomingPayments.sort((a,b) => a.createdAt - b.createdAt) },
      { title: "People", items: peopleNotifs.sort((a,b) => b.createdAt - a.createdAt) },
      { title: "Recent Activity", items: recentActivity.sort((a,b) => b.createdAt - a.createdAt) }
    ];

    const filteredResult = result.map(g => ({
      ...g,
      items: g.items.filter(i => !dismissedIds.has(i.id))
    }));
    return filteredResult.filter(g => g.items.length > 0);
  }, [transactions, recurringItems, budgets, savingsGoals, loans, people, readIds, dismissedIds, firestoreNotifications]);

  const allCount = groups.reduce((acc, g) => acc + g.items.length, 0);
  const unreadCount = groups.reduce((acc, g) => acc + g.items.filter(i => !i.read).length, 0);

  const markAllAsRead = () => {
    const allIds = new Set(readIds);
    groups.forEach(g => g.items.forEach(i => allIds.add(i.id)));
    setReadIds(allIds);
    localStorage.setItem("finlens_read_notifications", JSON.stringify(Array.from(allIds)));
  };

  return {
    groups,
    unreadCount,
    markAsRead,
    markAsUnread,
    markAllAsRead,
    deleteNotification,
    hasAny: allCount > 0
  };
}
`;
fs.writeFileSync('src/features/notifications/hooks/useDynamicNotifications.ts', code);
