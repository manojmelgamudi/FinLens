const fs = require('fs');
let content = fs.readFileSync('src/features/people/components/PersonLoanDetailsSheet.tsx', 'utf-8');

if (!content.includes('Camera')) {
  content = content.replace(/import \{([\s\S]*?)\} from "lucide-react";/, 'import { Camera, $1 } from "lucide-react";');
}

// state
content = content.replace(/const \[paymentNote, setPaymentNote\] = useState\(""\);/, 'const [paymentNote, setPaymentNote] = useState("");\n  const [receiptUrl, setReceiptUrl] = useState("");');

// effect edit
content = content.replace(/setPaymentNote\(tx.note \|\| ""\);/, 'setPaymentNote(tx.note || "");\n      setReceiptUrl(tx.receiptUrl || "");');

// effect reset
content = content.replace(/setPaymentNote\(""\);/, 'setPaymentNote("");\n      setReceiptUrl("");');

// data payload
content = content.replace(/note: paymentNote,/, 'note: paymentNote,\n      receiptUrl: receiptUrl || undefined,');

// UI insert
const uiChunk = `                </div>{" "}
                <div>
                  <label className="text-[12px] font-semibold text-text-secondary uppercase tracking-widest mb-1.5 block">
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
            </form>
          </SafeSheetLayout>`;
content = content.replace(/                <\/div>\{" "\}\n            <\/form>\n          <\/SafeSheetLayout>/, uiChunk);

fs.writeFileSync('src/features/people/components/PersonLoanDetailsSheet.tsx', content);
