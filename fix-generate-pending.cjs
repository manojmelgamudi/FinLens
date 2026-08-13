const fs = require('fs');
let content = fs.readFileSync('src/features/recurring/pages/Recurring.tsx', 'utf-8');

content = content.replace(
  'for (const item of items) {\n        if (item.status === "active" && item.nextDueDate <= today) {',
  'for (const item of items) {\n        if (!item.isDeleted && item.status === "active" && item.nextDueDate <= today) {'
);

fs.writeFileSync('src/features/recurring/pages/Recurring.tsx', content);
console.log("Fixed generatePending to ignore deleted items");
