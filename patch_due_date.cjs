const fs = require('fs');
let content = fs.readFileSync('src/features/timeline/pages/AddTransaction.tsx', 'utf-8');

const target = `              <div className="flex items-center px-4 py-3 border-t border-border/50">
                {" "}
                <span className="text-[13px] font-semibold text-text-secondary mr-4 uppercase tracking-widest">
                  Due (Opt)
                </span>{" "}
                <input
                  type="datetime-local"
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                  onClick={(e) => { try { if ("showPicker" in HTMLInputElement.prototype) { (e.target as HTMLInputElement).showPicker(); } } catch (err) {} }}
                  className="flex-1 bg-transparent border-none focus:outline-none text-[17px] font-medium text-text-primary"
                />{" "}
              </div>{" "}`;

const replacement = `              {!isRecurring && (
                <div className="flex items-center px-4 py-3 border-t border-border/50">
                  {" "}
                  <span className="text-[13px] font-semibold text-text-secondary mr-4 uppercase tracking-widest">
                    Due (Opt)
                  </span>{" "}
                  <input
                    type="datetime-local"
                    value={dueDate}
                    onChange={(e) => setDueDate(e.target.value)}
                    onClick={(e) => { try { if ("showPicker" in HTMLInputElement.prototype) { (e.target as HTMLInputElement).showPicker(); } } catch (err) {} }}
                    className="flex-1 bg-transparent border-none focus:outline-none text-[17px] font-medium text-text-primary"
                  />{" "}
                </div>
              )}{" "}`;

if (content.includes(target)) {
  content = content.replace(target, replacement);
  fs.writeFileSync('src/features/timeline/pages/AddTransaction.tsx', content);
  console.log("Patched successfully!");
} else {
  console.log("Target not found!");
}
