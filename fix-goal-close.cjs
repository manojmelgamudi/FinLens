const fs = require('fs');
let code = fs.readFileSync('src/features/savings/pages/SavingsGoals.tsx', 'utf-8');

code = code.replace(
  'onClick={() => setSelectedGoal(null)}',
  'onClick={() => { setSelectedGoal(null); setShowConfirmGoalDelete(false); }}'
);

fs.writeFileSync('src/features/savings/pages/SavingsGoals.tsx', code);
