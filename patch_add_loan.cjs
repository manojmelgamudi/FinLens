const fs = require('fs');
let content = fs.readFileSync('src/features/loans/pages/Loans.tsx', 'utf-8');

const importTarget = `import {
  ChevronLeft,`;
const newImport = `import { Camera } from "lucide-react";\n` + importTarget;
if (content.includes(importTarget) && !content.includes(`import { Camera } from "lucide-react"`)) {
    content = content.replace(importTarget, newImport);
}

const stateTarget = `  const [note, setNote] = useState("");`;
const newState = stateTarget + `\n  const [receiptUrl, setReceiptUrl] = useState("");`;
content = content.replace(stateTarget, newState);

const uploadTarget = `          </div>
        </form>
      </SafeSheetLayout>`;

const newUpload = `            <div className="space-y-1 pt-2">
              <label className="text-[13px] font-semibold text-text-secondary uppercase tracking-widest block ml-1 mb-2">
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
        </form>
      </SafeSheetLayout>`;

content = content.replace(uploadTarget, newUpload);

const saveTarget = `        emiStartDate: (repaymentType === "installments" || repaymentType === "standard-emi") && emiStartDate
          ? DateUtils.serializeLocalTimestamp(emiStartDate)
          : undefined,
        notes: note,`;

const newSave = saveTarget + `\n        receiptUrl,`;
content = content.replace(saveTarget, newSave);

fs.writeFileSync('src/features/loans/pages/Loans.tsx', content);
console.log("Patched AddLoanSheet successfully");
