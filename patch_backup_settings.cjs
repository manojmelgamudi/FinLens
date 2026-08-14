const fs = require('fs');
let content = fs.readFileSync('src/features/settings/pages/BackupSettings.tsx', 'utf-8');

// Remove Data Backup & Export Card
content = content.replace(/\s*\{\/\* Data Backup & Export Card \*\/\}[\s\S]*?<div className="space-y-6">/, '\n          <div className="space-y-6">');

// Remove bottom sheet
content = content.replace(/\s*\{\/\* Export Options Bottom Sheet \*\/\}[\s\S]*?<\/AnimatePresence>/, '');

// Remove states and refs
content = content.replace(/\s*const \[showExportOptions, setShowExportOptions\] = useState\(false\);/, '');
content = content.replace(/\s*const fileInputRef = useRef<HTMLInputElement>\(null\);/, '');

// Remove handler
content = content.replace(/\s*const handleExportSelection = async \([\s\S]*?toast\(\`Failed to export \$\{type\.toUpperCase\(\)\} backup\.\`, "error"\);\n    \}\n  \};\n/, '');
content = content.replace(/\s*const handleLocalImport = \([\s\S]*?e\.target\.value = "";\n  \};\n/, '');

// Fix imports
content = content.replace(/import \{ downloadFinLensBackup, downloadFinLensBackupCSV, downloadFinLensBackupPDF, restoreFinLensBackup \} from "@\/src\/features\/core\/services\/backupService";\n/, '');
content = content.replace(/Download, Upload, Save, X, FileJson, FileSpreadsheet, FileText/, '');

fs.writeFileSync('src/features/settings/pages/BackupSettings.tsx', content);
