const fs = require('fs');
let content = fs.readFileSync('src/features/settings/pages/Settings.tsx', 'utf-8');

// 1. Remove imports
content = content.replace(/  downloadFinLensBackupPDF,\n/, '');
content = content.replace(/FileText, /, '');

// 2. Modify type signature and logic
content = content.replace(/const handleExportSelection = async \(type: 'json' \| 'csv' \| 'pdf'\) => \{/, "const handleExportSelection = async (type: 'json' | 'csv') => {");
content = content.replace(/      \} else if \(type === 'pdf'\) \{\n        await downloadFinLensBackupPDF\(\);\n        setActionDialog\(\{\n          title: "Export Successful",\n          message: \`PDF backup exported successfully.\`\n        \}\);\n/, '');

// 3. Remove PDF button
const pdfButtonPattern = /\s*<button\n\s*onClick=\{\(\) => handleExportSelection\('pdf'\)\}[\s\S]*?<\/button>\n/m;
content = content.replace(pdfButtonPattern, '\n');

fs.writeFileSync('src/features/settings/pages/Settings.tsx', content);
