const fs = require('fs');
let content = fs.readFileSync('src/features/recurring/pages/Recurring.tsx', 'utf-8');

const target = `          {item.notes && (
            <div className="bg-background rounded-[20px] p-4 border border-border">
              {" "}
              <span className="text-[13px] font-semibold text-text-secondary uppercase tracking-widest block mb-2">
                Notes
              </span>{" "}
              <p className="text-[15px] text-text-primary">{item.notes}</p>{" "}
            </div>
          )}{" "}`;

const uiChunk = `          {item.receiptUrl && (
            <div className="bg-background rounded-[20px] p-4 border border-border">
              {" "}
              <span className="text-[13px] font-semibold text-text-secondary uppercase tracking-widest block mb-2">
                Receipt
              </span>{" "}
              <div className="mt-2 relative w-full h-48 rounded-xl overflow-hidden border border-border/50 bg-black/5 flex items-center justify-center">
                <img src={item.receiptUrl} alt="Receipt" className="max-w-full max-h-full object-contain" />
              </div>
            </div>
          )}{" "}
` + target;

if (content.includes(target)) {
  content = content.replace(target, uiChunk);
  fs.writeFileSync('src/features/recurring/pages/Recurring.tsx', content);
  console.log("Patched RecurringDetailSheet successfully");
} else {
  console.log("Could not find target in RecurringDetailSheet");
}
