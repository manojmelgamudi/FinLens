const fs = require('fs');
let content = fs.readFileSync('src/features/settings/pages/BackupSettings.tsx', 'utf-8');

// 1. Remove imports
content = content.replace(/import \{ downloadFinLensBackupCSV, downloadFinLensBackupPDF \} from "@\/src\/features\/core\/services\/backupService";\n/, '');
content = content.replace(/import \{ X, FileJson, FileText, FileSpreadsheet \} from "lucide-react";\n/, '');
content = content.replace(/import \{ motion, AnimatePresence \} from "motion\/react";\n/, '');
content = content.replace(/import \{\n  downloadFinLensBackup,\n  restoreFinLensBackup,\n\} from "@\/src\/features\/core\/services\/backupService";\n/, '');

// Adjust lucide-react import
content = content.replace(/import \{ ChevronLeft, Cloud, CloudOff, RefreshCw, CheckCircle2, AlertCircle, Shield, Download, Upload, Save \} from "lucide-react";/, 'import { ChevronLeft, Cloud, CloudOff, RefreshCw, CheckCircle2, AlertCircle, Shield } from "lucide-react";');

// 2. Remove hooks and functions
content = content.replace(/  const \[showExportOptions, setShowExportOptions\] = useState\(false\);\n/, '');
content = content.replace(/  const handleExportSelection = async \(\w+: 'json' \| 'csv' \| 'pdf'\) => \{[\s\S]*?^\s*\};\n/m, '');
content = content.replace(/  const handleLocalImport = \(e: React\.ChangeEvent<HTMLInputElement>\) => \{[\s\S]*?^\s*\};\n/m, '');
content = content.replace(/  const fileInputRef = useRef<HTMLInputElement>\(null\);\n/, '');

// 3. Remove the Offline / Local Backup Card
content = content.replace(/\s*\{\/\* Offline \/ Local Backup Card \*\/\}[\s\S]*?(?=\s*<div className="space-y-6">)/m, '\n');

// 4. Remove the AnimatePresence sheet
content = content.replace(/\s*\{\/\* Export Options Sheet \*\/\}[\s\S]*?<\/AnimatePresence>\n/m, '\n');

fs.writeFileSync('src/features/settings/pages/BackupSettings.tsx', content);
