const fs = require('fs');
let code = fs.readFileSync('src/features/notifications/hooks/useDynamicNotifications.ts', 'utf-8');

code = code.replace(
  'const budgets = useLiveQuery(() => db.budgets.toArray(), []) || [];',
  'const allBudgets = useLiveQuery(() => db.budgets.toArray(), []) || [];\n  const budgets = allBudgets.filter(b => !b.isDeleted);'
);

fs.writeFileSync('src/features/notifications/hooks/useDynamicNotifications.ts', code);
