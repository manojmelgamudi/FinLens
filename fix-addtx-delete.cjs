const fs = require('fs');
let content = fs.readFileSync('src/features/timeline/pages/AddTransaction.tsx', 'utf-8');

content = content.replace(
  'if (id && confirm("Are you sure you want to delete this transaction?")) {',
  'if (id) {'
);

fs.writeFileSync('src/features/timeline/pages/AddTransaction.tsx', content);
console.log("Fixed AddTransaction delete");
