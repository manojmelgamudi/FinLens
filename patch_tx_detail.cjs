const fs = require('fs');
let content = fs.readFileSync('src/features/timeline/components/TransactionDetailSheet.tsx', 'utf-8');

const target = `          {transaction.note && transaction.note.trim().toLowerCase() !== primaryLabel.trim().toLowerCase() && (
            <div className="pt-1">
              {" "}
              <span className="text-[12px] text-gray-500 font-bold uppercase tracking-wider block mb-2">
                Note
              </span>{" "}
              <p className="text-[15px] text-gray-900 bg-white p-4 rounded-2xl border border-gray-200">
                {transaction.note}
              </p>{" "}
            </div>
          )}{" "}`;

const uiChunk = `          {transaction.receiptUrl && (
            <div className="pt-1">
              {" "}
              <span className="text-[12px] text-gray-500 font-bold uppercase tracking-wider block mb-2">
                Receipt
              </span>{" "}
              <div className="mt-2 relative w-full h-48 rounded-xl overflow-hidden border border-gray-200 bg-black/5 flex items-center justify-center">
                <img src={transaction.receiptUrl} alt="Receipt" className="max-w-full max-h-full object-contain" />
              </div>
            </div>
          )}{" "}
` + target;

if (content.includes(target)) {
  content = content.replace(target, uiChunk);
  fs.writeFileSync('src/features/timeline/components/TransactionDetailSheet.tsx', content);
  console.log("Patched TransactionDetailSheet successfully");
} else {
  console.log("Could not find target in TransactionDetailSheet");
}
