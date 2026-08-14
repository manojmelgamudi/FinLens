const fs = require('fs');
let content = fs.readFileSync('src/features/people/components/GroupSettlementSheet.tsx', 'utf-8');

if (!content.includes('Camera')) {
  content = content.replace(/import \{([\s\S]*?)\} from "lucide-react";/, 'import { Camera, $1 } from "lucide-react";');
}

// add receiptUrl state
content = content.replace(/const \[selectedCategory, setSelectedCategory\] = useState<string>\(""\);/, 'const [selectedCategory, setSelectedCategory] = useState<string>("");\n  const [receiptUrl, setReceiptUrl] = useState("");');

// effect set
content = content.replace(/setSelectedCategory\(transactionToEdit.category \|\| ""\);/, 'setSelectedCategory(transactionToEdit.category || "");\n        setReceiptUrl(transactionToEdit.receiptUrl || "");');

// reset
content = content.replace(/setSelectedCategory\(""\);/, 'setSelectedCategory("");\n    setReceiptUrl("");');

// add receiptUrl to transactionData
content = content.replace(/note: \`Settlement: \$\{payerName\} paid \$\{payeeName\}\`,/, 'note: `Settlement: ${payerName} paid ${payeeName}`,\n      receiptUrl: receiptUrl || undefined,');

// add UI inside the form
const uiChunk = `          </div>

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
        </div>`;
content = content.replace(/          <\/div>\n        <\/div>/, uiChunk);

fs.writeFileSync('src/features/people/components/GroupSettlementSheet.tsx', content);
