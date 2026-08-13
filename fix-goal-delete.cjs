const fs = require('fs');
let code = fs.readFileSync('src/features/savings/pages/SavingsGoals.tsx', 'utf-8');

code = code.replace(
  'await db.savingsGoals.delete(goal.id);',
  'await db.savingsGoals.update(goal.id, { isDeleted: true, updatedAt: Date.now() });'
);

fs.writeFileSync('src/features/savings/pages/SavingsGoals.tsx', code);
