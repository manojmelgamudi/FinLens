const fs = require('fs');
const content = fs.readFileSync('src/features/recurring/pages/Recurring.tsx', 'utf-8');

// We want to remove the Attachment block from its current location, and insert it between Name and Frequency.
// Current Attachment block:
const attachmentBlock = `              <div className="min-w-0">
                <label className="block text-[14px] font-semibold text-text-secondary mb-2 ml-1">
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
              </div>{" "}`;

const newContent = content.replace(attachmentBlock + "\n", "");

const targetPosition = `              <input
                type="text"
                required
                placeholder="Name (e.g. Netflix)"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full min-w-0 px-5 py-4 bg-background border border-border rounded-2xl text-[17px] focus:outline-none focus:ring-2 focus:ring-primary/20"
              />{" "}
`;

if (newContent.includes(targetPosition)) {
  const finalContent = newContent.replace(targetPosition, targetPosition + attachmentBlock + "\n");
  fs.writeFileSync('src/features/recurring/pages/Recurring.tsx', finalContent);
  console.log("Patched successfully");
} else {
  console.log("Could not find target position");
}
