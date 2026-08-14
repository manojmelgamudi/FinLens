const fs = require('fs');
const file = 'src/features/investments/components/forms/FixedIncomeForm.tsx';
let content = fs.readFileSync(file, 'utf-8');

// Add receiptUrl to data
content = content.replace('notes: notes.trim() || undefined,', 'notes: notes.trim() || undefined,\n      receiptUrl: receiptUrl || undefined,');

// Add receipt UI chunk just above Notes
const uiChunk = `        <div>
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

        {/* Notes */}`;

content = content.replace('{/* Notes */}', uiChunk);
fs.writeFileSync(file, content);
console.log('Patched ' + file);
