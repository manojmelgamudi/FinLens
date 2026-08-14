const fs = require('fs');
let content = fs.readFileSync('src/features/timeline/components/TransactionDetailSheet.tsx', 'utf-8');

if (!content.includes('ReceiptViewer')) {
  content = content.replace('import { AnimatePresence } from "motion/react";', 'import { AnimatePresence } from "motion/react";\nimport { ReceiptViewer } from "@/src/features/core/components/ReceiptViewer";');
}

const target = `          {transaction.receiptUrl && (
            <div className="pt-1">
              {" "}
              <span className="text-[12px] text-gray-500 font-bold uppercase tracking-wider block mb-2">
                Receipt
              </span>{" "}
              <div className="mt-2 relative w-full h-48 rounded-xl overflow-hidden border border-gray-200 bg-black/5 flex items-center justify-center">
                <img src={transaction.receiptUrl} alt="Receipt" className="max-w-full max-h-full object-contain" />
              </div>
            </div>
          )}{" "}`;

const uiChunk = `          {transaction.receiptUrl && (
            <div className="pt-1 flex justify-center">
              <ReceiptViewer receiptUrl={transaction.receiptUrl} />
            </div>
          )}{" "}`;

content = content.replace(target, uiChunk);
fs.writeFileSync('src/features/timeline/components/TransactionDetailSheet.tsx', content);
console.log("Patched TransactionDetailSheet");
