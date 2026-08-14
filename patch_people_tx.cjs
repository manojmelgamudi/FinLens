const fs = require('fs');
let content = fs.readFileSync('src/features/people/components/PeopleTransactionSheet.tsx', 'utf-8');

// add Camera import if needed
if (!content.includes('Camera')) {
  content = content.replace(/import \{([\s\S]*?)\} from "lucide-react";/, 'import { Camera, $1 } from "lucide-react";');
}

// state
content = content.replace(/const \[note, setNote\] = useState\(""\);/, 'const [note, setNote] = useState("");\n  const [receiptUrl, setReceiptUrl] = useState("");');

// effect set
content = content.replace(/setNote\(editingTx.note \|\| ""\);/, 'setNote(editingTx.note || "");\n      setReceiptUrl(editingTx.receiptUrl || "");');
content = content.replace(/setNote\(""\);/, 'setNote("");\n      setReceiptUrl("");');

// data
content = content.replace(/note: note.trim\(\),/, 'note: note.trim(),\n        receiptUrl: receiptUrl || undefined,');

// UI
const uiChunk = `                </div>{" "}
              </div>{" "}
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
              </div>`;
content = content.replace(/                <\/div>\{" "\}\n              <\/div>\{" "\}/, uiChunk);

fs.writeFileSync('src/features/people/components/PeopleTransactionSheet.tsx', content);
