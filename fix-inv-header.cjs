const fs = require('fs');
let code = fs.readFileSync('src/features/investments/pages/Investments.tsx', 'utf-8');

code = code.replace(
  '<div className="px-5 pb-4 border-b border-border flex items-center justify-between bg-surface/50 sticky top-0 z-10">',
  '<div className="px-5 pb-4 pt-[calc(env(safe-area-inset-top)+1rem)] border-b border-border flex items-center justify-between bg-surface/50 sticky top-0 z-10 w-full">'
);

code = code.replace(
  /<button\s*onClick=\{\(\) => handleDeleteInvestment\(selectedInvestment\.id\!\)\}\s*className="p-2 rounded-full bg-background text-danger hover:bg-danger-bg border border-border transition-colors"\s*>\s*\{\" \"\}\s*<Trash2 size=\{20\} \/>\{\" \"\}\s*<\/button>\{\" \"\}/g,
  ''
);

code = code.replace(
  /<button\s*onClick=\{\(\) => setSelectedInvestment\(null\)\}\s*className="p-2 rounded-full bg-background text-text-secondary hover:text-text-primary border border-border transition-colors"\s*>/g,
  `<button
                  onClick={() => {
                    setSelectedInvestment(null);
                    setShowConfirmDelete(false);
                  }}
                  className="p-2 rounded-full bg-background text-text-secondary hover:text-text-primary border border-border transition-colors"
                >`
);

fs.writeFileSync('src/features/investments/pages/Investments.tsx', code);
