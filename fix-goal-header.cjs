const fs = require('fs');
let code = fs.readFileSync('src/features/savings/pages/SavingsGoals.tsx', 'utf-8');

code = code.replace(
  '<h2 className="text-[19px] font-bold text-text-primary truncate min-w-0 flex-1 pr-4">\n                Create Savings Goal\n              </h2>',
  '<h2 className="text-[19px] font-bold text-text-primary truncate min-w-0 flex-1 pr-4">\n                {editingGoal ? "Edit Savings Goal" : "Create Savings Goal"}\n              </h2>'
);

fs.writeFileSync('src/features/savings/pages/SavingsGoals.tsx', code);
