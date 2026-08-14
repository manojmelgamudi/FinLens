const fs = require('fs');
const file = 'src/features/investments/components/forms/MarketInvestmentForm.tsx';
let content = fs.readFileSync(file, 'utf-8');

// Add receiptUrl to data
content = content.replace('notes: notes.trim() || undefined,', 'notes: notes.trim() || undefined,\n      receiptUrl: receiptUrl || undefined,');

fs.writeFileSync(file, content);
console.log('Patched ' + file);
