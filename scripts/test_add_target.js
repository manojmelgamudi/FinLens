import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { createRequire } from 'module';

const require = createRequire(import.meta.url);
const xcode = require('xcode');

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const projectPath = path.resolve(__dirname, '../ios/App/App.xcodeproj/project.pbxproj');

const myProj = xcode.project(projectPath);
myProj.parseSync();

try {
  const target = myProj.addTarget('FinLensWidgets', 'app_extension', 'FinLensWidgets');
  console.log('Target created:', target);
  console.log('Success!');
} catch (e) {
  console.error('Failed:', e);
}
