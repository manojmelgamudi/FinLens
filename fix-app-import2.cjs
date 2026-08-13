const fs = require('fs');
let code = fs.readFileSync('src/App.tsx', 'utf-8');
if (!code.includes('import { NotificationPopupHandler }')) {
  code = `import { NotificationPopupHandler } from "@/src/features/notifications/components/NotificationPopupHandler";\n` + code;
  fs.writeFileSync('src/App.tsx', code);
}
