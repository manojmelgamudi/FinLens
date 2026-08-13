const fs = require('fs');
let code = fs.readFileSync('src/features/settings/pages/BackupSettings.tsx', 'utf-8');
code = code.replace(/toast\("Sync completed successfully\."\);/, '// toast removed for routine events');
fs.writeFileSync('src/features/settings/pages/BackupSettings.tsx', code);
