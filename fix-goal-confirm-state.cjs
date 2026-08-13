const fs = require('fs');
let code = fs.readFileSync('src/features/savings/pages/SavingsGoals.tsx', 'utf-8');

code = code.replace(
  'const [selectedGoal, setSelectedGoal] = useState<SavingsGoal | null>(null);',
  'const [selectedGoal, setSelectedGoal] = useState<SavingsGoal | null>(null);\n  const [showConfirmGoalDelete, setShowConfirmGoalDelete] = useState(false);'
);

fs.writeFileSync('src/features/savings/pages/SavingsGoals.tsx', code);
