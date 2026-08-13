const fs = require("fs");
const path = require("path");

function walkDir(dir, callback) {
  fs.readdirSync(dir).forEach(f => {
    let dirPath = path.join(dir, f);
    let isDirectory = fs.statSync(dirPath).isDirectory();
    isDirectory ? walkDir(dirPath, callback) : callback(path.join(dir, f));
  });
}

walkDir("src", (filePath) => {
  if (filePath.endsWith(".tsx") || filePath.endsWith(".ts")) {
    let content = fs.readFileSync(filePath, "utf8");
    const pattern = /onClick=\{\(e\)\s*=>\s*("showPicker"|'showPicker')\s*in\s*HTMLInputElement\.prototype\s*&&\s*\(e\.target\s*as\s*HTMLInputElement\)\.showPicker\(\)\s*\}/g;
    if (pattern.test(content)) {
      content = content.replace(pattern, `onClick={(e) => { try { if ("showPicker" in HTMLInputElement.prototype) { (e.target as HTMLInputElement).showPicker(); } } catch (err) {} }}`);
      fs.writeFileSync(filePath, content);
      console.log(`Fixed ${filePath}`);
    }
  }
});
