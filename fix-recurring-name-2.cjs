const fs = require('fs');
let recurringContent = fs.readFileSync('src/features/recurring/pages/Recurring.tsx', 'utf-8');
recurringContent = recurringContent.replace(/Your Subscriptions & Bills/g, 'Your Subscriptions & Payments');
fs.writeFileSync('src/features/recurring/pages/Recurring.tsx', recurringContent);
console.log("Replaced Bills with Payments");
