const fs = require('fs');
let content = fs.readFileSync('src/features/loans/pages/Loans.tsx', 'utf-8');

if (!content.includes('ReceiptViewer')) {
  content = content.replace('import { SafeSheetLayout }', 'import { ReceiptViewer } from "@/src/features/core/components/ReceiptViewer";\nimport { SafeSheetLayout }');
}

const target = `                {loan.receiptUrl && (
                  <div className="pt-2">
                    {" "}
                    <span className="text-[14px] text-text-secondary flex items-center mb-2">
                      Receipt
                    </span>{" "}
                    <div className="mt-2 relative w-full h-48 rounded-xl overflow-hidden border border-border/50 bg-black/5 flex items-center justify-center">
                      <img src={loan.receiptUrl} alt="Receipt" className="max-w-full max-h-full object-contain" />
                    </div>
                  </div>
                )}{" "}`;

const uiChunk = `                {loan.receiptUrl && (
                  <div className="pt-2">
                    <ReceiptViewer receiptUrl={loan.receiptUrl} />
                  </div>
                )}{" "}`;

content = content.replace(target, uiChunk);
fs.writeFileSync('src/features/loans/pages/Loans.tsx', content);
console.log("Patched Loans detail");
