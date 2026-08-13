const fs = require('fs');
let code = fs.readFileSync('src/features/recurring/pages/Recurring.tsx', 'utf-8');

code = code.replace(
  'className="block w-full max-w-full overflow-hidden  min-w-0 px-5 py-3.5 bg-background border border-border rounded-2xl text-[15px] focus:outline-none focus:ring-2 focus:ring-primary/20"',
  'className="w-full min-w-0 px-5 py-4 bg-background border border-border rounded-2xl text-[15px] focus:outline-none focus:ring-2 focus:ring-primary/20"'
);

fs.writeFileSync('src/features/recurring/pages/Recurring.tsx', code);
