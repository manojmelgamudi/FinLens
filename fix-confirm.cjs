const fs = require('fs');
let code = fs.readFileSync('src/features/budgets/pages/Budgets.tsx', 'utf-8');

code = code.replace(
  'const [isEditing, setIsEditing] = React.useState(false);',
  'const [isEditing, setIsEditing] = React.useState(false);\n  const [showConfirm, setShowConfirm] = React.useState(false);'
);

code = code.replace(
  /const deleteBudget = async \(\) => \{\n    if \(confirm\("Are you sure you want to delete this budget\?"\)\) \{\n      await db\.budgets\.update\(budget\.id, \{ isDeleted: true, updatedAt: Date\.now\(\) \}\);\n      onClose\(\);\n    \}\n  \};/g,
  `const deleteBudget = async () => {
    await db.budgets.update(budget.id, { isDeleted: true, updatedAt: Date.now() });
    onClose();
  };`
);

code = code.replace(
  /<button\s*onClick=\{deleteBudget\}\s*className="flex-1 bg-danger-bg text-danger py-4 rounded-\[20px\] font-bold flex items-center justify-center shadow-sm"\s*>\s*\{\" \"\}\s*<Trash2 size=\{20\} className="mr-2" \/> Delete \{\" \"\}\s*<\/button>/g,
  `{showConfirm ? (
              <button
                onClick={deleteBudget}
                className="flex-1 bg-danger text-white py-4 rounded-[20px] font-bold flex items-center justify-center shadow-sm"
              >
                Confirm Delete
              </button>
            ) : (
              <button
                onClick={() => setShowConfirm(true)}
                className="flex-1 bg-danger-bg text-danger py-4 rounded-[20px] font-bold flex items-center justify-center shadow-sm"
              >
                <Trash2 size={20} className="mr-2" /> Delete
              </button>
            )}`
);

fs.writeFileSync('src/features/budgets/pages/Budgets.tsx', code);
