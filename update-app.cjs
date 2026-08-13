const fs = require('fs');
let content = fs.readFileSync('src/App.tsx', 'utf-8');

if (!content.includes('loadDefaultCategories')) {
  // Add import
  content = content.replace(
    'import { db } from "@/src/features/core/db/db";',
    'import { db } from "@/src/features/core/db/db";\nimport { loadDefaultCategories } from "@/src/features/core/utils/defaults";'
  );

  // Add call in init
  content = content.replace(
    'const init = async () => {',
    'const init = async () => {\n      await loadDefaultCategories();'
  );

  fs.writeFileSync('src/App.tsx', content);
  console.log("Updated App.tsx");
} else {
  console.log("Already updated");
}
