const fs = require('fs');
let content = fs.readFileSync('src/features/core/types/types.ts', 'utf-8');

if (!content.includes('receiptUrl?: string; // For recurring item')) {
  content = content.replace(/  notes\?: string;/, '  notes?: string;\n  receiptUrl?: string; // For recurring item');
}

fs.writeFileSync('src/features/core/types/types.ts', content);
