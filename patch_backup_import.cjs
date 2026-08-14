const fs = require('fs');
let content = fs.readFileSync('src/features/core/services/backupService.ts', 'utf-8');

const parseAdditions = `
export async function restoreFinLensBackup(fileContent: string): Promise<ImportSummary> {
  let jsonString = fileContent;
  
  // Try to detect hidden FinLens backup payload in CSV or PDF
  const marker = "FINLENS_BACKUP:";
  const markerIndex = fileContent.indexOf(marker);
  
  if (markerIndex !== -1) {
    const base64Str = fileContent.slice(markerIndex + marker.length).trim().split(/\\r|\\n/)[0];
    try {
      jsonString = decodeURIComponent(escape(atob(base64Str)));
    } catch(e) {
      console.error("Failed to decode hidden backup payload", e);
      // Fallback to original
    }
  }

  let parsedRaw: any;
`;

// Replace the function signature and try block start
content = content.replace(/export async function restoreFinLensBackup\(jsonString: string\): Promise<ImportSummary> \{\s*let parsedRaw: any;/m, parseAdditions);

fs.writeFileSync('src/features/core/services/backupService.ts', content);
