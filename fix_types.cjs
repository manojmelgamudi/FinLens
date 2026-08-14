const fs = require('fs');
let content = fs.readFileSync('src/features/core/types/types.ts', 'utf-8');

// replace double receiptUrls
content = content.replace(/  receiptUrl\?: string;\n  receiptUrl\?: string; \/\/ For recurring item/g, "  receiptUrl?: string; // For recurring item");

fs.writeFileSync('src/features/core/types/types.ts', content);
