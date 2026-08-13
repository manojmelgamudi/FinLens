const fs = require('fs');
let code = fs.readFileSync('src/features/analytics/utils/useDetailedAnalytics.ts', 'utf-8');

code = code.replace(
  'const budgets = useLiveQuery(() => db.budgets.toArray()) || [];',
  'const allBudgets = useLiveQuery(() => db.budgets.toArray()) || [];\n  const budgets = allBudgets.filter(b => !b.isDeleted);'
);

fs.writeFileSync('src/features/analytics/utils/useDetailedAnalytics.ts', code);
