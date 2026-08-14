const fs = require('fs');
let content = fs.readFileSync('src/features/recurring/components/PaymentActionSheet.tsx', 'utf-8');

const uiChunk = `      </div>

      <div>
        <label className="block text-[13px] font-bold text-gray-500 uppercase tracking-wider mb-2 ml-1">
          Attachment
        </label>
        <label className="flex flex-col items-center justify-center w-full h-32 border-2 border-dashed border-gray-200 bg-gray-50 rounded-xl cursor-pointer hover:bg-gray-100 transition-colors overflow-hidden relative">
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
              <Camera size={24} className="mb-2 text-gray-400" />
              <span className="text-[14px] font-semibold text-gray-500">Attach Receipt</span>
            </>
          )}
        </label>
      </div>

      {!hideAccountSelection && (`;

content = content.replace(/      <\/div>\n\n      \{\!hideAccountSelection && \(/, uiChunk);

fs.writeFileSync('src/features/recurring/components/PaymentActionSheet.tsx', content);
