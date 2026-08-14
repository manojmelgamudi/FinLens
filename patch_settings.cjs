const fs = require('fs');
let content = fs.readFileSync('src/features/settings/pages/Settings.tsx', 'utf-8');

// 1. Add lucide imports
content = content.replace(/HelpCircle,/, 'HelpCircle, FileJson, FileSpreadsheet, FileText, X,');

// 2. Add backup functions
content = content.replace(/import \{ downloadFinLensBackup, restoreFinLensBackup, resetFinLensData \} from "@\/src\/features\/core\/services\/backupService";/, 'import { downloadFinLensBackup, downloadFinLensBackupCSV, downloadFinLensBackupPDF, restoreFinLensBackup, resetFinLensData } from "@/src/features/core/services/backupService";');

// 3. Add state and handleExportSelection
const exportLogic = `
  const [showExportOptions, setShowExportOptions] = useState(false);
  const handleExportSelection = async (type) => {
    try {
      setShowExportOptions(false);
      setShowManageData(false);
      if (type === 'json') {
        const payload = await downloadFinLensBackup();
        setActionDialog({
          title: "Export Successful",
          message: \`Complete JSON backup created with \${payload.manifest?.totalRecords || 0} total items.\`
        });
      } else if (type === 'csv') {
        await downloadFinLensBackupCSV();
        setActionDialog({
          title: "Export Successful",
          message: \`CSV backup exported successfully.\`
        });
      } else if (type === 'pdf') {
        await downloadFinLensBackupPDF();
        setActionDialog({
          title: "Export Successful",
          message: \`PDF backup exported successfully.\`
        });
      }
    } catch (err) {
      console.error(err);
      toast.error(\`Failed to export \${type.toUpperCase()} backup.\`);
    }
  };

  const handleBackupData = () => {
    setShowExportOptions(true);
  };
`;
content = content.replace(/  const handleBackupData = async \(\) => \{[\s\S]*?toast\.error\("Failed to backup data\."\);\n    \}\n  \};\n/m, exportLogic);

// 4. Inject Export Options Sheet right before `</AnimatePresence>` which wraps modals
const exportSheet = `
        {showExportOptions && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex flex-col justify-end"
          >
            <div 
              className="absolute inset-0 bg-black/60 backdrop-blur-sm" 
              onClick={() => setShowExportOptions(false)}
            />
            <motion.div
              initial={{ y: "100%" }}
              animate={{ y: 0 }}
              exit={{ y: "100%" }}
              transition={{ type: "spring", damping: 25, stiffness: 200 }}
              className="relative bg-white rounded-t-[32px] overflow-hidden shadow-2xl pb-safe z-50"
            >
              <div className="p-6 space-y-6">
                <div className="flex justify-between items-center">
                  <h2 className="text-xl font-bold text-gray-900">Export Format</h2>
                  <button
                    onClick={() => setShowExportOptions(false)}
                    className="p-2 bg-gray-100 rounded-full text-gray-500 active:scale-95 transition-transform"
                  >
                    <X size={20} />
                  </button>
                </div>

                <div className="space-y-3">
                  <button
                    onClick={() => handleExportSelection('json')}
                    className="w-full flex items-center p-4 bg-gray-50 rounded-[20px] border border-gray-200 hover:bg-blue-50 transition-colors text-left group active:scale-[0.98]"
                  >
                    <div className="w-12 h-12 rounded-full bg-blue-100 text-blue-600 flex items-center justify-center mr-4 group-hover:scale-110 transition-transform">
                      <FileJson size={24} />
                    </div>
                    <div className="flex-1">
                      <h3 className="font-bold text-gray-900 text-[16px]">JSON Format</h3>
                      <p className="text-[13px] text-gray-500">Complete backup for restoration</p>
                    </div>
                  </button>

                  <button
                    onClick={() => handleExportSelection('csv')}
                    className="w-full flex items-center p-4 bg-gray-50 rounded-[20px] border border-gray-200 hover:bg-emerald-50 transition-colors text-left group active:scale-[0.98]"
                  >
                    <div className="w-12 h-12 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mr-4 group-hover:scale-110 transition-transform">
                      <FileSpreadsheet size={24} />
                    </div>
                    <div className="flex-1">
                      <h3 className="font-bold text-gray-900 text-[16px]">CSV Spreadsheets</h3>
                      <p className="text-[13px] text-gray-500">For Excel or Google Sheets</p>
                    </div>
                  </button>

                  <button
                    onClick={() => handleExportSelection('pdf')}
                    className="w-full flex items-center p-4 bg-gray-50 rounded-[20px] border border-gray-200 hover:bg-rose-50 transition-colors text-left group active:scale-[0.98]"
                  >
                    <div className="w-12 h-12 rounded-full bg-rose-100 text-rose-600 flex items-center justify-center mr-4 group-hover:scale-110 transition-transform">
                      <FileText size={24} />
                    </div>
                    <div className="flex-1">
                      <h3 className="font-bold text-gray-900 text-[16px]">PDF Report</h3>
                      <p className="text-[13px] text-gray-500">Formatted summary for printing</p>
                    </div>
                  </button>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
`;

content = content.replace(/      <\/AnimatePresence>\n/, exportSheet + '      </AnimatePresence>\n');

fs.writeFileSync('src/features/settings/pages/Settings.tsx', content);
