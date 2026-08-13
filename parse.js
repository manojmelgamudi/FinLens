import fs from 'fs';
import { parseSync } from '@babel/core';
const content = fs.readFileSync('src/features/accounts/pages/Accounts.tsx', 'utf-8');
try {
  parseSync(content, { filename: 'Accounts.tsx', presets: ['@babel/preset-typescript', '@babel/preset-react'] });
  console.log('Parsed successfully!');
} catch (e) {
  console.log(e.message);
}
