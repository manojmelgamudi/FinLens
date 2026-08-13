const fs = require('fs');

function fixAppearance(filePath) {
  let content = fs.readFileSync(filePath, 'utf-8');
  content = content.replace(/appearance-none/g, '');
  fs.writeFileSync(filePath, content);
}

fixAppearance('src/features/recurring/pages/Recurring.tsx');
fixAppearance('src/features/timeline/pages/AddTransaction.tsx');
fixAppearance('src/features/budgets/pages/Budgets.tsx');
fixAppearance('src/features/settings/pages/Settings.tsx');

console.log("Removed appearance-none");
