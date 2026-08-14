const fs = require('fs');
let content = fs.readFileSync('src/features/investments/pages/Investments.tsx', 'utf-8');

if (!content.includes('ReceiptViewer')) {
  content = content.replace('import { SafeSheetLayout }', 'import { ReceiptViewer } from "@/src/features/core/components/ReceiptViewer";\nimport { SafeSheetLayout }');
}

const target = `                        {activeSelectedInvestment.receiptUrl && (
                          <div className={activeSelectedInvestment.notes ? "mt-4 pt-4 border-t border-border/50" : ""}>
                            <span className="text-[13px] font-bold text-text-secondary uppercase tracking-widest block mb-2">
                              Attachment
                            </span>
                            <div className="relative w-full h-48 rounded-xl overflow-hidden border border-border/50 bg-black/5 flex items-center justify-center">
                              <img src={activeSelectedInvestment.receiptUrl} alt="Attachment" className="max-w-full max-h-full object-contain" />
                            </div>
                          </div>
                        )}`;

const uiChunk = `                        {activeSelectedInvestment.receiptUrl && (
                          <div className={activeSelectedInvestment.notes ? "mt-4 pt-4 border-t border-border/50" : ""}>
                            <ReceiptViewer receiptUrl={activeSelectedInvestment.receiptUrl} />
                          </div>
                        )}`;

content = content.replace(target, uiChunk);
fs.writeFileSync('src/features/investments/pages/Investments.tsx', content);
console.log("Patched Investments detail");
