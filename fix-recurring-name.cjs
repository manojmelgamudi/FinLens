const fs = require('fs');
let settingsContent = fs.readFileSync('src/features/settings/pages/Settings.tsx', 'utf-8');
settingsContent = settingsContent.replace(/Recurring Bills/g, 'Recurring Payments');
fs.writeFileSync('src/features/settings/pages/Settings.tsx', settingsContent);

let recurringContent = fs.readFileSync('src/features/recurring/pages/Recurring.tsx', 'utf-8');
recurringContent = recurringContent.replace(/Recurring Bills/g, 'Recurring Payments');
fs.writeFileSync('src/features/recurring/pages/Recurring.tsx', recurringContent);

console.log("Replaced Recurring Bills with Recurring Payments");
