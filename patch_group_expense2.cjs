const fs = require('fs');
let content = fs.readFileSync('src/features/people/components/GroupExpenseSheet.tsx', 'utf-8');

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

          <div className="grid grid-cols-2 gap-3">`;

content = content.replace(/          <\/div>\n\n          <div className="grid grid-cols-2 gap-3">/, uiChunk);

fs.writeFileSync('src/features/people/components/GroupExpenseSheet.tsx', content);
