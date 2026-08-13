const fs = require('fs');
let code = fs.readFileSync('src/features/savings/pages/SavingsGoals.tsx', 'utf-8');

code = code.replace(
  /<button\s*onClick=\{\(\) => \{\s*if \(confirm\("Are you sure you want to delete this goal\? All contributions will also be removed\."\)\) \{\s*handleDeleteGoal\(selectedGoal\);\s*\}\s*\}\}\s*className="p-2 rounded-full bg-background text-danger hover:bg-danger-bg border border-transparent transition-colors"\s*>\s*<Trash2 size=\{20\} \/>\s*<\/button>\s*<button\s*onClick=\{\(\) => handleOpenEditGoal\(selectedGoal\)\}\s*className="p-2 rounded-full bg-background text-text-secondary hover:text-text-primary border border-border transition-colors"\s*>\s*\{\" \"\}\s*<Edit3 size=\{20\} \/>\{\" \"\}\s*<\/button>/g,
  ''
);

fs.writeFileSync('src/features/savings/pages/SavingsGoals.tsx', code);
