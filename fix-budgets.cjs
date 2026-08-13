const fs = require('fs');
let code = fs.readFileSync('src/features/budgets/pages/Budgets.tsx', 'utf-8');

code = code.replace(
  'const budgets =\n    useLiveQuery(() => db.budgets.orderBy("createdAt").reverse().toArray()) ||\n    [];',
  'const allBudgets =\n    useLiveQuery(() => db.budgets.orderBy("createdAt").reverse().toArray()) ||\n    [];\n  const budgets = allBudgets.filter(b => !b.isDeleted);'
);

fs.writeFileSync('src/features/budgets/pages/Budgets.tsx', code);
