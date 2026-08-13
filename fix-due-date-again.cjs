const fs = require('fs');
let code = fs.readFileSync('src/features/recurring/pages/Recurring.tsx', 'utf-8');

code = code.replace(
  '<div className="flex space-x-4 min-w-0">\n                <div className="flex-1 min-w-0">\n                  <label className="block text-[13px] font-medium text-text-secondary mb-1 ml-1">\n                    Next Due Date\n                  </label>\n                  <input\n                    type="datetime-local"\n                    required\n                    value={nextDueDate}\n                    onChange={(e) => setNextDueDate(e.target.value)}\n                    onClick={(e) => { try { if ("showPicker" in HTMLInputElement.prototype) { (e.target as HTMLInputElement).showPicker(); } } catch (err) {} }}\n                    className="w-full min-w-0 px-5 py-4 bg-background border border-border rounded-2xl text-[15px] focus:outline-none focus:ring-2 focus:ring-primary/20"\n                  />\n                </div>\n              </div>{" "}',
  `<div className="min-w-0">
                <label className="block text-[14px] font-semibold text-text-secondary mb-2 ml-1">
                  Next Due Date
                </label>
                <input
                  type="datetime-local"
                  required
                  value={nextDueDate}
                  onChange={(e) => setNextDueDate(e.target.value)}
                  onClick={(e) => { try { if ("showPicker" in HTMLInputElement.prototype) { (e.target as HTMLInputElement).showPicker(); } } catch (err) {} }}
                  className="w-full min-w-0 px-5 py-4 bg-background border border-border rounded-2xl text-[17px] focus:outline-none focus:ring-2 focus:ring-primary/20"
                />
              </div>{" "}`
);

fs.writeFileSync('src/features/recurring/pages/Recurring.tsx', code);
