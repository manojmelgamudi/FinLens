const fs = require('fs');
let content = fs.readFileSync('src/features/recurring/pages/Recurring.tsx', 'utf-8');

const target = `                  className="w-full min-w-0 px-5 py-4 bg-background border border-border rounded-2xl text-[17px] focus:outline-none focus:ring-2 focus:ring-primary/20"
                />
              </div>{" "}
              <div className="flex items-center justify-between p-4 bg-background border border-border rounded-2xl">`;

const uiChunk = `                  className="w-full min-w-0 px-5 py-4 bg-background border border-border rounded-2xl text-[17px] focus:outline-none focus:ring-2 focus:ring-primary/20"
                />
              </div>{" "}

              <div className="min-w-0">
                <label className="block text-[14px] font-semibold text-text-secondary mb-2 ml-1">
                  Attachment
                </label>
                <label className="flex flex-col items-center justify-center w-full h-32 border-2 border-dashed border-border rounded-xl cursor-pointer hover:bg-background transition-colors overflow-hidden relative">
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) {
                        const reader = new FileReader();
                        reader.onloadend = () => setReceiptUrl(reader.result as string);
                        reader.readAsDataURL(file);
                      }
                    }}
                  />
                  {receiptUrl ? (
                    <img src={receiptUrl} alt="Receipt" className="max-h-full object-contain" />
                  ) : (
                    <>
                      <Camera size={24} className="mb-2 text-text-secondary" />
                      <span className="text-[14px] font-semibold text-text-secondary">Attach Receipt</span>
                    </>
                  )}
                </label>
              </div>{" "}

              <div className="flex items-center justify-between p-4 bg-background border border-border rounded-2xl">`;

content = content.replace(target, uiChunk);
fs.writeFileSync('src/features/recurring/pages/Recurring.tsx', content);
