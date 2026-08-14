const fs = require('fs');
let content = fs.readFileSync('src/features/core/services/backupService.ts', 'utf-8');

const imports = `import Papa from 'papaparse';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
`;

content = imports + content;

fs.writeFileSync('src/features/core/services/backupService.ts', content);
