const fs = require('fs');
let content = fs.readFileSync('src/features/investments/pages/Investments.tsx', 'utf-8');

const target = `                      )}{" "}
                    </div>{" "}
                    {isAddingTx ? (`;

const uiChunk = `                      )}{" "}
                    </div>{" "}
                    
                    {(activeSelectedInvestment.notes || activeSelectedInvestment.receiptUrl) && (
                      <div className="bg-surface rounded-[24px] border border-border p-5 text-left">
                        {activeSelectedInvestment.notes && (
                          <div className="mb-3">
                            <span className="text-[13px] font-bold text-text-secondary uppercase tracking-widest block mb-1">
                              Notes
                            </span>
                            <p className="text-[15px] text-text-primary">{activeSelectedInvestment.notes}</p>
                          </div>
                        )}
                        {activeSelectedInvestment.receiptUrl && (
                          <div className={activeSelectedInvestment.notes ? "mt-4 pt-4 border-t border-border/50" : ""}>
                            <span className="text-[13px] font-bold text-text-secondary uppercase tracking-widest block mb-2">
                              Attachment
                            </span>
                            <div className="relative w-full h-48 rounded-xl overflow-hidden border border-border/50 bg-black/5 flex items-center justify-center">
                              <img src={activeSelectedInvestment.receiptUrl} alt="Attachment" className="max-w-full max-h-full object-contain" />
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                    
                    {isAddingTx ? (`

if (content.includes(target)) {
  content = content.replace(target, uiChunk);
  fs.writeFileSync('src/features/investments/pages/Investments.tsx', content);
  console.log("Patched Asset Detail Sheet successfully");
} else {
  console.log("Could not find target in Investments.tsx");
}
