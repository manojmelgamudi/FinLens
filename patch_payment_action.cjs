const fs = require('fs');
let content = fs.readFileSync('src/features/recurring/components/PaymentActionSheet.tsx', 'utf-8');

if (!content.includes('Camera')) {
  content = content.replace(/import \{([\s\S]*?)\} from "lucide-react";/, 'import { Camera, $1 } from "lucide-react";');
}

// add receiptUrl state
content = content.replace(/const \[confirmDate, setConfirmDate\] = useState<string>\([\s\S]*?return "";\n  \}\);\n/, '$&\n  const [receiptUrl, setReceiptUrl] = useState("");\n');

// update TransactionEngine call for recurring payments
content = content.replace(/          note: item!\.name,/, '          note: item!.name,\n          receiptUrl: receiptUrl || undefined,');

// update TransactionEngine.add for loans
content = content.replace(/            note: defaultTitle \|\| \`Repayment for \$\{entityName\}\`,/, '            note: defaultTitle || `Repayment for ${entityName}`,\n            receiptUrl: receiptUrl || undefined,');

// update TransactionEngine.update for bills
content = content.replace(/            isPending: false,/, '            isPending: false,\n            receiptUrl: receiptUrl || undefined,');

// add UI for attaching receipt
const uiChunk = `                </div>

                <div>
                  <label className="text-[12px] font-semibold text-text-secondary uppercase tracking-widest mb-2 block">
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
                </div>
              </div>

              <div className="pt-2">`;

content = content.replace(/                <\/div>\n              <\/div>\n\n              <div className="pt-2">/, uiChunk);

fs.writeFileSync('src/features/recurring/components/PaymentActionSheet.tsx', content);
