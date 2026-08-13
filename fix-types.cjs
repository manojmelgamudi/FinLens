const fs = require('fs');
let content1 = fs.readFileSync('src/features/timeline/pages/AddTransaction.tsx', 'utf-8');
content1 = content1.replace('type: isIncomeLike ? "income" : "expense",', 'type: (isIncomeLike ? "income" : "expense") as "income" | "expense" | "both",');
fs.writeFileSync('src/features/timeline/pages/AddTransaction.tsx', content1);

let content2 = fs.readFileSync('src/features/recurring/pages/Recurring.tsx', 'utf-8');
content2 = content2.replace('type: "expense",', 'type: "expense" as "income" | "expense" | "both",');
fs.writeFileSync('src/features/recurring/pages/Recurring.tsx', content2);
console.log("Done");
