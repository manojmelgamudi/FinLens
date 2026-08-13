const fs = require('fs');
let code = fs.readFileSync('src/features/savings/pages/SavingsGoals.tsx', 'utf-8');

code = code.replace(
  '<div className="px-5 pb-4 border-b border-border flex items-center justify-between bg-surface/50 sticky top-0 z-10 w-full">',
  '<div className="px-5 pb-4 pt-[calc(env(safe-area-inset-top)+1rem)] border-b border-border flex items-center justify-between bg-surface/50 sticky top-0 z-10 w-full">'
);

fs.writeFileSync('src/features/savings/pages/SavingsGoals.tsx', code);
