const fs = require('fs');
let content = fs.readFileSync('src/features/recurring/pages/Recurring.tsx', 'utf-8');

if (!content.includes('Camera')) {
  content = content.replace(/import \{([\s\S]*?)\} from "lucide-react";/, 'import { Camera, $1 } from "lucide-react";');
}

// add receiptUrl state
content = content.replace(/const \[notes, setNotes\] = useState\(initialItem\?.notes \|\| ""\);/, 'const [notes, setNotes] = useState(initialItem?.notes || "");\n  const [receiptUrl, setReceiptUrl] = useState(initialItem?.receiptUrl || "");');

// add receiptUrl to update
content = content.replace(/        notes,\n        updatedAt: Date\.now\(\),/, '        notes,\n        receiptUrl,\n        updatedAt: Date.now(),');

// add receiptUrl to add
content = content.replace(/        notes,\n        createdAt: Date\.now\(\),/, '        notes,\n        receiptUrl,\n        createdAt: Date.now(),');

const uiChunk = `                </div>
              </div>
              
              <div className="bg-white px-5 py-4 border-b border-gray-100">
                <label className="text-[12px] font-semibold text-gray-500 uppercase tracking-widest mb-2 block">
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

              <div className="bg-white px-5 py-6 space-y-4">`;

content = content.replace(/                <\/div>\n              <\/div>\n\n              <div className="bg-white px-5 py-6 space-y-4">/, uiChunk);

fs.writeFileSync('src/features/recurring/pages/Recurring.tsx', content);
