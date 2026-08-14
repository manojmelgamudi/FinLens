const fs = require('fs');
const glob = require('glob');

const files = glob.sync('src/features/investments/components/forms/*Form.tsx');

for (const file of files) {
  let content = fs.readFileSync(file, 'utf-8');
  
  if (!content.includes('Camera')) {
    content = content.replace(/import {/, 'import { Camera } from "lucide-react";\nimport {');
  }
  
  if (!content.includes('receiptUrl')) {
    const stateTarget = `  const [notes, setNotes] = useState(editingInvestment?.notes || "");`;
    const newState = stateTarget + `\n  const [receiptUrl, setReceiptUrl] = useState(editingInvestment?.receiptUrl || "");`;
    content = content.replace(stateTarget, newState);
    
    const uiTarget = `        {/* Notes */}`;
    const newUI = `        {/* Attachment */}
        <div>
          <label className="block text-[13px] font-bold text-text-secondary uppercase tracking-wider mb-2 ml-1">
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
        ` + uiTarget;
    content = content.replace(uiTarget, newUI);
    
    // update submission
    content = content.replace(/notes,\n/g, 'notes,\n        receiptUrl,\n');
  }
  
  fs.writeFileSync(file, content);
}
console.log("Patched all investment forms");
