const fs = require('fs');
let code = fs.readFileSync('src/features/notifications/hooks/useDynamicNotifications.ts', 'utf-8');

code = code.replace(
  '], [transactions, recurringItems, budgets, savingsGoals, loans, people, readIds, dismissedIds, firestoreNotifications]);',
  '], [transactions, recurringItems, budgets, savingsGoals, loans, people, readIds, dismissedIds, firestoreNotifications, settings]);'
);

fs.writeFileSync('src/features/notifications/hooks/useDynamicNotifications.ts', code);
