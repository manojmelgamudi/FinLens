const fs = require('fs');

let categoriesContent = fs.readFileSync('src/features/categories/pages/Categories.tsx', 'utf-8');

const defaultCategoriesRegex = /const DEFAULT_CATEGORIES[^\]]+\];/;
categoriesContent = categoriesContent.replace(defaultCategoriesRegex, '');

// Also import DEFAULT_CATEGORIES
categoriesContent = categoriesContent.replace('import { Category } from "@/src/features/core/types/types";', 'import { Category } from "@/src/features/core/types/types";\nimport { DEFAULT_CATEGORIES } from "@/src/features/core/utils/defaults";');

fs.writeFileSync('src/features/categories/pages/Categories.tsx', categoriesContent);
console.log("Updated Categories.tsx");
