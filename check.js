const fs = require('fs');
const content = fs.readFileSync('src/features/accounts/pages/Accounts.tsx', 'utf-8');
const lines = content.split('\n');
console.log(lines.slice(595, 615).join('\n'));
