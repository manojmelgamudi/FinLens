const fs = require('fs');

const files = [
  'src/features/investments/components/forms/FixedIncomeForm.tsx',
  'src/features/investments/components/forms/GoldForm.tsx',
  'src/features/investments/components/forms/RealEstateForm.tsx',
  'src/features/investments/components/forms/RetirementForm.tsx'
];

const targetStr = `        <div>
          <label className="block text-[13px] font-bold text-text-secondary uppercase tracking-wider mb-2 ml-1">Notes / Remarks (Optional)</label>`;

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

        <div>
          <label className="block text-[13px] font-bold text-text-secondary uppercase tracking-wider mb-2 ml-1">Notes / Remarks (Optional)</label>`;

for (const file of files) {
  let content = fs.readFileSync(file, 'utf-8');
  if (content.includes('Notes / Remarks (Optional)') && !content.includes('Attach Receipt')) {
    content = content.replace(targetStr, uiChunk);
    fs.writeFileSync(file, content);
    console.log('Patched ' + file);
  } else {
    console.log('Skipped ' + file + ' (target string not found or already patched)');
  }
}
