const fs = require('fs');
let code = fs.readFileSync('src/features/budgets/pages/Budgets.tsx', 'utf-8');

code = code.replace(
  /<button\s*onClick=\{deleteBudget\}[\s\S]*?<\/button>/,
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
