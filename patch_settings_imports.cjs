const fs = require('fs');
let content = fs.readFileSync('src/features/settings/pages/Settings.tsx', 'utf-8');

content = content.replace(/import \{\n  downloadFinLensBackup,\n  restoreFinLensBackup,\n  resetFinLensData,\n\} from "@\/src\/features\/core\/services\/backupService";/, 'import {\n  downloadFinLensBackup,\n  downloadFinLensBackupCSV,\n  downloadFinLensBackupPDF,\n  restoreFinLensBackup,\n  resetFinLensData,\n} from "@/src/features/core/services/backupService";');

fs.writeFileSync('src/features/settings/pages/Settings.tsx', content);
