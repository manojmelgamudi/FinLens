const fs = require('fs');
let code = fs.readFileSync('src/features/notifications/hooks/useDynamicNotifications.ts', 'utf-8');
code = code.replace(
  'const loans = useLiveQuery(() => db.loans.toArray(), []) || [];',
  'const loans = useLiveQuery(() => db.loans.toArray(), []) || [];\n  const people = useLiveQuery(() => db.people.toArray(), []) || [];'
);
code = code.replace(/\[transactions, recurringItems, budgets, savingsGoals, loans, readIds\]\);/, '[transactions, recurringItems, budgets, savingsGoals, loans, people, readIds, dismissedIds]);');
fs.writeFileSync('src/features/notifications/hooks/useDynamicNotifications.ts', code);
