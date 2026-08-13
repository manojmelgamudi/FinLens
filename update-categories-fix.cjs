const fs = require('fs');
let content = fs.readFileSync('src/features/categories/pages/Categories.tsx', 'utf-8');

const regex = /const DEFAULT_CATEGORIES: Partial<Category>\[\] = \[[\s\S]*?\];/;
content = content.replace(regex, '');

fs.writeFileSync('src/features/categories/pages/Categories.tsx', content);
console.log("Fixed Categories.tsx");
