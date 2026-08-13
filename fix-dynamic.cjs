const fs = require('fs');
let code = fs.readFileSync('src/features/notifications/hooks/useDynamicNotifications.ts', 'utf-8');

code = code.replace(
  'import { useNotificationStore } from "../store/NotificationStore";',
  'import { useNotificationStore } from "../store/NotificationStore";\nimport { useNotificationSettings } from "../store/NotificationSettingsStore";'
);

code = code.replace(
  'const { notifications: firestoreNotifications } = useNotificationStore();',
  'const { notifications: firestoreNotifications, markAsRead: fsMarkAsRead, markAsUnread: fsMarkAsUnread, markAllAsRead: fsMarkAllAsRead, deleteNotification: fsDeleteNotification, clearAllNotifications: fsClearAllNotifications } = useNotificationStore();\n  const { settings, isQuietHours } = useNotificationSettings();'
);

code = code.replace(
  /const markAsRead = \(id: string\) => \{[\s\S]*?\};\n\s*const markAsUnread = \(id: string\) => \{[\s\S]*?\};\n\s*const deleteNotification = \(id: string\) => \{[\s\S]*?\};/,
  `const markAsRead = (id: string) => {
    if (firestoreNotifications.some(n => n.id === id)) {
      fsMarkAsRead(id);
    }
    setReadIds((prev) => {
      const next = new Set(prev);
      next.add(id);
      localStorage.setItem("finlens_read_notifications", JSON.stringify(Array.from(next)));
      return next;
    });
  };
  
  const markAsUnread = (id: string) => {
    if (firestoreNotifications.some(n => n.id === id)) {
      fsMarkAsUnread(id);
    }
    setReadIds((prev) => {
      const next = new Set(prev);
      next.delete(id);
      localStorage.setItem("finlens_read_notifications", JSON.stringify(Array.from(next)));
      return next;
    });
  };

  const deleteNotification = (id: string) => {
    if (firestoreNotifications.some(n => n.id === id)) {
      fsDeleteNotification(id);
    }
    setDismissedIds((prev) => {
      const next = new Set(prev);
      next.add(id);
      localStorage.setItem("finlens_dismissed_notifications", JSON.stringify(Array.from(next)));
      return next;
    });
  };`
);

code = code.replace(
  /const markAllAsRead = \(\) => \{[\s\S]*?\};/,
  `const markAllAsRead = () => {
    fsMarkAllAsRead();
    const allIds = new Set(readIds);
    groups.forEach(g => g.items.forEach(i => allIds.add(i.id)));
    setReadIds(allIds);
    localStorage.setItem("finlens_read_notifications", JSON.stringify(Array.from(allIds)));
  };

  const clearAllNotifications = () => {
    fsClearAllNotifications();
    const allIds = new Set(dismissedIds);
    groups.forEach(g => g.items.forEach(i => allIds.add(i.id)));
    setDismissedIds(allIds);
    localStorage.setItem("finlens_dismissed_notifications", JSON.stringify(Array.from(allIds)));
  };`
);

code = code.replace(
  'hasAny: allCount > 0',
  'hasAny: allCount > 0,\n    clearAllNotifications'
);

// Now apply settings filters to the useMemo
code = code.replace(
  'firestoreNotifications.forEach(n => {',
  `if (!settings.enableNotifications) return [];\n\n    firestoreNotifications.forEach(n => {`
);

// We need to apply filters for budget, recurring, people, recent
// 1. Budget Alerts
code = code.replace(
  'budgets.forEach(budget => {',
  'if (settings.budgetAlerts) budgets.forEach(budget => {'
);
// 2. Upcoming Payments (Bills)
code = code.replace(
  'recurringItems.forEach(item => {',
  `recurringItems.forEach(item => {
      if (item.type === "bill" && !settings.paymentReminders) return;`
);

// 3. People / Loans (Repayment Reminders)
code = code.replace(
  'transactions.forEach(tx => {',
  `transactions.forEach(tx => {
      if (!settings.repaymentReminders) return;`
);

// Also filter out inAppNotifications
code = code.replace(
  'return filteredResult.filter(g => g.items.length > 0);',
  'return settings.inAppNotifications ? filteredResult.filter(g => g.items.length > 0) : [];'
);

// The dependency array for useMemo: add settings
code = code.replace(
  '], [transactions, recurringItems, budgets, savingsGoals, loans, people, readIds, dismissedIds, firestoreNotifications]);',
  '], [transactions, recurringItems, budgets, savingsGoals, loans, people, readIds, dismissedIds, firestoreNotifications, settings]);'
);

// The unreadCount:
code = code.replace(
  'const unreadCount = groups.reduce((acc, g) => acc + g.items.filter(i => !i.read).length, 0);',
  'const unreadCount = isQuietHours() || !settings.enableNotifications || !settings.inAppNotifications ? 0 : groups.reduce((acc, g) => acc + g.items.filter(i => !i.read).length, 0);'
);

fs.writeFileSync('src/features/notifications/hooks/useDynamicNotifications.ts', code);
