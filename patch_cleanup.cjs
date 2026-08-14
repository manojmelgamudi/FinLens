const fs = require('fs');
let content = fs.readFileSync('src/features/settings/pages/BackupSettings.tsx', 'utf-8');

// The leftover block is:
//       reader.readAsText(file);
//     e.target.value = "";
//   };
content = content.replace(/      reader\.readAsText\(file\);\n    e\.target\.value = "";\n  \};\n/, '');

fs.writeFileSync('src/features/settings/pages/BackupSettings.tsx', content);
