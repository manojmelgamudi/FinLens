const fs = require('fs');
let content = fs.readFileSync('src/features/budgets/pages/Budgets.tsx', 'utf-8');

const target = `          </div>{" "}
          <div className="flex space-x-3">`;

const uiChunk = `          </div>{" "}
          {budget.receiptUrl && (
            <div className="bg-background rounded-[24px] p-6 border border-border shadow-sm">
              <span className="text-[13px] font-semibold text-text-secondary uppercase tracking-widest block mb-4">
                Receipt
              </span>
              <div className="relative w-full h-48 rounded-xl overflow-hidden border border-border/50 bg-black/5 flex items-center justify-center">
                <img src={budget.receiptUrl} alt="Receipt" className="max-w-full max-h-full object-contain" />
              </div>
            </div>
          )}
          <div className="flex space-x-3">`;

if (content.includes(target)) {
  content = content.replace(target, uiChunk);
  fs.writeFileSync('src/features/budgets/pages/Budgets.tsx', content);
  console.log("Patched BudgetDetailSheet successfully");
} else {
  console.log("Could not find target in BudgetDetailSheet");
}
