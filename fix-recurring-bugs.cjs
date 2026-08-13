const fs = require('fs');
let content = fs.readFileSync('src/features/recurring/pages/Recurring.tsx', 'utf-8');

// 1. Filter out deleted items in filteredItems
content = content.replace(
  '  const filteredItems = items.filter((item) => {',
  '  const filteredItems = items.filter((item) => {\n    if (item.isDeleted) return false;'
);

fs.writeFileSync('src/features/recurring/pages/Recurring.tsx', content);
console.log("Updated Recurring.tsx");
