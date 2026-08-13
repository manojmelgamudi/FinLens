const fs = require('fs');
let code = fs.readFileSync('src/features/investments/pages/Investments.tsx', 'utf-8');

code = code.replace(
  /const handleDeleteInvestment = async \(id: string\) => \{\n\s*if \(\n\s*window\.confirm\(\n\s*"Are you sure you want to delete this investment\? All related transactions will remain but lose their association\.",\n\s*\)\n\s*\) \{\n\s*await db\.investments\.update\(id, \{\n\s*isDeleted: true,\n\s*deletedAt: Date\.now\(\),\n\s*updatedAt: Date\.now\(\),\n\s*\}\);\n\s*setSelectedInvestment\(null\);\n\s*\}\n\s*\};/,
  `const handleDeleteInvestment = async (id: string) => {
    await db.investments.update(id, {
      isDeleted: true,
      deletedAt: Date.now(),
      updatedAt: Date.now(),
    });
    setSelectedInvestment(null);
  };`
);

fs.writeFileSync('src/features/investments/pages/Investments.tsx', code);
