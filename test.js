import fs from 'fs';
const content = fs.readFileSync('src/features/accounts/pages/Accounts.tsx', 'utf-8');
let openTags = [];
let lines = content.split('\n');
for (let i = 485; i < 685; i++) {
  let line = lines[i];
  if (!line) continue;
  let matches = line.match(/<\/?([a-zA-Z0-9]+)[^>]*>/g);
  if (matches) {
    for (let match of matches) {
      if (match.endsWith('/>')) continue;
      if (match.startsWith('</')) {
        let tag = match.replace('</', '').replace('>', '');
        let last = openTags.pop();
        if (last !== tag) {
          console.log(`Mismatch at line ${i+1}: expected ${last}, found ${tag}`);
          openTags.push(last);
        }
      } else {
        let tag = match.match(/<([a-zA-Z0-9]+)/)[1];
        openTags.push(tag);
      }
    }
  }
}
console.log('Remaining tags:', openTags);
