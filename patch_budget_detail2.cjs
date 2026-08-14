const fs = require('fs');
let content = fs.readFileSync('src/features/budgets/pages/Budgets.tsx', 'utf-8');

if (!content.includes('ReceiptViewer')) {
  content = content.replace('import { SafeSheetLayout }', 'import { ReceiptViewer } from "@/src/features/core/components/ReceiptViewer";\nimport { SafeSheetLayout }');
}

const target = `          {budget.receiptUrl && (
            <div className="bg-background rounded-[24px] p-6 border border-border shadow-sm">
              <span className="text-[13px] font-semibold text-text-secondary uppercase tracking-widest block mb-4">
                Receipt
              </span>
              <div className="relative w-full h-48 rounded-xl overflow-hidden border border-border/50 bg-black/5 flex items-center justify-center">
                <img src={budget.receiptUrl} alt="Receipt" className="max-w-full max-h-full object-contain" />
              </div>
            </div>
          )}`;

const uiChunk = `          {budget.receiptUrl && (
            <div className="flex justify-center mb-4">
              <ReceiptViewer receiptUrl={budget.receiptUrl} />
            </div>
          )}`;

content = content.replace(target, uiChunk);
fs.writeFileSync('src/features/budgets/pages/Budgets.tsx', content);
console.log("Patched Budgets detail");
