const fs = require('fs');
let content = fs.readFileSync('src/features/recurring/pages/Recurring.tsx', 'utf-8');

content = content.replace(
  '    if (!window.confirm("Are you sure you want to delete this recurring item?")) return;',
  ''
);

fs.writeFileSync('src/features/recurring/pages/Recurring.tsx', content);
console.log("Removed window.confirm from Recurring.tsx");

let addTxContent = fs.readFileSync('src/features/timeline/components/TransactionDetailSheet.tsx', 'utf-8');
addTxContent = addTxContent.replace(
  '    if (window.confirm("Are you sure you want to delete this transaction?")) {\n      onDelete(transaction.id!);\n      onClose();\n    }',
  '    onDelete(transaction.id!);\n    onClose();'
);
fs.writeFileSync('src/features/timeline/components/TransactionDetailSheet.tsx', addTxContent);
console.log("Removed window.confirm from TransactionDetailSheet.tsx");
