const fs = require('fs');
let code = fs.readFileSync('src/features/savings/pages/SavingsGoals.tsx', 'utf-8');

code = code.replace(
  'setSelectedGoal(null);',
  'setSelectedGoal(null);\n    setShowConfirmGoalDelete(false);'
);

fs.writeFileSync('src/features/savings/pages/SavingsGoals.tsx', code);
